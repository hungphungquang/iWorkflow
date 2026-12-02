// Take-out Laptop / Important Information Application Form – an employee asks to take a company computer or important
// data out of the plant. The section manager, an IT staff member (group iw_it) and the IT manager (151A) approve, then
// after use the requester enters the return information, which the same three roles check before the case closes.
// Stage keys, gateways and assignees follow the production BPMN (Laptop_Takeout v8, deployment 3030244, verified on
// iw_prod 2026-11-06); older versions use the same ten task keys.
// This module must stay free of runtime imports: the unit tests evaluate it in isolation.

export const LAPTOP_PROCESS_KEY = "Laptop_Takeout";
export const LAPTOP_REJECT_ACTIVITY = "sid-10B6E118-AF00-4A0A-88E3-82A65C81B77E";
/** IT staff steps are candidate-group tasks: unclaimed tasks have no assignee. */
export const LAPTOP_IT_GROUP = "iw_it";
/** IT manager (151A) steps have a hard-coded assignee in the BPMN. */
export const LAPTOP_IT_MANAGER = "hung.phungquang";
/** Sections whose manager steps go to Laptop_Section_LANH_DAO instead of Laptop_Section_DAI_DIEN (BPMN gateway). */
export const LAPTOP_LEADER_SECTIONS = ["8511I", "8511L", "8511H"];
export const LAPTOP_DUE_DAYS = 2;
/** A laptop still out whose period of use ends within this many days is "due soon". */
export const LAPTOP_DUE_SOON_DAYS = 7;

export const LAPTOP_OPEN_STAGES = ["request", "manager", "itCheck", "itManager", "return", "managerReturn", "itReturn", "itManagerReturn"] as const;
export type LaptopOpenStage = (typeof LAPTOP_OPEN_STAGES)[number];
export type LaptopStage = LaptopOpenStage | "completed" | "rejected" | "cancelled" | "unknown";
export type LaptopStatus = "open" | "completed" | "rejected" | "cancelled";
export const LAPTOP_STATUSES: LaptopStatus[] = ["open", "completed", "rejected", "cancelled"];
/** Steps with approve / revise / reject buttons (P4M_Button_PDTC). */
export const LAPTOP_APPROVAL_STAGES: LaptopOpenStage[] = ["manager", "itCheck", "itManager"];
/** Steps that only check the return information (single complete button). */
export const LAPTOP_RETURN_CHECK_STAGES: LaptopOpenStage[] = ["managerReturn", "itReturn", "itManagerReturn"];

export const LAPTOP_TASKS: Record<string, LaptopOpenStage> = {
  "sid-241D48A2-F21B-49CA-8059-714205966A44": "request",
  "sid-3C1BBD3F-A1BD-416D-96E9-0A0D806A620D": "manager",
  "sid-6BA9DF00-7603-4BC6-910A-393E8F9FC98D": "manager",
  "sid-C8EA4E61-79CB-4FFA-A3CA-69D48A225B31": "itCheck",
  "sid-F9B8B0E0-3CA4-4099-8A5C-16AAC382F34C": "itManager",
  "sid-2C7C59E0-B060-4B14-8E1A-CFCDE96F34E3": "return",
  "sid-7EA4FB9B-F567-44AD-BABC-C2A326E3D8AC": "managerReturn",
  "sid-34651128-488D-46AF-AAB1-41F70CFF5634": "managerReturn",
  "sid-E7FBE914-B735-4539-8F00-1CAC46ABECFE": "itReturn",
  "sid-17A9AE6C-28D0-445C-89A6-16C19A758294": "itManagerReturn",
};

/** "6. Take out important information" checkboxes of the eForm. */
export const LAPTOP_INFO = [
  { key: "iip", field: "Laptop_IIP" }, { key: "budget", field: "Laptop_Budget" }, { key: "document", field: "Laptop_Document" },
  { key: "employee", field: "Laptop_Employee" }, { key: "engineering", field: "Laptop_Engineering" }, { key: "userId", field: "Laptop_UserID" },
  { key: "other", field: "Laptop_Other" },
] as const;
/** "Method / Devices" checkboxes of the eForm. */
export const LAPTOP_METHODS = [
  { key: "storeInLaptop", field: "Laptop_StoreInLaptop" }, { key: "dataCheck", field: "Laptop_DataCheck" }, { key: "portable", field: "Laptop_Portable" },
  { key: "usb", field: "Laptop_USB" }, { key: "printed", field: "Laptop_Printed" }, { key: "mo", field: "Laptop_MO" }, { key: "cdrom", field: "Laptop_CDROM" },
  { key: "floppy", field: "Laptop_Floppy" }, { key: "other", field: "Laptop_MethodOther" },
] as const;
export type LaptopInfoKey = (typeof LAPTOP_INFO)[number]["key"];
export type LaptopMethodKey = (typeof LAPTOP_METHODS)[number]["key"];

export type LaptopDecision = "submit" | "approve" | "revise" | "reject" | "returnInfo" | "confirm" | "";
export type LaptopTaskStatus = "completed" | "pending" | "stopped";
export type LaptopEvent = { at: string; actor: string; stage: LaptopOpenStage | "unknown"; decision: LaptopDecision; status: LaptopTaskStatus; comment: string };
export type LaptopPerson = { id: string; name: string; role?: "requester" | "manager" | "itStaff" | "itManager"; section?: string };

