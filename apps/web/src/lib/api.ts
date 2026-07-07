import { dashboardPayloadSchema, type DashboardPayload } from "@probe-hub/shared"

const apiBase = import.meta.env.VITE_API_BASE ?? ""

async function request<T>(path: string, init?: RequestInit) {
  const res = await fetch(`${apiBase}${path}`, {
    credentials: "include",
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    ...init
  })
  if (!res.ok) {
    throw new Error(await res.text())
  }
  return (await res.json()) as T
}

export interface User {
  id: string
  email: string
}

export interface SourceView {
  id: string
  name: string
  adapterType: string
  baseUrl: string
  groupId: string
  enabled: boolean
  refreshIntervalSeconds: number
  authMode: string
  settings: unknown
  hasSecrets: boolean
  createdAt: string
  updatedAt: string
}

export interface AdapterMeta {
  type: string
  displayName: string
  schemaVersion: number
  secretFields: string[]
}

export async function getDashboard(): Promise<DashboardPayload> {
  return dashboardPayloadSchema.parse(await request("/api/dashboard"))
}

export async function getMe() {
  return request<{ user: User | null }>("/api/auth/me")
}

export async function login(email: string, password: string) {
  return request<{ user: User }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  })
}

export async function logout() {
  return request<{ ok: true }>("/api/auth/logout", { method: "POST" })
}

export async function listSources() {
  return request<SourceView[]>("/api/sources")
}

export async function listAdapters() {
  return request<AdapterMeta[]>("/api/adapters")
}

export async function createSource(payload: unknown) {
  return request<SourceView>("/api/sources", {
    method: "POST",
    body: JSON.stringify(payload)
  })
}

export async function refreshSource(id: string) {
  return request(`/api/sources/${id}/refresh`, { method: "POST" })
}

export async function deleteSource(id: string) {
  return request<{ ok: true }>(`/api/sources/${id}`, { method: "DELETE" })
}
