# Generic JSON Adapter

Generic JSON is for probe panels that expose HTTP JSON but do not yet have a dedicated Probe Hub adapter.

Example source payload:

```json
{
  "nodes": [
    {
      "id": "vps-1",
      "name": "VPS 1",
      "status": "online",
      "cpu": 18,
      "memory": 42,
      "disk": 61,
      "updatedAt": "2026-07-07T01:00:00.000Z"
    }
  ]
}
```

Mapping:

```json
{
  "endpointPath": "/api/nodes",
  "method": "GET",
  "rootPath": "$.nodes",
  "fieldMap": {
    "id": "$.id",
    "name": "$.name",
    "status": "$.status",
    "cpuPercent": "$.cpu",
    "memoryPercent": "$.memory",
    "diskPercent": "$.disk",
    "updatedAt": "$.updatedAt"
  },
  "statusRules": {
    "online": ["online", "up"],
    "warning": ["warning", "degraded"],
    "offline": ["offline", "down"]
  }
}
```

Supported path format is simple dot notation such as `$.nodes`, `$.metrics.cpu`, and `$.updatedAt`.
