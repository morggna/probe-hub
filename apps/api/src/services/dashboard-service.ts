import type { DashboardGroup, DashboardSource, NormalizedNode, NormalizedSourceStatus } from "@probe-hub/shared"
import type { AppDatabase } from "../db/client.js"
import type { GroupRow, SnapshotRow, SourceRow } from "../db/schema.js"

let memoryGroups: DashboardGroup[] = [
  {
    id: "default",
    name: "Default",
    sortOrder: 0
  }
]

let memorySources: DashboardSource[] = []

export async function listDashboardGroups() {
  return memoryGroups
}

export async function listDashboardSources() {
  return memorySources
}

export function setDashboardMemoryStateForTests(groups: DashboardGroup[], sources: DashboardSource[]) {
  memoryGroups = groups
  memorySources = sources
}

export function listDashboardGroupsFromDatabase(database: AppDatabase): DashboardGroup[] {
  const rows = database.sqlite.prepare("SELECT * FROM source_groups ORDER BY sort_order ASC, name ASC").all() as GroupRow[]
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    sortOrder: row.sort_order
  }))
}

export function listDashboardSourcesFromDatabase(database: AppDatabase): DashboardSource[] {
  const sources = database.sqlite.prepare("SELECT * FROM sources WHERE enabled = 1 ORDER BY created_at DESC").all() as SourceRow[]
  const snapshotBySource = new Map(
    (database.sqlite.prepare("SELECT * FROM snapshots").all() as SnapshotRow[]).map((snapshot) => [snapshot.source_id, snapshot])
  )

  return sources.map((source) => {
    const snapshot = snapshotBySource.get(source.id)
    const fetchedAt = snapshot ? new Date(snapshot.fetched_at).toISOString() : undefined
    const stale = snapshot ? Date.now() - snapshot.fetched_at > source.refresh_interval_seconds * 2000 : true
    return {
      id: source.id,
      name: source.name,
      adapterType: source.adapter_type,
      groupId: source.group_id,
      status: (snapshot?.status ?? "unknown") as NormalizedSourceStatus,
      nodes: snapshot ? JSON.parse(snapshot.nodes_json) as NormalizedNode[] : [],
      fetchedAt,
      stale,
      error: snapshot?.error ?? undefined
    }
  })
}
