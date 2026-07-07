import { z } from "zod"
import { Hono } from "hono"
import { getAdapter } from "../adapters/registry.js"
import type { AppDatabase } from "../db/client.js"
import { createSource, deleteSource, getSourceRow, listSources, updateSource } from "../services/source-service.js"
import { refreshSource } from "../services/sync-service.js"

const sourceInputSchema = z.object({
  name: z.string().min(1),
  adapterType: z.string().min(1),
  baseUrl: z.string().url(),
  groupId: z.string().default("default"),
  enabled: z.boolean().default(true),
  refreshIntervalSeconds: z.number().int().min(15).default(60),
  authMode: z.string().default("none"),
  settings: z.unknown(),
  secrets: z.record(z.string(), z.string()).optional()
})

export function createSourceRoutes(database: AppDatabase) {
  const routes = new Hono()

  routes.get("/", async (c) => c.json(await listSources(database)))

  routes.post("/", async (c) => {
    const input = sourceInputSchema.parse(await c.req.json())
    const adapter = getAdapter(input.adapterType)
    adapter.settingsSchema.parse(input.settings)
    return c.json(await createSource(database, input), 201)
  })

  routes.get("/:id", async (c) => {
    const source = (await listSources(database)).find((item) => item.id === c.req.param("id"))
    if (!source) return c.json({ error: "Not found" }, 404)
    return c.json(source)
  })

  routes.put("/:id", async (c) => {
    const input = sourceInputSchema.partial().parse(await c.req.json())
    if (input.adapterType && input.settings !== undefined) {
      getAdapter(input.adapterType).settingsSchema.parse(input.settings)
    }
    return c.json(await updateSource(database, c.req.param("id"), input))
  })

  routes.delete("/:id", async (c) => {
    await deleteSource(database, c.req.param("id"))
    return c.json({ ok: true })
  })

  routes.post("/:id/test", async (c) => {
    const row = getSourceRow(database, c.req.param("id"))
    if (!row) return c.json({ error: "Not found" }, 404)
    const adapter = getAdapter(row.adapter_type)
    const source = (await listSources(database)).find((item) => item.id === row.id)
    if (!source) return c.json({ error: "Not found" }, 404)
    const result = await refreshSource(database, row.id)
    return c.json({ ok: true, message: "Connected", status: result.status, source })
  })

  routes.post("/:id/discover", async (c) => {
    const row = getSourceRow(database, c.req.param("id"))
    if (!row) return c.json({ error: "Not found" }, 404)
    const adapter = getAdapter(row.adapter_type)
    const settings = adapter.settingsSchema.parse(JSON.parse(row.settings_json))
    const secrets = row.encrypted_secrets ? database.secretBox.decrypt(row.encrypted_secrets) : {}
    return c.json(await adapter.discoverTargets({
      sourceId: row.id,
      sourceName: row.name,
      baseUrl: row.base_url,
      settings,
      secrets
    }))
  })

  routes.post("/:id/refresh", async (c) => c.json(await refreshSource(database, c.req.param("id"))))

  return routes
}
