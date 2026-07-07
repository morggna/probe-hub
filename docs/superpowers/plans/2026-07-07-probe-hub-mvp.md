# Probe Hub MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first usable Probe Hub release with admin-managed sources, Beszel/DStatus/Generic JSON adapters, a grouped dashboard, Docker deployment, and reverse-proxy support.

**Architecture:** A TypeScript monorepo with a Hono API, React/Vite web app, SQLite persistence through Drizzle, shared Zod schemas, and adapter modules that normalize external probe data into one dashboard shape. The backend owns all remote credentials and polling; the frontend only reads Probe Hub APIs.

**Tech Stack:** Node.js 26, npm workspaces, TypeScript, Hono, React, Vite, Tailwind CSS, lucide-react, Drizzle ORM, SQLite, Zod, Vitest, Docker.

---

## File Structure

- Create `package.json`: root npm workspace scripts.
- Create `tsconfig.base.json`: shared TypeScript options.
- Create `.gitignore`: ignore dependencies, build output, SQLite data, env files.
- Create `.env.example`: documented runtime variables.
- Create `packages/shared/src/types.ts`: normalized dashboard and adapter-facing shared types.
- Create `packages/shared/src/schemas.ts`: Zod schemas for normalized data, sources, groups, and dashboard payloads.
- Create `packages/shared/src/index.ts`: shared package exports.
- Create `apps/api/src/adapters/contract.ts`: adapter interface and adapter input/output types.
- Create `apps/api/src/adapters/registry.ts`: adapter registry.
- Create `apps/api/src/adapters/beszel.ts`: Beszel adapter.
- Create `apps/api/src/adapters/dstatus.ts`: DStatus adapter.
- Create `apps/api/src/adapters/generic-json.ts`: Generic JSON adapter.
- Create `apps/api/src/db/schema.ts`: Drizzle SQLite schema.
- Create `apps/api/src/db/client.ts`: database connection and migration bootstrap.
- Create `apps/api/src/services/crypto.ts`: credential encryption.
- Create `apps/api/src/services/auth.ts`: password hashing and session helpers.
- Create `apps/api/src/services/source-service.ts`: source CRUD and credential masking.
- Create `apps/api/src/services/sync-service.ts`: source polling and snapshot cache updates.
- Create `apps/api/src/routes/auth.ts`: login/logout/me routes.
- Create `apps/api/src/routes/sources.ts`: source CRUD/test/discover/refresh routes.
- Create `apps/api/src/routes/groups.ts`: group CRUD routes.
- Create `apps/api/src/routes/dashboard.ts`: aggregated dashboard route.
- Create `apps/api/src/routes/adapters.ts`: adapter metadata route.
- Create `apps/api/src/index.ts`: Hono app setup.
- Create `apps/api/test/*.test.ts`: adapter, crypto, source, and dashboard tests.
- Create `apps/web/src/main.tsx`: React entrypoint.
- Create `apps/web/src/App.tsx`: route shell.
- Create `apps/web/src/lib/api.ts`: API client.
- Create `apps/web/src/pages/DashboardPage.tsx`: grouped status dashboard.
- Create `apps/web/src/pages/LoginPage.tsx`: admin login.
- Create `apps/web/src/pages/SourcesPage.tsx`: source list and actions.
- Create `apps/web/src/pages/SourceEditorPage.tsx`: add/edit source form.
- Create `apps/web/src/components/*.tsx`: reusable status cards, metric bars, layout, and forms.
- Create `apps/web/src/styles.css`: Tailwind and app styles.
- Create `Dockerfile`: production image.
- Create `docker-compose.yml`: one-command deployment.
- Create `docs/deployment/reverse-proxy.md`: Caddy, Nginx, and Traefik examples.
- Create `docs/adapters/generic-json.md`: Generic JSON mapping guide.
- Create `README.md`: project overview and quick start.

## Task 1: Workspace Baseline

