"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Page, PageHeader, Progress, Section, StatusBadge } from "@/components/ui";
import { orderItems, projectStats, topicStats } from "@/lib/progress";
import { ago, todayStr } from "@/lib/utils";

export default function MyLearning() {
  const d = useData();
  const theory = d.topics.filter((t) => t.kind === "theory");
  const withStats = d.topics.map((t) => ({ t, s: topicStats(d, t.id), tp: d.topicProgress[t.id] }));
  const inProgress = withStats.filter((x) => x.s.status === "In Progress").sort((a, b) => (b.tp?.last_accessed_at ?? "").localeCompare(a.tp?.last_accessed_at ?? ""));
  const revise = withStats.filter((x) => x.s.status === "Needs Revision");
  const nextTheory = theory.find((t) => !topicStats(d, t.id).complete && topicStats(d, t.id).status === "Not Started");
  const recentDone = withStats.filter((x) => x.tp?.completed_at && x.s.status === "Completed").sort((a, b) => b.tp!.completed_at!.localeCompare(a.tp!.completed_at!)).slice(0, 4);
  const projectsActive = d.projects.map((p) => ({ p, s: projectStats(d, p.id) })).filter((x) => x.s.status === "In Progress");
  const focus = d.focus.filter((f) => f.focus_date === todayStr());
  const next = (id: string) => orderItems(d, d.items.filter((i) => i.topic_id === id)).find((i) => i.is_required && !d.checklist[i.id]?.done);
  const none = <p className="text-sm text-subtle">Nothing here right now.</p>;
  const row = (x: (typeof withStats)[number]) => { const n = next(x.t.id); return (
    <li key={x.t.id}><Link href={`/topics/${x.t.id}${n ? `#item-${n.id}` : ""}`} className="row-hover -mx-2 block rounded px-2 py-3">
      <div className="flex items-center gap-3"><span className="w-9 font-mono text-xs text-subtle">{x.t.id}</span><span className="min-w-0 flex-1 font-medium">{x.t.title}</span><StatusBadge status={x.s.status} /></div>
      <div className="ml-12 mt-1.5 flex items-center gap-3"><Progress value={x.s.pct} className="max-w-[180px]" /><span className="text-xs tabular-nums text-subtle">{x.s.pct}%</span></div>
      {n && <p className="ml-12 mt-1.5 truncate text-sm text-subtle">Next: {n.title}</p>}{x.tp?.last_accessed_at && <p className="ml-12 text-xs text-subtle">Opened {ago(x.tp.last_accessed_at)}</p>}
    </Link></li>); };
  return (
    <Page>
      <PageHeader eyebrow="Workspace" title="My learning" description="What you’re in the middle of, what needs another look, and what’s sensible to pick up next." />
      <Section title="In progress" aside={`${inProgress.length}`}>{inProgress.length ? <ul>{inProgress.map(row)}</ul> : none}</Section>
      {revise.length > 0 && <Section title="Needs revision" aside={`${revise.length}`}><ul>{revise.map(row)}</ul></Section>}
      <Section title="Today’s focus" aside={`${focus.length} pinned`}>
        {focus.length === 0 ? <p className="text-sm text-subtle">Pin items from any topic or project page. They’ll show on Home too.</p> : <ul className="space-y-1.5 text-[14.5px]">{focus.map((f) => { const href = f.target_type === "item" ? `/topics/${d.items.find((i) => i.id === f.target_id)?.topic_id}#item-${f.target_id}` : `/${f.target_type === "topic" ? "topics" : "projects"}/${f.target_id}`; const label = f.target_type === "item" ? d.items.find((i) => i.id === f.target_id)?.title : (d.topics.find((t) => t.id === f.target_id) ?? d.projects.find((p) => p.id === f.target_id))?.title; return <li key={f.id}><Link className="hover:underline" href={href}>{f.target_type !== "item" && <span className="mr-1.5 font-mono text-xs text-subtle">{f.target_id}</span>}{label}</Link></li>; })}</ul>}
      </Section>
      <Section title="Suggested next" aside="curriculum order · not a requirement">
        {nextTheory ? <Link href={`/topics/${nextTheory.id}`} className="row-hover -mx-2 flex items-center gap-3 rounded px-2 py-3"><span className="w-9 font-mono text-xs text-subtle">{nextTheory.id}</span><span className="flex-1"><span className="block font-medium">{nextTheory.title}</span><span className="block text-xs text-subtle">The first theory topic you haven’t started.</span></span><ArrowRight className="h-4 w-4 text-subtle" /></Link> : <p className="text-sm text-subtle">You’ve started every theory topic.</p>}
      </Section>
      {projectsActive.length > 0 && <Section title="Projects underway"><ul>{projectsActive.map(({ p, s }) => <li key={p.id}><Link href={`/projects/${p.id}`} className="row-hover -mx-2 flex items-center gap-3 rounded px-2 py-3"><span className="w-9 font-mono text-xs text-subtle">{p.id}</span><span className="flex-1 font-medium">{p.title}</span><span className="text-xs tabular-nums text-subtle">{s.verified}/{s.total} verified</span></Link></li>)}</ul></Section>}
      {recentDone.length > 0 && <Section title="Recently completed"><ul>{recentDone.map((x) => <li key={x.t.id}><Link href={`/topics/${x.t.id}`} className="row-hover -mx-2 flex items-center gap-3 rounded px-2 py-2"><span className="w-9 font-mono text-xs text-subtle">{x.t.id}</span><span className="flex-1">{x.t.title}</span><span className="text-xs text-subtle">{ago(x.tp!.completed_at)}</span></Link></li>)}</ul></Section>}
    </Page>
  );
}
