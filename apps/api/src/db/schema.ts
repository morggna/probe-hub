export interface SourceRow {
  id: string
  name: string
  adapter_type: string
  base_url: string
  group_id: string
  enabled: number
  refresh_interval_seconds: number
  auth_mode: string
  settings_json: string
  encrypted_secrets: string | null
  created_at: number
  updated_at: number
}

export interface GroupRow {
  id: string
  name: string
  description: string | null
  sort_order: number
  created_at: number
  updated_at: number
}

export interface SnapshotRow {
  source_id: string
  status: string
  nodes_json: string
  fetched_at: number
  expires_at: number | null
  error: string | null
}
