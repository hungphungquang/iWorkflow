// Signed-in user (from the LDAP session cookie via /api/me) and their per-process activity for the sidebar.

import { useEffect, useSyncExternalStore } from "react";
import type { ActivityMap } from "./processes";

export type SessionInfo = { id: string; name: string; department: string; title: string; email: string; groups: string[] };
export type SessionState = { state: "loading" | "ready" | "error"; user: SessionInfo | null; activity: ActivityMap | null; authEnabled: boolean };

let state: SessionState = { state: "loading", user: null, activity: null, authEnabled: true };
const initial = state;
const listeners = new Set<() => void>();
let started: Promise<SessionState> | null = null;

const set = (next: SessionState) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const getSession = () => state;

export function loadSession(): Promise<SessionState> {
  started ??= (async () => {
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      if (res.status === 401) {
        // Full navigation on purpose: drops all in-memory stores of the expired session.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return state;
      }
      const data = (await res.json()) as { user: SessionInfo | null; activity: ActivityMap | null; authEnabled: boolean };
      set({ state: "ready", user: data.user, activity: data.activity, authEnabled: data.authEnabled });
    } catch {
      set({ ...state, state: "error" });
    }
    return state;
  })();
  return started;
}

export function useSession() {
  useEffect(() => {
    void loadSession();
  }, []);
  return useSyncExternalStore(subscribe, getSession, () => initial);
}

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears the signed-out user's data
  window.location.assign("/login");
}
