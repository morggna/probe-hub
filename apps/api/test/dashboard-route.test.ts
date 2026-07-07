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
