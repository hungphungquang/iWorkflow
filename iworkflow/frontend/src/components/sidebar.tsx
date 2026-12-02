"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ChevronDown, ChevronRight, ClipboardCheck, FlaskConical, Gauge, Home, Inbox, Laptop, Layers, PackageCheck, Search, Shirt, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { openTasks } from "@/lib/fourm-case";
import { common, fmtAgo, fmtDateTime, useLocale, useMessages } from "@/lib/i18n";
import { orderProcesses, PROCESSES, processOfPath, type ProcessDef, type ProcessIcon } from "@/lib/processes";
import { useSession } from "@/lib/session-client";
import { READ_ONLY, useDb, useProdStatus } from "@/lib/store";

const ICONS: Record<ProcessIcon, LucideIcon> = { gauge: Gauge, clipboard: ClipboardCheck, package: PackageCheck, shirt: Shirt, laptop: Laptop };

// Mobile drawer state, shared with the topbar's menu button.
let drawerOpen = false;
const drawerListeners = new Set<() => void>();
const setDrawer = (open: boolean) => {
  drawerOpen = open;
  drawerListeners.forEach((l) => l());
};
const subscribeDrawer = (l: () => void) => {
  drawerListeners.add(l);
  return () => void drawerListeners.delete(l);
};
const useDrawer = () => useSyncExternalStore(subscribeDrawer, () => drawerOpen, () => false);
export const openNav = () => setDrawer(true);

// Wireframe screens without iw_prod data; shown only in demo mode (the proxy redirects them when running on iw_prod).
const DEMO_LINKS = [
  { href: "/dashboards/unit", label: "Đơn vị của tôi" },
  { href: "/dashboards/company", label: "Tổng quan công ty" },
  { href: "/tasks", label: "Hộp việc (mock)" },
  { href: "/cases", label: "Tra cứu hồ sơ (mock)" },
  { href: "/4m/new", label: "Tạo yêu cầu 4M" },
  { href: "/processes", label: "Thiết kế quy trình" },
  { href: "/forms", label: "Biểu mẫu" },
  { href: "/admin", label: "Quản trị" },
  { href: "/migration", label: "Chuyển đổi hệ cũ" },
];

const linkBase = "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm";
const linkIdle = "text-slate-600 hover:bg-slate-50 hover:text-slate-900";
const linkActive = "bg-blue-50 font-semibold text-blue-700";

function Soon({ label, title }: { label: string; title: string }) {
  return (
    <span title={title} className="whitespace-nowrap rounded border border-dashed border-current px-1.5 text-[10px] font-semibold uppercase tracking-wide opacity-80">
      {label}
    </span>
  );
}

const Chevron = ({ open }: { open: boolean }) =>
  open ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />;