**Files:**
- Create: `package.json`
- Create: `tsconfig.base.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `packages/shared/package.json`
- Create: `packages/shared/src/index.ts`
- Create: `apps/api/package.json`
- Create: `apps/web/package.json`

- [ ] **Step 1: Write root workspace files**

Create `package.json`:

```json
{
  "name": "probe-hub",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "dev": "npm run dev -w @probe-hub/api & npm run dev -w @probe-hub/web",
    "build": "npm run build -w @probe-hub/shared && npm run build -w @probe-hub/api && npm run build -w @probe-hub/web",
    "test": "npm run test -w @probe-hub/shared && npm run test -w @probe-hub/api",
    "typecheck": "npm run typecheck -w @probe-hub/shared && npm run typecheck -w @probe-hub/api && npm run typecheck -w @probe-hub/web"
  },
  "devDependencies": {
    "@types/node": "^24.0.0",
    "typescript": "^5.9.0"
  }
}
```

Create `tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "noUncheckedIndexedAccess": true
  }
}
```

Create `.gitignore`:

```gitignore
node_modules
dist
.env
.env.local
data
*.sqlite
*.sqlite-shm
*.sqlite-wal
.DS_Store
coverage
```

Create `.env.example`:

```bash
APP_URL=http://localhost:4173
APP_SECRET=change-me-to-a-long-random-secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me-on-first-login
DATABASE_URL=file:./data/probe-hub.sqlite
API_PORT=8787
WEB_PORT=4173
TRUST_PROXY=false
```

- [ ] **Step 2: Write package manifests**

Create `packages/shared/package.json`:

```json
{
  "name": "@probe-hub/shared",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "zod": "^4.0.0"
  },
  "devDependencies": {
    "vitest": "^3.0.0"
  }
}
```

Create `apps/api/package.json`:

```json
{
  "name": "@probe-hub/api",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/index.js",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@hono/node-server": "^1.15.0",
    "@probe-hub/shared": "file:../../packages/shared",
    "better-sqlite3": "^12.0.0",
    "drizzle-orm": "^0.45.0",
    "hono": "^4.8.0",
    "nanoid": "^5.1.0",
    "zod": "^4.0.0"
  },
  "devDependencies": {
    "@types/better-sqlite3": "^7.6.0",
    "tsx": "^4.20.0",
    "vitest": "^3.0.0"
  }
}
```

Create `apps/web/package.json`:

```json
{
  "name": "@probe-hub/web",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "vite build",
    "preview": "vite preview --host 0.0.0.0",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@probe-hub/shared": "file:../../packages/shared",
    "@vitejs/plugin-react": "^5.0.0",
    "lucide-react": "^0.475.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "vite": "^6.0.0",
    "zod": "^4.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "tailwindcss": "^4.0.0"
  }
}
```

- [ ] **Step 3: Install dependencies**

Run:

```bash
npm install
```

Expected: `package-lock.json` is created and npm exits with code 0.

- [ ] **Step 4: Commit workspace baseline**

Run:

```bash
git add .
git commit -m "chore: scaffold workspace"
```

Expected: commit succeeds with the workspace files.

## Task 2: Shared Schemas And Adapter Contract

**Files:**
- Create: `packages/shared/tsconfig.json`
- Create: `packages/shared/src/types.ts`
- Create: `packages/shared/src/schemas.ts`
- Modify: `packages/shared/src/index.ts`
- Create: `apps/api/tsconfig.json`
- Create: `apps/api/src/adapters/contract.ts`
- Create: `apps/api/src/adapters/registry.ts`
- Test: `packages/shared/src/schemas.test.ts`

- [ ] **Step 1: Write failing shared schema tests**

Create `packages/shared/src/schemas.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { normalizedNodeSchema, normalizedSnapshotSchema } from "./schemas"

