// LDAPS authentication against Active Directory, ported from the legacy iWorkflow (org.activiti.ldap + LDAPConfiguration):
// bind with the service account, find the user by sAMAccountName under the Users OU, then bind as that user's DN.
// Connection settings come from env vars; missing ones fall back to the legacy ht_tham_so rows (LDAP_SERVER/PORT/USER/PASS).

import fs from "node:fs";
import tls from "node:tls";
import { X509Certificate } from "node:crypto";
import { Client, EqualityFilter, InvalidCredentialsError } from "ldapts";
import { getPool } from "./prod-4m";
import type { SessionUser } from "./session";

const LEGACY_BASE_DN = "OU=Users,OU=01,OU=Vietnam,DC=apac,DC=bridgestone,DC=com";
const USER_ATTRS = ["sAMAccountName", "displayName", "department", "title", "mail", "memberOf", "userAccountControl"];
const USERNAME = /^[A-Za-z0-9._-]{1,64}$/;
const UAC_DISABLED = 0x2;

type LdapConfig = { url: string; host: string; bindDn: string; bindPassword: string; baseDn: string; ca?: string[]; pins: string[] };

let configPromise: Promise<LdapConfig> | null = null;

async function legacyParams(): Promise<Record<string, string>> {
  try {
    const r = await getPool().query<{ ma: string; gia_tri: string }>(`select ma, gia_tri from ht_tham_so where ma = any($1::text[])`, [["LDAP_SERVER", "LDAP_PORT", "LDAP_USER", "LDAP_PASS"]]);
    return Object.fromEntries(r.rows.map((row) => [row.ma, row.gia_tri ?? ""]));
  } catch {
    return {};
  }
}

function readCa(file: string): string[] {
  const raw = fs.readFileSync(/*turbopackIgnore: true*/ file);
  const text = raw.toString("utf8");
  if (text.includes("-----BEGIN CERTIFICATE-----")) return text.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? [];
  return [new X509Certificate(raw).toString()];
}

const normPin = (pin: string) => pin.replace(/[^0-9a-f]/gi, "").toUpperCase();

async function loadConfig(): Promise<LdapConfig> {
  const env = process.env;
  const needLegacy = !env.IW_LDAP_URL || !env.IW_LDAP_BIND_DN || !env.IW_LDAP_BIND_PASSWORD;
  const legacy = needLegacy ? await legacyParams() : {};
  const legacyUrl = legacy.LDAP_SERVER ? `${legacy.LDAP_SERVER}${legacy.LDAP_PORT ? `:${legacy.LDAP_PORT}` : ""}` : "";
  const url = env.IW_LDAP_URL || legacyUrl;
  const bindDn = env.IW_LDAP_BIND_DN || legacy.LDAP_USER || "";
  const bindPassword = env.IW_LDAP_BIND_PASSWORD || legacy.LDAP_PASS || "";
  if (!url || !bindDn || !bindPassword) throw new Error("Chưa cấu hình LDAP (IW_LDAP_URL, IW_LDAP_BIND_DN, IW_LDAP_BIND_PASSWORD).");
  if (!url.startsWith("ldaps://")) throw new Error("Chỉ hỗ trợ kết nối LDAPS (ldaps://).");
  return {
    url,
    host: new URL(url).hostname,
    bindDn,
    bindPassword,
    baseDn: env.IW_LDAP_BASE_DN || LEGACY_BASE_DN,
    ca: env.IW_LDAP_CA_FILE ? readCa(env.IW_LDAP_CA_FILE) : undefined,
    pins: (env.IW_LDAP_TLS_PIN ?? "").split(",").map(normPin).filter(Boolean),
  };
}

function getConfig() {
  configPromise ??= loadConfig().catch((e) => {
    configPromise = null;
    throw e;
  });
  return configPromise;
}

let warnedPin = false;

/**
 * Accepts the DC certificate when the normal chain + hostname check passes, or — for DCs whose certificate is
 * expired/self-issued (VNDC0101's certificate expired in 2021) — when its SHA-256 fingerprint is pinned in
 * IW_LDAP_TLS_PIN and it matches the host name. The check runs before ldapts sees the connection, so no
 * credentials are ever sent to an untrusted server.
 */
