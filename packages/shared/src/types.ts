export type NormalizedNodeStatus = "online" | "warning" | "offline" | "unknown"
export type NormalizedSourceStatus = "online" | "degraded" | "offline" | "unknown"
export type MetricUnit = "percent" | "bytes" | "bytes_per_second" | "seconds" | "count" | "text"

export interface NormalizedMetric {
  value: number
  unit: MetricUnit
  label?: string
}

export interface NormalizedNode {
  id: string
  name: string
  status: NormalizedNodeStatus
  sourceId: string
  sourceName: string
  adapterType: string
  metrics: {
    cpuPercent?: number
    memoryPercent?: number
    diskPercent?: number
    networkInBytesPerSecond?: number
    networkOutBytesPerSecond?: number
    uptimeSeconds?: number
    loadAverage?: number[]
    extra?: Record<string, NormalizedMetric>
  }
  labels: string[]
  originalUrl?: string
  updatedAt?: string
  error?: string
}

export interface NormalizedSnapshot {
  sourceId: string
  sourceName: string
  adapterType: string
  status: NormalizedSourceStatus
  nodes: NormalizedNode[]
  fetchedAt: string
  expiresAt?: string
  error?: string
}

export interface DashboardGroup {
  id: string
  name: string
  description?: string
  sortOrder: number
}

export interface DashboardSource {
  id: string
  name: string
  adapterType: string
  groupId: string
  status: NormalizedSourceStatus
  nodes: NormalizedNode[]
  fetchedAt?: string
  stale: boolean
  error?: string
}

export interface DashboardPayload {
  summary: {
    totalSources: number
    totalNodes: number
    onlineNodes: number
    warningNodes: number
    offlineNodes: number
    unknownNodes: number
    lastRefresh?: string
  }
  groups: Array<DashboardGroup & { sources: DashboardSource[] }>
}