describe("normalized schemas", () => {
  it("accepts a valid normalized node", () => {
    expect(() =>
      normalizedNodeSchema.parse({
        id: "node-1",
        name: "Tokyo VPS",
        status: "online",
        sourceId: "source-1",
        sourceName: "Beszel Asia",
        adapterType: "beszel",
        metrics: {
          cpuPercent: 12,
          memoryPercent: 45,
          diskPercent: 67,
          networkInBytesPerSecond: 1024,
          networkOutBytesPerSecond: 2048
        },
        labels: ["linux"],
        originalUrl: "https://example.com/system/node-1",
        updatedAt: "2026-07-07T01:00:00.000Z"
      })
    ).not.toThrow()
  })

  it("rejects an invalid node status", () => {
    expect(() =>
      normalizedSnapshotSchema.parse({
        sourceId: "source-1",
        sourceName: "Bad Source",
        adapterType: "bad",
        status: "online",
        nodes: [
          {
            id: "node-1",
            name: "Broken",
            status: "sleeping",
            sourceId: "source-1",
            sourceName: "Bad Source",
            adapterType: "bad",
            metrics: {},
            labels: []
          }
        ],
        fetchedAt: "2026-07-07T01:00:00.000Z"
      })
    ).toThrow()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
npm run test -w @probe-hub/shared
```

Expected: FAIL because `schemas.ts` does not exist.

- [ ] **Step 3: Implement shared types and schemas**

Create `packages/shared/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist",
    "declaration": true
  },
  "include": ["src"]
}
```

Create `packages/shared/src/types.ts`:

```ts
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
```

Create `packages/shared/src/schemas.ts`:

```ts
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
  groups: z.array(
    dashboardGroupSchema.extend({
      sources: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          adapterType: z.string(),
          groupId: z.string(),
          status: normalizedSourceStatusSchema,
          nodes: z.array(normalizedNodeSchema),
          fetchedAt: z.string().datetime().optional(),
          stale: z.boolean(),
          error: z.string().optional()
        })
      )
    })
  )
})
```

Modify `packages/shared/src/index.ts`:

```ts
export * from "./types"
export * from "./schemas"
```

- [ ] **Step 4: Add API adapter contract**

Create `apps/api/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src", "test"]
}
```

Create `apps/api/src/adapters/contract.ts`:

```ts
import type { NormalizedSnapshot } from "@probe-hub/shared"
import type { z } from "zod"

export interface AdapterInput<TSettings> {
  sourceId: string
  sourceName: string
  baseUrl: string
  settings: TSettings
  secrets: Record<string, string>
  signal?: AbortSignal
}

export interface AdapterTarget {
  id: string
  name: string
  description?: string
}

export interface AdapterTestResult {
  ok: boolean
  message: string
  details?: Record<string, unknown>
}

export interface AdapterFetchResult {
  raw: unknown
  fetchedAt: string
}

export interface AdapterNormalizeInput<TSettings> extends AdapterInput<TSettings> {
  raw: unknown
  fetchedAt: string
}

export interface ProbeAdapter<TSettings = unknown> {
  type: string
  displayName: string
  schemaVersion: number
  settingsSchema: z.ZodType<TSettings>
  testConnection(input: AdapterInput<TSettings>): Promise<AdapterTestResult>
  discoverTargets(input: AdapterInput<TSettings>): Promise<AdapterTarget[]>
  fetchSnapshot(input: AdapterInput<TSettings>): Promise<AdapterFetchResult>
  normalize(input: AdapterNormalizeInput<TSettings>): Promise<NormalizedSnapshot>
}
```

Create `apps/api/src/adapters/registry.ts`:

```ts
import type { ProbeAdapter } from "./contract"

const adapters = new Map<string, ProbeAdapter>()

export function registerAdapter(adapter: ProbeAdapter) {
  adapters.set(adapter.type, adapter)
}

export function getAdapter(type: string) {
  const adapter = adapters.get(type)
  if (!adapter) {
    throw new Error(`Unknown adapter type: ${type}`)
  }
  return adapter
}

export function listAdapters() {
  return Array.from(adapters.values()).map((adapter) => ({
    type: adapter.type,
    displayName: adapter.displayName,
    schemaVersion: adapter.schemaVersion
  }))
}
```

- [ ] **Step 5: Run shared tests and typecheck**

Run:

```bash
npm run test -w @probe-hub/shared
npm run typecheck -w @probe-hub/shared
```

Expected: PASS for both commands.

- [ ] **Step 6: Commit shared contract**

Run:

```bash
git add packages/shared apps/api
git commit -m "feat: add shared schemas and adapter contract"
```

Expected: commit succeeds.

## Task 3: Built-In Adapter Normalization

**Files:**
- Create: `apps/api/src/adapters/beszel.ts`
- Create: `apps/api/src/adapters/dstatus.ts`
- Create: `apps/api/src/adapters/generic-json.ts`
- Test: `apps/api/test/beszel-adapter.test.ts`
- Test: `apps/api/test/dstatus-adapter.test.ts`
- Test: `apps/api/test/generic-json-adapter.test.ts`

- [ ] **Step 1: Write failing Beszel adapter test**

Create `apps/api/test/beszel-adapter.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { beszelAdapter } from "../src/adapters/beszel"

