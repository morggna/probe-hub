# Probe Hub Design

## Goal

Probe Hub is a long-lived monitoring hub that lets users manage multiple existing probe panels from one dashboard. It should aggregate data from Beszel, DStatus, and future probe panels without hardcoding the number or type of sources.

The first product version will provide an admin-managed web application with a dense dashboard style inspired by HomeDash-like personal status pages. The user opens Probe Hub first, sees grouped probe data immediately, and only visits the original panels for deep troubleshooting.

## Product Scope

The project will include:

- A public GitHub repository named `probe-hub`.
- A Docker-friendly full-stack web app.
- A password-protected admin area for managing data sources.
- A read-focused dashboard for viewing normalized monitor cards.
- Built-in adapters for Beszel, DStatus, and Generic JSON.
- A stable adapter contract so future probe panels can be added without rewriting the dashboard.
- Reverse-proxy-friendly runtime support and deployment examples.

The project will not include:

- Built-in TLS termination.
- A bundled Nginx, Caddy, or Traefik service as the default deployment path.
- A replacement for existing monitoring systems.
- Alert delivery in the first version.
- Multi-tenant organizations or billing.

## User Experience

The first screen is the dashboard, not a landing page.

The dashboard has:

- A compact top summary with total sources, total nodes, online count, warning count, offline count, and last refresh time.
- Group sections that represent user-defined source groups such as "Home", "Overseas", "Production", or "DStatus".
- Node cards with status, CPU, memory, disk, network in/out, uptime or last update, and adapter-specific secondary labels.
- Small source action buttons for testing, refreshing, opening the original panel, and viewing the latest sync error.

The admin area has:

- Login.
- Source list.
- Add/edit source form.
- Test connection action.
- Target discovery action when an adapter supports it.
- Generic JSON field mapping editor.
- Source group management.
- Sync history and latest error view.

## Technical Architecture

Probe Hub will use a TypeScript full-stack architecture:

- Frontend: React, Vite, Tailwind CSS, and lucide-react icons.
- Backend: Node.js, TypeScript, Hono.
- Database: SQLite with Drizzle ORM.
- Validation: Zod.
- Tests: Vitest for unit and integration tests.
- Build/deploy: Dockerfile and docker-compose.yml.

The backend owns credentials and data fetching. The frontend never calls Beszel, DStatus, or third-party probe panels directly.

## Core Data Model

### Source

A source is one configured probe panel or API endpoint.

Fields:

- `id`: stable UUID.
- `name`: display name.
- `adapterType`: `beszel`, `dstatus`, `generic-json`, or future adapter key.
- `baseUrl`: root URL for the remote panel.
- `groupId`: dashboard group.
- `enabled`: boolean.
- `refreshIntervalSeconds`: polling interval.
- `authMode`: `none`, `basic`, `bearer`, `customHeaders`, `beszelPassword`, or adapter-defined.
- `authSecretRef`: encrypted credential payload.
- `settings`: adapter-specific JSON settings.
- `createdAt`, `updatedAt`.

### Source Group

A group controls dashboard layout.

Fields:

- `id`: stable UUID.
- `name`: display name.
- `description`: optional.
- `sortOrder`: integer.

### Snapshot

A snapshot is the latest normalized data from a source.

Fields:

- `sourceId`: source UUID.
- `status`: `online`, `degraded`, `offline`, or `unknown`.
- `nodes`: normalized node array.
- `summary`: normalized source summary.
- `raw`: optional limited raw payload for debugging.
- `fetchedAt`: timestamp.
- `expiresAt`: timestamp.
- `error`: latest fetch or normalization error.

### Normalized Node

The dashboard consumes only this shape:

```ts
export type NormalizedNodeStatus = "online" | "warning" | "offline" | "unknown"

export interface NormalizedMetric {
  value: number
  unit: "percent" | "bytes" | "bytes_per_second" | "seconds" | "count" | "text"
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
```

## Adapter Contract

Every adapter implements the same contract:

