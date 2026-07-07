import { Hono } from "hono"
import { listAdapters } from "../adapters/registry.js"

export const adapterRoutes = new Hono()

adapterRoutes.get("/", (c) => c.json(listAdapters()))