/** Form content entered by the requester (sections 1–6 and the check list). */
export type LaptopForm = {
  section: string;
  requestDate: string;
  purpose: string;
  location: string;
  periodFrom: string;
  periodTo: string;
  standardPc: boolean;
  standardMaker: string;
  standardNumber: string;
  nonStandardPc: boolean;
  nonStandardMaker: string;
  nonStandardNumber: string;
  info: LaptopInfoKey[];
  infoOther: string;
  methods: LaptopMethodKey[];
  methodOther: string;
  bitlocker: boolean;
};

export type LaptopRequest = LaptopForm & {
  id: string;
  code: string;
  department: string;
  sectionName: string;
  /** "1. Requester Name - Code" as typed on the form (P4MForm_Title). */
  requesterLabel: string;
  returnDate: string;
  returnedDevices: boolean;
  noDataLeft: boolean;
  requester: string;
  manager: string;
  stage: LaptopStage;
  assignee: string;
  startedAt: string;
  dueAt: string;
  endedAt: string;
  endReason: string;
  lastActivityAt: string;
  history: LaptopEvent[];
  attachments: { id: string; name: string; url?: string }[];
};

export type LaptopSnapshot = { source: "demo" | "iw_prod"; loadedAt: string; requests: LaptopRequest[]; people: LaptopPerson[] };

/** Boolean eForm variables are stored as long 0/1 (older CORE#DATA values as "true"/"false"). */
export function laptopFlag(value: string | undefined) {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

/** Checked information types and devices from eForm variables. */
export function laptopChecksFrom(fields: Record<string, string | undefined>) {
  return {
    info: LAPTOP_INFO.filter(({ field }) => laptopFlag(fields[field])).map(({ key }) => key) as LaptopInfoKey[],
    methods: LAPTOP_METHODS.filter(({ field }) => laptopFlag(fields[field])).map(({ key }) => key) as LaptopMethodKey[],
  };
}

export function laptopTaskStatus(ended: boolean, reason: string | null): LaptopTaskStatus {
  if (!ended) return "pending";
  const normalized = reason?.trim().toLowerCase();
  return normalized && normalized !== "completed" ? "stopped" : "completed";
}

/**
 * Maps the legacy eForm button (user_action.action) of a finished task to a decision. Revisions and some rejections
 * leave no button record, so approver steps without one are inferred from what followed: back to the request step
 * means revise, the reject end event means reject.
 */
export function laptopDecision(action: string | null | undefined, stage: LaptopOpenStage | "unknown", following?: LaptopStage): LaptopDecision {
  if (action === "P4M_Button_PD") return "approve";
  if (action === "P4M_Button_TC") return "reject";
  if (action === "P4M_Button_YCCS") return "revise";
  if (stage === "unknown") return "";
  if (stage === "request") return "submit";
  if (stage === "return") return "returnInfo";
  if (LAPTOP_RETURN_CHECK_STAGES.includes(stage)) return "confirm";
  if (following === "request") return "revise";
  if (following === "rejected") return "reject";
  return action ? "" : "approve";
}

export function laptopStatus(request: Pick<LaptopRequest, "stage">): LaptopStatus {
  return request.stage === "completed" || request.stage === "rejected" || request.stage === "cancelled" ? request.stage : "open";
}

export function isLaptopOverdue(request: LaptopRequest, now: string) {
  return laptopStatus(request) === "open" && !!request.dueAt && Date.parse(request.dueAt) < Date.parse(now);
}

/** No task started or finished for more than a year (same definition as the abandoned-instances report). */
export function isLaptopStale(request: LaptopRequest, now: string) {
  return laptopStatus(request) === "open" && Date.parse(request.lastActivityAt || request.startedAt) < Date.parse(now) - 365 * 86400000;
}

/** Approved and taken out: the case waits for the requester to enter the return information. */
export function isLaptopOut(request: Pick<LaptopRequest, "stage">) {
  return request.stage === "return";
}

/**
 * Calendar days from "Period To" to today in Vietnam time: 1 = ended yesterday, 0 = last day is today, -3 = ends in 3 days.
 * null without a valid date.
 */
export function laptopDaysPastPeriod(request: Pick<LaptopRequest, "periodTo">, now: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(request.periodTo)) return null;
  const end = Date.parse(`${request.periodTo}T00:00:00.000Z`);
  const today = Date.parse(`${new Date(Date.parse(now) + 7 * 3600000).toISOString().slice(0, 10)}T00:00:00.000Z`);
  return Number.isFinite(end) && Number.isFinite(today) ? Math.round((today - end) / 86400000) : null;
}

/** The approved period of use has ended but the requester has not entered the return information yet. */
export function isLaptopReturnOverdue(request: LaptopRequest, now: string) {
  if (!isLaptopOut(request)) return false;
  const days = laptopDaysPastPeriod(request, now);
  return days !== null && days > 0;
}

/** Still out and within the period, whose last day is today or one of the next {@link LAPTOP_DUE_SOON_DAYS} days. */
export function isLaptopReturnDueSoon(request: LaptopRequest, now: string) {
  if (!isLaptopOut(request)) return false;
  const days = laptopDaysPastPeriod(request, now);
  return days !== null && days <= 0 && days >= -LAPTOP_DUE_SOON_DAYS;
}

const VN_OFFSET = 7 * 3600000;

/** Calendar year of a timestamp in Vietnam time; NaN without a valid timestamp. */
export function laptopYear(at: string) {
  const time = Date.parse(at);
  return Number.isFinite(time) ? new Date(time + VN_OFFSET).getUTCFullYear() : NaN;
}

/** A calendar year in Vietnam time: `from` inclusive, `to` exclusive. */
export function laptopYearRange(year: number) {
  return { from: new Date(Date.UTC(year, 0, 1) - VN_OFFSET).toISOString(), to: new Date(Date.UTC(year + 1, 0, 1) - VN_OFFSET).toISOString() };
}

