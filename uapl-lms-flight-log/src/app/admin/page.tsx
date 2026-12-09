"use client";

import { AppShell } from "@/components/app-shell";
import { LoadingOverlay } from "@/components/loading-overlay";
import { useAppMessage } from "@/components/message-provider";
import { fetchFirebaseApprovalDashboardSummary } from "@/lib/approvals-api";
import type { ApprovalDashboardSummary } from "@/lib/approvals";
import {
  fetchDashboardAnalytics,
  type DashboardAnalytics,
  type DashboardDateRange,
  type DashboardMonthPoint
} from "@/lib/dashboard-analytics";
import {
  Activity, Award, BookOpenCheck, CalendarDays, ChevronRight, Gauge, Plane,
  ShieldCheck, Star, Timer, UsersRound, Wrench
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";

const emptyAnalytics: DashboardAnalytics = {
  totals: {
    flights: 0, flightMinutes: 0, trainers: 0, maintenanceChecks: 0,
    uniqueLearners: 0, practicalLearners: 0, theoryLearners: 0,
    theoryPartialLearners: 0, practicalAssessmentLearners: 0,
    practicalAssessmentPassed: 0, practicalAssessmentFailed: 0,
    practicalAssessmentPassRate: 0, proficiencyCheckLearners: 0,
    proficiencyCheckPassed: 0, proficiencyCheckFailed: 0,
    proficiencyCheckPassRate: 0, activityNeedsReview: 0,
    maintenanceCompliance: 0, attendanceSessions: 0, attendanceCheckIns: 0,
    attendanceRate: 0, evaluationResponses: 0, evaluationAverage: 0,
    trainerEffectiveness: 0, courseSatisfaction: 0, recommendationRate: 0
  },
  months: [],
  trainerFlightHours: [],
  trainerEvaluationScores: [],
  evaluationSectionScores: []
};

const emptyApproval: ApprovalDashboardSummary = {
  totalApprovals: 0, activeApprovals: 0, renewalUpcoming: 0, dueSoon: 0,
  urgent: 0, expiringToday: 0, expired: 0, missingDocuments: 0, nextExpiry: null
};

type Preset = "30d" | "90d" | "6m" | "12m" | "custom";

function localDate(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function presetRange(preset: Exclude<Preset, "custom">): DashboardDateRange {
  const end = new Date();
  const start = new Date(end);
  if (preset === "30d") start.setDate(start.getDate() - 29);
  if (preset === "90d") start.setDate(start.getDate() - 89);
  if (preset === "6m") start.setMonth(start.getMonth() - 5, 1);
  if (preset === "12m") start.setMonth(start.getMonth() - 11, 1);
  return { dateFrom: localDate(start), dateTo: localDate(end) };
}

function formatMinutes(minutes: number) {
  const value = Math.max(0, Math.round(minutes));
  return `${Math.floor(value / 60)}h ${value % 60}m`;
}

function formatPercent(value: number) {
  return `${Math.round(value)}%`;
}

function monthHref(route: string, key: string) {
  const [year, month] = key.split("-");
  return `${route}?year=${year}&month=${month}`;
}

export default function AdminPage() {
  const message = useAppMessage();
  const [preset, setPreset] = useState<Preset>("12m");
  const [draftRange, setDraftRange] = useState(() => presetRange("12m"));
  const [range, setRange] = useState(() => presetRange("12m"));
  const [analytics, setAnalytics] = useState<DashboardAnalytics>(emptyAnalytics);
  const [approval, setApproval] = useState<ApprovalDashboardSummary>(emptyApproval);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [analyticsResult, approvalResult] = await Promise.allSettled([
      fetchDashboardAnalytics(range), fetchFirebaseApprovalDashboardSummary()
    ]);
    if (analyticsResult.status === "fulfilled") setAnalytics(analyticsResult.value);
    else {
      setAnalytics(emptyAnalytics);
      message.error("Dashboard analytics could not load", analyticsResult.reason instanceof Error ? analyticsResult.reason.message : "Please refresh and try again.");
    }
    if (approvalResult.status === "fulfilled") setApproval(approvalResult.value);
    setUpdatedAt(new Date().toISOString());
    setLoading(false);
  }, [message, range]);

  useEffect(() => { void load(); }, [load]);

  function choosePreset(next: Exclude<Preset, "custom">) {
    const nextRange = presetRange(next);
    setPreset(next); setDraftRange(nextRange); setRange(nextRange);
  }

  function applyCustomRange() {
    if (!draftRange.dateFrom || !draftRange.dateTo || draftRange.dateFrom > draftRange.dateTo) {
      message.warning("Select a valid date range", "The start date must be on or before the end date.");
      return;
    }
    setPreset("custom"); setRange(draftRange);
  }

  const stats = [
    { label: "Unique learners", value: analytics.totals.uniqueLearners, detail: `${analytics.totals.theoryLearners} theory · ${analytics.totals.practicalLearners} practical`, icon: UsersRound, tone: "bg-blue-50 text-blue-700", accent: "#0866ff", href: `/reports?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` },
    { label: "UAPL Theory", value: analytics.totals.theoryLearners, detail: `${analytics.totals.theoryPartialLearners} partial attendance record${analytics.totals.theoryPartialLearners === 1 ? "" : "s"}`, icon: BookOpenCheck, tone: "bg-violet-50 text-violet-700", accent: "#7c3aed", href: `/attendance/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` },
    { label: "Practical learners", value: analytics.totals.practicalLearners, detail: `${analytics.totals.flights} flight entries`, icon: Plane, tone: "bg-cyan-50 text-cyan-700", accent: "#0891b2", href: `/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` },
    { label: "Flight time", value: formatMinutes(analytics.totals.flightMinutes), detail: `Across ${analytics.totals.trainers} trainer${analytics.totals.trainers === 1 ? "" : "s"}`, icon: Timer, tone: "bg-sky-50 text-sky-700", accent: "#0284c7", href: `/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` },
    { label: "Assessment learners", value: analytics.totals.practicalAssessmentLearners, detail: `${analytics.totals.practicalAssessmentPassed + analytics.totals.practicalAssessmentFailed} assessments · ${analytics.totals.practicalAssessmentPassed} passed · ${analytics.totals.practicalAssessmentFailed} failed`, icon: Award, tone: "bg-emerald-50 text-emerald-700", accent: "#059669", href: `/records?activityType=practical_assessment&dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` },
    { label: "Proficiency learners", value: analytics.totals.proficiencyCheckLearners, detail: `${analytics.totals.proficiencyCheckPassed + analytics.totals.proficiencyCheckFailed} checks · ${analytics.totals.proficiencyCheckPassed} passed · ${analytics.totals.proficiencyCheckFailed} failed`, icon: ShieldCheck, tone: "bg-indigo-50 text-indigo-700", accent: "#4f46e5", href: `/records?activityType=proficiency_check&dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` },
    { label: "Maintenance compliance", value: formatPercent(analytics.totals.maintenanceCompliance), detail: `${analytics.totals.maintenanceChecks} checklist decisions`, icon: Wrench, tone: "bg-emerald-50 text-emerald-700", accent: "#0f9f78", href: `/ua-maintenance/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` },
    { label: "Course satisfaction", value: analytics.totals.courseSatisfaction ? `${analytics.totals.courseSatisfaction.toFixed(2)} / 5` : "No responses", detail: `${analytics.totals.recommendationRate.toFixed(0)}% would recommend · ${analytics.totals.evaluationResponses} responses`, icon: Star, tone: "bg-amber-50 text-amber-700", accent: "#d97706", href: `/evaluations/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` }
  ];

  return <AppShell>
    {loading ? <LoadingOverlay label="Building operational dashboard" description="Reading current Firebase activity and compliance data..." /> : null}
    <div className="app-page dashboard-page space-y-4">
      <section className="app-page-header dashboard-header dashboard-reveal">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div><p className="text-xs font-bold uppercase text-[#075f8f]">Operational intelligence</p><h1 className="mt-1 text-2xl font-bold text-[#16263c] sm:text-3xl">Dashboard</h1><p className="mt-2 text-sm text-[#6b7d92]">Flight operations, training quality, attendance, and fleet readiness.</p></div>
          <div className="dashboard-filter-panel flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="dashboard-preset-group inline-flex w-fit rounded-lg border border-[#d7e0ea] bg-[#f6f8fb] p-1">
              {(["30d", "90d", "6m", "12m"] as const).map((item) => <button key={item} type="button" onClick={() => choosePreset(item)} className={`dashboard-preset-button h-9 rounded-md px-3 text-xs font-bold transition ${preset === item ? "is-active bg-white text-[#0866ff] shadow-sm" : "text-[#64748b] hover:bg-white/70 hover:text-[#16263c]"}`}>{item === "30d" ? "30 days" : item === "90d" ? "90 days" : item === "6m" ? "6 months" : "12 months"}</button>)}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <label className="dashboard-date-field text-[11px] font-bold uppercase text-[#64748b]">From<input type="date" value={draftRange.dateFrom} onChange={(event) => { setPreset("custom"); setDraftRange((current) => ({ ...current, dateFrom: event.target.value })); }} className="mt-1 block h-10 rounded-lg border border-[#d7e0ea] bg-white px-3 text-sm font-medium text-[#16263c]" /></label>
              <label className="dashboard-date-field text-[11px] font-bold uppercase text-[#64748b]">To<input type="date" value={draftRange.dateTo} max={localDate(new Date())} onChange={(event) => { setPreset("custom"); setDraftRange((current) => ({ ...current, dateTo: event.target.value })); }} className="mt-1 block h-10 rounded-lg border border-[#d7e0ea] bg-white px-3 text-sm font-medium text-[#16263c]" /></label>
              <button type="button" onClick={applyCustomRange} className="dashboard-apply-button h-10 rounded-lg bg-[#0866ff] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#0758dd]">Apply</button>
            </div>
          </div>
        </div>
        <p className="mt-4 text-xs font-medium text-[#8a99aa]">Showing {range.dateFrom} to {range.dateTo}{updatedAt ? ` · Updated ${new Date(updatedAt).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })}` : ""}</p>
      </section>

      <ApprovalStrip approval={approval} />

      <section className="dashboard-stat-grid grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, index) => { const Icon = stat.icon; return <Link key={stat.label} href={stat.href} className="dashboard-stat-card dashboard-reveal group rounded-lg border border-[#d7e0ea] bg-white p-5 transition" style={{ "--dashboard-accent": stat.accent, "--dashboard-delay": `${80 + index * 35}ms` } as CSSProperties}><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-[#6b7d92]">{stat.label}</p><p className="mt-2 text-2xl font-bold text-[#16263c]">{stat.value}</p></div><div className={`dashboard-stat-icon flex h-10 w-10 items-center justify-center rounded-lg ${stat.tone}`}><Icon className="h-5 w-5" /></div></div><div className="dashboard-stat-detail mt-3 flex items-center justify-between gap-2 text-xs text-[#718096]"><span>{stat.detail}</span><ChevronRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" /></div></Link>; })}
      </section>

      {analytics.totals.activityNeedsReview ? <Link href={`/records?activityReview=required&dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} className="dashboard-review-banner dashboard-reveal group flex items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm transition"><span className="font-semibold text-amber-900"><strong>{analytics.totals.activityNeedsReview}</strong> historical assessment or proficiency remark{analytics.totals.activityNeedsReview === 1 ? " needs" : "s need"} classification review.</span><ChevronRight className="h-4 w-4 shrink-0 text-amber-700 transition group-hover:translate-x-0.5" /></Link> : null}

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <ChartPanel eyebrow="Training volume" title="Unique learners by month" icon={UsersRound} href={`/reports?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} note="Deduplicated across completed UAPL Theory attendance and practical flight activity."><LearnerMonthChart data={analytics.months} /></ChartPanel>
        <ChartPanel eyebrow="Trainer activity" title="Flight hours by trainer" icon={UsersRound} href={`/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`}><TrainerBars analytics={analytics} range={range} /></ChartPanel>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <ChartPanel eyebrow="Practical assessment" title="Assessment outcomes by month" icon={Award} href={`/records?activityType=practical_assessment&dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} note={`${analytics.totals.practicalAssessmentLearners} unique learner${analytics.totals.practicalAssessmentLearners === 1 ? "" : "s"} · ${analytics.totals.practicalAssessmentPassed + analytics.totals.practicalAssessmentFailed} completed assessments`}><OutcomeMonthChart data={analytics.months} kind="assessment" /></ChartPanel>
        <ChartPanel eyebrow="Proficiency assurance" title="Proficiency check attempts by month" icon={ShieldCheck} href={`/records?activityType=proficiency_check&dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} note={`${analytics.totals.proficiencyCheckLearners} unique learner${analytics.totals.proficiencyCheckLearners === 1 ? "" : "s"} · ${analytics.totals.proficiencyCheckPassed + analytics.totals.proficiencyCheckFailed} completed checks`}><OutcomeMonthChart data={analytics.months} kind="proficiency" /></ChartPanel>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <ChartPanel eyebrow="Fleet readiness" title="Maintenance compliance" icon={ShieldCheck} href={`/ua-maintenance/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`}><MonthBarChart data={analytics.months} value={(item) => item.maintenanceCompliance} format={formatPercent} color="#059669" route="/ua-maintenance/records" emptyWhen={(item) => item.maintenancePass + item.maintenanceFail === 0} /></ChartPanel>
        <ChartPanel eyebrow="UAPL Theory attendance" title="Required attendance completion" icon={Gauge} href={`/attendance/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} note="Learners who completed every required AM/PM period."><MonthBarChart data={analytics.months} value={(item) => item.attendanceRate} format={formatPercent} color="#7c3aed" route="/attendance/records" emptyWhen={(item) => item.theoryLearners === 0 && item.attendanceRate === 0} /></ChartPanel>
        <ChartPanel eyebrow="Learner feedback" title="Evaluation average" icon={Activity} href={`/evaluations?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`}><MonthBarChart data={analytics.months} value={(item) => item.evaluationAverage} format={(value) => `${value.toFixed(2)} / 5`} color="#d97706" route="/evaluations" maximum={5} emptyWhen={(item) => item.evaluationResponses === 0} /></ChartPanel>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <ChartPanel eyebrow="Trainer quality" title="Trainer effectiveness" icon={UsersRound} href={`/evaluations/records?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} note={`${analytics.totals.trainerEffectiveness ? analytics.totals.trainerEffectiveness.toFixed(2) : "-"} / 5 overall`}><EvaluationBars items={analytics.trainerEvaluationScores} range={range} kind="trainer" /></ChartPanel>
        <ChartPanel eyebrow="Quality assurance" title="Evaluation sections" icon={Star} href={`/reports?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} note={`${analytics.totals.recommendationRate.toFixed(0)}% learner recommendation rate`}><EvaluationBars items={analytics.evaluationSectionScores} range={range} kind="section" /></ChartPanel>
      </section>
    </div>
  </AppShell>;
}

function ChartPanel({ eyebrow, title, icon: Icon, href, note, children }: { eyebrow: string; title: string; icon: typeof Plane; href: string; note?: string; children: ReactNode }) {
  return <article className="app-card dashboard-panel dashboard-reveal min-w-0 overflow-hidden"><header className="dashboard-panel-header flex items-start justify-between gap-3 border-b border-[#e5ebf2] pb-4"><div className="flex min-w-0 items-start gap-3"><div className="dashboard-panel-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#eef6ff] text-[#0866ff]"><Icon className="h-5 w-5" /></div><div><p className="text-[11px] font-bold uppercase text-[#075f8f]">{eyebrow}</p><h2 className="mt-1 text-lg font-bold text-[#16263c]">{title}</h2>{note ? <p className="mt-1 text-xs text-[#718096]">{note}</p> : null}</div></div><Link href={href} aria-label={`Open ${title} records`} className="dashboard-panel-link flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#075f8f] transition hover:bg-[#edf5f8]"><ChevronRight className="h-4 w-4" /></Link></header>{children}</article>;
}

function MonthBarChart({ data, value, format, color, route, maximum, emptyWhen }: { data: DashboardMonthPoint[]; value: (item: DashboardMonthPoint) => number; format: (value: number) => string; color: string; route: string; maximum?: number; emptyWhen?: (item: DashboardMonthPoint) => boolean }) {
  const [active, setActive] = useState("");
  const max = maximum || Math.max(1, ...data.map(value));
  if (!data.length) return <EmptyChart />;
  return <div className="mt-5"><div className="flex h-52 items-end gap-1.5 sm:gap-2">{data.map((item) => { const amount = value(item); const empty = emptyWhen?.(item) ?? false; const height = empty ? 3 : Math.max(5, (amount / max) * 100); return <Link key={item.key} href={monthHref(route, item.key)} onMouseEnter={() => setActive(item.key)} onMouseLeave={() => setActive("")} onFocus={() => setActive(item.key)} onBlur={() => setActive("")} className="group relative flex h-full min-w-0 flex-1 items-end rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866ff]/40" aria-label={`${item.label}: ${empty ? "No data" : format(amount)}. Open records.`}>{active === item.key ? <div className="absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#16263c] px-2.5 py-1.5 text-xs font-bold text-white shadow-lg" style={{ bottom: `calc(${height}% + 8px)` }}>{item.label}: {empty ? "No data" : format(amount)}</div> : null}<span className="w-full rounded-t-md opacity-85 transition group-hover:opacity-100 group-hover:shadow-md" style={{ height: `${height}%`, backgroundColor: empty ? "#dbe3ec" : color }} /></Link>; })}</div><div className="mt-3 flex gap-1.5 sm:gap-2">{data.map((item, index) => <span key={item.key} className="min-w-0 flex-1 truncate text-center text-[10px] font-semibold text-[#718096]">{data.length <= 6 || index % 2 === 0 ? item.label : ""}</span>)}</div></div>;
}

function LearnerMonthChart({ data }: { data: DashboardMonthPoint[] }) {
  const latestWithData = [...data].reverse().find((item) => item.totalLearners || item.theoryPartialLearners);
  const [activeKey, setActiveKey] = useState(latestWithData?.key || data.at(-1)?.key || "");
  const max = Math.max(
    1,
    ...data.map((item) => Math.max(item.totalLearners, item.theoryLearners, item.practicalLearners))
  );
  if (!data.length) return <EmptyChart />;
  const active = data.find((item) => item.key === activeKey) || data[data.length - 1];
  const height = (value: number) => value ? Math.max(10, value / max * 100) : 0;

  return <div className="mt-5">
    <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#60748a]"><Legend color="#16263c" label="Total unique" /><Legend color="#7c3aed" label="UAPL Theory" /><Legend color="#0891b2" label="Practical" /></div>
    <div className="mt-4 min-h-[72px] rounded-lg border border-[#dfe7f0] bg-[#f8fafc] px-4 py-3 shadow-sm transition-all duration-200">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-[11px] font-bold uppercase text-[#718096]">Selected month</p><p className="mt-0.5 text-sm font-bold text-[#16263c]">{active.label}</p></div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:flex sm:items-center sm:gap-6">
          <HoverMetric label="Total unique" value={active.totalLearners} color="#16263c" />
          <HoverMetric label="Theory complete" value={active.theoryLearners} color="#7c3aed" />
          <HoverMetric label="Practical" value={active.practicalLearners} color="#0891b2" />
          <HoverMetric label="Theory partial" value={active.theoryPartialLearners} color="#d97706" />
        </div>
      </div>
    </div>
    <div className="mt-5 flex h-52 items-end gap-1.5 sm:gap-2">{data.map((item) => {
      const bars = [
        { key: "total", value: item.totalLearners, color: "#16263c", hover: "#24364d", href: monthHref("/reports", item.key), label: "total unique learners" },
        { key: "theory", value: item.theoryLearners, color: "#7c3aed", hover: "#6d28d9", href: monthHref("/attendance/records", item.key), label: "completed UAPL Theory learners" },
        { key: "practical", value: item.practicalLearners, color: "#0891b2", hover: "#0e7490", href: monthHref("/records", item.key), label: "practical learners" }
      ];
      const selected = activeKey === item.key;
      return <div key={item.key} onMouseEnter={() => setActiveKey(item.key)} onFocus={() => setActiveKey(item.key)} className={`relative flex h-full min-w-0 flex-1 items-end justify-center gap-[3px] rounded-md px-1 transition-all duration-200 ${selected ? "bg-[#f1f5f9] shadow-inner" : "hover:bg-[#f8fafc]"}`}>
        {bars.map((bar) => {
          const barHeight = height(bar.value);
          return <Link key={bar.key} href={bar.href} aria-label={`${item.label}: ${bar.value} ${bar.label}`} className="group relative h-full min-w-0 flex-1 rounded-t-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866ff]/40">
            {bar.value ? <span className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold shadow-md ring-1 ring-slate-200 transition-all duration-200 ${selected ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100"}`} style={{ bottom: `calc(${barHeight}% + 6px)`, color: bar.color }}>{bar.value}</span> : null}
            <span className="absolute bottom-0 left-0 right-0 rounded-t-sm shadow-sm transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg" style={{ height: `${barHeight}%`, backgroundColor: selected ? bar.hover : bar.color }} />
          </Link>;
        })}
      </div>;
    })}</div>
    <div className="mt-3 flex gap-1.5 sm:gap-2">{data.map((item, index) => <button type="button" key={item.key} onMouseEnter={() => setActiveKey(item.key)} onFocus={() => setActiveKey(item.key)} onClick={() => setActiveKey(item.key)} className={`min-w-0 flex-1 truncate rounded px-0.5 py-1 text-center text-[10px] font-semibold transition ${activeKey === item.key ? "bg-[#eaf2fb] text-[#075f8f]" : "text-[#718096] hover:bg-[#f1f5f9]"}`}>{data.length <= 6 || index % 2 === 0 ? item.label : ""}</button>)}</div>
  </div>;
}

