import { nanoid } from "nanoid"
import type { DashboardGroup } from "@probe-hub/shared"
import type { AppDatabase } from "../db/client.js"
import type { GroupRow } from "../db/schema.js"

function rowToGroup(row: GroupRow): DashboardGroup {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    sortOrder: row.sort_order
  }
}

export async function listGroups(database: AppDatabase) {
  const rows = database.sqlite.prepare("SELECT * FROM source_groups ORDER BY sort_order ASC, name ASC").all() as GroupRow[]
  return rows.map(rowToGroup)
}

export async function createGroup(database: AppDatabase, input: { name: string; description?: string; sortOrder?: number }) {
  const now = Date.now()
  const id = nanoid()
  database.sqlite
    .prepare("INSERT INTO source_groups (id, name, description, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, input.name, input.description ?? null, input.sortOrder ?? 0, now, now)
  return rowToGroup(database.sqlite.prepare("SELECT * FROM source_groups WHERE id = ?").get(id) as GroupRow)
}

export async function updateGroup(database: AppDatabase, id: string, input: { name?: string; description?: string; sortOrder?: number }) {
  const existing = database.sqlite.prepare("SELECT * FROM source_groups WHERE id = ?").get(id) as GroupRow | undefined
  if (!existing) throw new Error("Group not found")
  const now = Date.now()
  database.sqlite
    .prepare("UPDATE source_groups SET name = ?, description = ?, sort_order = ?, updated_at = ? WHERE id = ?")
    .run(input.name ?? existing.name, input.description ?? existing.description, input.sortOrder ?? existing.sort_order, now, id)
  return rowToGroup(database.sqlite.prepare("SELECT * FROM source_groups WHERE id = ?").get(id) as GroupRow)
}

export async function deleteGroup(database: AppDatabase, id: string) {
  if (id === "default") throw new Error("Default group cannot be deleted")
  database.sqlite.prepare("UPDATE sources SET group_id = 'default' WHERE group_id = ?").run(id)
  database.sqlite.prepare("DELETE FROM source_groups WHERE id = ?").run(id)
}
