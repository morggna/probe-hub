import type { NormalizedSnapshot } from "@probe-hub/shared"
import type { z } from "zod"

export interface AdapterInput<TSettings> {
  sourceId: string
  sourceName: string
  baseUrl: string
  settings: TSettings
  secrets: Record<string, string>
  signal?: AbortSignal
}

export interface AdapterTarget {
  id: string
  name: string
  description?: string
}

export interface AdapterTestResult {
  ok: boolean
  message: string
  details?: Record<string, unknown>
}

export interface AdapterFetchResult {
  raw: unknown
  fetchedAt: string
}

export interface AdapterNormalizeInput<TSettings> extends AdapterInput<TSettings> {
  raw: unknown
  fetchedAt: string
}

export interface ProbeAdapter<TSettings = unknown> {
  type: string
  displayName: string
  schemaVersion: number
  settingsSchema: z.ZodType<TSettings>
  secretFields: string[]
  testConnection(input: AdapterInput<TSettings>): Promise<AdapterTestResult>
  discoverTargets(input: AdapterInput<TSettings>): Promise<AdapterTarget[]>
  fetchSnapshot(input: AdapterInput<TSettings>): Promise<AdapterFetchResult>
  normalize(input: AdapterNormalizeInput<TSettings>): Promise<NormalizedSnapshot>
}
