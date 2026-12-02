import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import { test } from "node:test";
import ts from "typescript";

function load(file, env = {}) {
  const source = fs.readFileSync(new URL(`../src/lib/${file}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const sandbox = {
    exports: {},
    Buffer,
    process: { env },
    require: (id) => {
      if (id === "node:crypto") return crypto;
      throw new Error(`unexpected import ${id}`);
    },
  };
  vm.runInNewContext(compiled, sandbox);
  return sandbox.exports;
}

const { PROCESSES, orderProcesses, processIdByKey, processOfPath } = load("processes.ts");
const session = load("server/session.ts", { NODE_ENV: "test" });
const { createLoginGuard } = load("server/login-guard.ts");
const ids = (list) => JSON.parse(JSON.stringify(list.map((p) => p.id)));

test("processes: own activity first (newest first), then department-only, rest grouped as other in registry order", () => {
  const { recent, other } = orderProcesses(PROCESSES, {
    "uniform-request": { dept: "2026-11-04T00:00:00Z", mineCount: 0, deptCount: 3 },
    "operational-request": { mine: "2026-10-01T00:00:00Z", dept: "2026-11-05T00:00:00Z", mineCount: 1, deptCount: 9 },
    "4m": { mine: "2026-11-01T00:00:00Z", mineCount: 2, deptCount: 0 },
  });
  assert.deepEqual(ids(recent), ["4m", "operational-request", "uniform-request"]);
  assert.deepEqual(ids(other), ["working-standard", "laptop-takeout"]);
});

test("processes: no activity puts everything into the other group", () => {
  const { recent, other } = orderProcesses(PROCESSES, {});
  assert.deepEqual(ids(recent), []);
  assert.deepEqual(ids(other), ids(PROCESSES));
});

test("processes: sub-process keys and detail routes map to their process", () => {
  assert.equal(processIdByKey("RelSecProcResult"), "4m");
  assert.equal(processIdByKey("RelSecWS"), "working-standard");
  assert.equal(processIdByKey("WS_assessment"), undefined);
  assert.equal(processOfPath("/4m/cases/4M-001"), "4m");
  assert.equal(processOfPath("/uniform-request/dashboard"), "uniform-request");
  assert.equal(processIdByKey("Laptop_Takeout"), "laptop-takeout");
  assert.equal(processOfPath("/laptop-takeout/dashboard"), "laptop-takeout");
  assert.equal(processOfPath("/4mx"), undefined);
});

const user = { id: "nguyen.van.a", name: "Nguyễn Văn A", department: "BTMV IT", title: "Engineer", email: "a@example.com", groups: ["iw_staff"] };
const secret = "s".repeat(32);

test("session: round-trips a signed user and rejects tampering, other secrets and expiry", () => {
  const now = Date.UTC(2026, 10, 5);
  const token = session.signSession(user, secret, now);
  assert.deepEqual(JSON.parse(JSON.stringify(session.verifySession(token, secret, now + 1000))), user);

  const [body, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ ...user, id: "admin", exp: now + 3_600_000 })).toString("base64url");
  assert.equal(session.verifySession(`${forged}.${sig}`, secret, now), null);
  assert.equal(session.verifySession(`${body}.${sig}x`, secret, now), null);
  assert.equal(session.verifySession(token, "t".repeat(32), now), null);
  assert.equal(session.verifySession(`${token}.extra`, secret, now), null);
  assert.equal(session.verifySession(token, secret, now + 12 * 3_600_000 + 1), null);
  assert.equal(session.verifySession(undefined, secret, now), null);
});

test("session: production refuses to run without a strong secret and cannot disable auth", () => {
  const prod = load("server/session.ts", { NODE_ENV: "production", IW_AUTH: "off", IW_SESSION_SECRET: "short" });
  assert.equal(prod.sessionSecret(), null);
  assert.equal(prod.authEnabled(), true);
  const dev = load("server/session.ts", { NODE_ENV: "development", IW_AUTH: "off" });
  assert.equal(dev.authEnabled(), false);
  assert.ok(dev.sessionSecret());
});

test("session: post-login redirect only allows same-site paths", () => {
  assert.equal(session.safeNext("/4m/cases?view=mine"), "/4m/cases?view=mine");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/login?next=/x", "", null]) assert.equal(session.safeNext(bad), "/");
});

test("login guard: locks a username after 5 failures for 15 minutes; success resets the counter", () => {
  const guard = createLoginGuard();
  const t0 = 1_000_000;
  for (let i = 1; i <= 4; i++) assert.equal(guard.fail("UserA", "10.0.0.1", t0 + i), 5 - i);
  guard.success("usera");
  assert.equal(guard.fail("usera", "10.0.0.1", t0 + 10), 4);
  for (let i = 0; i < 3; i++) guard.fail("usera", "10.0.0.1", t0 + 20 + i);
  assert.equal(guard.fail("usera", "10.0.0.1", t0 + 30), 0);
  assert.ok(guard.lockedFor("USERA", "10.0.0.2", t0 + 31) > 14 * 60_000);
  assert.equal(guard.lockedFor("userb", "10.0.0.2", t0 + 31), 0);
  assert.equal(guard.lockedFor("usera", "10.0.0.2", t0 + 30 + 15 * 60_000), 0);
});

test("login guard: one IP spraying many usernames gets locked", () => {
  const guard = createLoginGuard(5, 3);
  guard.fail("u1", "10.0.0.9", 1);
  guard.fail("u2", "10.0.0.9", 2);
  guard.fail("u3", "10.0.0.9", 3);
  assert.ok(guard.lockedFor("u4", "10.0.0.9", 4) > 0);
  assert.equal(guard.lockedFor("u4", "10.0.0.8", 4), 0);
});
