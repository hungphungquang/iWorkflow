"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, BarChart3, Check, CheckCheck, ChevronLeft, ChevronRight, Clock3, Database, Download, FileText, FlaskConical, History, Hourglass, Inbox, Laptop, Loader2, LockKeyhole, PackageCheck, Paperclip, Plus, RefreshCw, RotateCcw, Search, Send, ShieldCheck, TimerOff, Undo2, Users, X } from "lucide-react";
import { Badge, PageHeader, buttonClass, inputClass } from "@/components/ui";
import { fileKind } from "@/lib/file-types";
import {
  applyLaptopAction, createLaptopRequest, isLaptopDueByYearEnd, isLaptopOut, isLaptopOverdue, isLaptopReturnDueSoon, isLaptopReturnOverdue, isLaptopStale, LAPTOP_APPROVAL_STAGES, LAPTOP_DEMO_SECTIONS,
  LAPTOP_INFO, LAPTOP_IT_GROUP, LAPTOP_METHODS, LAPTOP_OPEN_STAGES, LAPTOP_RETURN_CHECK_STAGES, laptopCanAct, laptopDaysPastPeriod, laptopInputFrom, laptopNeedsLeader, laptopReachedIndex, laptopStatus,
  laptopYear, laptopYears,
  type LaptopAction, type LaptopForm, type LaptopInfoKey, type LaptopMethodKey, type LaptopOpenStage, type LaptopPerson, type LaptopRequest, type LaptopStatus,
} from "@/lib/laptop-takeout";
import { fmtDate, fmtDateTime, fmtNum, useLocale, useMessages } from "@/lib/i18n";
import { laptopErrorText, laptopTakeoutMessages } from "@/lib/i18n-laptop-takeout";
import { laptopDemoStore as demoStore, useLaptopTakeoutData } from "@/lib/laptop-takeout-store";
import { READ_ONLY } from "@/lib/store";

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const pageSize = 20;
const statusTone = { open: "amber", completed: "green", rejected: "red", cancelled: "gray" } as const;
type Notice = LaptopAction["type"] | "create" | "";
type Tab = "request" | "history" | "attachments";

const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export default function LaptopTakeoutPage() {
  const params = useSearchParams();
  return <LaptopTakeoutWorkspace key={params.toString()} />;
}

