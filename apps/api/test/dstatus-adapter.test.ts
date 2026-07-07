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
