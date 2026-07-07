import type { ProbeAdapter } from "./contract.js"

const adapters = new Map<string, ProbeAdapter>()

export function registerAdapter(adapter: ProbeAdapter) {
  adapters.set(adapter.type, adapter)
}

export function getAdapter(type: string) {
  const adapter = adapters.get(type)
  if (!adapter) {
    throw new Error(`Unknown adapter type: ${type}`)
  }
  return adapter
}

export function listAdapters() {
  return Array.from(adapters.values()).map((adapter) => ({
    type: adapter.type,
    displayName: adapter.displayName,
    schemaVersion: adapter.schemaVersion,
    secretFields: adapter.secretFields
  }))
}

export function clearAdaptersForTests() {
  adapters.clear()
}
