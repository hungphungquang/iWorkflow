import { serializeCookie, sessionCookie } from "@/lib/server/session";

export async function POST(request: Request) {
  const res = Response.json({ ok: true });
  res.headers.append("Set-Cookie", serializeCookie(sessionCookie(request, "", 0)));
  return res;
}