/** Years in which requests were started, plus the current year, newest first. */
export function laptopYears(snapshot: Pick<LaptopSnapshot, "loadedAt" | "requests">) {
  const years = new Set(snapshot.requests.map((request) => laptopYear(request.startedAt)).filter(Number.isFinite));
  years.add(laptopYear(snapshot.loadedAt));
  return [...years].sort((left, right) => right - left);
}

/** Still out, not expired yet, and the period of use ends before the end of the current year. */
export function isLaptopDueByYearEnd(request: LaptopRequest, now: string) {
  const days = laptopDaysPastPeriod(request, now);
  return isLaptopOut(request) && days !== null && days <= 0 && request.periodTo <= `${laptopYear(now)}-12-31`;
}

export function laptopNeedsLeader(section: string) {
  return LAPTOP_LEADER_SECTIONS.includes(section.trim().toUpperCase());
}

export function laptopExpectedAssignee(request: Pick<LaptopRequest, "requester" | "manager">, stage: LaptopStage) {
  if (stage === "request" || stage === "return") return request.requester;
  if (stage === "manager" || stage === "managerReturn") return request.manager;
  if (stage === "itCheck" || stage === "itReturn") return LAPTOP_IT_GROUP;
  if (stage === "itManager" || stage === "itManagerReturn") return LAPTOP_IT_MANAGER;
  return "";
}

/** The assignee may act; an unclaimed IT staff task can be taken by any IT staff member. */
export function laptopCanAct(request: LaptopRequest, actor: string, people: LaptopPerson[]) {
  if (!actor || laptopStatus(request) !== "open") return false;
  if (actor === request.assignee) return true;
  return request.assignee === LAPTOP_IT_GROUP && (request.stage === "itCheck" || request.stage === "itReturn")
    && people.some((person) => person.id === actor && person.role === "itStaff");
}

/** Highest step index reached on {@link LAPTOP_OPEN_STAGES}, used for the progress tracker. */
export function laptopReachedIndex(request: Pick<LaptopRequest, "stage" | "history">) {
  const path = LAPTOP_OPEN_STAGES as readonly string[];
  if (request.stage === "completed") return path.length;
  const current = path.indexOf(request.stage);
  if (current >= 0) return current;
  return Math.max(0, ...request.history.map((event) => path.indexOf(event.stage)));
}

export function laptopPeriodStart(now: string, months: number) {
  const date = new Date(now);
  const target = new Date(date);
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target.toISOString();
}

const DAY = 86400000;
const ageDays = (from: string, now: number) => Math.max(0, (now - Date.parse(from)) / DAY);
const ASSIGNED_STAGES: LaptopStage[] = [...LAPTOP_APPROVAL_STAGES, ...LAPTOP_RETURN_CHECK_STAGES];
const vnMonth = (at: string) => { const time = Date.parse(at); return Number.isFinite(time) ? new Date(time + VN_OFFSET).toISOString().slice(0, 7) : ""; };

/** Recent months, or one calendar year (Vietnam time) that also scopes the backlog and laptops-out figures. */
export type LaptopPeriod = 3 | 6 | 12 | { year: number };

