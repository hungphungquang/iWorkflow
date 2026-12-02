// In-memory brute-force protection for the login form (single app instance).
// Locks a username after MAX_FAILS wrong passwords within WINDOW, so attackers cannot lock the AD account itself;
// a looser per-IP limit stops spraying across many usernames.

const MAX_FAILS = 5;
const MAX_IP_FAILS = 30;
const WINDOW_MS = 15 * 60_000;
const LOCK_MS = 15 * 60_000;

type Entry = { fails: number; first: number; lockedUntil: number };

export function createLoginGuard(maxFails = MAX_FAILS, maxIpFails = MAX_IP_FAILS) {
  const users = new Map<string, Entry>();
  const ips = new Map<string, Entry>();

  const entry = (map: Map<string, Entry>, key: string, now: number) => {
    const e = map.get(key);
    if (!e || (now - e.first > WINDOW_MS && e.lockedUntil <= now)) {
      const fresh = { fails: 0, first: now, lockedUntil: 0 };
      map.set(key, fresh);
      return fresh;
    }
    return e;
  };

  return {
    /** Remaining lock time in ms (0 = allowed). */
    lockedFor(user: string, ip: string, now = Date.now()) {
      const u = users.get(user.toLowerCase());
      const i = ips.get(ip);
      return Math.max(0, (u?.lockedUntil ?? 0) - now, (i?.lockedUntil ?? 0) - now);
    },
    fail(user: string, ip: string, now = Date.now()) {
      for (const [map, key, max] of [[users, user.toLowerCase(), maxFails], [ips, ip, maxIpFails]] as const) {
        const e = entry(map, key, now);
        e.fails += 1;
        if (e.fails >= max) {
          e.lockedUntil = now + LOCK_MS;
          e.fails = 0;
          e.first = now;
        }
      }
      const u = users.get(user.toLowerCase())!;
      return u.lockedUntil > now ? 0 : maxFails - u.fails;
    },
    success(user: string) {
      users.delete(user.toLowerCase());
    },
  };
}

export const loginGuard = createLoginGuard();
