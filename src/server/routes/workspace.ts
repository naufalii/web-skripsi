import { Hono } from "hono";
import {
  requireAuth,
  type AuthenticatedEnv,
} from "@/server/middleware/auth";
import { getWorkspaceOverviewData } from "@/server/queries";

export const workspaceRoutes = new Hono<AuthenticatedEnv>()
  .use("*", requireAuth)
  .get("/overview", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const overview = await getWorkspaceOverviewData(db, userId);
    return c.json(overview);
  });
