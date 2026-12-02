import { connection } from "next/server";
import { authenticate } from "@/lib/server/ldap";
import { loginGuard } from "@/lib/server/login-guard";
import { SESSION_HOURS, safeNext, serializeCookie, sessionCookie, sessionSecret, signSession } from "@/lib/server/session";

const clientIp = (request: Request) => request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";

export async function POST(request: Request) {
  await connection();
  const secret = sessionSecret();
  if (!secret) return Response.json({ error: "config" }, { status: 500 });

  let body: { username?: unknown; password?: unknown; next?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  // Accept "DOMAIN\user" and "user@domain" like Windows sign-in, keep the sAMAccountName.
  const username = typeof body.username === "string" ? body.username.trim().replace(/^.*\\/, "").replace(/@.*$/, "") : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!username || !password) return Response.json({ error: "invalid" }, { status: 400 });

  const ip = clientIp(request);
  const locked = loginGuard.lockedFor(username, ip);
  if (locked > 0) return Response.json({ error: "locked", minutes: Math.ceil(locked / 60_000) }, { status: 429 });

  let result: Awaited<ReturnType<typeof authenticate>>;
  try {
    result = await authenticate(username, password);
  } catch (e) {
    console.error("[auth/login] LDAP error:", e instanceof Error ? e.message : e);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }

  if (!result.ok) {
    const remaining = loginGuard.fail(username, ip);
    console.warn(`[auth/login] failed login for ${JSON.stringify(username)} from ${ip} (${result.reason})`);
    if (remaining <= 0) return Response.json({ error: "locked", minutes: Math.ceil(loginGuard.lockedFor(username, ip) / 60_000) }, { status: 429 });
    return Response.json({ error: result.reason, remaining }, { status: 401 });
  }

  loginGuard.success(username);
  console.info(`[auth/login] ${result.user.id} signed in from ${ip}`);
  const res = Response.json({ ok: true, next: safeNext(typeof body.next === "string" ? body.next : "/") });
  res.headers.append("Set-Cookie", serializeCookie(sessionCookie(request, signSession(result.user, secret), SESSION_HOURS * 3600)));
  return res;
}