export function summarizeLaptop(snapshot: LaptopSnapshot, period: LaptopPeriod = 12, department = "") {
  const now = Date.parse(snapshot.loadedAt);
  const year = typeof period === "object" ? period.year : null;
  const range = year === null ? null : laptopYearRange(year);
  const since = range ? range.from : laptopPeriodStart(snapshot.loadedAt, period as number);
  const end = range ? Math.min(now, Date.parse(range.to) - 1) : now;
  const until = new Date(end).toISOString();
  const yearOf = (request: LaptopRequest) => laptopYear(request.startedAt);
  const selected = snapshot.requests.filter((request) => !department || request.department === department);
  const cohort = selected.filter((request) => Date.parse(request.startedAt) >= Date.parse(since) && Date.parse(request.startedAt) <= end);
  const withStatus = (list: LaptopRequest[], status: LaptopStatus) => list.filter((request) => laptopStatus(request) === status);
  const completed = withStatus(cohort, "completed");
  const open = withStatus(cohort, "open");
  const overdue = (request: LaptopRequest) => isLaptopOverdue(request, snapshot.loadedAt);
  const expiredNow = (request: LaptopRequest) => isLaptopReturnOverdue(request, snapshot.loadedAt);
  const durations = completed.map((request) => (Date.parse(request.endedAt) - Date.parse(request.startedAt)) / DAY).filter((days) => Number.isFinite(days) && days >= 0);
  const currentYear = laptopYear(snapshot.loadedAt);
  const currentMonth = new Date(now + VN_OFFSET).getUTCMonth();
  const start = year === null ? new Date(since) : new Date(Date.UTC(year, 0, 1));
  const monthCount = year === null ? (period as number) + 1 : year === currentYear ? currentMonth + 1 : 12;
  const monthly = Array.from({ length: monthCount }, (_, index) => {
    const month = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1));
    const key = month.toISOString().slice(0, 7);
    return { key, label: `${month.getUTCMonth() + 1}/${String(month.getUTCFullYear()).slice(-2)}`, value: cohort.filter((request) => vnMonth(request.startedAt) === key).length, secondary: completed.filter((request) => vnMonth(request.endedAt) === key).length };
  });
  const openStages = [...LAPTOP_OPEN_STAGES, "unknown"] as const;
  // A year view looks at that year's backlog only; a recent-months view keeps every unfinished request.
  const pool = year === null ? selected : selected.filter((request) => yearOf(request) === year);
  const backlog = withStatus(pool, "open").filter((request) => Date.parse(request.startedAt) <= now);
  const departments = [...new Set(selected.map((request) => request.department))].map((name) => {
    const started = cohort.filter((request) => request.department === name);
    const pending = withStatus(started, "open");
    return {
      name, started: started.length, completed: withStatus(started, "completed").length, pending: pending.length,
      overdue: pending.filter(overdue).length, backlog: backlog.filter((request) => request.department === name).length,
    };
  }).sort((left, right) => right.overdue - left.overdue || right.pending - left.pending || right.started - left.started || left.name.localeCompare(right.name));
  const assigned = backlog.filter((request) => ASSIGNED_STAGES.includes(request.stage));
  const approvers = [...new Set(assigned.map((request) => request.assignee))].map((id) => {
    const waiting = assigned.filter((request) => request.assignee === id);
    return { id, pending: waiting.length, overdue: waiting.filter(overdue).length };
  }).sort((left, right) => right.pending - left.pending || left.id.localeCompare(right.id));
  const aging = [
    { key: "7", value: backlog.filter((request) => ageDays(request.startedAt, now) <= 7).length },
    { key: "30", value: backlog.filter((request) => ageDays(request.startedAt, now) > 7 && ageDays(request.startedAt, now) <= 30).length },
    { key: "90", value: backlog.filter((request) => ageDays(request.startedAt, now) > 30 && ageDays(request.startedAt, now) <= 90).length },
    { key: "365", value: backlog.filter((request) => ageDays(request.startedAt, now) > 90 && ageDays(request.startedAt, now) <= 365).length },
    { key: "older", value: backlog.filter((request) => ageDays(request.startedAt, now) > 365).length },
  ];
  // What was taken out, counted on requests that were not rejected or cancelled.
  const effective = cohort.filter((request) => laptopStatus(request) === "open" || laptopStatus(request) === "completed");
  const info = LAPTOP_INFO.map(({ key }) => ({ key, value: effective.filter((request) => request.info.includes(key)).length })).sort((left, right) => right.value - left.value);
  const methods = LAPTOP_METHODS.map(({ key }) => ({ key, value: effective.filter((request) => request.methods.includes(key)).length })).sort((left, right) => right.value - left.value);
  const attention = open.filter(overdue).sort((left, right) => left.dueAt.localeCompare(right.dueAt) || left.startedAt.localeCompare(right.startedAt));
  // Laptops currently outside the company: every open case past the approvals, regardless of when it started.
  const out = backlog.filter(isLaptopOut);
  const pastDays = (request: LaptopRequest) => laptopDaysPastPeriod(request, snapshot.loadedAt) ?? -Infinity;
  const expired = out.filter(expiredNow)
    .sort((left, right) => pastDays(right) - pastDays(left) || left.code.localeCompare(right.code));
  const dueSoon = out.filter((request) => isLaptopReturnDueSoon(request, snapshot.loadedAt))
    .sort((left, right) => left.periodTo.localeCompare(right.periodTo) || left.code.localeCompare(right.code));
  const outstanding = {
    out: out.length, expired: expired.length, dueSoon: dueSoon.length, inPeriod: out.length - expired.length,
    approving: backlog.filter((request) => request.stage === "request" || LAPTOP_APPROVAL_STAGES.includes(request.stage as LaptopOpenStage)).length,
    returnChecking: backlog.filter((request) => LAPTOP_RETURN_CHECK_STAGES.includes(request.stage as LaptopOpenStage)).length,
    expiredAging: [
      { key: "7", value: expired.filter((request) => pastDays(request) <= 7).length },
      { key: "30", value: expired.filter((request) => pastDays(request) > 7 && pastDays(request) <= 30).length },
      { key: "90", value: expired.filter((request) => pastDays(request) > 30 && pastDays(request) <= 90).length },
      { key: "365", value: expired.filter((request) => pastDays(request) > 90 && pastDays(request) <= 365).length },
      { key: "older", value: expired.filter((request) => pastDays(request) > 365).length },
    ],
    departments: [...new Set(out.map((request) => request.department))].map((name) => ({
      name, out: out.filter((request) => request.department === name).length, expired: expired.filter((request) => request.department === name).length,
    })).sort((left, right) => right.expired - left.expired || right.out - left.out || left.name.localeCompare(right.name)),
    expiredList: expired, dueSoonList: dueSoon,
  };
  // Every start year (department filter only), newest first.
  const yearly = laptopYears({ loadedAt: snapshot.loadedAt, requests: selected }).map((value) => {
    const started = selected.filter((request) => yearOf(request) === value);
    const done = withStatus(started, "completed").length;
    const pending = withStatus(started, "open");
    const taken = pending.filter(isLaptopOut);
    return {
      year: value, started: started.length, completed: done, closed: withStatus(started, "rejected").length + withStatus(started, "cancelled").length,
      pending: pending.length, out: taken.length, expired: taken.filter(expiredNow).length, completionRate: started.length ? done / started.length * 100 : null,
    };
  });
  // Year-end push: what is still open from the current year, and what is left over from earlier years.
  const thisYear = withStatus(selected, "open").filter((request) => yearOf(request) === currentYear);
  const earlier = withStatus(selected, "open").filter((request) => yearOf(request) < currentYear);
  const thisYearOut = thisYear.filter(isLaptopOut);
  const yearEnd = {
    year: currentYear, lastDay: `${currentYear}-12-31`,
    daysLeft: Math.max(0, -(laptopDaysPastPeriod({ periodTo: `${currentYear}-12-31` }, snapshot.loadedAt) ?? 0)),
    pending: thisYear.length, out: thisYearOut.length, expired: thisYearOut.filter(expiredNow).length,
    dueByYearEnd: thisYearOut.filter((request) => isLaptopDueByYearEnd(request, snapshot.loadedAt)).length,
    carryOver: thisYearOut.filter((request) => request.periodTo > `${currentYear}-12-31`).length,
    approving: thisYear.filter((request) => request.stage === "request" || LAPTOP_APPROVAL_STAGES.includes(request.stage as LaptopOpenStage)).length,
    returnChecking: thisYear.filter((request) => LAPTOP_RETURN_CHECK_STAGES.includes(request.stage as LaptopOpenStage)).length,
    earlier: earlier.length, earlierExpired: earlier.filter(expiredNow).length,
  };
  return {
    since, until, year, cohort, started: cohort.length, completed: completed.length, pending: open.length, overdue: open.filter(overdue).length,
    rejected: withStatus(cohort, "rejected").length, cancelled: withStatus(cohort, "cancelled").length,
    completionRate: cohort.length ? completed.length / cohort.length * 100 : null,
    averageDays: durations.length ? durations.reduce((total, days) => total + days, 0) / durations.length : null,
    statuses: LAPTOP_STATUSES.map((status) => ({ status, value: withStatus(cohort, status).length })),
    stages: openStages.map((stage) => ({ stage, value: open.filter((request) => request.stage === stage).length })),
    info, methods, effective: effective.length, monthly, departments, approvers, attention, outstanding,
    backlog: backlog.length, backlogOverdue: backlog.filter(overdue).length,
    backlogStale: backlog.filter((request) => isLaptopStale(request, snapshot.loadedAt)).length,
    backlogStages: openStages.map((stage) => ({ stage, value: backlog.filter((request) => request.stage === stage).length })),
    aging, yearly, yearEnd,
  };
}