function secureConnection(cfg: LdapConfig): typeof tls.connect {
  return ((port: number, host: string, options?: tls.ConnectionOptions) => {
    const socket = tls.connect({ ...options, port, host, servername: cfg.host, ca: cfg.ca, rejectUnauthorized: false });
    const emit = socket.emit.bind(socket);
    socket.emit = ((event: string | symbol, ...args: unknown[]) => {
      if (event === "secureConnect" && !socket.authorized) {
        const cert = socket.getPeerX509Certificate();
        const pinned = !!cert && cfg.pins.includes(normPin(cert.fingerprint256)) && !!cert.checkHost(cfg.host);
        if (!pinned) {
          socket.destroy(new Error(`Chứng chỉ LDAPS không được tin cậy (${socket.authorizationError}).`));
          return false;
        }
        if (!warnedPin) {
          warnedPin = true;
          console.warn(`[ldap] ${cfg.host}: chứng chỉ không hợp lệ theo CA (${socket.authorizationError}) nhưng khớp fingerprint đã pin.`);
        }
      }
      return emit(event, ...args);
    }) as typeof socket.emit;
    return socket;
  }) as typeof tls.connect;
}

const newClient = (cfg: LdapConfig) =>
  new Client({ url: cfg.url, timeout: 10_000, connectTimeout: 8_000, tlsOptions: { servername: cfg.host }, createSecureConnection: secureConnection(cfg) });

const first = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? "") : v === undefined || v === null ? "" : Buffer.isBuffer(v) ? v.toString("utf8") : String(v));
const all = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x)) : v ? [String(v)] : []);
const cn = (dn: string) => /^CN=([^,]+)/i.exec(dn)?.[1] ?? "";

async function withServiceClient<T>(fn: (client: Client, cfg: LdapConfig) => Promise<T>): Promise<T> {
  const cfg = await getConfig();
  const client = newClient(cfg);
  try {
    await client.bind(cfg.bindDn, cfg.bindPassword);
    return await fn(client, cfg);
  } finally {
    await client.unbind().catch(() => undefined);
  }
}

export type AuthResult = { ok: true; user: SessionUser } | { ok: false; reason: "invalid" | "disabled" };

/** Throws only when the directory is unreachable or misconfigured; wrong credentials return `{ ok: false }`. */
export async function authenticate(username: string, password: string): Promise<AuthResult> {
  if (!USERNAME.test(username) || !password) return { ok: false, reason: "invalid" };
  const found = await withServiceClient(async (client, cfg) => {
    const filter = `(&(objectCategory=person)(objectClass=user)${new EqualityFilter({ attribute: "sAMAccountName", value: username }).toString()})`;
    const { searchEntries } = await client.search(cfg.baseDn, { scope: "sub", filter, attributes: USER_ATTRS, sizeLimit: 2 });
    return { entries: searchEntries, cfg };
  });
  if (found.entries.length !== 1) return { ok: false, reason: "invalid" };
  const e = found.entries[0];
  if (Number(first(e.userAccountControl)) & UAC_DISABLED) return { ok: false, reason: "disabled" };

  const client = newClient(found.cfg);
  try {
    await client.bind(e.dn, password);
  } catch (err) {
    if (err instanceof InvalidCredentialsError) return { ok: false, reason: "invalid" };
    throw err;
  } finally {
    await client.unbind().catch(() => undefined);
  }
  const id = first(e.sAMAccountName) || username;
  return {
    ok: true,
    user: {
      id: id.toLowerCase(),
      name: first(e.displayName) || id,
      department: first(e.department),
      title: first(e.title),
      email: first(e.mail),
      groups: all(e.memberOf).map(cn).filter((g) => /^iw_/i.test(g)),
    },
  };
}

// ---- Directory (for "my department" activity) -------------------------------------------------

export type DirectoryUser = { id: string; name: string; department: string };
let directory: { at: number; users: DirectoryUser[] } | null = null;
let directoryInflight: Promise<DirectoryUser[]> | null = null;
const DIRECTORY_TTL = 60 * 60_000;

export async function getDirectory(): Promise<DirectoryUser[]> {
  if (directory && Date.now() - directory.at < DIRECTORY_TTL) return directory.users;
  directoryInflight ??= withServiceClient(async (client, cfg) => {
    const { searchEntries } = await client.search(cfg.baseDn, {
      scope: "sub",
      filter: "(&(objectCategory=person)(objectClass=user))",
      attributes: ["sAMAccountName", "displayName", "department"],
      paged: { pageSize: 500 },
    });
    const users = searchEntries
      .map((e) => ({ id: first(e.sAMAccountName).toLowerCase(), name: first(e.displayName), department: first(e.department) }))
      .filter((u) => u.id);
    directory = { at: Date.now(), users };
    return users;
  }).finally(() => {
    directoryInflight = null;
  });
  return directoryInflight;
}

/** User ids sharing the given AD department (case-insensitive); empty when the department is unknown. */
export async function departmentMembers(department: string): Promise<string[]> {
  const dept = department.trim().toLowerCase();
  if (!dept) return [];
  return (await getDirectory()).filter((u) => u.department.trim().toLowerCase() === dept).map((u) => u.id);
}
