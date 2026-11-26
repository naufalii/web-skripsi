import { createMiddleware } from "hono/factory";
import { getDb, isDatabaseConfigured, type SkripsiDatabase } from "@/db";
import { getAuth } from "@/lib/auth";

export interface AuthenticatedEnv {
  Variables: {
    userId: string;
    userEmail: string;
    userName: string;
    db: SkripsiDatabase;
  };
}

export const requireAuth = createMiddleware<AuthenticatedEnv>(
  async (c, next) => {
    if (!isDatabaseConfigured()) {
      return c.json(
        {
          error:
            "DATABASE_URL belum dikonfigurasi. Hubungkan Neon PostgreSQL terlebih dahulu.",
        },
        503
      );
    }

    const session = await getAuth().api.getSession({
      headers: c.req.raw.headers,
    });

    if (!session?.user) {
      return c.json(
        {
          error: "Sesi tidak ditemukan atau telah berakhir. Silakan masuk kembali.",
        },
        401
      );
    }

    c.set("userId", session.user.id);
    c.set("userEmail", session.user.email);
    c.set("userName", session.user.name);
    c.set("db", getDb());

    await next();
  }
);
