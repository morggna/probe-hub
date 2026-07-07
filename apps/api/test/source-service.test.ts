import { describe, expect, it } from "vitest"
import { createAppDatabase } from "../src/db/client"
import { createSource, listSources } from "../src/services/source-service"

describe("source service", () => {
  it("stores encrypted secrets and masks them in list responses", async () => {
    const database = createAppDatabase({ databaseUrl: ":memory:", appSecret: "a-very-long-test-secret-for-sources" })
    const source = await createSource(database, {
      name: "Beszel Home",
      adapterType: "beszel",
      baseUrl: "https://beszel.example.com",
      groupId: "default",
      settings: { email: "readonly@example.com", collection: "systems", includePaused: false },
      secrets: { password: "beszel-pass" }
    })

    const sources = await listSources(database)

    expect(source.hasSecrets).toBe(true)
    expect(JSON.stringify(sources)).not.toContain("beszel-pass")
    expect(sources[0]?.hasSecrets).toBe(true)
  })
})
