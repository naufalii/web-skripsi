import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/riset",
  "/bimbingan",
  "/pustaka",
  "/naskah",
  "/ritme",
];

const PUBLIC_PREFIXES = ["/teman", "/api/ritme/public"];

function hasBetterAuthSessionCookie(request: NextRequest): boolean {
  return Boolean(
    request.cookies.get("better-auth.session_token")?.value ||
      request.cookies.get("__Secure-better-auth.session_token")?.value
  );
}

/**
 * Middleware Edge hanya menjaga rute privat agar cepat mengalihkan permintaan
 * tanpa cookie sesi ke /masuk. Validasi sesi sesungguhnya terhadap PostgreSQL
 * (termasuk pengalihan dari /masuk & /daftar jika sesi valid) dilakukan oleh
 * Server Components agar cookie kedaluwarsa tidak memicu infinite redirect loop.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    PUBLIC_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return NextResponse.next();
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.next();
  }

  const isProtected =
    pathname === "/" ||
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  if (isProtected && !hasBetterAuthSessionCookie(request)) {
    const loginUrl = new URL("/masuk", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("lanjut", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/riset/:path*",
    "/bimbingan/:path*",
    "/pustaka/:path*",
    "/naskah/:path*",
    "/ritme/:path*",
    "/teman/:path*",
  ],
};
