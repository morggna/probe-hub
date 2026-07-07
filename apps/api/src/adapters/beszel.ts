import { normalizedSnapshotSchema } from "@probe-hub/shared"
import { z } from "zod"
import type { ProbeAdapter } from "./contract.js"

export const beszelSettingsSchema = z.object({
  email: z.string().email(),
  collection: z.string().default("systems"),
  includePaused: z.boolean().default(false)
})

export type BeszelSettings = z.infer<typeof beszelSettingsSchema>

function toIso(value: unknown) {
  if (typeof value !== "string") return undefined
  const normalized = value.includes("T") ? value : value.replace(" ", "T")
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

function beszelStatus(status: unknown) {
  if (status === "up") return "online" as const
  if (status === "down") return "offline" as const
  if (status === "paused" || status === "pending") return "unknown" as const
  return "unknown" as const
}

export const beszelAdapter: ProbeAdapter<BeszelSettings> = {
  type: "beszel",
  displayName: "Beszel",
  schemaVersion: 1,
  settingsSchema: beszelSettingsSchema,
  secretFields: ["password"],
  async testConnection(input) {
    const result = await this.fetchSnapshot(input)
    const raw = result.raw as { items?: unknown[] }
    const ok = Array.isArray(raw.items)
    return { ok, message: ok ? "Connected" : "Unexpected Beszel response" }
  },
  async discoverTargets(input) {
    const result = await this.fetchSnapshot(input)
    const raw = result.raw as { items?: Array<{ id?: string; name?: string }> }
    return (raw.items ?? []).map((item) => ({ id: String(item.id), name: String(item.name ?? item.id) }))
  },
  async fetchSnapshot(input) {
    const loginUrl = new URL("/api/collections/users/auth-with-password", input.baseUrl)
    const login = await fetch(loginUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identity: input.settings.email, password: input.secrets.password }),
      signal: input.signal
    })
    if (!login.ok) throw new Error(`Beszel login failed with HTTP ${login.status}`)
    const loginJson = (await login.json()) as { token?: string }
    if (!loginJson.token) throw new Error("Beszel login did not return a token")

    const listUrl = new URL(`/api/collections/${input.settings.collection}/records`, input.baseUrl)
    listUrl.searchParams.set("page", "1")
    listUrl.searchParams.set("perPage", "200")
    const list = await fetch(listUrl, {
      headers: { authorization: `Bearer ${loginJson.token}` },
      signal: input.signal
    })
    if (!list.ok) throw new Error(`Beszel systems fetch failed with HTTP ${list.status}`)
    return { raw: await list.json(), fetchedAt: new Date().toISOString() }
  },
  async normalize(input) {
    const raw = input.raw as { items?: Array<Record<string, any>> }
    const items = (raw.items ?? []).filter((item) => input.settings.includePaused || item.status !== "paused")
    const nodes = items.map((item) => {
      const info = item.info ?? {}
      return {
        id: String(item.id),
        name: String(item.name ?? item.id),
        status: beszelStatus(item.status),
        sourceId: input.sourceId,
        sourceName: input.sourceName,
        adapterType: "beszel",
        metrics: {
          cpuPercent: typeof info.cpu === "number" ? info.cpu : undefined,
          memoryPercent: typeof info.mp === "number" ? info.mp : undefined,
          diskPercent: typeof info.dp === "number" ? info.dp : undefined,
          networkInBytesPerSecond: typeof info.bb === "number" ? info.bb : undefined,
          uptimeSeconds: typeof info.u === "number" ? info.u : undefined,
          loadAverage: Array.isArray(info.la) ? info.la : undefined
        },
        labels: [info.v ? `agent ${info.v}` : "", info.os ? String(info.os) : ""].filter(Boolean),
        originalUrl: new URL(`/system/${item.id}`, input.baseUrl).toString(),
        updatedAt: toIso(item.updated)
      }
    })
    const status = nodes.some((node) => node.status === "offline")
      ? "degraded"
      : nodes.length > 0
        ? "online"
        : "unknown"

    return normalizedSnapshotSchema.parse({
      sourceId: input.sourceId,
      sourceName: input.sourceName,
      adapterType: "beszel",
      status,
      nodes,
      fetchedAt: input.fetchedAt
    })
  }
}
