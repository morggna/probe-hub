import { serve } from "@hono/node-server"
import { serveStatic } from "@hono/node-server/serve-static"
import { Hono } from "hono"
import { cors } from "hono/cors"
import { beszelAdapter } from "./adapters/beszel.js"
import { dstatusAdapter } from "./adapters/dstatus.js"
import { genericJsonAdapter } from "./adapters/generic-json.js"
import { registerAdapter } from "./adapters/registry.js"
import { createAppDatabase } from "./db/client.js"
import { adapterRoutes } from "./routes/adapters.js"
import { createAuthRoutes } from "./routes/auth.js"
import { createDashboardRoutes } from "./routes/dashboard.js"
import { createGroupRoutes } from "./routes/groups.js"
import { createSourceRoutes } from "./routes/sources.js"
import { ensureInitialAdmin, requireAuth } from "./services/auth.js"
import { startSyncLoop } from "./services/sync-service.js"

registerAdapter(beszelAdapter)
registerAdapter(dstatusAdapter)
registerAdapter(genericJsonAdapter)

export function createApp() {
  const database = createAppDatabase()
  ensureInitialAdmin(database)

  const app = new Hono()
  app.use("/api/*", cors({ origin: (origin) => origin, credentials: true }))
  app.get("/healthz", (c) => c.json({ ok: true }))
  app.route("/api/auth", createAuthRoutes(database))
  app.route("/api/dashboard", createDashboardRoutes(database))
  app.route("/api/adapters", adapterRoutes)
  app.use("/api/sources/*", requireAuth(database))
  app.use("/api/groups/*", requireAuth(database))
  app.route("/api/sources", createSourceRoutes(database))
  app.route("/api/groups", createGroupRoutes(database))
  app.use("/*", serveStatic({ root: "./apps/web/dist" }))
  app.get("*", serveStatic({ path: "./apps/web/dist/index.html" }))

  return { app, database }
}

const shouldServe = process.env.NODE_ENV !== "test" && process.env.VITEST !== "true"

if (shouldServe) {
  const { app, database } = createApp()
  startSyncLoop(60_000, database)
  serve({ fetch: app.fetch, port: Number(process.env.API_PORT ?? 8787) })
  console.log(`Probe Hub listening on :${process.env.API_PORT ?? 8787}`)
}
