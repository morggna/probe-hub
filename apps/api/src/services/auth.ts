import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto"
import { deleteCookie, getCookie, setCookie } from "hono/cookie"
import { nanoid } from "nanoid"
import type { Context, MiddlewareHandler } from "hono"
import type { AppDatabase } from "../db/client.js"

const SESSION_COOKIE = "probe_hub_session"

function hashPassword(password: string, salt = randomBytes(16).toString("base64url")) {
  const hash = pbkdf2Sync(password, salt, 120000, 32, "sha256").toString("base64url")
  return `${salt}.${hash}`
}

function verifyPassword(password: string, stored: string) {
  const [salt, expected] = stored.split(".")
  if (!salt || !expected) return false
  const actual = hashPassword(password, salt).split(".")[1]
  if (!actual) return false
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
}

export function ensureInitialAdmin(database: AppDatabase) {
  const count = database.sqlite.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }
  if (count.count > 0) return

  const email = process.env.ADMIN_EMAIL ?? "admin@example.com"
  const password = process.env.ADMIN_PASSWORD ?? "change-me-on-first-login"
  const now = Date.now()
  database.sqlite
    .prepare("INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
    .run(nanoid(), email, hashPassword(password), now, now)
}

export function login(database: AppDatabase, email: string, password: string) {
  const user = database.sqlite.prepare("SELECT * FROM users WHERE email = ?").get(email) as
    | { id: string; email: string; password_hash: string }
    | undefined
  if (!user || !verifyPassword(password, user.password_hash)) return undefined

  const now = Date.now()
  const session = {
    id: nanoid(32),
    userId: user.id,
    expiresAt: now + 1000 * 60 * 60 * 24 * 30
  }
  database.sqlite
    .prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(session.id, session.userId, session.expiresAt, now)
  return { session, user: { id: user.id, email: user.email } }
}

export function getSessionUser(database: AppDatabase, sessionId: string | undefined) {
  if (!sessionId) return undefined
  const row = database.sqlite
    .prepare(`
      SELECT users.id, users.email, sessions.expires_at
      FROM sessions
      JOIN users ON users.id = sessions.user_id
      WHERE sessions.id = ?
    `)
    .get(sessionId) as { id: string; email: string; expires_at: number } | undefined
  if (!row || row.expires_at < Date.now()) return undefined
  return { id: row.id, email: row.email }
}

export function setSessionCookie(c: Context, sessionId: string) {
  const appUrl = process.env.APP_URL ?? ""
  setCookie(c, SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: appUrl.startsWith("https://"),
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  })
}

export function clearSessionCookie(c: Context) {
  deleteCookie(c, SESSION_COOKIE, { path: "/" })
}

export function readSessionCookie(c: Context) {
  return getCookie(c, SESSION_COOKIE)
}

export function requireAuth(database: AppDatabase): MiddlewareHandler {
  return async (c, next) => {
    const user = getSessionUser(database, readSessionCookie(c))
    if (!user) return c.json({ error: "Unauthorized" }, 401)
    c.set("user", user)
    await next()
  }
}
