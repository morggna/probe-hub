import { normalizedSnapshotSchema, type NormalizedNodeStatus } from "@probe-hub/shared"
import { z } from "zod"
import type { ProbeAdapter } from "./contract.js"

const fieldMapSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string().optional(),
  cpuPercent: z.string().optional(),
  memoryPercent: z.string().optional(),
  diskPercent: z.string().optional(),
  networkInBytesPerSecond: z.string().optional(),
  networkOutBytesPerSecond: z.string().optional(),
  uptimeSeconds: z.string().optional(),
  updatedAt: z.string().optional()
})

export const genericJsonSettingsSchema = z.object({
  endpointPath: z.string(),
  method: z.enum(["GET", "POST"]).default("GET"),
  rootPath: z.string().default("$"),
  body: z.unknown().optional(),
  fieldMap: fieldMapSchema,
  statusRules: z.object({
    online: z.array(z.string()).default(["online", "up", "ok"]),
    warning: z.array(z.string()).default(["warning", "degraded"]),
    offline: z.array(z.string()).default(["offline", "down", "fail"])
  }).default({
    online: ["online", "up", "ok"],
    warning: ["warning", "degraded"],
    offline: ["offline", "down", "fail"]
  })
})

export type GenericJsonSettings = z.infer<typeof genericJsonSettingsSchema>

function readPath(value: unknown, path: string): unknown {
  if (path === "$") return value
  if (!path.startsWith("$.")) return undefined
  return path
    .slice(2)
    .split(".")
    .reduce<unknown>((current, key) => {
      if (current === null || typeof current !== "object") return undefined
      return (current as Record<string, unknown>)[key]
    }, value)
}

function asNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function asString(value: unknown) {
  if (typeof value === "string") return value
  if (typeof value === "number") return String(value)
  return undefined
}

function mapStatus(value: unknown, rules: GenericJsonSettings["statusRules"]): NormalizedNodeStatus {
  const text = String(value ?? "unknown").toLowerCase()
  if (rules.online.map((v) => v.toLowerCase()).includes(text)) return "online"
  if (rules.warning.map((v) => v.toLowerCase()).includes(text)) return "warning"
  if (rules.offline.map((v) => v.toLowerCase()).includes(text)) return "offline"
  return "unknown"
}

export const genericJsonAdapter: ProbeAdapter<GenericJsonSettings> = {
  type: "generic-json",
  displayName: "Generic JSON",
  schemaVersion: 1,
  settingsSchema: genericJsonSettingsSchema,
  secretFields: ["headers"],
  async testConnection(input) {
    const result = await this.fetchSnapshot(input)
    return { ok: result.raw !== undefined, message: "Connected" }
  },
  async discoverTargets(input) {
    const result = await this.fetchSnapshot(input)
    const root = readPath(result.raw, input.settings.rootPath)
    const rows = Array.isArray(root) ? root : root ? [root] : []
    return rows.map((row, index) => ({
      id: String(readPath(row, input.settings.fieldMap.id) ?? index),
      name: String(readPath(row, input.settings.fieldMap.name) ?? `Node ${index + 1}`)
    }))
  },
  async fetchSnapshot(input) {
    const url = new URL(input.settings.endpointPath, input.baseUrl)
    const headers = input.secrets.headers ? JSON.parse(input.secrets.headers) as Record<string, string> : {}
    const res = await fetch(url, {
      method: input.settings.method,
      headers: { "content-type": "application/json", ...headers },
      body: input.settings.method === "POST" ? JSON.stringify(input.settings.body ?? {}) : undefined,
      signal: input.signal
    })
    if (!res.ok) throw new Error(`Generic JSON fetch failed with HTTP ${res.status}`)
    return { raw: await res.json(), fetchedAt: new Date().toISOString() }
  },
  async normalize(input) {
    const root = readPath(input.raw, input.settings.rootPath)
    const rows = Array.isArray(root) ? root : root ? [root] : []
    const nodes = rows.map((row, index) => {
      const id = asString(readPath(row, input.settings.fieldMap.id)) ?? String(index)
      const name = asString(readPath(row, input.settings.fieldMap.name)) ?? id
      return {
        id,
        name,
        status: mapStatus(input.settings.fieldMap.status ? readPath(row, input.settings.fieldMap.status) : undefined, input.settings.statusRules),
        sourceId: input.sourceId,
        sourceName: input.sourceName,
        adapterType: "generic-json",
        metrics: {
          cpuPercent: input.settings.fieldMap.cpuPercent ? asNumber(readPath(row, input.settings.fieldMap.cpuPercent)) : undefined,
          memoryPercent: input.settings.fieldMap.memoryPercent ? asNumber(readPath(row, input.settings.fieldMap.memoryPercent)) : undefined,
          diskPercent: input.settings.fieldMap.diskPercent ? asNumber(readPath(row, input.settings.fieldMap.diskPercent)) : undefined,
          networkInBytesPerSecond: input.settings.fieldMap.networkInBytesPerSecond ? asNumber(readPath(row, input.settings.fieldMap.networkInBytesPerSecond)) : undefined,
          networkOutBytesPerSecond: input.settings.fieldMap.networkOutBytesPerSecond ? asNumber(readPath(row, input.settings.fieldMap.networkOutBytesPerSecond)) : undefined,
          uptimeSeconds: input.settings.fieldMap.uptimeSeconds ? asNumber(readPath(row, input.settings.fieldMap.uptimeSeconds)) : undefined
        },
        labels: ["json"],
        updatedAt: input.settings.fieldMap.updatedAt ? asString(readPath(row, input.settings.fieldMap.updatedAt)) : undefined
      }
    })
    const status = nodes.some((node) => node.status === "offline")
      ? "degraded"
      : nodes.some((node) => node.status === "warning")
        ? "degraded"
        : nodes.length > 0
          ? "online"
          : "unknown"

    return normalizedSnapshotSchema.parse({
      sourceId: input.sourceId,
      sourceName: input.sourceName,
      adapterType: "generic-json",
      status,
      nodes,
      fetchedAt: input.fetchedAt
    })
  }
}
