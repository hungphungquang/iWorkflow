"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Activity, ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, CalendarClock, CalendarCheck, CheckCheck, Clock3, Database, FileText, FlaskConical, Inbox, Laptop, ListChecks, Loader2, RefreshCw, ShieldCheck, Stamp, TimerOff, TriangleAlert, Undo2, XCircle } from "lucide-react";
import { ColumnChart, Donut, HBarChart } from "@/components/charts";
import { Badge, PageHeader, buttonClass, inputClass } from "@/components/ui";
import {
  LAPTOP_APPROVAL_STAGES, LAPTOP_DUE_SOON_DAYS, LAPTOP_IT_GROUP, LAPTOP_OPEN_STAGES, LAPTOP_RETURN_CHECK_STAGES, laptopDaysPastPeriod, sortLaptopDepartments, summarizeLaptop,
  type DepartmentSort, type DepartmentSortKey, type LaptopOpenStage, type LaptopRequest, type LaptopStatus,
} from "@/lib/laptop-takeout";
import { useLaptopTakeoutData } from "@/lib/laptop-takeout-store";
import { fmtDate, fmtDateTime, fmtNum, intlTag, useLocale, useMessages } from "@/lib/i18n";
import { laptopTakeoutMessages } from "@/lib/i18n-laptop-takeout";
import { READ_ONLY } from "@/lib/store";

const statusColors: Record<LaptopStatus, string> = { open: "#f59e0b", completed: "#10b981", rejected: "#ef4444", cancelled: "#94a3b8" };
const expiredListSize = 10;

