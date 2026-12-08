"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CalendarClock, FileText, FolderKanban, NotebookPen, Plus, X } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Checkbox, EmptyState, Progress, Section, StatusBadge } from "@/components/ui";
import { ActivityGrid } from "@/components/charts";
import { Explore } from "@/components/explore";
import { overall, topicStats, projectStats, orderItems } from "@/lib/progress";
import { totals } from "@/lib/study";
import { ago, fmtDate, fmtDuration, todayStr } from "@/lib/utils";
import { differenceInCalendarDays, parseISO } from "date-fns";

export default function Home() {
  const d = useData(); const o = useMemo(() => overall(d), [d]);
  const name = (d.profile?.display_name || d.email.split("@")[0]).split(" ")[0];
  const hour = new Date().getHours(); const hello = hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const theory = d.topics.filter((t) => t.kind === "theory");
  const recentTopic = d.recents.find((r) => r.kind === "topic" && theory.concat(d.topics.filter((t) => t.kind === "bridge")).some((t) => t.id === r.ref_id) && !topicStats(d, r.ref_id).complete);
  const current = d.topics.find((t) => t.id === recentTopic?.ref_id) ?? theory.find((t) => !topicStats(d, t.id).complete) ?? null;
  const cs = current ? topicStats(d, current.id) : null;
  const t = useMemo(() => totals(d.sessions), [d.sessions]); const dailyTarget = d.prefs.daily_target_minutes * 60;
  const today = todayStr(); const focus = d.focus.filter((f) => f.focus_date === today);
  const [adding, setAdding] = useState(false);
  const milestones = d.milestones.filter((m) => m.target_date).map((m) => {
    const done = m.target_type === "topic" ? topicStats(d, m.target_id).complete : projectStats(d, m.target_id).complete;
    return { ...m, done, title: m.target_type === "topic" ? d.topics.find((x) => x.id === m.target_id)?.title : d.projects.find((x) => x.id === m.target_id)?.title, days: differenceInCalendarDays(parseISO(m.target_date!), new Date()) };
  }).filter((m) => !m.done).sort((a, b) => a.days - b.days).slice(0, 5);
  const recent = d.recents.slice(0, 7).map((r) => {
    if (r.kind === "topic") { const x = d.topics.find((y) => y.id === r.ref_id); return x && { k: "t" + x.id, href: `/topics/${x.id}`, label: `${x.id} · ${x.title}`, icon: <FileText className="h-4 w-4" />, at: r.accessed_at }; }
    if (r.kind === "project") { const x = d.projects.find((y) => y.id === r.ref_id); return x && { k: "p" + x.id, href: `/projects/${x.id}`, label: `${x.id} · ${x.title}`, icon: <FolderKanban className="h-4 w-4" />, at: r.accessed_at }; }
    const x = d.notes.find((y) => y.id === r.ref_id); return x && { k: "n" + x.id, href: `/notes/${x.id}`, label: x.title || "Untitled", icon: <NotebookPen className="h-4 w-4" />, at: r.accessed_at };
  }).filter(Boolean) as { k: string; href: string; label: string; icon: React.ReactNode; at: string }[];
  const nextTask = current ? orderItems(d, d.items.filter((i) => i.topic_id === current.id)).find((i) => i.is_required && !d.checklist[i.id]?.done) : null;
  const options = [...d.topics.map((x) => ({ type: "topic" as const, id: x.id, label: `${x.id} · ${x.title}` })), ...d.projects.map((x) => ({ type: "project" as const, id: x.id, label: `${x.id} · ${x.title}` }))].filter((x) => !focus.some((f) => f.target_type === x.type && f.target_id === x.id));

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <header className="mb-12">
        <p className="eyebrow mb-2">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1 className="h-serif text-[2.4rem] leading-tight sm:text-5xl">{hello}, {name}.</h1>
        <p className="mt-3 max-w-xl text-subtle">
          {current ? <>Current focus: <Link href={`/topics/${current.id}`} className="font-medium text-fg underline decoration-border underline-offset-4 hover:decoration-fg">{current.title}</Link>. </> : "The whole curriculum is complete — well done. "}
          Today’s target is {d.prefs.daily_target_minutes} minutes{t.day > 0 ? <> — you’ve studied <b className="font-medium text-fg">{fmtDuration(t.day, true)}</b> so far</> : ""}.
        </p>
        {dailyTarget > 0 && <Progress value={(t.day / dailyTarget) * 100} className="mt-3 max-w-xs" />}
      </header>

      <div className="grid gap-x-14 gap-y-2 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <Section title="Continue learning">
            {current && cs ? (
              <div>
                <p className="eyebrow">{current.id} · {current.kind === "bridge" ? "Optional bridge" : current.category}</p>
                <h3 className="h-serif mt-1 text-2xl">{current.title}</h3>
                <div className="mt-3 flex items-center gap-3"><Progress value={cs.pct} className="max-w-[220px]" /><span className="text-sm tabular-nums text-subtle">{cs.pct}% · {cs.done}/{cs.total}</span><StatusBadge status={cs.status} /></div>
                {nextTask ? <p className="mt-4 text-sm"><span className="text-subtle">Next task — </span>{nextTask.title}</p> : <p className="mt-4 text-sm text-subtle">All required tasks done.</p>}
                <Link href={nextTask ? `/topics/${current.id}#item-${nextTask.id}` : `/topics/${current.id}`} className="btn btn-primary mt-4">Continue <ArrowRight className="h-4 w-4" /></Link>
              </div>
            ) : <EmptyState title="Curriculum complete">Every theory topic has all required tasks done. Revisit anything from the Curriculum.</EmptyState>}
          </Section>

          <Section title="Today’s focus" aside={focus.length ? `${focus.length} pinned` : undefined}>
            {focus.length === 0 && !adding && <p className="text-sm text-subtle">Nothing pinned for today. Pin a topic, task or project from its page — or add one here.</p>}
            <ul className="space-y-1">
              {focus.map((f) => {
                if (f.target_type === "item") { const it = d.items.find((i) => i.id === f.target_id); if (!it) return null; return <li key={f.id} className="flex items-start gap-2 py-0.5"><Checkbox checked={!!d.checklist[it.id]?.done} onChange={(v) => d.a.toggleItem(it.id, v)} label={it.title} /><Link href={`/topics/${it.topic_id}#item-${it.id}`} className="flex-1 text-[14.5px] hover:underline">{it.title} <span className="text-xs text-subtle">{it.topic_id}</span></Link><button aria-label="Unpin" className="text-subtle hover:text-fg" onClick={() => d.a.toggleFocus("item", it.id)}><X className="h-3.5 w-3.5" /></button></li>; }
                const isT = f.target_type === "topic"; const x = isT ? d.topics.find((y) => y.id === f.target_id) : d.projects.find((y) => y.id === f.target_id); if (!x) return null;
                const pctv = isT ? topicStats(d, x.id).pct : projectStats(d, x.id).pct;
                return <li key={f.id} className="flex items-center gap-2 py-0.5"><span className="text-subtle">{isT ? <FileText className="h-4 w-4" /> : <FolderKanban className="h-4 w-4" />}</span><Link href={`${isT ? "/topics/" : "/projects/"}${x.id}`} className="flex-1 text-[14.5px] hover:underline">{x.id} · {x.title}</Link><span className="text-xs tabular-nums text-subtle">{pctv}%</span><button aria-label="Unpin" className="text-subtle hover:text-fg" onClick={() => d.a.toggleFocus(f.target_type, f.target_id)}><X className="h-3.5 w-3.5" /></button></li>;
              })}
            </ul>
            {adding ? (
              <select autoFocus className="input mt-2 max-w-sm" defaultValue="" onChange={(e) => { const [ty, id] = e.target.value.split(":"); if (id) d.a.toggleFocus(ty as any, id); setAdding(false); }} onBlur={() => setAdding(false)} aria-label="Pin to today">
                <option value="" disabled>Choose a topic or project…</option>{options.map((o) => <option key={o.type + o.id} value={`${o.type}:${o.id}`}>{o.label}</option>)}
              </select>
            ) : <button className="btn btn-ghost mt-2 h-7 px-1.5 text-subtle" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" />Add to today</button>}
          </Section>

          <Section title="Recent pages">
            {recent.length === 0 ? <p className="text-sm text-subtle">Pages you open will show up here.</p> : (
              <ul>{recent.map((r) => <li key={r.k}><Link href={r.href} className="row-hover -mx-2 flex items-center gap-2.5 rounded px-2 py-1.5 text-[14.5px]"><span className="text-subtle">{r.icon}</span><span className="min-w-0 flex-1 truncate">{r.label}</span><span className="text-xs text-subtle">{ago(r.at)}</span></Link></li>)}</ul>
            )}
          </Section>
        </div>

        <div>
          <Section title="Overview">
            <div className="flex items-end gap-3"><span className="h-serif text-6xl leading-none tabular-nums">{o.overall}</span><span className="pb-1 text-xl text-subtle">%</span><span className="pb-1.5 text-sm text-subtle">of mandatory curriculum</span></div>
            <Progress value={o.overall} className="mt-3" />
            <dl className="mt-5 space-y-3 text-sm">
              {[["Theory", `${o.theory.topicsDone}/${o.theory.topics} topics`, o.theory.pct], ["Projects", `${o.projects.projectsDone}/${o.projects.count} · ${o.projects.done}/${o.projects.total} criteria`, o.projects.pct], ["Optional bridges", `${o.bridges.topicsDone}/${o.bridges.topics} · not in overall`, o.bridges.pct]].map(([l, s, p]) => (
                <div key={l as string}><div className="flex justify-between"><dt>{l}</dt><dd className="text-subtle">{s}</dd></div><Progress value={p as number} className="mt-1.5" tone={l === "Optional bridges" ? "blue" : "accent"} /></div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-subtle">{o.checklistDone} checklist items completed · {fmtDuration(t.all, true)} studied in total</p>
          </Section>

          <Section title="Study activity" aside={`${fmtDuration(t.week, true)} this week`}>
            <ActivityGrid byDay={t.m} weeks={14} target={dailyTarget} />
            <Link href="/sessions" className="mt-3 inline-flex items-center gap-1 text-xs text-subtle hover:text-fg">Start a session <ArrowRight className="h-3 w-3" /></Link>
          </Section>

          <Section title="Upcoming milestones">
            {milestones.length === 0 ? <p className="text-sm text-subtle">No target dates yet. Set them on topic pages or in the <Link href="/roadmap" className="underline">Roadmap</Link>.</p> : (
              <ul className="space-y-2">{milestones.map((m) => (
                <li key={m.id}><Link href={`/${m.target_type === "topic" ? "topics" : "projects"}/${m.target_id}`} className="flex items-baseline gap-2 text-sm hover:underline"><CalendarClock className="h-3.5 w-3.5 self-center text-subtle" /><span className="min-w-0 flex-1 truncate">{m.target_id} · {m.title}</span><span className={`whitespace-nowrap text-xs ${m.days < 0 ? "text-danger" : "text-subtle"}`}>{m.days < 0 ? `${-m.days}d overdue` : m.days === 0 ? "today" : `${fmtDate(m.target_date, "MMM d")}`}</span></Link></li>
              ))}</ul>
            )}
          </Section>
        </div>
      </div>
      <Explore />
    </div>
  );
}