describe("beszelAdapter.normalize", () => {
  it("normalizes systems collection records", async () => {
    const snapshot = await beszelAdapter.normalize({
      sourceId: "src-beszel",
      sourceName: "Beszel Home",
      baseUrl: "https://beszel.example.com",
      settings: { email: "readonly@example.com", collection: "systems", includePaused: false },
      secrets: { password: "secret" },
      fetchedAt: "2026-07-07T01:00:00.000Z",
      raw: {
        items: [
          {
            id: "sys1",
            name: "Mini PC",
            status: "up",
            updated: "2026-07-07 01:00:00.000Z",
            info: {
              cpu: 12,
              mp: 43,
              dp: 61,
              b: 2.5,
              u: 3600,
              v: "0.18.7"
            }
          }
        ]
      }
    })

    expect(snapshot.status).toBe("online")
    expect(snapshot.nodes[0]?.name).toBe("Mini PC")
    expect(snapshot.nodes[0]?.metrics.cpuPercent).toBe(12)
    expect(snapshot.nodes[0]?.metrics.memoryPercent).toBe(43)
    expect(snapshot.nodes[0]?.metrics.diskPercent).toBe(61)
    expect(snapshot.nodes[0]?.labels).toContain("agent 0.18.7")
  })
})
```

- [ ] **Step 2: Write failing DStatus adapter test**

Create `apps/api/test/dstatus-adapter.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { dstatusAdapter } from "../src/adapters/dstatus"

describe("dstatusAdapter.normalize", () => {
  it("normalizes DStatus server payloads", async () => {
    const snapshot = await dstatusAdapter.normalize({
      sourceId: "src-dstatus",
      sourceName: "DStatus",
      baseUrl: "https://dstatus.example.com",
      settings: {
        serverIds: ["server123"],
        pathTemplate: "/stats/{serverId}/data"
      },
      secrets: {},
      fetchedAt: "2026-07-07T01:00:00.000Z",
      raw: [
        {
          sid: "server123",
          stat: {
            cpu: { multi: 0.12, single: [0.08, 0.15] },
            mem: { mem: 0.45, swap: 0.02 },
            disk: { used: 128849018880, total: 512110190590 },
            net: {
              delta: { in: 51200, out: 24576 },
              total: { in: 1073741824, out: 536870912 }
            }
          }
        }
      ]
    })

    expect(snapshot.nodes[0]?.id).toBe("server123")
    expect(snapshot.nodes[0]?.metrics.cpuPercent).toBe(12)
    expect(snapshot.nodes[0]?.metrics.memoryPercent).toBe(45)
    expect(Math.round(snapshot.nodes[0]?.metrics.diskPercent ?? 0)).toBe(25)
    expect(snapshot.nodes[0]?.metrics.networkInBytesPerSecond).toBe(51200)
  })
})
```

- [ ] **Step 3: Write failing Generic JSON adapter test**

Create `apps/api/test/generic-json-adapter.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { genericJsonAdapter } from "../src/adapters/generic-json"

describe("genericJsonAdapter.normalize", () => {
  it("maps configured JSON paths into normalized nodes", async () => {
    const snapshot = await genericJsonAdapter.normalize({
      sourceId: "src-json",
      sourceName: "Custom API",
      baseUrl: "https://api.example.com",
      settings: {
        endpointPath: "/nodes",
        method: "GET",
        rootPath: "$.nodes",
        fieldMap: {
          id: "$.id",
          name: "$.displayName",
          status: "$.state",
          cpuPercent: "$.metrics.cpu",
          memoryPercent: "$.metrics.mem",
          diskPercent: "$.metrics.disk",
          updatedAt: "$.updatedAt"
        },
        statusRules: {
          online: ["up", "online"],
          warning: ["degraded"],
          offline: ["down", "offline"]
        }
      },
      secrets: {},
      fetchedAt: "2026-07-07T01:00:00.000Z",
      raw: {
        nodes: [
          {
            id: "vps-1",
            displayName: "VPS 1",
            state: "up",
            metrics: { cpu: 9, mem: 40, disk: 55 },
            updatedAt: "2026-07-07T01:00:00.000Z"
          }
        ]
      }
    })

    expect(snapshot.nodes[0]?.name).toBe("VPS 1")
    expect(snapshot.nodes[0]?.status).toBe("online")
    expect(snapshot.nodes[0]?.metrics.diskPercent).toBe(55)
  })
})
```

- [ ] **Step 4: Run tests to verify they fail**

Run:

```bash
npm run test -w @probe-hub/api
```

Expected: FAIL because adapter files do not exist.

- [ ] **Step 5: Implement adapter normalizers**

Create `apps/api/src/adapters/beszel.ts`:

```ts
import { normalizedSnapshotSchema } from "@probe-hub/shared"
import { z } from "zod"
import type { ProbeAdapter } from "./contract"

