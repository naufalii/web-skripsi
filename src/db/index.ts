import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type SkripsiDatabase = NeonHttpDatabase<typeof schema>;

let cachedDb: SkripsiDatabase | null = null;

/**
 * Menginisialisasi koneksi Drizzle PostgreSQL secara malas (lazy) agar
 * proses build statis Next.js tidak gagal ketika DATABASE_URL belum disetel.
 */
export function getDb(): SkripsiDatabase {
  if (cachedDb) {
    return cachedDb;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL belum dikonfigurasi pada variabel lingkungan."
    );
  }

  const sql = neon(connectionString);
  cachedDb = drizzle(sql, { schema });
  return cachedDb;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export { schema };