```ts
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

The adapter boundary is intentionally narrow:

- Adapters know how to authenticate and fetch remote data.
- Adapters know how to map remote data into Probe Hub's normalized format.
- Adapters do not control dashboard layout.
- Adapters do not access the database directly.
- Adapters do not expose credentials to the browser.

## Built-In Adapters

### Beszel

Beszel is built on PocketBase and its official documentation describes using PocketBase web APIs and SDKs to read data from collections such as `systems`.

Settings:

- `email`: Beszel user email.
- `password`: encrypted Beszel user password.
- `collection`: defaults to `systems`.
- `includePaused`: boolean.

Behavior:

- Authenticate against the Beszel PocketBase user collection.
- Read the `systems` collection.
- Normalize `status`, `name`, `info.cpu`, `info.mp`, `info.dp`, bandwidth, agent version, uptime, and updated time.
- Mark systems as offline when Beszel reports `down`.
- Keep API parsing tolerant because Beszel documents that API structure may change in minor releases.

### DStatus

DStatus documents `GET /stats/:serverID/data` for retrieving server status data. Its user docs also describe per-node share links with time-limited share tokens.

Settings:

- `serverIds`: list of DStatus server IDs.
- `shareToken`: optional token or per-server token map.
- `pathTemplate`: defaults to `/stats/{serverId}/data`.
- `authHeaders`: optional encrypted headers.

Behavior:

- Fetch each configured server endpoint.
- Attach share token using query string or configured header when provided.
- Normalize CPU, memory, disk, network delta/total, and server status.
- Treat unreachable endpoints as `unknown` or `offline` based on response status.

### Generic JSON

Generic JSON is the extension bridge for panels that do not yet have a dedicated adapter.

Settings:

- `endpointPath`: API path or full URL.
- `method`: `GET` or `POST`.
- `headers`: encrypted custom headers.
- `body`: optional JSON body.
- `rootPath`: JSON path to the array or object that contains nodes.
- `fieldMap`: mapping from Probe Hub fields to JSON paths.
- `statusRules`: optional rules for converting source status values to normalized status.

Behavior:

- Fetch the endpoint.
- Apply JSON path extraction.
- Convert configured fields into normalized nodes.
- Report mapping errors in the source sync history.

## Authentication And Secret Handling

Probe Hub stores remote credentials encrypted at rest.

Runtime requirements:

- `APP_SECRET`: required encryption and session secret.
- `ADMIN_EMAIL`: initial admin email.
- `ADMIN_PASSWORD`: initial admin password, used only during first boot when no admin exists.

Implementation rules:

- Use HTTP-only cookies for admin sessions.
- Never send source credentials to the browser after save.
- Mask secrets in API responses.
- Encrypt source auth payloads before writing them to SQLite.

## Reverse Proxy Support

Probe Hub will not terminate TLS itself by default.

The app will be reverse-proxy friendly:

- `APP_URL` config for canonical public URL.
- `TRUST_PROXY=true` support for `X-Forwarded-*` headers.
- Secure cookie mode when `APP_URL` starts with `https://`.
- Health endpoint at `/healthz`.
- Documentation with Caddy, Nginx, and Traefik examples.
- Docker Compose exposing only the app port by default.

This keeps the app portable while letting users use their own HTTPS stack.

## API Surface

Initial backend API:

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/me`
- `GET /api/dashboard`
- `GET /api/sources`
- `POST /api/sources`
- `GET /api/sources/:id`
- `PUT /api/sources/:id`
- `DELETE /api/sources/:id`
- `POST /api/sources/:id/test`
- `POST /api/sources/:id/discover`
- `POST /api/sources/:id/refresh`
- `GET /api/groups`
- `POST /api/groups`
- `PUT /api/groups/:id`
- `DELETE /api/groups/:id`
- `GET /api/adapters`
- `GET /healthz`

## Error Handling

Data source failures should not break the dashboard.

Rules:

- Keep the last successful snapshot while marking it stale.
- Show latest sync error in admin and compact dashboard affordances.
- Timeout remote fetches.
- Validate all adapter settings with Zod.
- Validate normalized output before saving snapshots.
- Store sync attempts with status, duration, and error summary.

## Testing Strategy

Tests will cover:

- Adapter normalization for Beszel sample payloads.
- Adapter normalization for DStatus sample payloads.
- Generic JSON field mapping.
- Secret masking and encryption/decryption round trip.
- Source CRUD validation.
- Dashboard API aggregation from cached snapshots.
- Reverse proxy cookie behavior for HTTP and HTTPS `APP_URL`.

## Repository Shape

Planned structure:

```text
probe-hub/
  apps/
    api/
      src/
        adapters/
        auth/
        db/
        routes/
        services/
      test/
    web/
      src/
        components/
        pages/
        lib/
  packages/
    shared/
      src/
  docs/
    deployment/
    adapters/
    superpowers/
      specs/
      plans/
  docker-compose.yml
  Dockerfile
  package.json
  README.md
```

## First Release Criteria

The first usable release is complete when:

- A public GitHub repository exists.
- Docker Compose starts the API and web UI.
- A user can log in as admin.
- A user can add, edit, test, and delete sources.
- Beszel source data displays on the dashboard.
- DStatus source data displays on the dashboard.
- Generic JSON source data displays with user-defined field mapping.
- Dashboard shows grouped cards and stale/error states.
- Reverse proxy deployment examples are documented.
- Core adapter and service tests pass.

## Source References

- Beszel REST API: https://beszel.dev/guide/rest-api
- Beszel overview: https://beszel.dev/guide/what-is-beszel
- DStatus README: https://github.com/fev125/dstatus/blob/main/readme.md
- DStatus share token docs: https://github.com/fev125/dstatus-user-docs/blob/main/stats-share-tokens.md