export const beszelSettingsSchema = z.object({
  email: z.string().email(),
  collection: z.string().default("systems"),
  includePaused: z.boolean().default(false)
})

type BeszelSettings = z.infer<typeof beszelSettingsSchema>

function toIso(value: unknown) {
  if (typeof value !== "string") return undefined
  const normalized = value.includes("T") ? value : value.replace(" ", "T")
  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export const beszelAdapter: ProbeAdapter<BeszelSettings> = {
  type: "beszel",
  displayName: "Beszel",
  schemaVersion: 1,
  settingsSchema: beszelSettingsSchema,
  async testConnection(input) {
    const result = await this.fetchSnapshot(input)
    const raw = result.raw as { items?: unknown[] }
    return { ok: Array.isArray(raw.items), message: Array.isArray(raw.items) ? "Connected" : "Unexpected Beszel response" }
  },
  async discoverTargets(input) {
    const result = await this.fetchSnapshot(input)
    const raw = result.raw as { items?: Array<{ id?: string; name?: string }> }
    return (raw.items ?? []).map((item) => ({ id: String(item.id), name: String(item.name ?? item.id) }))
  },
  async fetchSnapshot(input) {
    const login = await fetch(new URL("/api/collections/users/auth-with-password", input.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identity: input.settings.email, password: input.secrets.password }),
      signal: input.signal
    })
    if (!login.ok) throw new Error(`Beszel login failed with HTTP ${login.status}`)
    const loginJson = (await login.json()) as { token?: string }
    const list = await fetch(new URL(`/api/collections/${input.settings.collection}/records?page=1&perPage=200`, input.baseUrl), {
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
      const nodeStatus = item.status === "up" ? "online" : item.status === "down" ? "offline" : "unknown"
      return {
        id: String(item.id),
        name: String(item.name ?? item.id),
        status: nodeStatus,
        sourceId: input.sourceId,
        sourceName: input.sourceName,
        adapterType: "beszel",
        metrics: {
          cpuPercent: typeof info.cpu === "number" ? info.cpu : undefined,
          memoryPercent: typeof info.mp === "number" ? info.mp : undefined,
          diskPercent: typeof info.dp === "number" ? info.dp : undefined,
          uptimeSeconds: typeof info.u === "number" ? info.u : undefined
        },
        labels: [info.v ? `agent ${info.v}` : ""].filter(Boolean),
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
```

Create `apps/api/src/adapters/dstatus.ts` and `apps/api/src/adapters/generic-json.ts` using the test field names exactly. DStatus converts ratios such as `0.12` to percentages by multiplying by 100. Generic JSON implements a small JSON path reader supporting `$.a.b` paths and arrays from `rootPath`.

- [ ] **Step 6: Run adapter tests**

Run:

```bash
npm run test -w @probe-hub/api
```

Expected: PASS for all adapter tests.

- [ ] **Step 7: Commit adapters**

Run:

```bash
git add apps/api/src/adapters apps/api/test
git commit -m "feat: add built-in probe adapters"
```

Expected: commit succeeds.

## Task 4: Persistence, Secrets, And Source Services

**Files:**
- Create: `apps/api/src/db/schema.ts`
- Create: `apps/api/src/db/client.ts`
- Create: `apps/api/src/services/crypto.ts`
- Create: `apps/api/src/services/source-service.ts`
- Test: `apps/api/test/crypto.test.ts`
- Test: `apps/api/test/source-service.test.ts`

- [ ] **Step 1: Write failing crypto test**

Create `apps/api/test/crypto.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { createSecretBox } from "../src/services/crypto"

describe("createSecretBox", () => {
  it("encrypts and decrypts source secrets", () => {
    const box = createSecretBox("a-very-long-test-secret-for-probe-hub")
    const encrypted = box.encrypt({ password: "beszel-pass" })
    expect(encrypted).not.toContain("beszel-pass")
    expect(box.decrypt(encrypted)).toEqual({ password: "beszel-pass" })
  })
})
```

- [ ] **Step 2: Implement crypto service**

Create `apps/api/src/services/crypto.ts`:

```ts
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

function keyFromSecret(secret: string) {
  return createHash("sha256").update(secret).digest()
}

export function createSecretBox(appSecret: string) {
  const key = keyFromSecret(appSecret)
  return {
    encrypt(value: unknown) {
      const iv = randomBytes(12)
      const cipher = createCipheriv("aes-256-gcm", key, iv)
      const plaintext = Buffer.from(JSON.stringify(value))
      const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
      const tag = cipher.getAuthTag()
      return Buffer.concat([iv, tag, encrypted]).toString("base64url")
    },
    decrypt(payload: string) {
      const buffer = Buffer.from(payload, "base64url")
      const iv = buffer.subarray(0, 12)
      const tag = buffer.subarray(12, 28)
      const encrypted = buffer.subarray(28)
      const decipher = createDecipheriv("aes-256-gcm", key, iv)
      decipher.setAuthTag(tag)
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
      return JSON.parse(decrypted.toString("utf8")) as Record<string, string>
    }
  }
}
```

- [ ] **Step 3: Add database schema**

Create `apps/api/src/db/schema.ts` with `sourceGroups`, `sources`, `snapshots`, `syncRuns`, and `sessions` tables. Use text UUID primary keys, JSON text columns for settings and encrypted secrets, integer timestamps in milliseconds, and indexes on `sources.groupId`, `snapshots.sourceId`, and `syncRuns.sourceId`.

- [ ] **Step 4: Add source service**

Create `apps/api/src/services/source-service.ts` with functions:

```ts
export async function listSources()
export async function getSource(id: string)
export async function createSource(input: CreateSourceInput)
export async function updateSource(id: string, input: UpdateSourceInput)
export async function deleteSource(id: string)
export function maskSource(source: SourceRecord)
export function decryptSourceSecrets(source: SourceRecord)
```

The `maskSource` return value must omit encrypted secret text and expose only `hasSecrets: true | false`.

- [ ] **Step 5: Run service tests**

Run:

```bash
npm run test -w @probe-hub/api
```

Expected: PASS for crypto and source service tests.

- [ ] **Step 6: Commit persistence services**

Run:

```bash
git add apps/api/src/db apps/api/src/services apps/api/test
git commit -m "feat: add persistence and secret services"
```

Expected: commit succeeds.

## Task 5: API Routes And Sync Flow

**Files:**
- Create: `apps/api/src/routes/auth.ts`
- Create: `apps/api/src/routes/sources.ts`
- Create: `apps/api/src/routes/groups.ts`
- Create: `apps/api/src/routes/dashboard.ts`
- Create: `apps/api/src/routes/adapters.ts`
- Create: `apps/api/src/services/sync-service.ts`
- Create: `apps/api/src/index.ts`
- Test: `apps/api/test/dashboard-route.test.ts`

- [ ] **Step 1: Write dashboard aggregation test**

Create `apps/api/test/dashboard-route.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { buildDashboardPayload } from "../src/routes/dashboard"

describe("buildDashboardPayload", () => {
  it("counts normalized nodes by status", () => {
    const payload = buildDashboardPayload({
      groups: [{ id: "group-1", name: "Home", sortOrder: 0 }],
      sources: [
        {
          id: "source-1",
          name: "Beszel Home",
          adapterType: "beszel",
          groupId: "group-1",
          status: "online",
          stale: false,
          nodes: [
            {
              id: "node-1",
              name: "Mini PC",
              status: "online",
              sourceId: "source-1",
              sourceName: "Beszel Home",
              adapterType: "beszel",
              metrics: {},
              labels: []
            },
            {
              id: "node-2",
              name: "NAS",
              status: "offline",
              sourceId: "source-1",
              sourceName: "Beszel Home",
              adapterType: "beszel",
              metrics: {},
              labels: []
            }
          ]
        }
      ]
    })

    expect(payload.summary.totalSources).toBe(1)
    expect(payload.summary.totalNodes).toBe(2)
    expect(payload.summary.onlineNodes).toBe(1)
    expect(payload.summary.offlineNodes).toBe(1)
  })
})
```

- [ ] **Step 2: Implement API route modules**

Create route files that expose the API paths listed in the design document. Each mutating route validates request JSON with Zod. Each source route uses the adapter registry for `test`, `discover`, and `refresh`.

- [ ] **Step 3: Implement sync service**

Create `apps/api/src/services/sync-service.ts` with:

```ts
export async function refreshSource(sourceId: string)
export async function refreshEnabledSources()
export function startSyncLoop(intervalMs: number)
```

`refreshSource` loads the source, decrypts secrets, validates settings with the adapter schema, fetches the raw snapshot, normalizes it, validates normalized output, stores the latest snapshot, and records a sync run.

- [ ] **Step 4: Implement app entrypoint**

Create `apps/api/src/index.ts`:

```ts
import { serve } from "@hono/node-server"
import { Hono } from "hono"
import { cors } from "hono/cors"
import { beszelAdapter } from "./adapters/beszel"
import { dstatusAdapter } from "./adapters/dstatus"
import { genericJsonAdapter } from "./adapters/generic-json"
import { registerAdapter } from "./adapters/registry"
import { authRoutes } from "./routes/auth"
import { sourceRoutes } from "./routes/sources"
import { groupRoutes } from "./routes/groups"
import { dashboardRoutes } from "./routes/dashboard"
import { adapterRoutes } from "./routes/adapters"

registerAdapter(beszelAdapter)
registerAdapter(dstatusAdapter)
registerAdapter(genericJsonAdapter)

export const app = new Hono()

app.use("*", cors({ origin: true, credentials: true }))
app.get("/healthz", (c) => c.json({ ok: true }))
app.route("/api/auth", authRoutes)
app.route("/api/sources", sourceRoutes)
app.route("/api/groups", groupRoutes)
app.route("/api/dashboard", dashboardRoutes)
app.route("/api/adapters", adapterRoutes)

if (process.env.NODE_ENV !== "test") {
  serve({ fetch: app.fetch, port: Number(process.env.API_PORT ?? 8787) })
}
```

- [ ] **Step 5: Run API tests**

Run:

```bash
npm run test -w @probe-hub/api
npm run typecheck -w @probe-hub/api
```

Expected: PASS for both commands.

- [ ] **Step 6: Commit API routes**

Run:

```bash
git add apps/api
git commit -m "feat: add probe hub api routes"
```

Expected: commit succeeds.

## Task 6: Web Dashboard And Admin UI

**Files:**
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/index.html`
- Create: `apps/web/src/main.tsx`
- Create: `apps/web/src/App.tsx`
- Create: `apps/web/src/lib/api.ts`
- Create: `apps/web/src/pages/DashboardPage.tsx`
- Create: `apps/web/src/pages/LoginPage.tsx`
- Create: `apps/web/src/pages/SourcesPage.tsx`
- Create: `apps/web/src/pages/SourceEditorPage.tsx`
- Create: `apps/web/src/components/AppShell.tsx`
- Create: `apps/web/src/components/MetricBar.tsx`
- Create: `apps/web/src/components/NodeCard.tsx`
- Create: `apps/web/src/styles.css`

- [ ] **Step 1: Create Vite/React baseline**

Create `apps/web/tsconfig.json`, `apps/web/index.html`, and `apps/web/src/main.tsx` so `npm run dev -w @probe-hub/web` starts a Vite app.

- [ ] **Step 2: Implement API client**

Create `apps/web/src/lib/api.ts`:

```ts
import { dashboardPayloadSchema } from "@probe-hub/shared"

const apiBase = import.meta.env.VITE_API_BASE ?? ""

async function request<T>(path: string, init?: RequestInit) {
  const res = await fetch(`${apiBase}${path}`, {
    credentials: "include",
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    ...init
  })
  if (!res.ok) throw new Error(await res.text())
  return (await res.json()) as T
}

export async function getDashboard() {
  return dashboardPayloadSchema.parse(await request("/api/dashboard"))
}

export async function login(email: string, password: string) {
  return request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) })
}

export async function listSources() {
  return request("/api/sources")
}
```

- [ ] **Step 3: Implement dashboard components**

Create `MetricBar`, `NodeCard`, and `DashboardPage` with stable card dimensions, compact typography, lucide icons, grouped sections, and visible stale/error states. Cards must not be nested inside other cards.

- [ ] **Step 4: Implement admin pages**

Create login and source management pages. Source editor changes visible fields by adapter type:

- Beszel: base URL, email, password, include paused.
- DStatus: base URL, server IDs, share token, custom headers.
- Generic JSON: endpoint path, method, headers, root path, field mapping, status rules.

- [ ] **Step 5: Run web typecheck and build**

Run:

```bash
npm run typecheck -w @probe-hub/web
npm run build -w @probe-hub/web
```

Expected: PASS for both commands.

- [ ] **Step 6: Commit web UI**

Run:

```bash
git add apps/web
git commit -m "feat: add dashboard and admin ui"
```

Expected: commit succeeds.

## Task 7: Docker, Reverse Proxy Docs, And README

**Files:**
- Create: `Dockerfile`
- Create: `docker-compose.yml`
- Create: `docs/deployment/reverse-proxy.md`
- Create: `docs/adapters/generic-json.md`
- Create: `README.md`

- [ ] **Step 1: Add production Dockerfile**

Create a multi-stage Dockerfile that installs dependencies, builds shared/api/web workspaces, copies API dist and web dist into a runtime image, exposes `8787`, and starts `node apps/api/dist/index.js`.

- [ ] **Step 2: Add Docker Compose**

Create `docker-compose.yml`:

```yaml
services:
  probe-hub:
    build: .
    container_name: probe-hub
    restart: unless-stopped
    ports:
      - "8787:8787"
    environment:
      APP_URL: ${APP_URL:-http://localhost:8787}
      APP_SECRET: ${APP_SECRET:-change-me-to-a-long-random-secret}
      ADMIN_EMAIL: ${ADMIN_EMAIL:-admin@example.com}
      ADMIN_PASSWORD: ${ADMIN_PASSWORD:-change-me-on-first-login}
      DATABASE_URL: file:/app/data/probe-hub.sqlite
      API_PORT: 8787
      TRUST_PROXY: ${TRUST_PROXY:-false}
    volumes:
      - ./data:/app/data
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:8787/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 30s
      timeout: 5s
      retries: 3
```

- [ ] **Step 3: Document reverse proxy support**

Create `docs/deployment/reverse-proxy.md` with:

- One Caddy example using `reverse_proxy 127.0.0.1:8787`.
- One Nginx example forwarding `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto`.
- One Traefik label example.
- A note that TLS termination is owned by the user's proxy.
- A note to set `APP_URL=https://your-domain.example` and `TRUST_PROXY=true`.

- [ ] **Step 4: Document Generic JSON mapping**

Create `docs/adapters/generic-json.md` with a concrete example payload and mapping:

```json
{
  "rootPath": "$.nodes",
  "fieldMap": {
    "id": "$.id",
    "name": "$.name",
    "status": "$.status",
    "cpuPercent": "$.cpu",
    "memoryPercent": "$.memory",
    "diskPercent": "$.disk"
  },
  "statusRules": {
    "online": ["online", "up"],
    "warning": ["warning", "degraded"],
    "offline": ["offline", "down"]
  }
}
```

- [ ] **Step 5: Write README**

Create `README.md` with project purpose, supported adapters, quick start, environment variables, reverse proxy note, development commands, and links to the design doc and adapter docs.

- [ ] **Step 6: Build Docker image**

Run:

```bash
docker build -t probe-hub:local .
```

Expected: image builds successfully.

- [ ] **Step 7: Commit deployment docs**

Run:

```bash
git add Dockerfile docker-compose.yml docs README.md
git commit -m "docs: add deployment and adapter guides"
```

Expected: commit succeeds.

## Task 8: End-To-End Verification And Push

**Files:**
- Modify only files required by verification failures.

- [ ] **Step 1: Run full checks**

Run:

```bash
npm run typecheck
npm run test
npm run build
```

Expected: all commands pass.

- [ ] **Step 2: Start local service**

Run:

```bash
docker compose up -d
```

Expected: `probe-hub` container becomes healthy.

- [ ] **Step 3: Verify health endpoint**

Run:

```bash
curl -fsS http://127.0.0.1:8787/healthz
```

Expected:

```json
{"ok":true}
```

- [ ] **Step 4: Verify dashboard renders**

Open `http://127.0.0.1:8787` in the browser. Expected: dashboard shell loads, summary section is visible, and no text overlaps at desktop or mobile widths.

- [ ] **Step 5: Push commits**

Run:

```bash
git push
```

Expected: GitHub `main` includes all MVP commits.
