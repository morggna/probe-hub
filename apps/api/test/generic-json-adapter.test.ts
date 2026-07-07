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