export type DepartmentSortKey = "name" | "started" | "completed" | "pending" | "overdue" | "backlog";
export type DepartmentSort = { key: DepartmentSortKey; direction: "asc" | "desc" };

export function sortLaptopDepartments(departments: ReturnType<typeof summarizeLaptop>["departments"], sort: DepartmentSort | null) {
  if (!sort) return [...departments];
  return [...departments].sort((left, right) => {
    const comparison = sort.key === "name" ? left.name.localeCompare(right.name, "vi", { numeric: true }) : left[sort.key] - right[sort.key];
    return (sort.direction === "asc" ? comparison : -comparison) || left.name.localeCompare(right.name, "vi", { numeric: true });
  });
}

// ---------------------------------------------------------------------------------------------
// Demo workflow (mirrors the BPMN gateways; production data is never modified)
// ---------------------------------------------------------------------------------------------

/** Demo sections: ExtCal (8511I) goes to its leader (LANH_DAO), ENG (8311) to its representative (DAI_DIEN). */
export const LAPTOP_DEMO_SECTIONS = [{ code: "8311", name: "ENG" }, { code: "8511I", name: "ExtCal" }];

export type LaptopAction =
  | { type: "submit"; input: LaptopForm; comment?: string }
  | { type: "approve" | "revise" | "reject"; comment: string }
  | { type: "returnInfo"; returnDate: string; returnedDevices: boolean; noDataLeft: boolean; comment?: string }
  | { type: "confirm"; comment?: string };

export const LAPTOP_ERRORS = {
  ended: "Hồ sơ đã kết thúc hoặc không thể xử lý.",
  actor: "Bạn không phải người xử lý bước hiện tại.",
  action: "Thao tác không phù hợp với bước hiện tại.",
  comment: "Vui lòng nhập ý kiến khi yêu cầu chỉnh sửa hoặc từ chối.",
  required: "Vui lòng chọn bộ phận và nhập mục đích, địa điểm sử dụng.",
  section: "Bộ phận chưa có quản lý phê duyệt.",
  period: "Vui lòng nhập thời gian sử dụng hợp lệ (ngày kết thúc không trước ngày bắt đầu).",
  computer: "Vui lòng chọn loại máy tính và nhập hãng sản xuất, số OA.",
  info: "Vui lòng chọn ít nhất một loại thông tin quan trọng và một phương thức mang ra.",
  other: "Vui lòng ghi rõ nội dung cho mục \"Khác\" đã chọn.",
  bitlocker: "Vui lòng xác nhận dữ liệu được bảo vệ (Bitlocker, thiết bị mã hóa, mật khẩu Zip...).",
  returnDate: "Vui lòng nhập ngày trả máy.",
  returnConfirm: "Vui lòng xác nhận đã trả máy tính / thiết bị và không để lại dữ liệu quan trọng.",
} as const;

