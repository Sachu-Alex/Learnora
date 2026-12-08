"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, CircleCheck, FolderCheck, ShieldCheck, Timer } from "lucide-react";
import { useData } from "@/components/data-provider";
import { EmptyState, Page, PageHeader } from "@/components/ui";
import { sessionSeconds } from "@/lib/sessions";
import { dayKey, fmtDate, fmtDuration } from "@/lib/utils";

interface Ev { at: string; icon: React.ReactNode; text: React.ReactNode; kind: string }
export default function History() {
  const d = useData(); const [show, setShow] = useState(60); const [kind, setKind] = useState("all");
  const events = useMemo(() => {
    const e: Ev[] = [];
    d.items.forEach((i) => { const p = d.checklist[i.id]; if (p?.done && p.completed_at) e.push({ at: p.completed_at, kind: "tasks", icon: <CircleCheck className="h-4 w-4" />, text: <>Completed <Link className="underline decoration-border underline-offset-2 hover:decoration-fg" href={`/topics/${i.topic_id}#item-${i.id}`}>{i.title}</Link> <span className="text-subtle">in {i.topic_id}</span></> }); });
    d.topics.forEach((t) => { const c = d.topicProgress[t.id]?.completed_at; if (c) e.push({ at: c, kind: "milestones", icon: <CheckCircle2 className="h-4 w-4 text-accent" />, text: <><b className="font-medium">{t.id} · {t.title}</b> completed</> }); });
    d.criteria.forEach((c) => { const p = d.criteriaProgress[c.id]; if (p?.verified && p.verified_at) e.push({ at: p.verified_at, kind: "tasks", icon: <ShieldCheck className="h-4 w-4" />, text: <>Verified <Link className="underline decoration-border underline-offset-2" href={`/projects/${c.project_id}`}>{c.project_id}</Link>: {c.text}</> }); });
    d.projects.forEach((p) => { const c = d.projectProgress[p.id]?.completed_at; if (c) e.push({ at: c, kind: "milestones", icon: <FolderCheck className="h-4 w-4 text-accent" />, text: <><b className="font-medium">{p.id} · {p.title}</b> completed</> }); });
    d.sessions.filter((s) => s.status === "finished" && s.ended_at).forEach((s) => e.push({ at: s.ended_at!, kind: "sessions", icon: <Timer className="h-4 w-4" />, text: <>Studied <b className="font-medium">{fmtDuration(sessionSeconds(s, 0), true)}</b>{s.target_id ? <> on {s.target_id}</> : ""}{s.summary ? <span className="text-subtle"> — {s.summary.slice(0, 120)}</span> : ""}</> }));
    return e.filter((x) => kind === "all" || x.kind === kind).sort((a, b) => b.at.localeCompare(a.at));
  }, [d, kind]);
  const grouped = useMemo(() => { const m = new Map<string, Ev[]>(); events.slice(0, show).forEach((x) => { const k = dayKey(x.at); m.set(k, [...(m.get(k) ?? []), x]); }); return [...m.entries()]; }, [events, show]);
  return (
    <Page>
      <PageHeader eyebrow="Activity" title="Learning history" description="Everything you’ve finished, drawn from your actual records — nothing is estimated." />
      <div className="mb-6 flex gap-1.5 text-xs">{[["all", "Everything"], ["tasks", "Tasks & criteria"], ["milestones", "Completions"], ["sessions", "Sessions"]].map(([k, l]) => <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`rounded-full border px-3 py-1 ${kind === k ? "border-fg bg-fg text-bg" : "border-border hover:bg-hover"}`}>{l}</button>)}</div>
      {events.length === 0 ? <EmptyState title="Nothing here yet">Check off a task or finish a study session and it will appear in your history.</EmptyState> : (
        <div className="space-y-8">
          {grouped.map(([k, list]) => (
            <section key={k}><h2 className="mb-2 border-b border-border pb-1.5 text-sm font-semibold">{fmtDate(k, "EEEE, MMMM d")}</h2>
              <ul className="space-y-1.5">{list.map((x, i) => <li key={i} className="flex gap-3 text-[14.5px] leading-6"><span className="mt-1 text-subtle">{x.icon}</span><span className="min-w-0 flex-1">{x.text}</span><span className="pt-0.5 text-xs text-subtle">{fmtDate(x.at, "h:mm a")}</span></li>)}</ul></section>
          ))}
          {events.length > show && <button className="btn" onClick={() => setShow(show + 60)}>Show older</button>}
        </div>
      )}
    </Page>
  );
}
