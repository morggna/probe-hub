# Probe Hub

Probe Hub is a configurable dashboard hub for viewing multiple probe panels in one place. It is designed to aggregate Beszel, DStatus, and future monitoring panels through adapters instead of hardcoded integrations.

The project is in the design and implementation-planning stage.

## Planned Features

- Admin-managed data sources.
- Built-in Beszel adapter.
- Built-in DStatus adapter.
- Generic JSON adapter with field mapping.
- Grouped dashboard with compact status cards.
- SQLite persistence.
- Docker Compose deployment.
- Reverse-proxy-friendly HTTPS deployment examples.

## HTTPS And Reverse Proxies

Probe Hub will not terminate TLS itself by default. Use Caddy, Nginx, Traefik, Cloudflare Tunnel, or another proxy in front of the app.

The app will support:

- `APP_URL=https://your-domain.example`
- `TRUST_PROXY=true`
- secure cookies behind HTTPS
- `X-Forwarded-*` headers
- `/healthz` for health checks

## Design

The current design document is here:

- [Probe Hub Design](docs/superpowers/specs/2026-07-07-probe-hub-design.md)

The MVP implementation plan is here:

- [Probe Hub MVP Implementation Plan](docs/superpowers/plans/2026-07-07-probe-hub-mvp.md)
