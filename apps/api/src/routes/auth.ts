import { z } from "zod"
import { Hono } from "hono"
import { clearSessionCookie, getSessionUser, login, readSessionCookie, setSessionCookie } from "../services/auth.js"
import type { AppDatabase } from "../db/client.js"

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
})

export function createAuthRoutes(database: AppDatabase) {
  const routes = new Hono()

  routes.post("/login", async (c) => {
    const input = loginSchema.parse(await c.req.json())
    const result = login(database, input.email, input.password)
    if (!result) return c.json({ error: "Invalid email or password" }, 401)
    setSessionCookie(c, result.session.id)
    return c.json({ user: result.user })
  })

  routes.post("/logout", (c) => {
    clearSessionCookie(c)
    return c.json({ ok: true })
  })

  routes.get("/me", (c) => {
    const user = getSessionUser(database, readSessionCookie(c))
    return c.json({ user: user ?? null })
  })

  return routes
}