function LaptopTakeoutWorkspace() {
  const locale = useLocale();
  const t = useMessages(laptopTakeoutMessages);
  const params = useSearchParams();
  const date = (value: string) => value ? fmtDateTime(value, locale) : t.common.notAvailable;
  const number = (value: number) => fmtNum(value, locale);
  const { mode, setMode, snapshot, loading, error, reload } = useLaptopTakeoutData(params.get("source"));
  const [query, setQuery] = useState(params.get("q") || "");
  const [status, setStatus] = useState(params.get("status") || "all");
  const [stage, setStage] = useState(params.get("stage") || "");
  const [department, setDepartment] = useState(params.get("department") || "");
  const [since, setSince] = useState(params.get("since") || "");
  const [year, setYear] = useState(params.get("year") || "");
  const [assignee, setAssignee] = useState(params.get("assignee") || "");
  const [onlyMine, setOnlyMine] = useState(false);
  const [actor, setActor] = useState("lap-eng-1");
  const [selectedId, setSelectedId] = useState(params.get("request") || "");
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<Tab>("request");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState<Notice>("");
  const [mobileDetail, setMobileDetail] = useState(!!params.get("request"));
  const detailRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mobileDetail && window.matchMedia("(max-width: 1023px)").matches) detailRef.current?.scrollIntoView({ block: "start" });
  }, [mobileDetail]);

  const requests = useMemo(() => snapshot?.requests ?? [], [snapshot]);
  const people = useMemo(() => snapshot?.people ?? [], [snapshot]);
  const now = snapshot?.loadedAt ?? "";
  const name = (id: string) => id === LAPTOP_IT_GROUP ? t.common.itGroup : people.find((person) => person.id === id)?.name || id || t.common.unknown;
  const departmentName = (value: string) => value === "—" || !value ? t.common.unknown : value;
  const haystacks = useMemo(() => {
    const names = new Map(people.map((person) => [person.id, person.name]));
    return new Map(requests.map((request) => [request.id, normalize([
      request.code, request.id, request.requesterLabel, request.purpose, request.location, request.department, request.section, request.sectionName,
      request.standardMaker, request.standardNumber, request.nonStandardMaker, request.nonStandardNumber, request.infoOther, request.methodOther,
      request.requester, request.manager, request.assignee, names.get(request.requester) ?? "", names.get(request.manager) ?? "", names.get(request.assignee) ?? "",
    ].join(" "))]));
  }, [requests, people]);
  const needle = normalize(query.trim());
  // `year` is a start year ("2026") or every year before one ("before-2026").
  const matchesYear = (request: LaptopRequest) => {
    if (!year) return true;
    const started = laptopYear(request.startedAt);
    const before = /^before-(\d{4})$/.exec(year);
    return before ? started < Number(before[1]) : started === Number(year);
  };
  const matchesStatus = (request: LaptopRequest) => {
    switch (status) {
      case "all": return true;
      case "overdue": return isLaptopOverdue(request, now);
      case "stale": return isLaptopStale(request, now);
      case "out": return laptopStatus(request) === "open" && isLaptopOut(request);
      case "inPeriod": return laptopStatus(request) === "open" && isLaptopOut(request) && !isLaptopReturnOverdue(request, now);
      case "returnOverdue": return isLaptopReturnOverdue(request, now);
      case "dueSoon": return isLaptopReturnDueSoon(request, now);
      case "dueByYearEnd": return isLaptopDueByYearEnd(request, now);
      case "closed": return laptopStatus(request) === "rejected" || laptopStatus(request) === "cancelled";
      case "approving": return laptopStatus(request) === "open" && (request.stage === "request" || LAPTOP_APPROVAL_STAGES.includes(request.stage as LaptopOpenStage));
      case "returnChecking": return laptopStatus(request) === "open" && LAPTOP_RETURN_CHECK_STAGES.includes(request.stage as LaptopOpenStage);
      default: return laptopStatus(request) === status;
    }
  };
  const filtered = requests.filter((request) => {
    if (!matchesStatus(request) || !matchesYear(request)) return false;
    if (stage && request.stage !== stage) return false;
    if (department && request.department !== department) return false;
    if (since && (Date.parse(request.startedAt) < Date.parse(since) || Date.parse(request.startedAt) > Date.parse(now))) return false;
    if (assignee && (laptopStatus(request) !== "open" || request.assignee !== assignee)) return false;
    if (onlyMine && !laptopCanAct(request, actor, people)) return false;
    return !needle || (haystacks.get(request.id) ?? "").includes(needle);
  });
  // Expired loans are listed most overdue first so the oldest outstanding laptops surface on page one.
  if (status === "returnOverdue") filtered.sort((left, right) => (laptopDaysPastPeriod(right, now) ?? 0) - (laptopDaysPastPeriod(left, now) ?? 0));
  else filtered.sort((left, right) => (right.lastActivityAt || right.startedAt).localeCompare(left.lastActivityAt || left.startedAt));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const selected = filtered.find((request) => request.id === selectedId) ?? (creating ? undefined : visible[0]);
  const open = requests.filter((request) => laptopStatus(request) === "open" && matchesYear(request));
  const departments = [...new Set(requests.map((request) => request.department))].sort();
  const stageOptions = [...LAPTOP_OPEN_STAGES, "unknown" as const];
  const currentYear = laptopYear(now);
  const years = snapshot ? laptopYears(snapshot) : [];

  function resetSelection() {
    setSelectedId("");
    setCreating(false);
    setMobileDetail(false);
    setPage(0);
    setNotice("");
  }

  function clearFilters() {
    setQuery("");
    setStatus("all");
    setStage("");
    setDepartment("");
    setSince("");
    setYear("");
    setAssignee("");
    setOnlyMine(false);
  }

  function applyFilter(next: { status?: string; stage?: string }) {
    setStatus(next.status ?? "all");
    setStage(next.stage ?? "");
    resetSelection();
  }

  function changeMode(next: "demo" | "iw_prod") {
    setMode(next);
    clearFilters();
    resetSelection();
  }

  function handleAction(request: LaptopRequest, action: LaptopAction) {
    if (mode !== "demo" || !snapshot) return;
    const next = applyLaptopAction(request, action, actor, new Date().toISOString(), snapshot.people);
    demoStore.set((current) => ({ ...current, requests: current.requests.map((item) => item.id === next.id ? next : item) }));
    setSelectedId(next.id);
    setNotice(action.type);
  }

  function handleCreate(input: LaptopForm) {
    if (mode !== "demo" || !snapshot) return;
    const created = createLaptopRequest(input, actor, new Date().toISOString(), snapshot);
    demoStore.set((current) => ({ ...current, requests: [created, ...current.requests] }));
    clearFilters();
    setPage(0);
    setCreating(false);
    setSelectedId(created.id);
    setTab("request");
    setNotice("create");
  }

  const returnOverdue = open.filter((request) => isLaptopReturnOverdue(request, now)).length;
  const kpis = [
    { key: "open", label: t.queue.open, value: open.length, icon: Hourglass, color: "text-amber-700", filter: { status: "open" } },
    { key: "overdue", label: t.queue.overdue, value: open.filter((request) => isLaptopOverdue(request, now)).length, icon: Clock3, color: "text-red-600", filter: { status: "overdue" } },
    { key: "out", label: t.queue.out, value: open.filter(isLaptopOut).length, icon: Laptop, color: "text-blue-700", filter: { status: "out" } },
    { key: "returnOverdue", label: t.queue.returnOverdue, value: returnOverdue, icon: TimerOff, color: "text-red-700", filter: { status: "returnOverdue" } },
    { key: "stale", label: t.queue.stale, value: open.filter((request) => isLaptopStale(request, now)).length, icon: AlertTriangle, color: "text-slate-700", filter: { status: "stale" } },
  ];

  return (
    <>
      <PageHeader title={t.common.title} description={t.queue.description} actions={
        <>
          {mode === "demo" && <button type="button" className={buttonClass("primary")} onClick={() => { setCreating(true); setSelectedId(""); setMobileDetail(true); setNotice(""); }}><Plus className="h-4 w-4" />{t.queue.newRequest}</button>}
          <Link href={`/laptop-takeout/dashboard?source=${mode}`} className={buttonClass()}><BarChart3 className="h-4 w-4" />{t.common.dashboard}</Link>
          <button type="button" title={t.common.refreshData} aria-label={t.common.refreshData} disabled={loading} className={`${buttonClass()} disabled:opacity-50`} onClick={() => { reload(); setNotice(""); }}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />{t.common.refresh}
          </button>
        </>
      } />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          {mode === "iw_prod" ? <Database className="h-4 w-4 text-emerald-600" /> : <FlaskConical className="h-4 w-4 text-amber-600" />}
          <strong>{mode === "iw_prod" ? t.common.readOnly : t.common.demoLocal}</strong>
          {snapshot && <span>{t.common.updated(date(snapshot.loadedAt))}</span>}
        </div>
        {!READ_ONLY && (
          <div className="flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label={t.common.source}>
            {([["iw_prod", t.common.production], ["demo", t.common.demo]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => changeMode(value)} className={`rounded px-3 py-1 text-xs font-medium ${mode === value ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}</button>)}
          </div>
        )}
      </div>

      {loading ? <div role="status" className="flex items-center justify-center gap-2 py-20 text-sm text-slate-600"><Loader2 className="h-5 w-5 animate-spin" />{t.queue.loading}</div> : error ? (
        <div role="alert" className="border-l-4 border-red-500 bg-red-50 p-5 text-sm text-red-800"><p>{t.common.loadError}</p><button type="button" className={`${buttonClass()} mt-3`} onClick={reload}><RefreshCw className="h-4 w-4" />{t.common.retry}</button></div>
      ) : <>
        <div className="mb-4 grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 pb-5 sm:grid-cols-3 lg:grid-cols-5">
          {kpis.map(({ key, label, value, icon: Icon, color, filter }) => <button key={key} type="button" aria-pressed={status === filter.status} onClick={() => applyFilter(filter)} className="px-3 py-2 text-left first:pl-0 hover:bg-white md:px-5"><span className="flex items-center gap-2 text-xs text-slate-500"><Icon className="h-4 w-4" />{label}</span><span className={`mt-2 block text-2xl font-semibold ${color}`}>{number(value)}</span></button>)}
        </div>
        <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
          <span>{mode === "iw_prod" ? t.queue.scope : t.queue.demoScope}</span>
          {returnOverdue > 0 && <button type="button" className="text-left text-red-700 hover:underline" onClick={() => applyFilter({ status: "returnOverdue" })}>{t.queue.backlogNote(number(returnOverdue))}</button>}
        </div>
        {notice && <div role="status" className="mb-4 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCheck className="h-4 w-4 shrink-0" />{t.queue.notice[notice]}</div>}
        {(since || assignee) && <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-blue-700">
          {since && <span className="inline-flex gap-2">{t.queue.startedSince(fmtDate(since, locale))}<button type="button" className="underline" onClick={() => { setSince(""); resetSelection(); }}>{t.queue.clearPeriod}</button></span>}
          {assignee && <span className="inline-flex gap-2">{t.queue.assigneeFilter(name(assignee))}<button type="button" className="underline" onClick={() => { setAssignee(""); resetSelection(); }}>{t.queue.clearAssignee}</button></span>}
        </div>}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(17rem,0.7fr)_minmax(0,1.6fr)]">
          <section aria-label={t.queue.list} className={`min-w-0 lg:sticky lg:top-0 ${mobileDetail ? "hidden lg:block" : ""}`}>
            <h2 className="mb-3 text-sm font-semibold text-slate-900">{t.queue.heading} <span className="ml-1 font-normal text-slate-500">({number(filtered.length)})</span></h2>
            <div className="relative mb-2"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input aria-label={t.queue.search} placeholder={t.queue.searchPlaceholder} className={`${inputClass} pl-9`} value={query} onChange={(event) => { setQuery(event.target.value); resetSelection(); }} /></div>
            <div className="mb-2 grid grid-cols-2 gap-2">
              <select aria-label={t.common.status} className={inputClass} value={status} onChange={(event) => { setStatus(event.target.value); resetSelection(); }}>
                <option value="all">{t.common.allStatuses}</option>
                {(["open", "completed", "rejected", "cancelled"] as LaptopStatus[]).map((value) => <option key={value} value={value}>{t.statuses[value]}</option>)}
                <option value="closed">{t.dashboard.closed}</option>
                <option value="overdue">{t.common.overdue}</option><option value="stale">{t.common.stale}</option>
                <option value="out">{t.common.out}</option><option value="inPeriod">{t.dashboard.inPeriod}</option><option value="returnOverdue">{t.common.returnOverdue}</option><option value="dueSoon">{t.common.dueSoon}</option>
                {Number.isFinite(currentYear) && <option value="dueByYearEnd">{t.queue.dueByYearEnd(currentYear)}</option>}
                <option value="approving">{t.dashboard.approving}</option><option value="returnChecking">{t.dashboard.returnChecking}</option>
              </select>
              <select aria-label={t.common.department} className={inputClass} value={department} onChange={(event) => { setDepartment(event.target.value); resetSelection(); }}><option value="">{t.common.allDepartments}</option>{departments.map((value) => <option key={value} value={value}>{departmentName(value)}</option>)}</select>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <select aria-label={t.queue.year} className={inputClass} value={year} onChange={(event) => { setYear(event.target.value); resetSelection(); }}>
                <option value="">{t.queue.allYears}</option>
                {years.map((value) => <option key={value} value={String(value)}>{t.queue.yearOption(value)}</option>)}
                {years.some((value) => value < currentYear) && <option value={`before-${currentYear}`}>{t.queue.beforeYear(currentYear)}</option>}
              </select>
              <select aria-label={t.common.stage} className={inputClass} value={stage} onChange={(event) => { setStage(event.target.value); resetSelection(); }}><option value="">{t.common.allStages}</option>{stageOptions.map((value) => <option key={value} value={value}>{t.stages[value]}</option>)}</select>
            </div>
            {mode === "demo" && <div className="mb-3 space-y-2 border-b border-slate-200 pb-3"><label className="block text-xs text-slate-500">{t.queue.actor}<select aria-label={t.queue.actor} className={`${inputClass} mt-1`} value={actor} onChange={(event) => { setActor(event.target.value); setNotice(""); setPage(0); }}>{people.map((person) => <option key={person.id} value={person.id}>{person.name}{person.role ? ` (${t.roles[person.role]})` : ""}</option>)}</select></label><label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={onlyMine} onChange={(event) => { setOnlyMine(event.target.checked); resetSelection(); }} />{t.queue.mineOnly}</label></div>}
            <div className="max-h-[36rem] divide-y divide-slate-200 overflow-y-auto border-y border-slate-200">
              {visible.map((request) => {
                const state = laptopStatus(request);
                const late = isLaptopOverdue(request, now);
                const expired = isLaptopReturnOverdue(request, now);
                return <button type="button" key={request.id} aria-pressed={selected?.id === request.id} onClick={() => { setSelectedId(request.id); setCreating(false); setTab("request"); setMobileDetail(true); setNotice(""); }} className={`block w-full border-l-[3px] p-3 text-left transition-colors ${selected?.id === request.id ? "border-l-blue-600 bg-blue-50/80" : "border-l-transparent hover:bg-white"}`}>
                  <span className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs font-semibold text-blue-700">{request.code}</span>
                    {expired ? <Badge tone="red">{t.common.returnOverdue}</Badge> : <Badge tone={late ? "red" : state === "open" && isLaptopOut(request) ? "blue" : statusTone[state]}>{state === "open" ? (late ? t.common.overdue : isLaptopOut(request) ? t.common.out : t.statuses.open) : t.statuses[state]}</Badge>}
                  </span>
                  <span className="mt-2 line-clamp-2 block break-words text-sm font-medium leading-5 text-slate-900">{request.purpose || t.common.untitled}</span>
                  <span className="mt-1 block truncate text-xs text-slate-500">{state === "open" ? (isLaptopOut(request) ? `${request.requesterLabel || name(request.requester)} · ${t.queue.period}: ${periodText(request, locale)}` : `${t.stages[request.stage]} · ${name(request.assignee)}`) : `${fmtDate(request.endedAt || request.startedAt, locale)} · ${request.requesterLabel || name(request.requester)}`}</span>
                </button>;
              })}
              {!visible.length && <div className="py-12 text-center text-sm text-slate-500"><Inbox className="mx-auto mb-2 h-7 w-7 text-slate-300" />{t.queue.empty}<button type="button" className="mx-auto mt-3 block text-blue-700 hover:underline" onClick={() => { clearFilters(); resetSelection(); }}>{t.queue.clearFilters}</button></div>}
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500"><span>{t.queue.page(number(currentPage + 1), number(pages))}</span><div className="flex gap-1"><button type="button" aria-label={t.queue.previous} title={t.queue.previous} disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className={`${buttonClass("ghost")} disabled:opacity-30`}><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label={t.queue.next} title={t.queue.next} disabled={currentPage >= pages - 1} onClick={() => setPage(currentPage + 1)} className={`${buttonClass("ghost")} disabled:opacity-30`}><ChevronRight className="h-4 w-4" /></button></div></div>
          </section>

          <section ref={detailRef} aria-label={t.queue.detail} className={`min-w-0 ${mobileDetail ? "" : "hidden lg:block"}`}>
            <button type="button" className={`${buttonClass("ghost")} mb-3 lg:hidden`} onClick={() => { setMobileDetail(false); setCreating(false); }}><ChevronLeft className="h-4 w-4" />{t.queue.heading}</button>
            {creating && mode === "demo" && snapshot ? <RequestForm title={t.form.createTitle} submitLabel={t.form.submit} requester={actor} people={people} initial={blankInput(people, actor)} onSubmit={handleCreate} onCancel={() => { setCreating(false); setMobileDetail(false); }} />
              : !selected ? <div className="flex min-h-64 flex-col items-center justify-center border border-dashed border-slate-300 text-sm text-slate-500"><FileText className="mb-3 h-9 w-9 text-slate-300" />{t.queue.noSelection}</div>
              : <RequestDetail key={selected.id} request={selected} now={now} mode={mode} tab={tab} setTab={setTab} name={name} departmentName={departmentName} actor={actor} people={people} onAction={(action) => handleAction(selected, action)} />}
          </section>
        </div>
      </>}
    </>
  );
}

const day = (value: string, locale: Parameters<typeof fmtDate>[1]) => value ? fmtDate(`${value}T00:00:00+07:00`, locale) : "—";
const periodText = (request: Pick<LaptopRequest, "periodFrom" | "periodTo">, locale: Parameters<typeof fmtDate>[1]) => `${day(request.periodFrom, locale)} – ${day(request.periodTo, locale)}`;

function blankInput(people: LaptopPerson[], requester: string): LaptopForm {
  const own = people.find((person) => person.id === requester)?.section;
  const section = LAPTOP_DEMO_SECTIONS.some((entry) => entry.code === own) ? own! : LAPTOP_DEMO_SECTIONS[0].code;
  return {
    section, requestDate: today(), purpose: "", location: "", periodFrom: today(), periodTo: today(),
    standardPc: true, standardMaker: "", standardNumber: "", nonStandardPc: false, nonStandardMaker: "", nonStandardNumber: "",
    info: [], infoOther: "", methods: [], methodOther: "", bitlocker: false,
  };
}

type DetailProps = {
  request: LaptopRequest; now: string; mode: "demo" | "iw_prod"; tab: Tab; setTab: (tab: Tab) => void;
  name: (id: string) => string; departmentName: (value: string) => string;
  actor: string; people: LaptopPerson[]; onAction: (action: LaptopAction) => void;
};

function RequestDetail({ request, now, mode, tab, setTab, name, departmentName, actor, people, onAction }: DetailProps) {
  const locale = useLocale();
  const t = useMessages(laptopTakeoutMessages);
  const date = (value: string) => value ? fmtDateTime(value, locale) : t.common.notAvailable;
  const number = (value: number) => fmtNum(value, locale);
  const state = laptopStatus(request);
  const late = isLaptopOverdue(request, now);
  const stale = isLaptopStale(request, now);
  const expired = isLaptopReturnOverdue(request, now);
  const pastDays = laptopDaysPastPeriod(request, now);
  const idleDays = Math.floor((Date.parse(now) - Date.parse(request.lastActivityAt || request.startedAt)) / 86400000);
  const tabs: { id: Tab; label: string; icon: typeof FileText }[] = [
    { id: "request", label: t.queue.tabs.request, icon: FileText },
    { id: "history", label: `${t.queue.tabs.history} (${number(request.history.length)})`, icon: History },
    { id: "attachments", label: `${t.queue.tabs.attachments} (${number(request.attachments.length)})`, icon: Paperclip },
  ];
  const section = [request.section, request.sectionName && request.sectionName !== request.section ? request.sectionName : ""].filter(Boolean).join(" · ");
  const meta: [string, string, boolean?][] = [
    [t.common.department, section ? `${departmentName(request.department)} (${section})` : departmentName(request.department)],
    [t.queue.requester, request.requesterLabel ? `${request.requesterLabel} (${name(request.requester)})` : name(request.requester)],
    [t.queue.manager, request.manager ? name(request.manager) : t.common.notAvailable],
    [t.queue.period, periodText(request, locale), expired],
    [t.queue.started, date(request.startedAt)],
    ...(state === "open" ? [[t.queue.assignee, name(request.assignee)], [t.queue.taskDue, date(request.dueAt), late]] as [string, string, boolean?][] : [[t.queue.ended, date(request.endedAt)]] as [string, string][]),
    ...(request.endReason ? [[t.queue.endReason, request.endReason]] as [string, string][] : []),
  ];

  return <>
    <div className="border-b border-slate-200 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-sm font-semibold text-blue-700">{request.code}<span className="ml-2 text-xs font-normal text-slate-400">#{request.id}</span></span>
        <div className="flex flex-wrap gap-1.5">{expired && <Badge tone="red">{t.common.returnOverdue}</Badge>}{late && <Badge tone="red">{t.common.overdue}</Badge>}{stale && <Badge tone="gray">{t.common.stale}</Badge>}<Badge tone={statusTone[state]}>{state === "open" ? t.stages[request.stage] : t.statuses[state]}</Badge></div>
      </div>
      <h2 className="mt-3 break-words text-lg font-semibold leading-7 text-slate-900">{request.purpose || t.common.untitled}</h2>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 xl:grid-cols-3">
        {meta.map(([label, value, alert]) => <div key={label} className="min-w-0"><dt className="text-slate-500">{label}</dt><dd className={`mt-0.5 break-words font-medium ${alert ? "text-red-600" : "text-slate-800"}`}>{value}</dd></div>)}
      </dl>
      {state === "open" && isLaptopOut(request) && pastDays !== null && <p className={`mt-3 flex items-start gap-2 rounded-md border p-2.5 text-xs leading-5 ${expired ? "border-red-200 bg-red-50 text-red-800" : "border-blue-200 bg-blue-50 text-blue-800"}`}>
        {expired ? <TimerOff className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Laptop className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
        {expired ? t.queue.pastPeriod(number(pastDays)) : t.queue.periodEndsIn(number(Math.abs(pastDays)))}
      </p>}
      {stale && <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-600"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />{t.queue.lastActivity(number(idleDays))}. {t.queue.staleNote}</p>}
      {state === "open" && request.assignee === LAPTOP_IT_GROUP && <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-600"><Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />{t.queue.itGroupNote}</p>}
      <Stepper request={request} />
    </div>

    <div className="flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label={t.queue.detail}>
      {tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} role="tab" id={`lap-tab-${id}`} aria-selected={tab === id} aria-controls={`lap-panel-${id}`} onClick={() => setTab(id)} className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-medium ${tab === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}><Icon className="h-4 w-4" />{label}</button>)}
    </div>
    <div role="tabpanel" id={`lap-panel-${tab}`} aria-labelledby={`lap-tab-${tab}`} className="py-5">
      {tab === "request" && <RequestSheet request={request} name={name} />}
      {tab === "history" && <ol className="space-y-5 border-l border-slate-200 pl-5">{request.history.map((event, index) => <li key={`${event.at}-${index}`} className="relative">
        <span className={`absolute -left-[25px] top-1 h-2 w-2 rounded-full ${event.status === "pending" ? "bg-amber-500" : event.status === "stopped" || event.decision === "reject" ? "bg-red-500" : event.decision === "revise" ? "bg-violet-500" : "bg-blue-500"}`} />
        <p className="text-xs text-slate-500">{date(event.at)} · {name(event.actor)}</p>
        <p className="mt-1 break-words text-sm font-medium text-slate-800">{t.steps[event.stage]} · {event.status === "completed" ? t.decisions[event.decision] : t.taskStatuses[event.status]}</p>
        {event.comment && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{event.comment}</p>}
      </li>)}{!request.history.length && <li className="text-sm text-slate-500">{t.queue.noHistory}</li>}</ol>}
      {tab === "attachments" && <Attachments files={request.attachments} />}
    </div>
    {mode === "iw_prod" ? <div className="flex items-start gap-2 border-t border-slate-200 py-4 text-xs leading-5 text-slate-500"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0" />{t.queue.readOnlyNote}</div>
      : <ActionPanel key={`${request.id}-${request.stage}-${request.history.length}-${actor}`} request={request} actor={actor} people={people} name={name} onAction={onAction} />}
  </>;
}

function Stepper({ request }: { request: LaptopRequest }) {
  const t = useMessages(laptopTakeoutMessages);
  const reached = laptopReachedIndex(request);
  const state = laptopStatus(request);
  return <ol aria-label={t.queue.progress} className="mt-4 grid grid-cols-4 gap-1 sm:grid-cols-8">
    {LAPTOP_OPEN_STAGES.map((step, index) => {
      const done = index < reached;
      const current = index === reached && state === "open";
      const stopped = index === reached && (state === "rejected" || state === "cancelled");
      return <li key={step} aria-current={current ? "step" : undefined} className="min-w-0">
        <span className={`block h-1.5 rounded-full ${done ? "bg-emerald-500" : current ? "bg-amber-400" : stopped ? (state === "rejected" ? "bg-red-500" : "bg-slate-400") : "bg-slate-200"}`} />
        <span className={`mt-1.5 block text-[10px] leading-3 ${current ? "font-semibold text-amber-800" : stopped ? "font-semibold text-red-700" : done ? "text-slate-700" : "text-slate-400"}`}>{t.steps[step]}</span>
      </li>;
    })}
  </ol>;
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={`min-w-0 border-b border-slate-100 py-2.5 ${wide ? "sm:col-span-2" : ""}`}><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">{children}</dd></div>;
}

function Tick({ checked, children }: { checked: boolean; children: ReactNode }) {
  return <li className={`flex items-start gap-2 text-sm ${checked ? "text-slate-900" : "text-slate-400"}`}>
    <span aria-hidden className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${checked ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300"}`}>{checked && <Check className="h-3 w-3" />}</span>
    <span className="min-w-0 break-words"><span className="sr-only">{checked ? "☑ " : "☐ "}</span>{children}</span>
  </li>;
}

function RequestSheet({ request, name }: { request: LaptopRequest; name: (id: string) => string }) {
  const locale = useLocale();
  const t = useMessages(laptopTakeoutMessages);
  const f = t.queue.fields;
  const blank = t.queue.blank;
  const device = (checked: boolean, maker: string, code: string) => checked ? `${maker || blank} / ${code || blank}` : blank;
  const yesNo = (value: boolean) => value ? t.queue.yes : t.queue.no;
  const returned = !!request.returnDate || request.returnedDevices || request.noDataLeft;
  return <div className="border border-slate-200 bg-white p-5">
    <div className="border-b-2 border-slate-800 pb-3 text-center"><p className="text-sm font-bold tracking-wide text-slate-900">{t.queue.formTitle}</p><p className="text-[11px] font-semibold tracking-widest text-slate-500">{t.queue.formSubtitle}</p></div>
    <dl className="mt-2 grid gap-x-6 sm:grid-cols-2">
      <Field label={f.requesterLabel}>{request.requesterLabel || name(request.requester)}</Field>
      <Field label={f.section}>{[request.section, request.sectionName !== request.section ? request.sectionName : ""].filter(Boolean).join(" · ") || blank}</Field>
      <Field label={f.requestDate}>{day(request.requestDate, locale)}</Field>
      <Field label={f.period}>{periodText(request, locale)}</Field>
      <Field label={f.purpose} wide>{request.purpose || blank}</Field>
      <Field label={f.location} wide>{request.location || blank}</Field>
    </dl>
    <div className="mt-3">
      <p className="text-xs font-medium text-slate-500">{f.computer}</p>
      <table className="mt-1 w-full border border-slate-200 text-xs">
        <thead className="bg-slate-50 text-slate-600"><tr><th className="px-2 py-1.5 text-left font-medium" /><th className="border-l border-slate-200 px-2 py-1.5 text-left font-medium">{f.maker} / {f.number}</th></tr></thead>
        <tbody className="divide-y divide-slate-200 text-slate-800">
          <tr><td className="px-2 py-1.5"><Tick checked={request.standardPc}>{f.standardPc}</Tick></td><td className="border-l border-slate-200 px-2 py-1.5 font-mono">{device(request.standardPc, request.standardMaker, request.standardNumber)}</td></tr>
          <tr><td className="px-2 py-1.5"><Tick checked={request.nonStandardPc}>{f.nonStandardPc}</Tick></td><td className="border-l border-slate-200 px-2 py-1.5 font-mono">{device(request.nonStandardPc, request.nonStandardMaker, request.nonStandardNumber)}</td></tr>
        </tbody>
      </table>
    </div>
    <div className="mt-4 grid gap-5 sm:grid-cols-2">
      <div><p className="text-xs font-medium text-slate-500">{f.info}</p><ul className="mt-2 space-y-1.5">{LAPTOP_INFO.map(({ key }) => <Tick key={key} checked={request.info.includes(key)}>{t.info[key]}{key === "other" && request.infoOther ? `: ${request.infoOther}` : ""}</Tick>)}</ul></div>
      <div><p className="text-xs font-medium text-slate-500">{f.methods}</p><ul className="mt-2 space-y-1.5">{LAPTOP_METHODS.map(({ key }) => <Tick key={key} checked={request.methods.includes(key)}>{t.methods[key]}{key === "other" && request.methodOther ? `: ${request.methodOther}` : ""}</Tick>)}</ul></div>
    </div>
    <div className="mt-4 border-t border-slate-200 pt-3"><p className="text-xs font-medium text-slate-500">{f.checklist}</p><ul className="mt-2"><Tick checked={request.bitlocker}>{f.bitlocker}</Tick></ul></div>
    <div className="mt-4 border-t border-slate-200 pt-3">
      <p className="text-xs font-medium text-slate-500">{f.returnSection}</p>
      {returned ? <dl className="grid gap-x-6 sm:grid-cols-3">
        <Field label={f.returnDate}>{day(request.returnDate, locale)}</Field>
        <Field label={f.returnedDevices}>{yesNo(request.returnedDevices)}</Field>
        <Field label={f.noDataLeft}>{yesNo(request.noDataLeft)}</Field>
      </dl> : <p className="mt-1 text-sm text-slate-400">{blank}</p>}
    </div>
  </div>;
}

function Attachments({ files }: { files: LaptopRequest["attachments"] }) {
  const t = useMessages(laptopTakeoutMessages);
  if (!files.length) return <p className="text-sm text-slate-500">{t.queue.noAttachments}</p>;
  const images = files.filter((file) => file.url && fileKind(file.name) === "image");
  const others = files.filter((file) => !images.includes(file));
  return <div className="space-y-4">
    {images.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{images.map((file) => <li key={file.id} className="min-w-0">
      <a href={file.url} target="_blank" rel="noopener noreferrer" title={t.queue.openDocument(file.name)} className="block overflow-hidden rounded border border-slate-200 bg-slate-50 hover:border-blue-400">
        {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary user files served by our API */}
        <img src={file.url} alt={file.name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      </a>
      <span className="mt-1 block truncate text-[11px] text-slate-600">{file.name}</span>
    </li>)}</ul>}
    {others.length > 0 && <ul className="divide-y divide-slate-200">{others.map((file) => <li key={file.id} className="flex items-center gap-2 py-2"><FileText className="h-4 w-4 shrink-0 text-slate-400" /><span className="min-w-0 flex-1 break-words text-xs text-slate-700">{file.name}</span>{file.url && <a href={`${file.url}?download=1`} title={t.queue.openDocument(file.name)} aria-label={t.queue.openDocument(file.name)} className={buttonClass("ghost")}><Download className="h-4 w-4" /></a>}</li>)}</ul>}
  </div>;
}

function ActionPanel({ request, actor, people, name, onAction }: { request: LaptopRequest; actor: string; people: LaptopPerson[]; name: (id: string) => string; onAction: (action: LaptopAction) => void }) {
  const locale = useLocale();
  const t = useMessages(laptopTakeoutMessages);
  const [comment, setComment] = useState("");
  const [decision, setDecision] = useState<"approve" | "revise" | "reject">("approve");
  const [returnDate, setReturnDate] = useState(today);
  const [returnedDevices, setReturnedDevices] = useState(false);
  const [noDataLeft, setNoDataLeft] = useState(false);
  const [error, setError] = useState("");
  if (laptopStatus(request) !== "open" || !(LAPTOP_OPEN_STAGES as readonly string[]).includes(request.stage)) return null;
  if (!laptopCanAct(request, actor, people)) return <p className="flex items-center gap-2 border-t border-slate-200 py-4 text-xs text-slate-500"><LockKeyhole className="h-4 w-4 shrink-0" />{t.form.assignedTo(name(request.assignee))}</p>;
  const stage = request.stage as LaptopOpenStage;
  if (stage === "request") return <div className="border-t border-slate-200 pt-4"><RequestForm title={t.form.titles.request} submitLabel={t.form.resubmit} requester={request.requester} people={people} initial={laptopInputFrom(request)} onSubmit={(input) => onAction({ type: "submit", input })} /></div>;
  const run = (action: LaptopAction) => {
    setError("");
    try { onAction(action); } catch (failure) { setError(failure instanceof Error ? failure.message : t.form.failed); }
  };
  const approval = LAPTOP_APPROVAL_STAGES.includes(stage);
  const f = t.queue.fields;
  return <form className="space-y-3 border-t border-slate-200 pt-4" onSubmit={(event) => {
    event.preventDefault();
    if (approval) run({ type: decision, comment });
    else if (stage === "return") run({ type: "returnInfo", returnDate, returnedDevices, noDataLeft, comment });
    else run({ type: "confirm", comment });
  }}>
    <h3 className="text-sm font-semibold text-slate-900">{t.form.titles[stage]}</h3>
    {approval && <div className="flex flex-wrap gap-4 text-xs text-slate-700" role="radiogroup" aria-label={t.form.titles[stage]}>{(["approve", "revise", "reject"] as const).map((value) => <label key={value} className="flex items-center gap-1.5"><input type="radio" name="lap-decision" checked={decision === value} onChange={() => setDecision(value)} />{t.form[value]}</label>)}</div>}
    {stage === "return" && <div className="space-y-2">
      <label className="block max-w-xs text-xs font-medium text-slate-600">{f.returnDate} <span className="text-red-500">*</span><input required type="date" className={`${inputClass} mt-1`} value={returnDate} onChange={(event) => setReturnDate(event.target.value)} /></label>
      <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={returnedDevices} onChange={(event) => setReturnedDevices(event.target.checked)} />{f.returnedDevices} <span className="text-red-500">*</span></label>
      <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={noDataLeft} onChange={(event) => setNoDataLeft(event.target.checked)} />{f.noDataLeft} <span className="text-red-500">*</span></label>
    </div>}
    <label className="block text-xs font-medium text-slate-600">{t.form.comment}{approval && decision !== "approve" && <span className="text-red-500"> *</span>}<textarea required={approval && decision !== "approve"} maxLength={4000} rows={2} className={`${inputClass} mt-1 resize-y`} placeholder={approval ? t.form.commentHint : t.form.commentPlaceholder} value={comment} onChange={(event) => setComment(event.target.value)} /></label>
    {error && <p role="alert" className="text-xs text-red-600">{laptopErrorText(error, locale)}</p>}
    <div className="flex justify-end"><button type="submit" className={buttonClass(approval && decision === "reject" ? "danger" : "primary")}>
      {approval ? (decision === "approve" ? <Check className="h-4 w-4" /> : decision === "revise" ? <RotateCcw className="h-4 w-4" /> : <X className="h-4 w-4" />) : stage === "return" ? <Undo2 className="h-4 w-4" /> : <PackageCheck className="h-4 w-4" />}
      {approval ? t.form[decision] : stage === "return" ? t.form.returnSubmit : t.form.confirm}
    </button></div>
  </form>;
}

function RequestForm({ title, submitLabel, requester, people, initial, onSubmit, onCancel }: {
  title: string; submitLabel: string; requester: string; people: LaptopPerson[]; initial: LaptopForm;
  onSubmit: (input: LaptopForm) => void; onCancel?: () => void;
}) {
  const locale = useLocale();
  const t = useMessages(laptopTakeoutMessages);
  const [input, setInput] = useState(initial);
  const [error, setError] = useState("");
  const f = t.queue.fields;
  const set = <K extends keyof LaptopForm>(key: K, value: LaptopForm[K]) => setInput((current) => ({ ...current, [key]: value }));
  const toggle = <K extends "info" | "methods">(key: K, value: LaptopForm[K][number], checked: boolean) => setInput((current) => ({
    ...current, [key]: checked ? [...(current[key] as string[]), value] : (current[key] as string[]).filter((item) => item !== value),
  }));
  const sections = LAPTOP_DEMO_SECTIONS.some((entry) => entry.code === input.section) ? LAPTOP_DEMO_SECTIONS : [...LAPTOP_DEMO_SECTIONS, { code: input.section, name: input.section }];
  const requesterName = people.find((person) => person.id === requester)?.name.split(" · ")[0] ?? requester;
  const label = "block text-xs font-medium text-slate-600";
  const required = <span className="text-red-500"> *</span>;
  const computer = (kind: "standard" | "nonStandard") => {
    const checked = kind === "standard" ? input.standardPc : input.nonStandardPc;
    return <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <label className="flex items-center gap-2 pb-2 text-xs text-slate-700"><input type="checkbox" checked={checked} onChange={(event) => set(kind === "standard" ? "standardPc" : "nonStandardPc", event.target.checked)} />{kind === "standard" ? f.standardPc : f.nonStandardPc}</label>
      <label className={label}>{f.maker}{checked && required}<input required={checked} disabled={!checked} maxLength={100} className={`${inputClass} mt-1 disabled:bg-slate-50`} value={kind === "standard" ? input.standardMaker : input.nonStandardMaker} onChange={(event) => set(kind === "standard" ? "standardMaker" : "nonStandardMaker", event.target.value)} /></label>
      <label className={label}>{f.number}{checked && required}<input required={checked} disabled={!checked} maxLength={100} className={`${inputClass} mt-1 disabled:bg-slate-50`} value={kind === "standard" ? input.standardNumber : input.nonStandardNumber} onChange={(event) => set(kind === "standard" ? "standardNumber" : "nonStandardNumber", event.target.value)} /></label>
    </div>;
  };
  return <form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    setError("");
    try { onSubmit(input); } catch (failure) { setError(failure instanceof Error ? failure.message : t.form.failed); }
  }}>
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className={label}>{f.requesterLabel}<p className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-800">{requesterName}</p></div>
      <label className={label}>{f.section}{required}<select required className={`${inputClass} mt-1`} value={input.section} onChange={(event) => set("section", event.target.value)}><option value="">{t.form.selectSection}</option>{sections.map((entry) => <option key={entry.code} value={entry.code}>{entry.name} ({entry.code})</option>)}</select>{laptopNeedsLeader(input.section) && <span className="mt-1 block font-normal text-slate-500">{t.form.leaderHint}</span>}</label>
      <label className={label}>{f.requestDate}<input type="date" className={`${inputClass} mt-1`} value={input.requestDate} onChange={(event) => set("requestDate", event.target.value)} /></label>
    </div>
    <label className={label}>{f.purpose}{required}<textarea required maxLength={4000} rows={2} className={`${inputClass} mt-1 resize-y`} value={input.purpose} onChange={(event) => set("purpose", event.target.value)} /></label>
    <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-1 text-xs font-medium text-slate-600">{f.period}{required}</legend>
      <label className={label}>{f.periodFrom}<input required type="date" className={`${inputClass} mt-1`} value={input.periodFrom} onChange={(event) => set("periodFrom", event.target.value)} /></label>
      <label className={label}>{f.periodTo}<input required type="date" min={input.periodFrom} className={`${inputClass} mt-1`} value={input.periodTo} onChange={(event) => set("periodTo", event.target.value)} /></label>
    </fieldset>
    <label className={label}>{f.location}{required}<input required maxLength={1000} className={`${inputClass} mt-1`} value={input.location} onChange={(event) => set("location", event.target.value)} /></label>
    <fieldset className="space-y-2"><legend className="text-xs font-medium text-slate-600">{f.computer}{required}</legend>{computer("standard")}{computer("nonStandard")}</fieldset>
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset><legend className="text-xs font-medium text-slate-600">{f.info}{required}</legend>
        <div className="mt-2 space-y-1.5">{LAPTOP_INFO.map(({ key }) => <label key={key} className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={input.info.includes(key)} onChange={(event) => toggle("info", key as LaptopInfoKey, event.target.checked)} />{t.info[key]}</label>)}</div>
        {input.info.includes("other") && <label className={`${label} mt-2`}>{f.otherText}{required}<input required maxLength={1000} className={`${inputClass} mt-1`} value={input.infoOther} onChange={(event) => set("infoOther", event.target.value)} /></label>}
      </fieldset>
      <fieldset><legend className="text-xs font-medium text-slate-600">{f.methods}{required}</legend>
        <div className="mt-2 space-y-1.5">{LAPTOP_METHODS.map(({ key }) => <label key={key} className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={input.methods.includes(key)} onChange={(event) => toggle("methods", key as LaptopMethodKey, event.target.checked)} />{t.methods[key]}</label>)}</div>
        {input.methods.includes("other") && <label className={`${label} mt-2`}>{f.otherText}{required}<input required maxLength={1000} className={`${inputClass} mt-1`} value={input.methodOther} onChange={(event) => set("methodOther", event.target.value)} /></label>}
      </fieldset>
    </div>
    <fieldset className="border-t border-slate-200 pt-3"><legend className="sr-only">{f.checklist}</legend>
      <label className="flex items-start gap-2 text-xs font-medium text-slate-700"><input type="checkbox" className="mt-0.5" checked={input.bitlocker} onChange={(event) => set("bitlocker", event.target.checked)} /><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />{f.bitlocker}{required}</label>
    </fieldset>
    {error && <p role="alert" className="text-xs text-red-600">{laptopErrorText(error, locale)}</p>}
    <div className="flex justify-end gap-2">{onCancel && <button type="button" className={buttonClass()} onClick={onCancel}>{t.form.cancel}</button>}<button type="submit" className={buttonClass("primary")}><Send className="h-4 w-4" />{submitLabel}</button></div>
  </form>;
}
