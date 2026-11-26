import { Hono } from "hono";
import { isDatabaseConfigured } from "@/db";

export const healthRoutes = new Hono().get("/", (c) => {
  return c.json({
    ok: true,
    service: "SKRIPSI.OS",
    phase: 1,
    databaseConfigured: isDatabaseConfigured(),
    timestamp: new Date().toISOString(),
  });
});
