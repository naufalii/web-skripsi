import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/db";

export async function GET(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error: "DATABASE_URL belum disetel untuk layanan autentikasi.",
      },
      { status: 503 }
    );
  }
  const { GET: authGet } = toNextJsHandler(getAuth());
  return authGet(request);
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error: "DATABASE_URL belum disetel untuk layanan autentikasi.",
      },
      { status: 503 }
    );
  }
  const { POST: authPost } = toNextJsHandler(getAuth());
  return authPost(request);
}
