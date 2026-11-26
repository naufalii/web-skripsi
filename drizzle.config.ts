import { config as loadDotenv } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Muat .env.local lebih dulu, lalu fallback ke .env tanpa menimpa nilai yang sudah ada
loadDotenv({ path: ".env.local" });
loadDotenv({ path: ".env" });

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  verbose: true,
  strict: true,
});
