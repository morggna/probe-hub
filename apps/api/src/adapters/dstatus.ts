import { normalizedSnapshotSchema } from "@probe-hub/shared"
import { z } from "zod"
import type { ProbeAdapter } from "./contract.js"

export const dstatusSettingsSchema = z.object({
  serverIds: z.array(z.string().min(1)).min(1),
  pathTemplate: z.string().default("/stats/{serverId}/data"),
  shareTokenQueryName: z.string().optional().default("share_token")
})

export type DStatusSettings = z.input<typeof dstatusSettingsSchema>

function ratioToPercent(value: unknown) {
  if (typeof value !== "number") return undefined
  return value <= 1 ? value * 100 : value
}

function diskPercent(disk: any) {
  if (typeof disk?.used !== "number" || typeof disk?.total !== "number" || disk.total <= 0) return undefined
  return (disk.used / disk.total) * 100
}

function statusFromPayload(payload: any) {
  if (payload?.online === false || payload?.status === "offline") return "offline" as const
  if (payload?.status === "warning" || payload?.status === "degraded") return "warning" as const
  return "online" as const
}

export const dstatusAdapter: ProbeAdapter<DStatusSettings> = {
  type: "dstatus",
  displayName: "DStatus",
  schemaVersion: 1,
  settingsSchema: dstatusSettingsSchema,
  secretFields: ["shareToken"],
  async testConnection(input) {
    const result = await this.fetchSnapshot(input)
    return { ok: Array.isArray(result.raw), message: Array.isArray(result.raw) ? "Connected" : "Unexpected DStatus response" }
  },
  async discoverTargets(input) {
    return input.settings.serverIds.map((id) => ({ id, name: id }))
  },
  async fetchSnapshot(input) {
    const payloads = []
    for (const serverId of input.settings.serverIds) {
      const path = (input.settings.pathTemplate ?? "/stats/{serverId}/data").replace("{serverId}", encodeURIComponent(serverId))
      const url = new URL(path, input.baseUrl)
      if (input.secrets.shareToken) {
        url.searchParams.set(input.settings.shareTokenQueryName ?? "share_token", input.secrets.shareToken)
      }
      const res = await fetch(url, { signal: input.signal })
      if (!res.ok) throw new Error(`DStatus fetch failed for ${serverId} with HTTP ${res.status}`)
      payloads.push(await res.json())
    }
    return { raw: payloads, fetchedAt: new Date().toISOString() }
  },
  async normalize(input) {
    const rows = Array.isArray(input.raw) ? input.raw : [input.raw]
    const nodes = rows.map((row: any) => {
      const stat = row.stat ?? {}
      return {
        id: String(row.sid ?? row.id ?? "unknown"),
        name: String(row.name ?? row.sid ?? row.id ?? "Unknown node"),
        status: statusFromPayload(row),
        sourceId: input.sourceId,
        sourceName: input.sourceName,
        adapterType: "dstatus",
        metrics: {
          cpuPercent: ratioToPercent(stat.cpu?.multi),
          memoryPercent: ratioToPercent(stat.mem?.mem),
          diskPercent: diskPercent(stat.disk),
          networkInBytesPerSecond: typeof stat.net?.delta?.in === "number" ? stat.net.delta.in : undefined,
          networkOutBytesPerSecond: typeof stat.net?.delta?.out === "number" ? stat.net.delta.out : undefined
        },
        labels: ["dstatus"],
        originalUrl: new URL(`/stats/${row.sid ?? row.id}`, input.baseUrl).toString(),
        updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : undefined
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
      adapterType: "dstatus",
      status,
      nodes,
      fetchedAt: input.fetchedAt
    })
  }
}
