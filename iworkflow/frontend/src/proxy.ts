// Route guard (Next 16 "proxy", formerly middleware): requires a valid LDAP session cookie and hides demo-only screens
// when the app runs against iw_prod.

import { NextResponse, type NextRequest } from "next/server";
import { authEnabled, SESSION_COOKIE, sessionSecret, verifySession } from "@/lib/server/session";

const PUBLIC = ["/login", "/api/auth/login", "/api/auth/logout"];
// Wireframe / mock screens that have no iw_prod data behind them (or are phase-2 create flows).
const DEMO_ONLY = ["/dashboards", "/tasks", "/cases", "/processes", "/forms", "/admin", "/migration", "/reports", "/4m/new"];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (process.env.NEXT_PUBLIC_IW_DATA_SOURCE === "prod" && DEMO_ONLY.some((b) => under(pathname, b))) {
    return NextResponse.redirect(new URL(under(pathname, "/4m/new") ? "/4m" : "/", request.url));
  }

  if (!authEnabled() || PUBLIC.some((b) => under(pathname, b))) return NextResponse.next();

  const user = verifySession(request.cookies.get(SESSION_COOKIE)?.value, sessionSecret());
  if (user) return NextResponse.next();

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|woff2?)$).*)"],
};
