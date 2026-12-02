// Stateless session: HMAC-SHA256 signed cookie. Used by the proxy (route guard) and the auth route handlers.

import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "iw_session";
export const SESSION_HOURS = Number(process.env.IW_SESSION_HOURS ?? 12);

export type SessionUser = { id: string; name: string; department: string; title: string; email: string; groups: string[] };
type Payload = SessionUser & { exp: number };

const DEV_SECRET = "iworkflow-dev-only-session-secret-do-not-use-in-prod";

/** Production requires IW_SESSION_SECRET (≥ 32 chars); development falls back to a fixed dev-only secret. */
export function sessionSecret(): string | null {
  const s = process.env.IW_SESSION_SECRET ?? "";
  if (s.length >= 32) return s;
  return process.env.NODE_ENV === "production" ? null : DEV_SECRET;
}

/** Login is always required in production builds; `IW_AUTH=off` only works in development. */
export const authEnabled = () => process.env.NODE_ENV === "production" || process.env.IW_AUTH !== "off";

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function signSession(user: SessionUser, secret: string, now = Date.now()): string {
  const payload: Payload = { ...user, exp: now + SESSION_HOURS * 3_600_000 };
  const body = b64(JSON.stringify(payload));
  return `${body}.${sign(body, secret)}`;
}

export function verifySession(token: string | undefined, secret: string | null, now = Date.now()): SessionUser | null {
  if (!token || !secret) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = Buffer.from(sign(body, secret));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (typeof p.exp !== "number" || p.exp <= now || typeof p.id !== "string" || !p.id) return null;
    return { id: p.id, name: p.name ?? p.id, department: p.department ?? "", title: p.title ?? "", email: p.email ?? "", groups: Array.isArray(p.groups) ? p.groups : [] };
  } catch {
    return null;
  }
}

/** Cookie attributes; `secure` follows the scheme the browser used (nginx sets X-Forwarded-Proto). */
export function sessionCookie(request: Request, value: string, maxAgeSeconds: number) {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || new URL(request.url).protocol.replace(":", "");
  return { name: SESSION_COOKIE, value, httpOnly: true, sameSite: "lax" as const, secure: proto === "https", path: "/", maxAge: maxAgeSeconds };
}

export function serializeCookie(c: ReturnType<typeof sessionCookie>) {
  return [`${c.name}=${c.value}`, `Path=${c.path}`, `Max-Age=${c.maxAge}`, "HttpOnly", "SameSite=Lax", c.secure ? "Secure" : ""].filter(Boolean).join("; ");
}

/** Only same-site relative paths are allowed as post-login redirect targets. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.startsWith("/login")) return "/";
  return next;
}
