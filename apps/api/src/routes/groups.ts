import { z } from "zod"
import { Hono } from "hono"
import type { AppDatabase } from "../db/client.js"
import { createGroup, deleteGroup, listGroups, updateGroup } from "../services/group-service.js"

const groupInputSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  sortOrder: z.number().int().optional()
})

export function createGroupRoutes(database: AppDatabase) {
  const routes = new Hono()

  routes.get("/", async (c) => c.json(await listGroups(database)))
  routes.post("/", async (c) => c.json(await createGroup(database, groupInputSchema.parse(await c.req.json())), 201))
  routes.put("/:id", async (c) => c.json(await updateGroup(database, c.req.param("id"), groupInputSchema.partial().parse(await c.req.json()))))
  routes.delete("/:id", async (c) => {
    await deleteGroup(database, c.req.param("id"))
    return c.json({ ok: true })
  })

  return routes
}