function HoverMetric({ label, value, color }: { label: string; value: number | string; color: string }) {
  return <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full shadow-sm" style={{ backgroundColor: color }} /><div><p className="text-base font-extrabold leading-none text-[#16263c]">{value}</p><p className="mt-1 whitespace-nowrap text-[10px] font-semibold text-[#718096]">{label}</p></div></div>;
}

function OutcomeMonthChart({ data, kind }: { data: DashboardMonthPoint[]; kind: "assessment" | "proficiency" }) {
  const values = data.map((item) => ({
    ...item,
    learners: kind === "assessment" ? item.practicalAssessmentLearners : item.proficiencyCheckLearners,
    passed: kind === "assessment" ? item.practicalAssessmentPassed : item.proficiencyCheckPassed,
    failed: kind === "assessment" ? item.practicalAssessmentFailed : item.proficiencyCheckFailed,
    total:
      kind === "assessment"
        ? item.practicalAssessmentPassed + item.practicalAssessmentFailed
        : item.proficiencyCheckPassed + item.proficiencyCheckFailed
  }));
  const latestWithData = [...values].reverse().find((item) => item.total || item.learners);
  const [activeKey, setActiveKey] = useState(latestWithData?.key || values.at(-1)?.key || "");
  if (!data.length) return <EmptyChart />;

  const active = values.find((item) => item.key === activeKey) || latestWithData || values.at(-1);
  const max = Math.max(1, ...values.map((item) => item.total));
  const activityType = kind === "assessment" ? "practical_assessment" : "proficiency_check";
  const passRate = active?.total ? Math.round((active.passed / active.total) * 100) : 0;

  return (
    <div className="mt-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-4 text-xs font-semibold text-[#60748a]">
          <Legend color="#059669" label="Passed" />
          <Legend color="#e11d48" label="Failed" />
        </div>
        {active ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-[#dce6f0] bg-[#f8fbfe] px-4 py-3 shadow-sm transition-all duration-200">
            <div className="min-w-[72px] border-r border-[#dce6f0] pr-4">
              <p className="text-[10px] font-bold uppercase text-[#718096]">Selected month</p>
              <p className="mt-1 text-sm font-extrabold text-[#075f8f]">{active.label}</p>
            </div>
            <HoverMetric label="Unique learners" value={active.learners} color="#2563eb" />
            <HoverMetric label={kind === "assessment" ? "Assessments" : "Checks"} value={active.total} color="#16263c" />
            <HoverMetric label="Passed" value={active.passed} color="#059669" />
            <HoverMetric label="Failed" value={active.failed} color="#e11d48" />
            <HoverMetric label="Pass rate" value={`${passRate}%`} color="#7c3aed" />
          </div>
        ) : null}
      </div>

      <div className="flex h-48 items-end gap-1.5 sm:gap-2">
        {values.map((item) => {
          const selected = item.key === active?.key;
          const barHeight = item.total ? Math.max(10, (item.total / max) * 100) : 0;
          const passedShare = item.total ? (item.passed / item.total) * 100 : 0;
          const failedShare = item.total ? (item.failed / item.total) * 100 : 0;
          return (
            <Link
              key={item.key}
              href={`${monthHref("/records", item.key)}&activityType=${activityType}`}
              onMouseEnter={() => setActiveKey(item.key)}
              onFocus={() => setActiveKey(item.key)}
              aria-label={`${item.label}: ${item.learners} unique learners, ${item.total} ${kind === "assessment" ? "assessments" : "checks"}, ${item.passed} passed, ${item.failed} failed`}
              className={`group relative h-full min-w-0 flex-1 rounded-md transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866ff]/40 ${selected ? "bg-[#f4f8fc]" : "hover:-translate-y-1 hover:bg-[#f8fafc]"}`}
            >
              {item.total ? (
                <>
                  <span
                    className={`absolute left-1/2 z-10 -translate-x-1/2 rounded-md bg-[#16263c] px-2 py-1 text-[9px] font-extrabold text-white shadow-md transition-all duration-200 ${selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}
                    style={{ bottom: `calc(${barHeight}% + 8px)` }}
                  >
                    {item.total} {kind === "assessment" ? "assessments" : "checks"}
                  </span>
                  <span
                    className="absolute bottom-0 left-[18%] right-[18%] flex flex-col-reverse overflow-hidden rounded-t-md shadow-sm transition-all duration-300 group-hover:left-[14%] group-hover:right-[14%]"
                    style={{ height: `${barHeight}%` }}
                  >
                    <span className="w-full bg-[#059669] transition-colors group-hover:bg-[#047857]" style={{ height: `${passedShare}%` }} />
                    <span className="w-full bg-[#e11d48] transition-colors group-hover:bg-[#be123c]" style={{ height: `${failedShare}%` }} />
                  </span>
                </>
              ) : (
                <span className="absolute bottom-0 left-[24%] right-[24%] h-px bg-[#dfe7ef]" />
              )}
            </Link>
          );
        })}
      </div>
      <div className="mt-3 flex gap-1.5 sm:gap-2">
        {values.map((item, index) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setActiveKey(item.key)}
            className={`min-w-0 flex-1 truncate rounded px-1 py-1 text-center text-[10px] font-semibold transition-colors ${item.key === active?.key ? "bg-[#eaf3fb] text-[#075f8f]" : "text-[#718096] hover:bg-[#f4f8fb] hover:text-[#075f8f]"}`}
          >
            {data.length <= 6 || index % 2 === 0 ? item.label : ""}
          </button>
        ))}
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />{label}</span>;
}

function TrainerBars({ analytics, range }: { analytics: DashboardAnalytics; range: DashboardDateRange }) {
  const trainers = analytics.trainerFlightHours.slice(0, 7);
  const max = Math.max(1, ...trainers.map((item) => item.minutes));
  if (!trainers.length) return <EmptyChart />;
  return <div className="mt-5 space-y-4">{trainers.map((trainer) => <Link key={trainer.name} href={`/records?trainer=${encodeURIComponent(trainer.name)}&dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} className="group block rounded-lg p-1 transition hover:bg-[#f4f8fb]"><div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="truncate font-semibold text-[#24364d]">{trainer.name}</span><span className="shrink-0 font-bold text-[#075f8f]">{formatMinutes(trainer.minutes)}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#e8eef5]"><div className="h-full rounded-full bg-[#0866ff] transition-all group-hover:bg-[#0758dd]" style={{ width: `${Math.max(4, (trainer.minutes / max) * 100)}%` }} /></div><p className="mt-1 text-[11px] text-[#8190a2]">{trainer.flights} flights</p></Link>)}</div>;
}

function EvaluationBars({ items, range, kind }: { items: DashboardAnalytics["trainerEvaluationScores"]; range: DashboardDateRange; kind: "trainer" | "section" }) {
  const visible = items.slice(0, 7);
  if (!visible.length) return <EmptyChart />;
  return <div className="mt-5 space-y-3">{visible.map((item) => <Link key={item.name} href={kind === "trainer" ? `/evaluations/records?query=${encodeURIComponent(item.name)}&dateFrom=${range.dateFrom}&dateTo=${range.dateTo}` : `/reports?dateFrom=${range.dateFrom}&dateTo=${range.dateTo}`} className="group block rounded-lg p-1.5 transition hover:bg-[#f4f8fb]"><div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="truncate font-semibold text-[#24364d]">{item.name}</span><span className="shrink-0 font-bold text-[#7c3aed]">{item.average.toFixed(2)} / 5</span></div><div className="h-2 overflow-hidden rounded-full bg-[#e8eef5]"><div className="h-full rounded-full bg-[#7c3aed] transition-all group-hover:bg-[#6d28d9]" style={{ width: `${Math.max(4, item.average * 20)}%` }} /></div><p className="mt-1 text-[11px] text-[#8190a2]">{item.responses} learner response{item.responses === 1 ? "" : "s"}</p></Link>)}</div>;
}

function EmptyChart() {
  return <div className="mt-5 flex h-52 items-center justify-center rounded-lg border border-dashed border-[#d7e0ea] bg-[#f8fafc]"><div className="text-center"><CalendarDays className="mx-auto h-6 w-6 text-[#9aa8b7]" /><p className="mt-2 text-sm font-semibold text-[#60748a]">No activity in this period</p></div></div>;
}

function ApprovalStrip({ approval }: { approval: ApprovalDashboardSummary }) {
  const urgent = approval.expired + approval.expiringToday + approval.urgent;
  const warning = urgent > 0 || approval.renewalUpcoming > 0;
  return <Link href="/approvals" className={`dashboard-approval-panel dashboard-reveal group flex flex-col gap-4 rounded-lg border p-5 transition sm:flex-row sm:items-center sm:justify-between ${warning ? "border-amber-200 bg-amber-50/70" : "border-emerald-200 bg-emerald-50/70"}`}><div className="flex items-start gap-3"><div className={`dashboard-approval-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${warning ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}><ShieldCheck className="h-5 w-5" /></div><div><p className={`text-xs font-bold uppercase ${warning ? "text-amber-700" : "text-emerald-700"}`}>Regulatory monitoring</p><p className="mt-1 font-bold text-[#16263c]">{urgent ? `${urgent} approval item${urgent === 1 ? "" : "s"} need attention` : approval.renewalUpcoming ? `${approval.renewalUpcoming} renewal approaching` : "Approvals are within their active validity period"}</p><p className="mt-1 text-sm text-[#6b7d92]">{approval.totalApprovals} tracked · {approval.missingDocuments} missing documents</p></div></div><span className="inline-flex items-center gap-1 text-sm font-bold text-[#075f8f]">View register <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span></Link>;
}