export default function LaptopTakeoutDashboard() {
  const locale = useLocale();
  const t = useMessages(laptopTakeoutMessages);
  const number = (value: number, decimals = 0) => fmtNum(value, locale, decimals);
  const date = (value: string, withTime = false) => withTime ? fmtDateTime(value, locale) : fmtDate(value, locale);
  const day = (value: string) => value ? fmtDate(`${value}T00:00:00+07:00`, locale) : "—";
  const params = useSearchParams();
  const { mode, setMode, snapshot, loading, error, reload } = useLaptopTakeoutData(params.get("source"));
  const [months, setMonths] = useState<3 | 6 | 12>(12);
  const [department, setDepartment] = useState(params.get("department") || "");
  const [departmentSort, setDepartmentSort] = useState<DepartmentSort | null>(null);
  const summary = snapshot ? summarizeLaptop(snapshot, months, department) : null;
  const departments = [...new Set(snapshot?.requests.map((request) => request.department) ?? [])].sort();
  const departmentName = (value: string) => value === "—" || !value ? t.common.unknown : value;
  const name = (id: string) => id === LAPTOP_IT_GROUP ? t.common.itGroup : snapshot?.people.find((person) => person.id === id)?.name || id || t.common.unknown;
  const borrower = (request: LaptopRequest) => request.requesterLabel || name(request.requester);
  const device = (request: LaptopRequest) => [
    request.standardPc ? [request.standardMaker, request.standardNumber].filter(Boolean).join(" / ") : "",
    request.nonStandardPc ? [request.nonStandardMaker, request.nonStandardNumber].filter(Boolean).join(" / ") : "",
  ].filter(Boolean).join(" · ") || "—";
  const columns: { key: DepartmentSortKey; label: string }[] = (["name", "started", "completed", "pending", "overdue", "backlog"] as const).map((key) => ({ key, label: t.dashboard.columnsDept[key] }));
  const sortedDepartments = sortLaptopDepartments(summary?.departments ?? [], departmentSort);
  const outstanding = summary?.outstanding;
  const maxOut = Math.max(1, ...(outstanding?.departments.map((unit) => unit.out) ?? []));
  const percent = (value: number, total: number) => total ? `${number(value / total * 100, value === total || !value ? 0 : 1)}%` : "-";

  /** Workspace link; `since` defaults to the cohort start, pass "" for backlog views that span every period. */
  function queueLink(filters: Record<string, string> = {}) {
    const values: Record<string, string> = { source: mode, status: "all", since: summary?.since ?? "", department, ...filters };
    const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
    return `/laptop-takeout?${query}`;
  }

  return (
    <>
      <PageHeader title={t.common.title} description={t.dashboard.description} actions={
        <>
          <Link href={queueLink({ since: "" })} className={buttonClass("primary")}><ListChecks className="h-4 w-4" />{t.common.queue}</Link>
          <button type="button" title={t.common.refreshDashboard} aria-label={t.common.refreshDashboard} disabled={loading} onClick={reload} className={`${buttonClass()} disabled:opacity-50`}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button>
        </>
      } />

      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-y border-slate-200 py-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs text-slate-500">{t.dashboard.period}<select aria-label={t.dashboard.periodLabel} value={months} onChange={(event) => setMonths(Number(event.target.value) as 3 | 6 | 12)} className={`${inputClass} mt-1 block w-40`}>{([3, 6, 12] as const).map((count) => <option key={count} value={count}>{t.dashboard.recentMonths(count)}</option>)}</select></label>
          <label className="block min-w-0 text-xs text-slate-500">{t.common.department}<select aria-label={t.dashboard.departmentLabel} value={department} onChange={(event) => setDepartment(event.target.value)} className={`${inputClass} mt-1 block max-w-full sm:w-56`}><option value="">{t.common.allDepartments}</option>{departments.map((unit) => <option key={unit} value={unit}>{departmentName(unit)}</option>)}</select></label>
        </div>
        {!READ_ONLY && (
          <div className="flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label={t.dashboard.sourceLabel}>
            {([["iw_prod", t.common.production], ["demo", t.common.demo]] as const).map(([source, label]) => <button key={source} type="button" aria-pressed={mode === source} onClick={() => { setMode(source); setDepartment(""); }} className={`rounded px-3 py-1.5 text-xs font-medium ${mode === source ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}</button>)}
          </div>
        )}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">{mode === "iw_prod" ? <Database className="h-3.5 w-3.5 text-emerald-600" /> : <FlaskConical className="h-3.5 w-3.5 text-amber-600" />}{mode === "iw_prod" ? t.common.readOnly : t.common.demoData}</span>
        {snapshot && <span>{t.common.updated(date(snapshot.loadedAt, true))}</span>}
        {summary && snapshot && <span>{t.dashboard.createdRange(date(summary.since), date(snapshot.loadedAt))}</span>}
      </div>

      {loading ? <div role="status" className="flex items-center justify-center gap-2 py-24 text-sm text-slate-600"><Loader2 className="h-5 w-5 animate-spin" />{t.dashboard.loading}</div> : error ? <div role="alert" className="border-l-4 border-red-500 bg-red-50 p-5 text-sm text-red-800"><p>{t.common.loadError}</p><button type="button" className={`${buttonClass()} mt-3`} onClick={reload}><RefreshCw className="h-4 w-4" />{t.common.retry}</button></div> : summary && snapshot && outstanding ? <>
        <section aria-labelledby="laptop-out-title" className="mb-6 rounded-lg border border-slate-200 bg-white p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2 id="laptop-out-title" className="inline-flex items-center gap-2 text-base font-semibold text-slate-900"><Laptop className="h-5 w-5 text-blue-600" />{t.dashboard.outTitle}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t.dashboard.outScope}</p></div>
            {outstanding.expired > 0 && <Badge tone="red">{t.dashboard.expiredShare(percent(outstanding.expired, outstanding.out))}</Badge>}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {[
              { key: "out", label: t.dashboard.out, value: outstanding.out, hint: t.dashboard.outHint, icon: Laptop, tone: "text-blue-700", frame: "border-blue-200", href: queueLink({ status: "out", since: "" }) },
              { key: "expired", label: t.dashboard.expired, value: outstanding.expired, hint: t.dashboard.expiredHint, icon: TimerOff, tone: outstanding.expired ? "text-red-600" : "text-emerald-700", frame: outstanding.expired ? "border-red-300 bg-red-50/60" : "border-slate-200", href: queueLink({ status: "returnOverdue", since: "" }) },
              { key: "dueSoon", label: t.dashboard.dueSoon, value: outstanding.dueSoon, hint: t.dashboard.dueSoonHint(number(LAPTOP_DUE_SOON_DAYS)), icon: CalendarClock, tone: outstanding.dueSoon ? "text-amber-700" : "text-slate-700", frame: "border-slate-200", href: queueLink({ status: "dueSoon", since: "" }) },
              { key: "inPeriod", label: t.dashboard.inPeriod, value: outstanding.inPeriod, hint: t.dashboard.inPeriodHint, icon: CalendarCheck, tone: "text-emerald-700", frame: "border-slate-200", href: queueLink({ status: "inPeriod", since: "" }) },
              { key: "approving", label: t.dashboard.approving, value: outstanding.approving, hint: t.dashboard.approvingHint, icon: Stamp, tone: "text-violet-700", frame: "border-slate-200", href: queueLink({ status: "approving", since: "" }) },
              { key: "returnChecking", label: t.dashboard.returnChecking, value: outstanding.returnChecking, hint: t.dashboard.returnCheckingHint, icon: Undo2, tone: "text-slate-800", frame: "border-slate-200", href: queueLink({ status: "returnChecking", since: "" }) },
            ].map(({ key, label, value, hint, icon: Icon, tone, frame, href }) => <Link key={key} href={href} className={`min-w-0 rounded-lg border p-3 transition-colors hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-500 ${frame}`}>
              <span className="flex min-h-9 items-start gap-1.5 text-xs leading-4 text-slate-500"><Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />{label}</span>
              <span className={`mt-2 block text-3xl font-semibold tabular-nums ${tone}`}>{number(value)}</span>
              <span className="mt-2 block break-words text-[11px] leading-4 text-slate-500">{hint}</span>
            </Link>)}
          </div>

          {outstanding.out > 0 && <div className="mt-4" aria-hidden>
            <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
              <span className="bg-red-500" style={{ width: `${outstanding.expired / outstanding.out * 100}%` }} />
              <span className="bg-amber-400" style={{ width: `${outstanding.dueSoon / outstanding.out * 100}%` }} />
              <span className="bg-emerald-500" style={{ width: `${(outstanding.inPeriod - outstanding.dueSoon) / outstanding.out * 100}%` }} />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500" />{t.dashboard.expired} · {percent(outstanding.expired, outstanding.out)}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />{t.dashboard.dueSoon} · {percent(outstanding.dueSoon, outstanding.out)}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />{t.dashboard.inPeriod} · {percent(outstanding.inPeriod - outstanding.dueSoon, outstanding.out)}</span>
            </div>
          </div>}

          <div className="mt-5 grid gap-x-8 gap-y-6 border-t border-slate-200 pt-5 lg:grid-cols-2">
            <section aria-label={t.dashboard.expiredAging} className="min-w-0">
              <div className="mb-1 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-slate-900">{t.dashboard.expiredAging}</h3><Badge tone="red">{number(outstanding.expired)}</Badge></div>
              <p className="mb-4 text-xs leading-5 text-slate-500">{t.dashboard.expiredAgingScope}</p>
              <HBarChart locale={intlTag(locale)} labelWidth="8.5rem" data={outstanding.expiredAging.map((group, index) => ({ label: t.pastAging[index], value: group.value, tone: index >= 2 ? "red" : "amber" }))} />
            </section>
            <section aria-label={t.dashboard.outDepartments} className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900">{t.dashboard.outDepartments}</h3>
              <p className="mb-4 mt-1 text-xs leading-5 text-slate-500">{t.dashboard.outDepartmentsScope}</p>
              {outstanding.departments.length ? <ul className="space-y-2.5">{outstanding.departments.slice(0, 10).map((unit) => <li key={unit.name} className="text-xs">
                <Link href={queueLink({ department: unit.name, status: unit.expired ? "returnOverdue" : "out", since: "" })} className="group block">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-medium text-slate-700 group-hover:text-blue-700 group-hover:underline">{departmentName(unit.name)}</span><span className="tabular-nums text-slate-500">{t.dashboard.outValue(number(unit.out), number(unit.expired))}</span></span>
                  <span className="mt-1 flex h-2.5 overflow-hidden rounded bg-slate-100" style={{ width: `${Math.max(4, unit.out / maxOut * 100)}%` }}>
                    <span className="bg-red-500" style={{ width: `${unit.expired / unit.out * 100}%` }} /><span className="flex-1 bg-blue-500" />
                  </span>
                </Link>
              </li>)}</ul> : <p className="py-8 text-center text-sm text-slate-500">{t.dashboard.noOut}</p>}
            </section>
          </div>

          <section aria-label={t.dashboard.expiredList} className="mt-6 border-t border-slate-200 pt-5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900"><TimerOff className="h-4 w-4 text-red-600" />{t.dashboard.expiredList}</h3>
              {outstanding.expired > expiredListSize && <Link href={queueLink({ status: "returnOverdue", since: "" })} className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline">{t.dashboard.showAll(number(outstanding.expired))}<ArrowRight className="h-3 w-3" /></Link>}
            </div>
            <p className="mb-3 text-xs leading-5 text-slate-500">{t.dashboard.expiredListScope}</p>
            {outstanding.expiredList.length ? <div className="overflow-x-auto"><table className="w-full min-w-[44rem] text-left text-xs">
              <thead className="border-y border-slate-200 bg-slate-100/60 text-slate-500"><tr>
                <th scope="col" className="px-2 py-2 font-medium">{t.dashboard.columns.code}</th><th scope="col" className="px-2 py-2 font-medium">{t.dashboard.columns.requester}</th>
                <th scope="col" className="px-2 py-2 font-medium">{t.dashboard.columns.department}</th><th scope="col" className="px-2 py-2 font-medium">{t.dashboard.columns.device}</th>
                <th scope="col" className="px-2 py-2 font-medium">{t.dashboard.columns.period}</th><th scope="col" className="px-2 py-2 text-right font-medium">{t.dashboard.columns.past}</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">{outstanding.expiredList.slice(0, expiredListSize).map((request) => {
                const past = laptopDaysPastPeriod(request, snapshot.loadedAt) ?? 0;
                return <tr key={request.id} className="hover:bg-slate-50">
                  <th scope="row" className="px-2 py-2.5 font-medium"><Link href={queueLink({ status: "returnOverdue", since: "", request: request.id })} className="font-mono text-blue-700 hover:underline">{request.code}</Link></th>
                  <td className="px-2 py-2.5"><span className="block text-slate-800">{borrower(request)}</span><span className="mt-0.5 line-clamp-1 block text-[11px] text-slate-500" title={request.purpose}>{request.purpose}</span></td>
                  <td className="px-2 py-2.5 text-slate-700">{departmentName(request.department)}</td>
                  <td className="px-2 py-2.5 font-mono text-slate-700">{device(request)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-slate-700">{day(request.periodFrom)} – <span className="font-medium text-red-600">{day(request.periodTo)}</span></td>
                  <td className="px-2 py-2.5 text-right"><Badge tone={past > 30 ? "red" : "amber"}>{t.dashboard.pastDays(number(past))}</Badge></td>
                </tr>;
              })}</tbody>
            </table></div> : <div className="flex items-center gap-2 py-6 text-sm text-emerald-700"><ShieldCheck className="h-5 w-5" />{t.dashboard.noExpired}</div>}
          </section>

          {outstanding.dueSoonList.length > 0 && <section aria-label={t.dashboard.dueSoonList} className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-900"><CalendarClock className="h-4 w-4 text-amber-600" />{t.dashboard.dueSoonList}</h3>
            <ul className="divide-y divide-slate-100">{outstanding.dueSoonList.slice(0, expiredListSize).map((request) => {
              const left = Math.abs(laptopDaysPastPeriod(request, snapshot.loadedAt) ?? 0);
              return <li key={request.id}><Link href={queueLink({ status: "dueSoon", since: "", request: request.id })} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs hover:bg-slate-50">
                <span className="min-w-0"><span className="font-mono font-semibold text-blue-700">{request.code}</span><span className="ml-2 text-slate-700">{borrower(request)}</span><span className="ml-2 text-slate-500">· {departmentName(request.department)}</span></span>
                <span className="text-slate-600">{day(request.periodTo)} · <span className="font-medium text-amber-700">{t.dashboard.endsIn(number(left))}</span></span>
              </Link></li>;
            })}</ul>
          </section>}
        </section>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {[
            { label: t.dashboard.started, value: number(summary.started), hint: t.dashboard.startedHint, icon: FileText, tone: "text-slate-900", href: queueLink() },
            { label: t.dashboard.completed, value: number(summary.completed), hint: t.dashboard.completedHint, icon: CheckCheck, tone: "text-emerald-700", href: queueLink({ status: "completed" }) },
            { label: t.dashboard.pending, value: number(summary.pending), hint: t.dashboard.pendingHint, icon: Activity, tone: "text-amber-700", href: queueLink({ status: "open" }) },
            { label: t.dashboard.overdue, value: number(summary.overdue), hint: t.dashboard.overdueHint, icon: TriangleAlert, tone: summary.overdue ? "text-red-600" : "text-emerald-700", href: queueLink({ status: "overdue" }) },
            { label: t.dashboard.closed, value: number(summary.rejected + summary.cancelled), hint: t.dashboard.closedHint(number(summary.rejected), number(summary.cancelled)), icon: XCircle, tone: "text-slate-700", href: queueLink({ status: summary.rejected >= summary.cancelled ? "rejected" : "cancelled" }) },
            { label: t.dashboard.average, value: summary.averageDays === null ? "-" : t.dashboard.days(number(summary.averageDays, 1)), hint: t.dashboard.averageHint, icon: Clock3, tone: "text-slate-900", href: queueLink({ status: "completed" }) },
          ].map(({ label, value, hint, icon: Icon, tone, href }) => <Link key={label} href={href} className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 transition-colors hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-blue-500"><span className="flex min-h-9 items-start gap-1.5 text-xs leading-4 text-slate-500"><Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />{label}</span><span className={`mt-2 block break-words text-2xl font-semibold ${tone}`}>{value}</span><span className="mt-2 block break-words text-[11px] leading-4 text-slate-500">{hint}</span></Link>)}
        </div>

        <div className="grid gap-x-8 border-b border-slate-200 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section aria-label={t.dashboard.statusTitle} className="min-w-0 py-5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold text-slate-900">{t.dashboard.statusTitle}</h2><Badge>{t.dashboard.completionHint(number(summary.completed), number(summary.started))}</Badge></div>
            <p className="mb-5 text-xs leading-5 text-slate-500">{t.dashboard.statusScope}</p>
            <Donut locale={intlTag(locale)} centerLabel={t.common.queue.toLowerCase()} segments={summary.statuses.map(({ status, value }) => ({
              label: `${t.statuses[status]} · ${summary.started ? `${number(value / summary.started * 100, 1)}%` : "-"}`, value, color: statusColors[status], href: queueLink({ status }),
            }))} />
            <p className="mt-4 text-xs text-slate-600">{t.dashboard.completion}: <strong>{summary.completionRate === null ? "-" : `${number(summary.completionRate, 1)}%`}</strong></p>
          </section>
          <section aria-label={t.dashboard.trend} className="min-w-0 py-5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold text-slate-900">{t.dashboard.trend}</h2><Link href={queueLink()} className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline">{t.dashboard.viewList}<ArrowRight className="h-3 w-3" /></Link></div>
            <p className="mb-4 text-xs leading-5 text-slate-500">{t.dashboard.trendScope}</p>
            <div className="overflow-x-auto"><div className="min-w-[28rem]"><ColumnChart data={summary.monthly} primaryLabel={t.dashboard.startedSeries} secondaryLabel={t.dashboard.completedSeries} /></div></div>
          </section>
        </div>

        <div className="grid gap-x-8 border-b border-slate-200 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section aria-label={t.dashboard.stagesTitle} className="min-w-0 py-5">
            <div className="mb-1 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-slate-900">{t.dashboard.stagesTitle}</h2><Badge tone="amber">{number(summary.backlog)}</Badge></div>
            <p className="mb-5 text-xs leading-5 text-slate-500">{t.dashboard.backlogScope(number(summary.backlog))}</p>
            <HBarChart locale={intlTag(locale)} labelWidth="15rem" data={summary.backlogStages.filter(({ stage, value }) => value || (LAPTOP_OPEN_STAGES as readonly string[]).includes(stage)).map(({ stage, value }) => ({
              label: t.stages[stage], value, href: queueLink({ status: "open", stage, since: "" }),
              tone: stage === "return" ? "red" : LAPTOP_APPROVAL_STAGES.includes(stage as LaptopOpenStage) ? "violet" : LAPTOP_RETURN_CHECK_STAGES.includes(stage as LaptopOpenStage) ? "green" : stage === "unknown" ? "amber" : "blue",
            }))} />
            {summary.backlogStale > 0 && <Link href={queueLink({ status: "stale", since: "" })} className="mt-4 flex items-start gap-2 text-xs leading-5 text-amber-800 hover:underline"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t.dashboard.staleHint(number(summary.backlogStale))}</Link>}
          </section>
          <section aria-label={t.dashboard.aging} className="min-w-0 py-5">
            <div className="mb-1 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold text-slate-900">{t.dashboard.aging}</h2><Badge tone="red">{number(summary.backlogOverdue)} {t.common.overdue.toLowerCase()}</Badge></div>
            <p className="mb-5 text-xs leading-5 text-slate-500">{t.dashboard.agingScope}</p>
            <HBarChart locale={intlTag(locale)} labelWidth="7rem" data={summary.aging.map((group, index) => ({ label: t.aging[index], value: group.value, tone: index >= 3 ? "red" : index === 2 ? "amber" : "green" }))} />
          </section>
        </div>

        <div className="grid gap-x-8 border-b border-slate-200 lg:grid-cols-2">
          <section aria-label={t.dashboard.info} className="min-w-0 py-5">
            <h2 className="text-sm font-semibold text-slate-900">{t.dashboard.info}</h2>
            <p className="mb-5 mt-1 text-xs leading-5 text-slate-500">{t.dashboard.infoScope(number(summary.effective))}</p>
            {summary.effective ? <HBarChart locale={intlTag(locale)} labelWidth="12rem" data={summary.info.map(({ key, value }) => ({ label: t.info[key], value, tone: "blue" }))} /> : <p className="py-8 text-center text-sm text-slate-500">{t.dashboard.noChecks}</p>}
          </section>
          <section aria-label={t.dashboard.methods} className="min-w-0 py-5">
            <h2 className="text-sm font-semibold text-slate-900">{t.dashboard.methods}</h2>
            <p className="mb-5 mt-1 text-xs leading-5 text-slate-500">{t.dashboard.methodsScope}</p>
            {summary.effective ? <HBarChart locale={intlTag(locale)} labelWidth="12rem" data={summary.methods.map(({ key, value }) => ({ label: t.methods[key], value, tone: "violet" }))} /> : <p className="py-8 text-center text-sm text-slate-500">{t.dashboard.noChecks}</p>}
          </section>
        </div>

        <div className="grid gap-x-8 border-b border-slate-200 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section aria-label={t.dashboard.departments} className="min-w-0 py-5">
            <h2 className="text-sm font-semibold text-slate-900">{t.dashboard.departments}</h2>
            <p className="mb-2 mt-1 text-xs leading-5 text-slate-500">{t.dashboard.departmentHint}</p>
            <p className="mb-3 min-h-5 text-xs leading-5 text-slate-500">{departmentSort ? `${columns.find((column) => column.key === departmentSort.key)?.label} · ${departmentSort.direction === "asc" ? t.dashboard.ascending : t.dashboard.descending}` : t.dashboard.defaultPriority}</p>
            <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-xs">
              <thead className="border-y border-slate-200 bg-slate-100/60 text-slate-500"><tr>{columns.map(({ key, label }) => {
                const active = departmentSort?.key === key;
                const nextDirection = active && departmentSort.direction === "asc" ? "desc" : "asc";
                const SortIcon = active ? departmentSort.direction === "asc" ? ArrowUp : ArrowDown : ArrowUpDown;
                const action = t.dashboard.sortAction(label, nextDirection === "asc");
                return <th key={key} scope="col" aria-sort={active ? departmentSort.direction === "asc" ? "ascending" : "descending" : "none"} className={`px-2 py-2 font-medium ${key === "name" ? "" : "text-right"}`}>
                  <button type="button" title={action} aria-label={action} onClick={() => setDepartmentSort({ key, direction: nextDirection })} className={`inline-flex min-h-10 w-full items-center gap-1 rounded text-inherit hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-500 ${key === "name" ? "justify-start text-left" : "justify-end text-right"} ${active ? "text-blue-700" : ""}`}><span>{label}</span><SortIcon aria-hidden className="h-3.5 w-3.5 shrink-0" /></button>
                </th>;
              })}</tr></thead>
              <tbody className="divide-y divide-slate-100">{sortedDepartments.map((unit) => <tr key={unit.name} className="hover:bg-white">
                <th scope="row" className="px-2 py-3 font-medium"><Link href={queueLink({ department: unit.name })} className="text-blue-700 hover:underline">{departmentName(unit.name)}</Link></th>
                <td className="px-2 py-3 text-right"><Link href={queueLink({ department: unit.name })} className="hover:text-blue-700 hover:underline">{number(unit.started)}</Link></td>
                <td className="px-2 py-3 text-right text-emerald-700"><Link href={queueLink({ department: unit.name, status: "completed" })} className="hover:underline">{number(unit.completed)}</Link></td>
                <td className="px-2 py-3 text-right font-medium"><Link href={queueLink({ department: unit.name, status: "open" })} className="hover:text-blue-700 hover:underline">{number(unit.pending)}</Link></td>
                <td className={`px-2 py-3 text-right font-medium ${unit.overdue ? "text-red-600" : "text-slate-400"}`}><Link href={queueLink({ department: unit.name, status: "overdue" })} className="hover:underline">{number(unit.overdue)}</Link></td>
                <td className="px-2 py-3 text-right text-amber-700"><Link href={queueLink({ department: unit.name, status: "open", since: "" })} className="hover:underline">{number(unit.backlog)}</Link></td>
              </tr>)}</tbody>
            </table></div>
            {!summary.departments.length && <p className="py-8 text-center text-sm text-slate-500">{t.dashboard.noDepartments}</p>}
          </section>
          <section aria-label={t.dashboard.approvers} className="min-w-0 py-5">
            <h2 className="text-sm font-semibold text-slate-900">{t.dashboard.approvers}</h2>
            <p className="mb-5 mt-1 text-xs leading-5 text-slate-500">{t.dashboard.approversHint}</p>
            {summary.approvers.length ? <HBarChart locale={intlTag(locale)} labelWidth="10rem" data={summary.approvers.slice(0, 10).map((approver) => ({ label: name(approver.id), value: approver.pending, tone: approver.overdue ? "red" : "violet", href: queueLink({ status: "open", assignee: approver.id, since: "" }) }))} /> : <p className="py-8 text-center text-sm text-slate-500">{t.dashboard.noApprovers}</p>}
          </section>
        </div>

        <section aria-label={t.dashboard.attention} className="py-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900"><TriangleAlert className="h-4 w-4 text-amber-600" />{t.dashboard.attention}</h2><Link href={queueLink({ status: "overdue" })} className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline">{t.dashboard.allQueue} ({number(summary.overdue)})<ArrowRight className="h-3 w-3" /></Link></div>
          <ul className="divide-y divide-slate-200">{summary.attention.slice(0, 8).map((item) => {
            const age = Math.max(0, Math.floor((Date.parse(snapshot.loadedAt) - Date.parse(item.startedAt)) / 86400000));
            return <li key={item.id}><Link href={queueLink({ status: "all", request: item.id })} className="grid gap-3 py-3 hover:bg-white md:grid-cols-[minmax(0,1fr)_minmax(12rem,0.7fr)_9rem]">
              <span className="min-w-0"><span className="font-mono text-xs font-semibold text-blue-700">{item.code}</span><span className="mt-1 block break-words text-sm font-medium leading-5 text-slate-800">{item.purpose || t.common.untitled}</span><span className="mt-1 block text-xs text-slate-500">{date(item.startedAt)} · {borrower(item)}</span></span>
              <span className="min-w-0"><Badge tone="amber">{t.stages[item.stage]}</Badge><span className="mt-2 block text-xs text-slate-600">{name(item.assignee)}</span></span>
              <span className="text-xs md:text-right"><span className="block font-medium text-red-600">{t.common.overdue} · {date(item.dueAt)}</span><span className="mt-2 block text-slate-500">{t.dashboard.openDays(number(age))}</span></span>
            </Link></li>;
          })}</ul>
          {!summary.attention.length && <div className="flex flex-col items-center gap-2 py-10 text-sm text-slate-500"><Inbox className="h-7 w-7 text-slate-300" />{t.dashboard.noOpen}</div>}
        </section>
      </> : null}
    </>
  );
}