function sectionInfo(section: string, people: LaptopPerson[]) {
  const code = section.trim().toUpperCase();
  const known = LAPTOP_DEMO_SECTIONS.find((entry) => entry.code === code);
  const manager = people.find((person) => person.role === "manager" && person.section === code);
  return { code, name: known?.name ?? code, manager: manager?.id ?? "" };
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

export function validateLaptopInput(input: LaptopForm, requester: string, people: LaptopPerson[]) {
  if (![input.section, input.purpose, input.location].every((value) => value.trim())) throw new Error(LAPTOP_ERRORS.required);
  const section = sectionInfo(input.section, people);
  if (!section.manager || section.manager === requester) throw new Error(LAPTOP_ERRORS.section);
  if (!isDate(input.periodFrom) || !isDate(input.periodTo) || input.periodTo < input.periodFrom) throw new Error(LAPTOP_ERRORS.period);
  const described = (checked: boolean, maker: string, number: string) => !checked || (!!maker.trim() && !!number.trim());
  if ((!input.standardPc && !input.nonStandardPc) || !described(input.standardPc, input.standardMaker, input.standardNumber)
    || !described(input.nonStandardPc, input.nonStandardMaker, input.nonStandardNumber)) throw new Error(LAPTOP_ERRORS.computer);
  if (!input.info.length || !input.methods.length) throw new Error(LAPTOP_ERRORS.info);
  if ((input.info.includes("other") && !input.infoOther.trim()) || (input.methods.includes("other") && !input.methodOther.trim())) throw new Error(LAPTOP_ERRORS.other);
  if (!input.bitlocker) throw new Error(LAPTOP_ERRORS.bitlocker);
}

function formFields(input: LaptopForm, people: LaptopPerson[]) {
  const section = sectionInfo(input.section, people);
  const infoKeys = LAPTOP_INFO.map(({ key }) => key).filter((key) => input.info.includes(key));
  const methodKeys = LAPTOP_METHODS.map(({ key }) => key).filter((key) => input.methods.includes(key));
  return {
    section: section.code, sectionName: section.name, department: section.name, manager: section.manager,
    requestDate: input.requestDate, purpose: input.purpose.trim(), location: input.location.trim(), periodFrom: input.periodFrom, periodTo: input.periodTo,
    standardPc: input.standardPc, standardMaker: input.standardPc ? input.standardMaker.trim() : "", standardNumber: input.standardPc ? input.standardNumber.trim() : "",
    nonStandardPc: input.nonStandardPc, nonStandardMaker: input.nonStandardPc ? input.nonStandardMaker.trim() : "", nonStandardNumber: input.nonStandardPc ? input.nonStandardNumber.trim() : "",
    info: infoKeys, infoOther: infoKeys.includes("other") ? input.infoOther.trim() : "",
    methods: methodKeys, methodOther: methodKeys.includes("other") ? input.methodOther.trim() : "", bitlocker: input.bitlocker,
  };
}

export function laptopInputFrom(request: LaptopRequest): LaptopForm {
  return {
    section: request.section, requestDate: request.requestDate, purpose: request.purpose, location: request.location,
    periodFrom: request.periodFrom, periodTo: request.periodTo,
    standardPc: request.standardPc, standardMaker: request.standardMaker, standardNumber: request.standardNumber,
    nonStandardPc: request.nonStandardPc, nonStandardMaker: request.nonStandardMaker, nonStandardNumber: request.nonStandardNumber,
    info: [...request.info], infoOther: request.infoOther, methods: [...request.methods], methodOther: request.methodOther, bitlocker: request.bitlocker,
  };
}

function moveTo(request: LaptopRequest, stage: LaptopStage, now: string, closing: LaptopEvent): LaptopRequest {
  const history = [...request.history];
  const pending = history.findLastIndex((event) => event.status === "pending");
  if (pending >= 0) history[pending] = closing;
  else history.push(closing);
  const open = (LAPTOP_OPEN_STAGES as readonly string[]).includes(stage);
  const next = { ...request, stage, lastActivityAt: now };
  next.assignee = laptopExpectedAssignee(next, stage);
  if (open) {
    history.push({ at: now, actor: next.assignee, stage: stage as LaptopOpenStage, decision: "", status: "pending", comment: "" });
    return { ...next, history, dueAt: new Date(Date.parse(now) + LAPTOP_DUE_DAYS * DAY).toISOString(), endedAt: "" };
  }
  return { ...next, history, assignee: "", dueAt: "", endedAt: now };
}

const NEXT_STAGE: Partial<Record<LaptopOpenStage, LaptopStage>> = {
  manager: "itCheck", itCheck: "itManager", itManager: "return", managerReturn: "itReturn", itReturn: "itManagerReturn", itManagerReturn: "completed",
};

export function applyLaptopAction(request: LaptopRequest, action: LaptopAction, actor: string, now: string, people: LaptopPerson[]): LaptopRequest {
  if (laptopStatus(request) !== "open" || !(LAPTOP_OPEN_STAGES as readonly string[]).includes(request.stage)) throw new Error(LAPTOP_ERRORS.ended);
  if (!laptopCanAct(request, actor, people)) throw new Error(LAPTOP_ERRORS.actor);
  const stage = request.stage as LaptopOpenStage;
  const comment = (action.comment ?? "").trim();
  const close = (decision: LaptopDecision): LaptopEvent => ({ at: now, actor, stage, decision, status: "completed", comment });
  if (stage === "request") {
    if (action.type !== "submit") throw new Error(LAPTOP_ERRORS.action);
    validateLaptopInput(action.input, request.requester, people);
    return moveTo({ ...request, ...formFields(action.input, people) }, "manager", now, close("submit"));
  }
  if (stage === "return") {
    if (action.type !== "returnInfo") throw new Error(LAPTOP_ERRORS.action);
    if (!isDate(action.returnDate)) throw new Error(LAPTOP_ERRORS.returnDate);
    if (!action.returnedDevices || !action.noDataLeft) throw new Error(LAPTOP_ERRORS.returnConfirm);
    return moveTo({ ...request, returnDate: action.returnDate, returnedDevices: true, noDataLeft: true }, "managerReturn", now, close("returnInfo"));
  }
  if (LAPTOP_RETURN_CHECK_STAGES.includes(stage)) {
    if (action.type !== "confirm") throw new Error(LAPTOP_ERRORS.action);
    return moveTo(request, NEXT_STAGE[stage]!, now, close("confirm"));
  }
  if (action.type !== "approve" && action.type !== "revise" && action.type !== "reject") throw new Error(LAPTOP_ERRORS.action);
  if (action.type !== "approve" && !comment) throw new Error(LAPTOP_ERRORS.comment);
  if (action.type === "reject") return moveTo(request, "rejected", now, close("reject"));
  if (action.type === "revise") return moveTo(request, "request", now, close("revise"));
  return moveTo(request, NEXT_STAGE[stage]!, now, close("approve"));
}

export function createLaptopRequest(input: LaptopForm, requester: string, now: string, snapshot: LaptopSnapshot): LaptopRequest {
  validateLaptopInput(input, requester, snapshot.people);
  const fields = formFields(input, snapshot.people);
  const year = now.slice(0, 4);
  const prefix = `${fields.department}-${year}-`;
  const sequence = Math.max(0, ...snapshot.requests.filter((request) => request.code.startsWith(prefix)).map((request) => Number(request.code.slice(prefix.length)) || 0)) + 1;
  const id = `lap-demo-${Math.max(0, ...snapshot.requests.map((request) => Number(request.id.replace(/\D/g, "")) || 0)) + 1}`;
  const draft: LaptopRequest = {
    ...fields, id, code: `${prefix}${String(sequence).padStart(3, "0")}`,
    requesterLabel: snapshot.people.find((person) => person.id === requester)?.name.split(" · ")[0] ?? requester,
    returnDate: "", returnedDevices: false, noDataLeft: false,
    requester, stage: "request", assignee: requester, startedAt: now, dueAt: "", endedAt: "", endReason: "", lastActivityAt: now,
    history: [], attachments: [],
  };
  return moveTo(draft, "manager", now, { at: now, actor: requester, stage: "request", decision: "submit", status: "completed", comment: "" });
}

export function buildLaptopDemo(): LaptopSnapshot {
  const people: LaptopPerson[] = [
    { id: "lap-eng-1", name: "Nguyễn Văn An · ENG Engineer", role: "requester", section: "8311" },
    { id: "lap-cal-1", name: "Trần Thị Bình · ExtCal Staff", role: "requester", section: "8511I" },
    { id: "lap-mgr-eng", name: "Alex Morgan · ENG Manager", role: "manager", section: "8311" },
    { id: "lap-lead-cal", name: "Lê Quốc Minh · ExtCal Leader", role: "manager", section: "8511I" },
    { id: "lap-it-1", name: "Phạm Thu Hoa · IT Staff", role: "itStaff" },
    { id: "lap-it-2", name: "Đỗ Thành Long · IT Staff", role: "itStaff" },
    { id: LAPTOP_IT_MANAGER, name: "Vũ Hải Nam · IT Manager", role: "itManager" },
  ];
  type Seed = {
    stage: LaptopStage; section: "8311" | "8511I"; started: string; days: number; purpose: string; location: string;
    info: LaptopInfoKey[]; infoOther?: string; methods: LaptopMethodKey[]; methodOther?: string;
    ending?: { decision: "revise" | "reject"; at: LaptopOpenStage; comment: string };
  };
  const seeds: Seed[] = [
    { stage: "manager", section: "8311", started: "2026-11-04T01:00:00.000Z", days: 3, purpose: "Trình bày phương án cải tiến khuôn tại hội nghị khách hàng", location: "Văn phòng khách hàng – Hà Nội", info: ["document", "engineering"], methods: ["storeInLaptop"] },
    { stage: "manager", section: "8511I", started: "2026-11-03T02:00:00.000Z", days: 5, purpose: "Hiệu chuẩn thiết bị đo tại nhà cung cấp", location: "Nhà máy nhà cung cấp – Bắc Ninh", info: ["other"], infoOther: "Dữ liệu hiệu chuẩn thiết bị đo", methods: ["storeInLaptop", "usb"] },
    { stage: "itCheck", section: "8311", started: "2026-11-02T03:00:00.000Z", days: 2, purpose: "Họp kỹ thuật với công ty mẹ", location: "Khách sạn – Hải Phòng", info: ["iip", "document"], methods: ["storeInLaptop"] },
    { stage: "itManager", section: "8511I", started: "2026-10-30T02:00:00.000Z", days: 4, purpose: "Đào tạo nội bộ tại chi nhánh", location: "Chi nhánh TP.HCM", info: ["document", "employee"], methods: ["storeInLaptop", "printed"] },
    { stage: "return", section: "8311", started: "2026-09-15T02:00:00.000Z", days: 20, purpose: "Kiểm tra lắp đặt dây chuyền mới", location: "Nhà máy đối tác – Thái Nguyên", info: ["engineering", "userId"], methods: ["storeInLaptop", "dataCheck"] },
    { stage: "return", section: "8311", started: "2026-10-28T02:00:00.000Z", days: 30, purpose: "Làm việc từ xa trong thời gian công tác dài ngày", location: "Nhà riêng / khách sạn", info: ["userId", "other"], infoOther: "Email, File Server", methods: ["dataCheck"] },
    { stage: "return", section: "8511I", started: "2026-10-25T02:00:00.000Z", days: 14, purpose: "Hiệu chuẩn tại hiện trường cho khách hàng", location: "Nhà máy khách hàng – Đồng Nai", info: ["document"], methods: ["storeInLaptop"] },
    { stage: "return", section: "8511I", started: "2026-10-20T02:00:00.000Z", days: 10, purpose: "Kiểm định thiết bị đo tại phòng thí nghiệm bên ngoài", location: "Phòng thí nghiệm – Hà Nội", info: ["other"], infoOther: "Dữ liệu đo kiểm", methods: ["storeInLaptop", "usb"] },
    { stage: "managerReturn", section: "8511I", started: "2026-10-10T02:00:00.000Z", days: 3, purpose: "Audit nhà cung cấp linh kiện", location: "Nhà cung cấp – Vĩnh Phúc", info: ["document"], methods: ["storeInLaptop"] },
    { stage: "itReturn", section: "8311", started: "2026-10-05T02:00:00.000Z", days: 2, purpose: "Báo cáo ngân sách dự án với tập đoàn", location: "Văn phòng tập đoàn – Hà Nội", info: ["budget", "iip"], methods: ["storeInLaptop", "portable"] },
    { stage: "itManagerReturn", section: "8311", started: "2026-10-01T02:00:00.000Z", days: 1, purpose: "Hỗ trợ khách hàng xử lý lỗi sản phẩm", location: "Nhà máy khách hàng – Hưng Yên", info: ["engineering"], methods: ["storeInLaptop"] },
    { stage: "completed", section: "8511I", started: "2026-09-01T02:00:00.000Z", days: 2, purpose: "Hiệu chuẩn máy đo tọa độ", location: "Trung tâm đo lường – Hà Nội", info: ["other"], infoOther: "Hồ sơ hiệu chuẩn", methods: ["storeInLaptop"] },
    { stage: "rejected", section: "8311", started: "2026-10-12T02:00:00.000Z", days: 7, purpose: "Mang dữ liệu bản vẽ về nhà làm thêm", location: "Nhà riêng", info: ["engineering"], methods: ["usb", "other"], methodOther: "Google Drive cá nhân", ending: { decision: "reject", at: "itCheck", comment: "Không được lưu bản vẽ lên dịch vụ đám mây cá nhân." } },
    { stage: "request", section: "8511I", started: "2026-11-01T02:00:00.000Z", days: 3, purpose: "Hiệu chuẩn thiết bị tại khách hàng", location: "Khách hàng", info: ["document"], methods: ["storeInLaptop"], ending: { decision: "revise", at: "manager", comment: "Ghi rõ tên khách hàng và địa chỉ sử dụng." } },
    { stage: "return", section: "8311", started: "2025-05-10T02:00:00.000Z", days: 30, purpose: "Hỗ trợ dự án lắp đặt tại nhà máy mới", location: "Nhà máy mới – Hà Nam", info: ["engineering", "document"], methods: ["storeInLaptop"] },
  ];
  const day = (iso: string, offset = 0) => new Date(Date.parse(iso) + offset * DAY + 7 * 3600000).toISOString().slice(0, 10);
  const requests = seeds.map((seed, index): LaptopRequest => {
    const requester = seed.section === "8311" ? "lap-eng-1" : "lap-cal-1";
    const base = { requester, manager: seed.section === "8311" ? "lap-mgr-eng" : "lap-lead-cal" };
    const path = LAPTOP_OPEN_STAGES;
    const target = seed.ending ? path.indexOf(seed.ending.at) + 1 : seed.stage === "completed" ? path.length : path.indexOf(seed.stage as LaptopOpenStage);
    const history: LaptopEvent[] = [];
    let at = Date.parse(seed.started);
    for (let step = 0; step < target; step += 1) {
      const stage = path[step];
      // Using the laptop takes the approved period; every other step about half a day.
      at += stage === "return" ? seed.days * DAY : 0.5 * DAY;
      const ending = seed.ending && step === target - 1 ? seed.ending : undefined;
      const actor = stage === "itCheck" || stage === "itReturn" ? "lap-it-1" : laptopExpectedAssignee(base, stage);
      history.push({ at: new Date(at).toISOString(), actor, stage, decision: ending?.decision ?? laptopDecision(null, stage), status: "completed", comment: ending?.comment ?? "" });
    }
    const open = (LAPTOP_OPEN_STAGES as readonly string[]).includes(seed.stage);
    if (open) history.push({ at: new Date(at).toISOString(), actor: laptopExpectedAssignee(base, seed.stage), stage: seed.stage as LaptopOpenStage, decision: "", status: "pending", comment: "" });
    const sectionName = LAPTOP_DEMO_SECTIONS.find((section) => section.code === seed.section)!.name;
    const returned = target > path.indexOf("return");
    const periodFrom = day(seed.started, 1);
    return {
      id: `lap-demo-${index + 1}`, code: `${sectionName}-${seed.started.slice(0, 4)}-${String(40 + index).padStart(3, "0")}`, department: sectionName,
      section: seed.section, sectionName, requesterLabel: `${people.find((person) => person.id === requester)!.name.split(" · ")[0]} - ${seed.section === "8311" ? "4521" : "3307"}`,
      requestDate: day(seed.started), purpose: seed.purpose, location: seed.location, periodFrom, periodTo: day(seed.started, seed.days),
      standardPc: true, standardMaker: "Dell", standardNumber: `V24Z${String(2001 + index)}`, nonStandardPc: false, nonStandardMaker: "", nonStandardNumber: "",
      info: seed.info, infoOther: seed.infoOther ?? "", methods: seed.methods, methodOther: seed.methodOther ?? "", bitlocker: true,
      returnDate: returned ? day(seed.started, seed.days + 1) : "", returnedDevices: returned, noDataLeft: returned,
      ...base, stage: seed.stage, assignee: open ? laptopExpectedAssignee(base, seed.stage) : "", startedAt: seed.started,
      dueAt: open ? new Date(at + LAPTOP_DUE_DAYS * DAY).toISOString() : "", endedAt: open ? "" : new Date(at).toISOString(), endReason: "",
      lastActivityAt: new Date(at).toISOString(), history, attachments: [],
    };
  });
  return { source: "demo", loadedAt: "2026-11-05T08:00:00.000Z", requests, people };
}
