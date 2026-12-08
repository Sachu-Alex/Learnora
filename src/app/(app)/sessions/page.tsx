"use client";
import { useMemo, useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek, isSameMonth } from "date-fns";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronLeft, ChevronRight, Pause, Play, Square, Timer, Trash2 } from "lucide-react";
import { useData } from "@/components/data-provider";
import { EmptyState, Modal, Page, PageHeader, Progress, Section, useNow } from "@/components/ui";
import { sessionSeconds } from "@/lib/sessions";
import { lastDays, totals } from "@/lib/study";
import { cn, fmtDate, fmtDuration } from "@/lib/utils";

export default function Sessions() {
  const d = useData(); const s = d.activeSession; const now = useNow(1000, !!s && s.status === "running");
  const [target, setTarget] = useState("general:"); const [finishing, setFinishing] = useState(false); const [summary, setSummary] = useState("");
  const [month, setMonth] = useState(new Date()); const [day, setDay] = useState<string | null>(null);
  const t = useMemo(() => totals(d.sessions, now), [d.sessions, now]);
  const finished = d.sessions.filter((x) => x.status === "finished");
  const dist = useMemo(() => { const m = new Map<string, number>(); d.sessions.forEach((x) => { const k = x.target_id ?? "General"; m.set(k, (m.get(k) ?? 0) + sessionSeconds(x, now)); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); }, [d.sessions, now]);
  const label = (id: string | null) => { if (!id) return "General study"; const x = d.topics.find((y) => y.id === id) ?? d.projects.find((y) => y.id === id); return x ? `${id} · ${x.title}` : id; };
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) });
  const dayList = day ? d.sessions.filter((x) => format(new Date(x.started_at), "yyyy-MM-dd") === day) : [];
  const start = () => { const [ty, id] = target.split(":"); d.a.startSession(ty as any, id || null); };
  const bar = lastDays(t.m, 14); const maxDist = dist[0]?.[1] || 1;
  const prefSec = d.prefs.preferred_session_minutes * 60;
  const tabAxis = { fontSize: 11, fill: "rgb(var(--subtle))" };

  return (
    <Page wide>
      <PageHeader eyebrow="Activity" title="Study sessions" description="Time is counted only while the timer is running. Paused time is never included." />
      <section className="mb-12 grid gap-8 border-b border-border pb-10 lg:grid-cols-[1fr_auto] lg:items-end">
        {!s ? (
          <div>
            <p className="eyebrow mb-2">New session</p>
            <div className="flex flex-wrap items-center gap-2">
              <select className="input max-w-sm" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="What are you studying?">
                <option value="general:">General study</option>
                <optgroup label="Topics">{d.topics.map((x) => <option key={x.id} value={`topic:${x.id}`}>{x.id} · {x.title}</option>)}</optgroup>
                <optgroup label="Projects">{d.projects.map((x) => <option key={x.id} value={`project:${x.id}`}>{x.id} · {x.title}</option>)}</optgroup>
              </select>
              <button className="btn btn-primary" onClick={start}><Play className="h-4 w-4" />Start session</button>
            </div>
            <p className="mt-2 text-xs text-subtle">Your preferred session is {d.prefs.preferred_session_minutes} minutes.</p>
          </div>
        ) : (
          <div>
            <p className="eyebrow mb-1">{s.status === "running" ? "In session" : "Paused"} · {label(s.target_id)}</p>
            <p className="h-serif text-7xl tabular-nums leading-none" aria-live="off" role="timer">{fmtDuration(sessionSeconds(s, now))}</p>
            <Progress value={(sessionSeconds(s, now) / prefSec) * 100} className="mt-4 max-w-xs" />
            <p className="mt-1 text-xs text-subtle">{Math.round((sessionSeconds(s, now) / prefSec) * 100)}% of your {d.prefs.preferred_session_minutes}-minute target</p>
            <div className="mt-5 flex gap-2">
              {s.status === "running" ? <button className="btn" onClick={() => d.a.pauseSession()}><Pause className="h-4 w-4" />Pause</button> : <button className="btn btn-primary" onClick={() => d.a.resumeSession()}><Play className="h-4 w-4" />Resume</button>}
              <button className="btn" onClick={() => setFinishing(true)}><Square className="h-4 w-4" />Finish</button>
            </div>
          </div>
        )}
        <dl className="grid grid-cols-4 gap-6 text-sm">
          {[["Today", t.day], ["This week", t.week], ["This month", t.month], ["Total", t.all]].map(([l, v]) => <div key={l as string}><dt className="text-xs text-subtle">{l}</dt><dd className="h-serif mt-1 text-2xl tabular-nums">{fmtDuration(v as number, true)}</dd></div>)}
        </dl>
      </section>

      <div className="grid gap-x-12 lg:grid-cols-2">
        <Section title="Last 14 days" aside={`target ${d.prefs.daily_target_minutes}m/day`}>
          <div className="h-48" aria-label="Minutes studied per day"><ResponsiveContainer width="100%" height="100%"><BarChart data={bar} margin={{ left: -20, right: 4, top: 4 }}><CartesianGrid vertical={false} stroke="rgb(var(--border))" /><XAxis dataKey="label" tick={tabAxis} axisLine={false} tickLine={false} interval={1} /><YAxis tick={tabAxis} axisLine={false} tickLine={false} unit="m" /><Tooltip cursor={{ fill: "rgb(var(--muted))" }} contentStyle={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--border))", borderRadius: 6, fontSize: 12 }} formatter={(v: number) => [`${v} min`, "Studied"]} /><Bar dataKey="minutes" fill="rgb(var(--accent))" radius={[2, 2, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Section>
        <Section title="Time by topic & project">
          {dist.length === 0 ? <p className="text-sm text-subtle">Finish a session to see where your time goes.</p> : <ul className="space-y-2.5">{dist.slice(0, 8).map(([k, v]) => <li key={k}><div className="flex justify-between text-sm"><span className="truncate pr-2">{label(k === "General" ? null : k)}</span><span className="tabular-nums text-subtle">{fmtDuration(v, true)}</span></div><Progress value={(v / maxDist) * 100} tone="blue" className="mt-1" /></li>)}</ul>}
        </Section>
      </div>

      <Section title="Calendar" aside={<span className="flex items-center gap-1"><button className="btn btn-ghost h-6 w-6 p-0" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="h-4 w-4" /></button><span className="w-28 text-center text-sm text-fg">{format(month, "MMMM yyyy")}</span><button className="btn btn-ghost h-6 w-6 p-0" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="h-4 w-4" /></button></span>}>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-border bg-border text-xs">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => <div key={w} className="bg-muted px-2 py-1 text-subtle">{w}</div>)}
          {days.map((dt) => { const k = format(dt, "yyyy-MM-dd"); const v = t.m.get(k) ?? 0; const intensity = v <= 0 ? 0 : Math.min(1, v / (d.prefs.daily_target_minutes * 60));
            return <button key={k} onClick={() => setDay(day === k ? null : k)} aria-pressed={day === k} aria-label={`${format(dt, "MMMM d")}: ${v ? fmtDuration(v, true) : "no study"}`}
              className={cn("relative h-14 bg-surface p-1.5 text-left hover:bg-hover sm:h-16", !isSameMonth(dt, month) && "opacity-40", day === k && "ring-2 ring-inset ring-fg/60")} style={v ? { backgroundColor: `rgb(var(--accent) / ${0.12 + intensity * 0.4})` } : undefined}>
              <span className={cn("text-[11px]", k === format(new Date(), "yyyy-MM-dd") && "rounded bg-fg px-1 text-bg")}>{format(dt, "d")}</span>{v > 0 && <span className="absolute bottom-1 left-1.5 text-[11px] font-medium tabular-nums">{fmtDuration(v, true)}</span>}</button>; })}
        </div>
        {day && <div className="mt-4"><p className="mb-2 text-sm font-medium">{fmtDate(day, "EEEE, MMMM d")}</p>{dayList.length === 0 ? <p className="text-sm text-subtle">No sessions that day.</p> : <SessionList list={dayList} label={label} now={now} />}</div>}
      </Section>

      <Section title="History" aside={`${finished.length} session${finished.length === 1 ? "" : "s"}`}>
        {finished.length === 0 ? <EmptyState icon={<Timer className="h-6 w-6" />} title="No sessions yet">Start a session above. When you finish, add a short summary of what you covered.</EmptyState> : <SessionList list={finished.slice(0, 50)} label={label} now={now} />}
      </Section>

      <Modal open={finishing} onOpenChange={setFinishing} title="Finish session" description={s ? `${label(s.target_id)} · ${fmtDuration(sessionSeconds(s, now), true)} of active study time` : undefined}>
        <label className="block text-xs font-medium text-subtle">What did you cover?<textarea autoFocus className="input mt-1 min-h-[96px]" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={2000} placeholder="A line or two is enough." /></label>
        <div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={() => setFinishing(false)}>Keep going</button><button className="btn btn-primary" onClick={async () => { await d.a.finishSession(summary); setSummary(""); setFinishing(false); }}>Save session</button></div>
      </Modal>
    </Page>
  );
}

function SessionList({ list, label, now }: { list: ReturnType<typeof useData>["sessions"]; label: (id: string | null) => string; now: number }) {
  const d = useData();
  return (
    <ul className="divide-y divide-border/70 border-y border-border/70">{list.map((x) => (
      <li key={x.id} className="group flex items-start gap-3 px-1 py-2.5">
        <span className="w-24 shrink-0 pt-0.5 text-xs text-subtle">{fmtDate(x.started_at, "MMM d · h:mm a")}</span>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{label(x.target_id)}</p>{x.summary && <p className="mt-0.5 whitespace-pre-wrap text-sm text-subtle">{x.summary}</p>}{x.status !== "finished" && <p className="text-xs text-accent">in progress</p>}</div>
        <span className="pt-0.5 text-sm tabular-nums">{fmtDuration(sessionSeconds(x, now), true)}</span>
        {x.status === "finished" && <button className="btn btn-ghost btn-danger h-6 w-6 p-0 opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Delete session" onClick={() => confirm("Delete this session?") && d.a.deleteSession(x.id)}><Trash2 className="h-3.5 w-3.5" /></button>}
      </li>))}</ul>
  );
}
