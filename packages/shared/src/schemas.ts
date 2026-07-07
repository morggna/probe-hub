import { z } from "zod"

export const normalizedNodeStatusSchema = z.enum(["online", "warning", "offline", "unknown"])
export const normalizedSourceStatusSchema = z.enum(["online", "degraded", "offline", "unknown"])
export const metricUnitSchema = z.enum(["percent", "bytes", "bytes_per_second", "seconds", "count", "text"])

export const normalizedMetricSchema = z.object({
  value: z.number(),
  unit: metricUnitSchema,
  label: z.string().optional()
})

export const normalizedNodeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  status: normalizedNodeStatusSchema,
  sourceId: z.string().min(1),
  sourceName: z.string().min(1),
  adapterType: z.string().min(1),
  metrics: z.object({
    cpuPercent: z.number().min(0).max(100).optional(),
    memoryPercent: z.number().min(0).max(100).optional(),
    diskPercent: z.number().min(0).max(100).optional(),
    networkInBytesPerSecond: z.number().min(0).optional(),
    networkOutBytesPerSecond: z.number().min(0).optional(),
    uptimeSeconds: z.number().min(0).optional(),
    loadAverage: z.array(z.number()).optional(),
    extra: z.record(z.string(), normalizedMetricSchema).optional()
  }),
  labels: z.array(z.string()),
  originalUrl: z.string().url().optional(),
  updatedAt: z.string().datetime().optional(),
  error: z.string().optional()
})

export const normalizedSnapshotSchema = z.object({
  sourceId: z.string().min(1),
  sourceName: z.string().min(1),
  adapterType: z.string().min(1),
  status: normalizedSourceStatusSchema,
  nodes: z.array(normalizedNodeSchema),
  fetchedAt: z.string().datetime(),
  expiresAt: z.string().datetime().optional(),
  error: z.string().optional()
})

export const dashboardGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  sortOrder: z.number().int()
})

export const dashboardSourceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  adapterType: z.string().min(1),
  groupId: z.string().min(1),
  status: normalizedSourceStatusSchema,
  nodes: z.array(normalizedNodeSchema),
  fetchedAt: z.string().datetime().optional(),
  stale: z.boolean(),
  error: z.string().optional()
})

export const dashboardPayloadSchema = z.object({
  summary: z.object({
    totalSources: z.number().int().min(0),
    totalNodes: z.number().int().min(0),
    onlineNodes: z.number().int().min(0),
    warningNodes: z.number().int().min(0),
    offlineNodes: z.number().int().min(0),
    unknownNodes: z.number().int().min(0),
    lastRefresh: z.string().datetime().optional()
  }),
  groups: z.array(dashboardGroupSchema.extend({ sources: z.array(dashboardSourceSchema) }))
})
