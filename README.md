# Probe Hub

Probe Hub is a configurable dashboard hub for viewing multiple probe panels in one place. It aggregates Beszel, DStatus, and future monitoring panels through adapters instead of hardcoded integrations.

## Features

- Admin-managed data sources
- Built-in Beszel adapter
- Built-in DStatus adapter
- Generic JSON adapter with field mapping
- Grouped dashboard with compact status cards
- SQLite persistence
- Docker Compose deployment
- Reverse-proxy-friendly HTTPS deployment

## HTTPS And Reverse Proxies

Probe Hub will not terminate TLS itself by default. Use Caddy, Nginx, Traefik, Cloudflare Tunnel, or another proxy in front of the app.

The app will support:

- `APP_URL=https://your-domain.example`
- `TRUST_PROXY=true`
- secure cookies behind HTTPS
- `X-Forwarded-*` headers
- `/healthz` for health checks

See [Reverse Proxy Deployment](docs/deployment/reverse-proxy.md).

## Quick Start

```bash
cp .env.example .env
docker compose up -d --build
```

Open `http://localhost:8787`.

Default first-boot admin values come from:

```bash
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me-on-first-login
```

Change these before first deployment.

## Development

```bash
npm install
npm run dev
```

Run checks:

```bash
npm run typecheck
npm run test
npm run build
```

## Adapters

Current adapters:

- `beszel`: reads Beszel's PocketBase-backed API.
- `dstatus`: reads DStatus node status endpoints.
- `generic-json`: maps arbitrary JSON APIs into Probe Hub nodes.

See [Generic JSON Adapter](docs/adapters/generic-json.md).

## Design

The current design document is here:

- [Probe Hub Design](docs/superpowers/specs/2026-07-07-probe-hub-design.md)

The MVP implementation plan is here:

- [Probe Hub MVP Implementation Plan](docs/superpowers/plans/2026-07-07-probe-hub-mvp.md)
