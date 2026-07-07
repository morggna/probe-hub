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
