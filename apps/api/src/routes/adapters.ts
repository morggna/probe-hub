import { Hono } from "hono"
import { listAdapters } from "../adapters/registry"

export const adapterRoutes = new Hono()

adapterRoutes.get("/", (c) => c.json(listAdapters()))