export function Sidebar() {
  const pathname = usePathname();
  const t = useMessages(common).nav;
  const locale = useLocale();
  const db = useDb();
  const session = useSession();
  const prod = useProdStatus();
  const drawer = useDrawer();
  const myTasks = db.cases.flatMap(openTasks).filter((x) => x.assignee === db.me).length;

  const activeProcess = processOfPath(pathname);
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    // New route: only the active process is expanded again.
    setSeenPath(pathname);
    setManual({});
  }

  useEffect(() => setDrawer(false), [pathname]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const activity = session.activity;
  const { recent, other } = activity ? orderProcesses(PROCESSES, activity) : { recent: PROCESSES, other: [] as ProcessDef[] };
  const isOpen = (key: string, auto: boolean) => manual[key] ?? auto;
  const toggle = (key: string, auto: boolean) => setManual((m) => ({ ...m, [key]: !(m[key] ?? auto) }));
  const otherAuto = other.some((p) => p.id === activeProcess);
  const otherOpen = isOpen("__other", otherAuto);

  const hint = (p: ProcessDef) => {
    const a = activity?.[p.id];
    if (a?.mine) return `${t.byMe} · ${fmtAgo(a.mine, locale)}`;
    if (a?.dept) return `${t.byDept} · ${fmtAgo(a.dept, locale)}`;
    return null;
  };

  const processEntry = (p: ProcessDef) => {
    const Icon = ICONS[p.icon];
    const current = p.id === activeProcess;
    const expanded = isOpen(p.id, current);
    const h = hint(p);
    const dashActive = pathname === p.dashboard;
    const listActive = !dashActive && (pathname === p.list || pathname.startsWith(`${p.list}/`));
    const sub = [
      { href: p.dashboard, label: t.dashboard, active: dashActive, badge: 0 },
      { href: p.list, label: t.list, active: listActive, badge: p.id === "4m" ? myTasks : 0 },
    ];
    return (
      <li key={p.id}>
        <button type="button" aria-expanded={expanded} onClick={() => toggle(p.id, current)} className={`${linkBase} w-full text-left ${current ? "text-slate-900" : linkIdle}`}>
          <Icon className={`h-4 w-4 shrink-0 ${current ? "text-blue-600" : ""}`} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className={`block truncate ${current ? "font-semibold" : "font-medium"}`}>{p.name}</span>
            {h && <span className="block truncate text-[11px] font-normal text-slate-400">{h}</span>}
          </span>
          <Chevron open={expanded} />
        </button>
        {expanded && (
          <ul className="mb-1.5 ml-[21px] mt-0.5 space-y-px border-l border-slate-200 pl-3">
            {sub.map((s) => (
              <li key={s.href}>
                <Link href={s.href} aria-current={s.active ? "page" : undefined} className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] ${s.active ? linkActive : linkIdle}`}>
                  <span className="flex-1">{s.label}</span>
                  {!!s.badge && <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-semibold text-white">{s.badge}</span>}
                </Link>
              </li>
            ))}
            {[t.create, t.pending].map((label) => (
              <li key={label}>
                <span aria-disabled className="flex cursor-not-allowed items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-slate-400">
                  <span className="flex-1">{label}</span>
                  <Soon label={t.soon} title={t.soonTitle} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  const heading = (text: string) => <p className="mx-2.5 mb-1.5 mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{text}</p>;
  const loading = session.state === "loading";

  return (
    <>
      {drawer && <div className="fixed inset-0 z-40 bg-slate-900/40 md:hidden" onClick={() => setDrawer(false)} aria-hidden />}
      <aside
        className={`${drawer ? "fixed inset-y-0 left-0 z-50 flex shadow-xl" : "hidden"} w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:static md:z-auto md:flex md:shadow-none`}
      >
        <div className="flex h-15 shrink-0 items-center gap-2.5 border-b border-slate-200 px-[18px]">
          <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-blue-600 text-sm font-bold text-white">iW</span>
          <div className="flex-1 leading-tight">
            <p className="text-sm font-semibold text-slate-900">iWorkflow</p>
            <p className="text-[11px] text-slate-500">BTMV</p>
          </div>
          <button type="button" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 md:hidden" onClick={() => setDrawer(false)} aria-label={t.closeMenu}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3">
          <ul className="space-y-0.5">
            <li>
              <Link href="/" aria-current={pathname === "/" ? "page" : undefined} className={`${linkBase} ${pathname === "/" ? linkActive : linkIdle}`}>
                <Home className="h-4 w-4" aria-hidden />
                <span className="flex-1 font-medium">{t.overview}</span>
              </Link>
            </li>
            <li>
              <span aria-disabled className={`${linkBase} cursor-not-allowed text-slate-400`}>
                <Inbox className="h-4 w-4" aria-hidden />
                <span className="flex-1 font-medium">{t.inbox}</span>
                <Soon label={t.soon} title={t.soonTitle} />
              </span>
            </li>
          </ul>

          {heading(t.groupProcess)}
          {loading ? (
            <ul className="space-y-1.5 px-2.5 py-1" aria-hidden>
              {PROCESSES.map((p) => (
                <li key={p.id} className="h-7 animate-pulse rounded-md bg-slate-100" />
              ))}
            </ul>
          ) : (
            <ul className="space-y-0.5">{recent.map(processEntry)}</ul>
          )}

          {!loading && other.length > 0 && (
            <div className="mt-1">
              <button type="button" aria-expanded={otherOpen} title={t.otherHint} onClick={() => toggle("__other", otherAuto)} className={`${linkBase} w-full text-left ${linkIdle}`}>
                <Layers className="h-4 w-4" aria-hidden />
                <span className="flex-1 font-medium">{t.otherProcesses}</span>
                <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-500">{other.length}</span>
                <Chevron open={otherOpen} />
              </button>
              {otherOpen && <ul className="ml-3 space-y-0.5 border-l border-dashed border-slate-200 pl-1.5">{other.map(processEntry)}</ul>}
            </div>
          )}

          {heading(t.groupOther)}
          <ul className="space-y-0.5">
            <li>
              <Link href="/search" aria-current={pathname === "/search" ? "page" : undefined} className={`${linkBase} ${pathname === "/search" ? linkActive : linkIdle}`}>
                <Search className="h-4 w-4" aria-hidden />
                <span className="flex-1 font-medium">{t.lookup}</span>
              </Link>
            </li>
            <li>
              <span aria-disabled className={`${linkBase} cursor-not-allowed text-slate-400`}>
                <BarChart3 className="h-4 w-4" aria-hidden />
                <span className="flex-1 font-medium">{t.reports}</span>
                <Soon label={t.soon} title={t.soonTitle} />
              </span>
            </li>
          </ul>

          {!READ_ONLY && (
            <>
              {heading("Wireframe (demo)")}
              <ul className="space-y-0.5">
                {DEMO_LINKS.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={`${linkBase} py-1.5 text-[13px] ${pathname.startsWith(l.href) ? linkActive : linkIdle}`}>
                      <FlaskConical className="h-3.5 w-3.5" aria-hidden />
                      <span className="flex-1">{l.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </nav>

        <footer className="border-t border-slate-200 px-[18px] py-3 text-[11px] leading-relaxed">
          <p className="flex items-center gap-1.5 font-medium text-slate-600">
            <span className={`h-1.5 w-1.5 rounded-full ${READ_ONLY ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden />
            {READ_ONLY ? t.footerProd : t.footer}
          </p>
          {READ_ONLY && prod.loadedAt && <p className="text-slate-400">{fmtDateTime(prod.loadedAt, locale)}</p>}
        </footer>
      </aside>
    </>
  );
}
