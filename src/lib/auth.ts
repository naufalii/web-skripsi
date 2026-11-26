import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb, isDatabaseConfigured, schema } from "@/db";

function normalizeOriginUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function resolveServerBaseUrl(): string {
  return (
    normalizeOriginUrl(process.env.BETTER_AUTH_URL) ??
    normalizeOriginUrl(process.env.NEXT_PUBLIC_APP_URL) ??
    normalizeOriginUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    normalizeOriginUrl(process.env.VERCEL_URL) ??
    "http://localhost:3000"
  );
}

function resolveTrustedOrigins(): string[] {
  const candidates = [
    "http://localhost:3000",
    normalizeOriginUrl(process.env.BETTER_AUTH_URL),
    normalizeOriginUrl(process.env.NEXT_PUBLIC_APP_URL),
    normalizeOriginUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    normalizeOriginUrl(process.env.VERCEL_URL),
    normalizeOriginUrl(process.env.VERCEL_BRANCH_URL),
  ];

  return Array.from(
    new Set(candidates.filter((val): val is string => Boolean(val)))
  );
}

export function getConfiguredOAuthProviders(): {
  github: boolean;
  google: boolean;
} {
  return {
    github: Boolean(
      process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
    ),
    google: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
  };
}

function createSocialProviders() {
  const providers: {
    github?: { clientId: string; clientSecret: string };
    google?: { clientId: string; clientSecret: string };
  } = {};

  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    providers.github = {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    };
  }

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    };
  }

  return providers;
}

function createAuthInstance() {
  const db = getDb();

  return betterAuth({
    secret:
      process.env.BETTER_AUTH_SECRET ??
      "skripsi-os-dev-fallback-secret-minimum-32-chars",
    baseURL: resolveServerBaseUrl(),
    trustedOrigins: resolveTrustedOrigins(),
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
    },
    socialProviders: createSocialProviders(),
    user: {
      additionalFields: {
        nim: { type: "string", required: false },
        university: { type: "string", required: false },
        faculty: { type: "string", required: false },
        studyProgram: { type: "string", required: false },
      },
    },
  });
}

export type SkripsiAuth = ReturnType<typeof createAuthInstance>;

let cachedAuth: SkripsiAuth | null = null;

export function getAuth(): SkripsiAuth {
  if (cachedAuth) {
    return cachedAuth;
  }

  if (!isDatabaseConfigured()) {
    throw new Error(
      "Konfigurasi autentikasi membutuhkan DATABASE_URL aktif."
    );
  }

  cachedAuth = createAuthInstance();
  return cachedAuth;
}
