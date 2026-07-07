import { dashboardPayloadSchema, type DashboardGroup, type DashboardPayload, type DashboardSource } from "@probe-hub/shared"
import { Hono } from "hono"
import type { AppDatabase } from "../db/client.js"
import { listDashboardGroupsFromDatabase, listDashboardSourcesFromDatabase } from "../services/dashboard-service.js"

export interface DashboardBuildInput {
  groups: DashboardGroup[]
  sources: DashboardSource[]
}

export function buildDashboardPayload(input: DashboardBuildInput): DashboardPayload {
  const groups = [...input.groups]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((group) => ({
      ...group,
      sources: input.sources.filter((source) => source.groupId === group.id)
    }))

  const groupedSourceIds = new Set(groups.flatMap((group) => group.sources.map((source) => source.id)))
  const ungrouped = input.sources.filter((source) => !groupedSourceIds.has(source.id))
  if (ungrouped.length > 0) {
    groups.push({
      id: "ungrouped",
      name: "Ungrouped",
      sortOrder: Number.MAX_SAFE_INTEGER,
      sources: ungrouped
    })
  }

  const nodes = input.sources.flatMap((source) => source.nodes)
  const lastRefresh = input.sources
    .map((source) => source.fetchedAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)

  return dashboardPayloadSchema.parse({
    summary: {
      totalSources: input.sources.length,
      totalNodes: nodes.length,
      onlineNodes: nodes.filter((node) => node.status === "online").length,
      warningNodes: nodes.filter((node) => node.status === "warning").length,
      offlineNodes: nodes.filter((node) => node.status === "offline").length,
      unknownNodes: nodes.filter((node) => node.status === "unknown").length,
      lastRefresh
    },
    groups
  })
}

export function createDashboardRoutes(database: AppDatabase) {
  const routes = new Hono()

  routes.get("/", async (c) => {
    const payload = buildDashboardPayload({
      groups: listDashboardGroupsFromDatabase(database),
      sources: listDashboardSourcesFromDatabase(database)
    })
    return c.json(payload)
  })

  return routes
}
