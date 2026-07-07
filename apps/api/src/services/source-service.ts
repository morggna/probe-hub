import { nanoid } from "nanoid"
import type { AppDatabase } from "../db/client.js"
import type { SourceRow } from "../db/schema.js"

export interface CreateSourceInput {
  name: string
  adapterType: string
  baseUrl: string
  groupId?: string
  enabled?: boolean
  refreshIntervalSeconds?: number
  authMode?: string
  settings: unknown
  secrets?: Record<string, string>
}

export interface UpdateSourceInput extends Partial<CreateSourceInput> {}

export interface SourceView {
  id: string
  name: string
  adapterType: string
  baseUrl: string
  groupId: string
  enabled: boolean
  refreshIntervalSeconds: number
  authMode: string
  settings: unknown
  hasSecrets: boolean
  createdAt: string
  updatedAt: string
}

function toIso(value: number) {
  return new Date(value).toISOString()
}

function rowToView(row: SourceRow): SourceView {
  return {
    id: row.id,
    name: row.name,
    adapterType: row.adapter_type,
    baseUrl: row.base_url,
    groupId: row.group_id,
    enabled: row.enabled === 1,
    refreshIntervalSeconds: row.refresh_interval_seconds,
    authMode: row.auth_mode,
    settings: JSON.parse(row.settings_json),
    hasSecrets: Boolean(row.encrypted_secrets),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  }
}

export async function listSources(database: AppDatabase): Promise<SourceView[]> {
  const rows = database.sqlite
    .prepare("SELECT * FROM sources ORDER BY created_at DESC")
    .all() as SourceRow[]
  return rows.map(rowToView)
}

export async function getSource(database: AppDatabase, id: string): Promise<SourceView | undefined> {
  const row = database.sqlite.prepare("SELECT * FROM sources WHERE id = ?").get(id) as SourceRow | undefined
  return row ? rowToView(row) : undefined
}

export function getSourceRow(database: AppDatabase, id: string) {
  return database.sqlite.prepare("SELECT * FROM sources WHERE id = ?").get(id) as SourceRow | undefined
}

export async function createSource(database: AppDatabase, input: CreateSourceInput): Promise<SourceView> {
  const now = Date.now()
  const id = nanoid()
  const encryptedSecrets = input.secrets && Object.keys(input.secrets).length > 0
    ? database.secretBox.encrypt(input.secrets)
    : null

  database.sqlite
    .prepare(`
      INSERT INTO sources (
        id, name, adapter_type, base_url, group_id, enabled, refresh_interval_seconds,
        auth_mode, settings_json, encrypted_secrets, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      input.name,
      input.adapterType,
      input.baseUrl,
      input.groupId ?? "default",
      input.enabled === false ? 0 : 1,
      input.refreshIntervalSeconds ?? 60,
      input.authMode ?? "none",
      JSON.stringify(input.settings),
      encryptedSecrets,
      now,
      now
    )

  const created = await getSource(database, id)
  if (!created) throw new Error("Failed to create source")
  return created
}

export async function updateSource(database: AppDatabase, id: string, input: UpdateSourceInput): Promise<SourceView> {
  const existing = getSourceRow(database, id)
  if (!existing) throw new Error("Source not found")

  const now = Date.now()
  const encryptedSecrets = input.secrets && Object.keys(input.secrets).length > 0
    ? database.secretBox.encrypt(input.secrets)
    : existing.encrypted_secrets

  database.sqlite
    .prepare(`
      UPDATE sources SET
        name = ?,
        adapter_type = ?,
        base_url = ?,
        group_id = ?,
        enabled = ?,
        refresh_interval_seconds = ?,
        auth_mode = ?,
        settings_json = ?,
        encrypted_secrets = ?,
        updated_at = ?
      WHERE id = ?
    `)
    .run(
      input.name ?? existing.name,
      input.adapterType ?? existing.adapter_type,
      input.baseUrl ?? existing.base_url,
      input.groupId ?? existing.group_id,
      input.enabled === undefined ? existing.enabled : input.enabled ? 1 : 0,
      input.refreshIntervalSeconds ?? existing.refresh_interval_seconds,
      input.authMode ?? existing.auth_mode,
      JSON.stringify(input.settings ?? JSON.parse(existing.settings_json)),
      encryptedSecrets,
      now,
      id
    )

  const updated = await getSource(database, id)
  if (!updated) throw new Error("Failed to update source")
  return updated
}

export async function deleteSource(database: AppDatabase, id: string) {
  database.sqlite.prepare("DELETE FROM sources WHERE id = ?").run(id)
}

export function decryptSourceSecrets(database: AppDatabase, row: SourceRow): Record<string, string> {
  return row.encrypted_secrets ? database.secretBox.decrypt(row.encrypted_secrets) : {}
}
