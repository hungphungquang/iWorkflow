import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { test } from "node:test";
import ts from "typescript";

function load(file) {
  const source = fs.readFileSync(new URL(`../src/lib/${file}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const sandbox = { exports: {} };
  vm.runInNewContext(compiled, sandbox);
  return sandbox.exports;
}

const {
  LAPTOP_ERRORS, LAPTOP_INFO, LAPTOP_IT_GROUP, LAPTOP_IT_MANAGER, LAPTOP_METHODS, LAPTOP_OPEN_STAGES, LAPTOP_TASKS, applyLaptopAction, buildLaptopDemo,
  createLaptopRequest, isLaptopDueByYearEnd, isLaptopReturnDueSoon, isLaptopReturnOverdue, laptopCanAct, laptopChecksFrom, laptopDaysPastPeriod, laptopDecision,
  laptopExpectedAssignee, laptopFlag, laptopInputFrom, laptopNeedsLeader, laptopReachedIndex, laptopStatus, laptopTaskStatus, laptopYear, laptopYears, summarizeLaptop,
} = load("laptop-takeout.ts");
const { laptopErrorText, laptopTakeoutMessages } = load("i18n-laptop-takeout.ts");
const now = "2026-11-05T09:00:00.000Z";
const plain = (value) => JSON.parse(JSON.stringify(value));
const input = (overrides = {}) => ({
  section: "8311", requestDate: "2026-11-05", purpose: " Họp khách hàng ", location: " Hà Nội ", periodFrom: "2026-11-06", periodTo: "2026-11-08",
  standardPc: true, standardMaker: " Dell ", standardNumber: " OA-1 ", nonStandardPc: false, nonStandardMaker: "x", nonStandardNumber: "y",
  info: ["document"], infoOther: "ignored", methods: ["storeInLaptop"], methodOther: "", bitlocker: true, ...overrides,
});
const act = (request, type, actor, people, extra = {}) => applyLaptopAction(request, { type, comment: "", ...extra }, actor, now, people);

test("task status, legacy buttons and inferred decisions", () => {
  assert.equal(laptopTaskStatus(true, "completed"), "completed");
  assert.equal(laptopTaskStatus(true, "Hủy"), "stopped");
  assert.equal(laptopTaskStatus(false, null), "pending");
  assert.equal(laptopDecision("P4M_Button_PD", "manager"), "approve");
  assert.equal(laptopDecision("P4M_Button_TC", "itCheck"), "reject");
  assert.equal(laptopDecision("P4M_Button_YCCS", "itManager"), "revise");
  assert.equal(laptopDecision(null, "manager", "request"), "revise");
  assert.equal(laptopDecision(null, "itCheck", "rejected"), "reject");
  assert.equal(laptopDecision(null, "itManager", "return"), "approve");
  assert.equal(laptopDecision("btnSave", "manager", "itCheck"), "");
  assert.equal(laptopDecision(null, "request"), "submit");
  assert.equal(laptopDecision(null, "return"), "returnInfo");
  assert.equal(laptopDecision(null, "itReturn"), "confirm");
  assert.equal(laptopDecision(null, "unknown"), "");
});

test("every BPMN task maps to a step and every step has a task", () => {
  for (const [key, stage] of Object.entries(LAPTOP_TASKS)) assert.ok(LAPTOP_OPEN_STAGES.includes(stage), key);
  for (const stage of LAPTOP_OPEN_STAGES) assert.ok(Object.values(LAPTOP_TASKS).includes(stage), stage);
});

test("eForm 0/1 and true/false flags become checked info and method keys", () => {
  assert.equal(laptopFlag("1"), true);
  assert.equal(laptopFlag(" TRUE "), true);
  assert.equal(laptopFlag("0"), false);
  assert.equal(laptopFlag(undefined), false);
  assert.deepEqual(plain(laptopChecksFrom({ Laptop_IIP: "1", Laptop_Other: "true", Laptop_Budget: "0", Laptop_USB: "1", Laptop_MethodOther: "1" })), {
    info: ["iip", "other"], methods: ["usb", "other"],
  });
});

test("leader sections go to LANH_DAO, IT steps to the IT group and the IT manager", () => {
  assert.equal(laptopNeedsLeader(" 8511i "), true);
  assert.equal(laptopNeedsLeader("8311"), false);
  const request = { requester: "req", manager: "mgr" };
  assert.deepEqual(plain(LAPTOP_OPEN_STAGES.map((stage) => laptopExpectedAssignee(request, stage))), ["req", "mgr", LAPTOP_IT_GROUP, LAPTOP_IT_MANAGER, "req", "mgr", LAPTOP_IT_GROUP, LAPTOP_IT_MANAGER]);
  assert.equal(laptopExpectedAssignee(request, "completed"), "");
});

test("demo happy path walks all 8 steps; any IT staff member may take the IT task", () => {
  const snapshot = buildLaptopDemo();
  const { people } = snapshot;
  let request = createLaptopRequest(input(), "lap-eng-1", now, snapshot);
  // Demo codes continue after the seeded ENG-2026-040…052.
  assert.equal(request.code, "ENG-2026-053");
  assert.equal(request.manager, "lap-mgr-eng");
  assert.equal(request.purpose, "Họp khách hàng");
  assert.equal(request.nonStandardMaker, "");
  assert.equal(request.infoOther, "");
  assert.deepEqual([request.stage, request.assignee], ["manager", "lap-mgr-eng"]);
  assert.equal(laptopCanAct(request, "lap-eng-1", people), false);
  assert.throws(() => act(request, "approve", "lap-eng-1", people), { message: LAPTOP_ERRORS.actor });

  request = act(request, "approve", "lap-mgr-eng", people);
  assert.deepEqual([request.stage, request.assignee], ["itCheck", LAPTOP_IT_GROUP]);
  assert.equal(laptopCanAct(request, "lap-it-2", people), true);
  assert.equal(laptopCanAct(request, LAPTOP_IT_MANAGER, people), false);
  request = act(request, "approve", "lap-it-2", people);
  request = act(request, "approve", LAPTOP_IT_MANAGER, people);
  assert.deepEqual([request.stage, request.assignee], ["return", "lap-eng-1"]);

  assert.throws(() => act(request, "returnInfo", "lap-eng-1", people, { returnDate: "", returnedDevices: true, noDataLeft: true }), { message: LAPTOP_ERRORS.returnDate });
  assert.throws(() => act(request, "returnInfo", "lap-eng-1", people, { returnDate: "2026-11-08", returnedDevices: true, noDataLeft: false }), { message: LAPTOP_ERRORS.returnConfirm });
  request = act(request, "returnInfo", "lap-eng-1", people, { returnDate: "2026-11-08", returnedDevices: true, noDataLeft: true });
  assert.deepEqual([request.stage, request.returnDate], ["managerReturn", "2026-11-08"]);
  assert.throws(() => act(request, "approve", "lap-mgr-eng", people), { message: LAPTOP_ERRORS.action });
  request = act(request, "confirm", "lap-mgr-eng", people);
  request = act(request, "confirm", "lap-it-1", people);
  request = act(request, "confirm", LAPTOP_IT_MANAGER, people);
  assert.equal(laptopStatus(request), "completed");
  assert.equal(laptopReachedIndex(request), LAPTOP_OPEN_STAGES.length);
  assert.deepEqual(plain(request.history.map((event) => event.decision)), ["submit", "approve", "approve", "approve", "returnInfo", "confirm", "confirm", "confirm"]);
  assert.ok(request.history.every((event) => event.status === "completed"));
  assert.throws(() => act(request, "confirm", LAPTOP_IT_MANAGER, people), { message: LAPTOP_ERRORS.ended });
});

test("revise returns the form to the requester, reject ends it; both need a comment", () => {
  const snapshot = buildLaptopDemo();
  const { people } = snapshot;
  const request = createLaptopRequest(input({ section: "8511I" }), "lap-cal-1", now, snapshot);
  assert.equal(request.manager, "lap-lead-cal");
  assert.throws(() => act(request, "revise", "lap-lead-cal", people), { message: LAPTOP_ERRORS.comment });
  const revised = act(request, "revise", "lap-lead-cal", people, { comment: "Ghi rõ khách hàng" });
  assert.deepEqual([revised.stage, revised.assignee], ["request", "lap-cal-1"]);
  const resubmitted = applyLaptopAction(revised, { type: "submit", input: { ...laptopInputFrom(revised), purpose: "Hiệu chuẩn tại khách hàng A" } }, "lap-cal-1", now, people);
  assert.deepEqual([resubmitted.stage, resubmitted.purpose], ["manager", "Hiệu chuẩn tại khách hàng A"]);
  const rejected = act(resubmitted, "reject", "lap-lead-cal", people, { comment: "Không cần thiết" });
  assert.equal(laptopStatus(rejected), "rejected");
  assert.equal(rejected.assignee, "");
  assert.equal(rejected.history.at(-1).comment, "Không cần thiết");
});

test("form validation", () => {
  const { people } = buildLaptopDemo();
  const check = (overrides, requester = "lap-eng-1") => () => createLaptopRequest(input(overrides), requester, now, { ...buildLaptopDemo(), people });
  assert.throws(check({ location: " " }), { message: LAPTOP_ERRORS.required });
  assert.throws(check({ section: "9999" }), { message: LAPTOP_ERRORS.section });
  assert.throws(check({}, "lap-mgr-eng"), { message: LAPTOP_ERRORS.section });
  assert.throws(check({ periodTo: "2026-11-01" }), { message: LAPTOP_ERRORS.period });
  assert.throws(check({ standardPc: false }), { message: LAPTOP_ERRORS.computer });
  assert.throws(check({ nonStandardPc: true, nonStandardMaker: "" }), { message: LAPTOP_ERRORS.computer });
  assert.throws(check({ methods: [] }), { message: LAPTOP_ERRORS.info });
  assert.throws(check({ info: ["other"], infoOther: " " }), { message: LAPTOP_ERRORS.other });
  assert.throws(check({ bitlocker: false }), { message: LAPTOP_ERRORS.bitlocker });
});

test("period end counts calendar days in Vietnam time: expired from the day after Period To, due soon up to 7 days ahead", () => {
  const out = (periodTo) => ({ stage: "return", periodTo });
  assert.equal(laptopDaysPastPeriod(out("2026-11-05"), "2026-11-05T16:59:00.000Z"), 0);
  assert.equal(laptopDaysPastPeriod(out("2026-11-05"), "2026-11-05T17:00:00.000Z"), 1);
  assert.equal(laptopDaysPastPeriod(out("2026-11-08"), now), -3);
  assert.equal(laptopDaysPastPeriod(out(""), now), null);
  assert.equal(isLaptopReturnOverdue(out("2026-11-04"), now), true);
  assert.equal(isLaptopReturnOverdue(out("2026-11-05"), now), false);
  assert.equal(isLaptopReturnOverdue({ stage: "managerReturn", periodTo: "2026-01-01" }, now), false);
  assert.equal(isLaptopReturnDueSoon(out("2026-11-05"), now), true);
  assert.equal(isLaptopReturnDueSoon(out("2026-11-12"), now), true);
  assert.equal(isLaptopReturnDueSoon(out("2026-11-13"), now), false);
  assert.equal(isLaptopReturnDueSoon(out("2026-11-04"), now), false);
});

test("dashboard counts laptops out and lists expired ones most overdue first", () => {
  const snapshot = buildLaptopDemo();
  const { outstanding } = summarizeLaptop(snapshot, 3);
  assert.deepEqual(
    [outstanding.out, outstanding.expired, outstanding.dueSoon, outstanding.inPeriod, outstanding.approving, outstanding.returnChecking],
    [5, 3, 1, 2, 5, 3],
  );
  assert.deepEqual(plain(outstanding.expiredList.map((request) => request.code)), ["ENG-2025-054", "ENG-2026-044", "ExtCal-2026-047"]);
  assert.deepEqual(plain(outstanding.dueSoonList.map((request) => request.code)), ["ExtCal-2026-046"]);
  assert.deepEqual(plain(outstanding.expiredAging), [{ key: "7", value: 1 }, { key: "30", value: 0 }, { key: "90", value: 1 }, { key: "365", value: 0 }, { key: "older", value: 1 }]);
  assert.deepEqual(plain(outstanding.departments), [{ name: "ENG", out: 3, expired: 2 }, { name: "ExtCal", out: 2, expired: 1 }]);
  const extCal = summarizeLaptop(snapshot, 12, "ExtCal").outstanding;
  assert.deepEqual([extCal.out, extCal.expired, extCal.dueSoon], [2, 1, 1]);
});

test("start years follow Vietnam time; a year view scopes the cohort, months and backlog to that year", () => {
  assert.equal(laptopYear("2025-12-31T16:59:59.000Z"), 2025);
  assert.equal(laptopYear("2025-12-31T17:00:00.000Z"), 2026);
  assert.ok(Number.isNaN(laptopYear("")));
  const snapshot = buildLaptopDemo();
  assert.deepEqual(plain(laptopYears(snapshot)), [2026, 2025]);
  const year = summarizeLaptop(snapshot, { year: 2026 });
  assert.equal(year.since, "2025-12-31T17:00:00.000Z");
  assert.equal(year.until, snapshot.loadedAt);
  assert.deepEqual([year.started, year.backlog, year.monthly.length, year.monthly.at(-1).key], [14, 12, 11, "2026-11"]);
  assert.deepEqual([year.outstanding.out, year.outstanding.expired], [4, 2]);
  const previous = summarizeLaptop(snapshot, { year: 2025 });
  assert.deepEqual([previous.started, previous.backlog, previous.monthly.length, previous.until], [1, 1, 12, "2025-12-31T16:59:59.999Z"]);
  assert.deepEqual(plain(previous.outstanding.expiredList.map((request) => request.code)), ["ENG-2025-054"]);
  // Recent months keep every unfinished request, whatever its start year.
  assert.equal(summarizeLaptop(snapshot, 3).outstanding.out, 5);
});

test("yearly summary and the year-end push on the current year's backlog", () => {
  const snapshot = buildLaptopDemo();
  snapshot.requests = snapshot.requests.map((request) => request.code === "ENG-2026-045" ? { ...request, periodTo: "2027-01-15" } : request);
  const { yearly, yearEnd } = summarizeLaptop(snapshot, { year: 2026 });
  assert.deepEqual(plain(yearly), [
    { year: 2026, started: 14, completed: 1, closed: 1, pending: 12, out: 4, expired: 2, completionRate: 1 / 14 * 100 },
    { year: 2025, started: 1, completed: 0, closed: 0, pending: 1, out: 1, expired: 1, completionRate: 0 },
  ]);
  assert.deepEqual(plain(yearEnd), {
    year: 2026, lastDay: "2026-12-31", daysLeft: 56, pending: 12, out: 4, expired: 2, dueByYearEnd: 1, carryOver: 1,
    approving: 5, returnChecking: 3, earlier: 1, earlierExpired: 1,
  });
  assert.equal(summarizeLaptop({ ...snapshot, loadedAt: "2026-12-31T10:00:00.000Z" }).yearEnd.daysLeft, 0);
  assert.equal(isLaptopDueByYearEnd({ stage: "return", periodTo: "2026-12-31" }, now), true);
  assert.equal(isLaptopDueByYearEnd({ stage: "return", periodTo: "2026-11-04" }, now), false);
  assert.equal(isLaptopDueByYearEnd({ stage: "managerReturn", periodTo: "2026-12-01" }, now), false);
});

test("vi/en messages cover every stage, step, check box and error", () => {
  for (const messages of Object.values(laptopTakeoutMessages)) {
    for (const stage of [...LAPTOP_OPEN_STAGES, "completed", "rejected", "cancelled", "unknown"]) assert.ok(messages.stages[stage], stage);
    for (const stage of [...LAPTOP_OPEN_STAGES, "unknown"]) assert.ok(messages.steps[stage], stage);
    for (const { key } of LAPTOP_INFO) assert.ok(messages.info[key], key);
    for (const { key } of LAPTOP_METHODS) assert.ok(messages.methods[key], key);
  }
  for (const message of Object.values(LAPTOP_ERRORS)) {
    assert.equal(laptopErrorText(message, "vi"), message);
    assert.notEqual(laptopErrorText(message, "en"), laptopTakeoutMessages.en.form.failed, message);
  }
});
