import { Hono } from "hono";
import { bimbinganRoutes } from "./routes/bimbingan";
import { healthRoutes } from "./routes/health";
import { naskahRoutes } from "./routes/naskah";
import { pustakaRoutes } from "./routes/pustaka";
import { risetRoutes } from "./routes/riset";
import { ritmeRoutes } from "./routes/ritme";
import { workspaceRoutes } from "./routes/workspace";

const app = new Hono()
  .basePath("/api")
  .route("/health", healthRoutes)
  .route("/workspace", workspaceRoutes)
  .route("/riset", risetRoutes)
  .route("/bimbingan", bimbinganRoutes)
  .route("/pustaka", pustakaRoutes)
  .route("/naskah", naskahRoutes)
  .route("/ritme", ritmeRoutes);

export type AppType = typeof app;
export { app };
