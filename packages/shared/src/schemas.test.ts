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
