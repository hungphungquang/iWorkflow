import { cookies } from "next/headers";
import { connection } from "next/server";
import type { ActivityMap } from "@/lib/processes";
import { departmentMembers, getDirectory } from "@/lib/server/ldap";
import { getProcessActivity } from "@/lib/server/process-activity";
import { authEnabled, SESSION_COOKIE, sessionSecret, verifySession, type SessionUser } from "@/lib/server/session";

/** Development without login (IW_AUTH=off): act as IW_DEFAULT_USER, enriched from AD when reachable. */
async function devUser(): Promise<SessionUser | null> {
  const id = (process.env.IW_DEFAULT_USER ?? "").toLowerCase();
  if (!id) return null;
  const entry = process.env.IW_DATA_SOURCE === "prod" ? await getDirectory().then((d) => d.find((u) => u.id === id)).catch(() => undefined) : undefined;
  return { id, name: entry?.name || id, department: entry?.department ?? "", title: "", email: "", groups: [] };
}

export async function GET() {
  await connection();
  const user = authEnabled() ? verifySession((await cookies()).get(SESSION_COOKIE)?.value, sessionSecret()) : await devUser();
  if (authEnabled() && !user) return Response.json({ error: "unauthenticated" }, { status: 401 });

  let activity: ActivityMap | null = null;
  if (user && process.env.IW_DATA_SOURCE === "prod") {
    const colleagues = await departmentMembers(user.department).catch((e) => {
      console.warn("[me] department lookup failed:", e instanceof Error ? e.message : e);
      return [] as string[];
    });
    activity = await getProcessActivity(user.id, colleagues).catch((e) => {
      console.error("[me] activity query failed:", e instanceof Error ? e.message : e);
      return null;
    });
  }
  return Response.json({ user, activity, authEnabled: authEnabled() }, { headers: { "Cache-Control": "private, no-store" } });
}
