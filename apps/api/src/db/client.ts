import Database from "better-sqlite3"
import { mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { createSecretBox } from "../services/crypto.js"

export interface AppDatabaseOptions {
  databaseUrl?: string
  appSecret?: string
}

export interface AppDatabase {
  sqlite: Database.Database
  secretBox: ReturnType<typeof createSecretBox>
}

function resolveSqlitePath(databaseUrl: string) {
  if (databaseUrl === ":memory:") return databaseUrl
  if (databaseUrl.startsWith("file:")) return resolve(databaseUrl.slice("file:".length))
  return resolve(databaseUrl)
}

export function createAppDatabase(options: AppDatabaseOptions = {}): AppDatabase {
  const databaseUrl = options.databaseUrl ?? process.env.DATABASE_URL ?? "file:./data/probe-hub.sqlite"
  const databasePath = resolveSqlitePath(databaseUrl)
  if (databasePath !== ":memory:") {
    mkdirSync(dirname(databasePath), { recursive: true })
  }

  const sqlite = new Database(databasePath)
  sqlite.pragma("journal_mode = WAL")
  sqlite.pragma("foreign_keys = ON")
  migrate(sqlite)

  return {
    sqlite,
    secretBox: createSecretBox(options.appSecret ?? process.env.APP_SECRET ?? "development-secret-change-me")
  }
}

let singleton: AppDatabase | undefined

export function getDatabase() {
  singleton ??= createAppDatabase()
  return singleton
}

export function migrate(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS source_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      adapter_type TEXT NOT NULL,
      base_url TEXT NOT NULL,
      group_id TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      refresh_interval_seconds INTEGER NOT NULL DEFAULT 60,
      auth_mode TEXT NOT NULL DEFAULT 'none',
      settings_json TEXT NOT NULL,
      encrypted_secrets TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY(group_id) REFERENCES source_groups(id)
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      source_id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      nodes_json TEXT NOT NULL,
      fetched_at INTEGER NOT NULL,
      expires_at INTEGER,
      error TEXT,
      FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sync_runs (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL,
      ok INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      message TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(source_id) REFERENCES sources(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sources_group_id ON sources(group_id);
    CREATE INDEX IF NOT EXISTS idx_sync_runs_source_id ON sync_runs(source_id);
  `)

  const now = Date.now()
  sqlite
    .prepare(`
      INSERT OR IGNORE INTO source_groups (id, name, description, sort_order, created_at, updated_at)
      VALUES ('default', 'Default', NULL, 0, ?, ?)
    `)
    .run(now, now)
}
