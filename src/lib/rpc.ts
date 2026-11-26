import { hc } from "hono/client";
import type { AppType } from "@/server/app";

function getBaseUrl(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export function createRpcClient() {
  return hc<AppType>(getBaseUrl());
}

export const api = createRpcClient();
