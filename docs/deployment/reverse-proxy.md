# Reverse Proxy Deployment

Probe Hub does not terminate TLS by default. Put it behind your existing HTTPS proxy and point that proxy at `http://127.0.0.1:8787`.

Set these environment variables when using HTTPS:

```bash
APP_URL=https://probe.example.com
TRUST_PROXY=true
```

## Caddy

```caddyfile
probe.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

## Nginx

```nginx
server {
  listen 443 ssl http2;
  server_name probe.example.com;

  ssl_certificate /etc/letsencrypt/live/probe.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/probe.example.com/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:8787;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

## Traefik

```yaml
labels:
  - traefik.enable=true
  - traefik.http.routers.probe-hub.rule=Host(`probe.example.com`)
  - traefik.http.routers.probe-hub.entrypoints=websecure
  - traefik.http.routers.probe-hub.tls.certresolver=letsencrypt
  - traefik.http.services.probe-hub.loadbalancer.server.port=8787
```

## Health Check

```bash
curl -fsS https://probe.example.com/healthz
```
