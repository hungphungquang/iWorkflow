// Processes available in the new UI and how the sidebar orders them by recent activity.
// Kept free of imports so it runs on both client and server and can be unit-tested in isolation.

export type ProcessId = "4m" | "working-standard" | "operational-request" | "uniform-request" | "laptop-takeout";
export type ProcessIcon = "gauge" | "clipboard" | "package" | "shirt" | "laptop";

export type ProcessDef = {
  id: ProcessId;
  name: string;
  icon: ProcessIcon;
  /** Activiti process definition keys (incl. called sub-processes) whose activity counts for this entry. */
  keys: string[];
  dashboard: string;
  list: string;
  /** Routes that also belong to this process (detail pages, …) for highlighting the active entry. */
  prefix: string;
};

export const PROCESSES: ProcessDef[] = [
  {
    id: "4m",
    name: "4M Change",
    icon: "gauge",
    keys: ["Process4MChange", "RelSecProc_2510", "Process4MChangeResult", "RelSecProcResult"],
    dashboard: "/4m",
    list: "/4m/cases",
    prefix: "/4m",
  },
  { id: "working-standard", name: "Working Standard", icon: "clipboard", keys: ["RelSecWS"], dashboard: "/working-standard/dashboard", list: "/working-standard", prefix: "/working-standard" },
  {
    id: "operational-request",
    name: "Operational Request",
    icon: "package",
    keys: ["Operational_Request_Form"],
    dashboard: "/operational-request/dashboard",
    list: "/operational-request",
    prefix: "/operational-request",
  },
  { id: "uniform-request", name: "Company Uniform", icon: "shirt", keys: ["Uniform_Request"], dashboard: "/uniform-request/dashboard", list: "/uniform-request", prefix: "/uniform-request" },
  { id: "laptop-takeout", name: "Take-out Laptop", icon: "laptop", keys: ["Laptop_Takeout"], dashboard: "/laptop-takeout/dashboard", list: "/laptop-takeout", prefix: "/laptop-takeout" },
];

export const processIdByKey = (key: string): ProcessId | undefined => PROCESSES.find((p) => p.keys.includes(key))?.id;

export const processOfPath = (pathname: string): ProcessId | undefined =>
  PROCESSES.find((p) => pathname === p.prefix || pathname.startsWith(`${p.prefix}/`))?.id;

/** Latest activity (ISO time) of the signed-in user and of their department on one process. */
export type ProcessActivity = { mine?: string; dept?: string; mineCount: number; deptCount: number };
export type ActivityMap = Partial<Record<ProcessId, ProcessActivity>>;

/**
 * Sidebar order:
 *  1. processes the user acted on, most recent first;
 *  2. processes only the user's department acted on, most recent first;
 *  3. the rest ("other") in registry order.
 */
export function orderProcesses<T extends { id: ProcessId }>(defs: T[], activity: ActivityMap): { recent: T[]; other: T[] } {
  const tier = (d: T) => (activity[d.id]?.mine ? 0 : activity[d.id]?.dept ? 1 : 2);
  const latest = (d: T) => activity[d.id]?.mine ?? activity[d.id]?.dept ?? "";
  const ranked = defs
    .map((d, i) => ({ d, i, tier: tier(d), at: latest(d) }))
    .sort((a, b) => a.tier - b.tier || b.at.localeCompare(a.at) || a.i - b.i);
  return { recent: ranked.filter((r) => r.tier < 2).map((r) => r.d), other: ranked.filter((r) => r.tier === 2).map((r) => r.d) };
}
