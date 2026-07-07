import { nanoid } from "nanoid"
import { normalizedSnapshotSchema } from "@probe-hub/shared"
import type { AppDatabase } from "../db/client.js"
import { getDatabase } from "../db/client.js"
import { getAdapter } from "../adapters/registry.js"
import { decryptSourceSecrets, getSourceRow } from "./source-service.js"

export async function refreshSource(database: AppDatabase, sourceId: string) {
  const start = Date.now()
  const row = getSourceRow(database, sourceId)
  if (!row) throw new Error("Source not found")

  const adapter = getAdapter(row.adapter_type)
  const settings = adapter.settingsSchema.parse(JSON.parse(row.settings_json))
  const secrets = decryptSourceSecrets(database, row)
  const input = {
    sourceId: row.id,
    sourceName: row.name,
    baseUrl: row.base_url,
    settings,
    secrets
  }

  try {
    const fetched = await adapter.fetchSnapshot(input)
    const snapshot = normalizedSnapshotSchema.parse(await adapter.normalize({ ...input, raw: fetched.raw, fetchedAt: fetched.fetchedAt }))
    const fetchedAt = new Date(snapshot.fetchedAt).getTime()
    const expiresAt = fetchedAt + row.refresh_interval_seconds * 1000
    database.sqlite
      .prepare(`
        INSERT INTO snapshots (source_id, status, nodes_json, fetched_at, expires_at, error)
        VALUES (?, ?, ?, ?, ?, NULL)
        ON CONFLICT(source_id) DO UPDATE SET
          status = excluded.status,
          nodes_json = excluded.nodes_json,
          fetched_at = excluded.fetched_at,
          expires_at = excluded.expires_at,
          error = NULL
      `)
      .run(row.id, snapshot.status, JSON.stringify(snapshot.nodes), fetchedAt, expiresAt)
    recordSync(database, row.id, true, Date.now() - start, "Refreshed")
    return snapshot
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown sync error"
    database.sqlite
      .prepare(`
        INSERT INTO snapshots (source_id, status, nodes_json, fetched_at, expires_at, error)
        VALUES (?, 'unknown', '[]', ?, NULL, ?)
        ON CONFLICT(source_id) DO UPDATE SET error = excluded.error
      `)
      .run(row.id, Date.now(), message)
    recordSync(database, row.id, false, Date.now() - start, message)
    throw error
  }
}

function recordSync(database: AppDatabase, sourceId: string, ok: boolean, durationMs: number, message: string) {
  database.sqlite
    .prepare("INSERT INTO sync_runs (id, source_id, ok, duration_ms, message, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(nanoid(), sourceId, ok ? 1 : 0, durationMs, message, Date.now())
}

export async function refreshEnabledSources(database = getDatabase()) {
  const rows = database.sqlite.prepare("SELECT id FROM sources WHERE enabled = 1").all() as Array<{ id: string }>
  return Promise.allSettled(rows.map((row) => refreshSource(database, row.id)))
}

export function startSyncLoop(intervalMs: number, database = getDatabase()) {
  const timer = setInterval(() => {
    refreshEnabledSources(database).catch((error) => console.error("sync loop failed", error))
  }, intervalMs)
  timer.unref()
  return timer
}
