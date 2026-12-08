"use client";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Page, PageHeader, Progress, StatusBadge } from "@/components/ui";
import { projectStats, topicStats } from "@/lib/progress";
import { cn, fmtDate, todayStr } from "@/lib/utils";
import type { Status } from "@/lib/types";

interface Node { id: string; title: string; href: string; status: Status; pct: number; type: "topic" | "project"; note?: React.ReactNode; completed?: string | null }

export default function Roadmap() {
  const d = useData();
  const ms = (type: string, id: string) => d.milestones.find((m) => m.target_type === type && m.target_id === id)?.target_date ?? "";
  const topicNode = (id: string): Node => { const t = d.topics.find((x) => x.id === id)!; const s = topicStats(d, id); return { id, title: t.title, href: `/topics/${id}`, status: s.status, pct: s.pct, type: "topic", completed: d.topicProgress[id]?.completed_at }; };
  const bridges = d.topics.filter((t) => t.kind === "bridge").map((t) => ({ ...topicNode(t.id), note: (() => { const f = d.topicProgress[t.id]?.bridge_flag; return <>{f === "recommended" ? <span className="chip bg-accent/15 text-accent">Recommended</span> : f === "not_required" ? <span className="chip">Not required</span> : <span className="chip">Not assessed</span>}{t.suggested_related.length > 0 && <span className="ml-2 text-xs text-subtle">useful before {t.suggested_related.join(", ")}</span>}</>; })() }));
  const theory = d.topics.filter((t) => t.kind === "theory").map((t) => topicNode(t.id));
  const projects: Node[] = d.projects.map((p) => { const s = projectStats(d, p.id); return { id: p.id, title: p.title, href: `/projects/${p.id}`, status: s.status, pct: s.pct, type: "project", completed: d.projectProgress[p.id]?.completed_at, note: <>{p.depends_on && <span className="text-xs text-subtle">builds on <b className="font-medium">{p.depends_on}</b> <span title={p.dependency_note ?? ""}>({p.dependency_note?.startsWith("Implied") ? "implied by source" : "stated in source"})</span></span>}<span className="ml-2 text-xs text-subtle">suggested alongside {p.suggested_related.join(", ")}</span></> }; });
  const suggested = [...theory, ...projects].find((n) => n.status === "In Progress" || n.status === "Needs Revision") ?? [...theory, ...projects].find((n) => n.status === "Not Started");
  const today = todayStr();

  const Lane = ({ title, sub, nodes, bridge }: { title: string; sub: string; nodes: Node[]; bridge?: boolean }) => (
    <section className="mb-12">
      <h2 className="h-serif text-xl">{title}</h2><p className="mb-4 text-sm text-subtle">{sub}</p>
      <ol className="relative ml-[7px] border-l border-border pl-7">
        {nodes.map((n) => { const date = ms(n.type, n.id); const overdue = date && date < today && n.status !== "Completed"; return (
          <li key={n.id} className="relative pb-6 last:pb-0">
            <span className={cn("absolute -left-[35px] top-1 flex h-[15px] w-[15px] items-center justify-center rounded-full border-2 bg-bg", n.status === "Completed" ? "border-accent bg-accent text-accent-fg" : n.status === "In Progress" ? "border-blue" : n.status === "Needs Revision" ? "border-warn" : "border-border", bridge && "border-dashed")} aria-hidden>{n.status === "Completed" && <Check className="h-2.5 w-2.5" strokeWidth={4} />}</span>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-xs text-subtle">{n.id}</span><Link href={n.href} className="font-medium hover:underline">{n.title}</Link><StatusBadge status={n.status} />
              {suggested?.id === n.id && <span className="chip bg-accent/15 text-accent">Suggested next</span>}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-subtle">
              <span className="flex items-center gap-2"><Progress value={n.pct} className="w-28" /><span className="tabular-nums">{n.pct}%</span></span>
              <label className="flex items-center gap-1.5">Target<input type="date" value={date} onChange={(e) => d.a.setMilestone(n.type, n.id, e.target.value || null)} className={cn("rounded border bg-surface px-1.5 py-0.5 text-xs text-fg", overdue ? "border-danger/60" : "border-border")} /></label>
              {n.completed && <span className="text-accent">Completed {fmtDate(n.completed)}</span>}{overdue && <span className="text-danger">overdue</span>}
            </div>
            {n.note && <div className="mt-1">{n.note}</div>}
          </li>); })}
      </ol>
    </section>
  );
  return (
    <Page>
      <PageHeader eyebrow="Workspace" title="Learning roadmap" description="The curriculum in its original order. Only dependencies written in your workbook are shown as dependencies; everything else is a suggested order you can ignore." />
      {suggested && <div className="mb-10 flex flex-wrap items-center gap-3 rounded-md border border-border bg-surface px-4 py-3 text-sm"><span className="eyebrow">Suggested next milestone</span><Link href={suggested.href} className="font-medium hover:underline">{suggested.id} · {suggested.title}</Link><Link href={suggested.href} className="ml-auto inline-flex items-center gap-1 text-subtle hover:text-fg">Open <ArrowRight className="h-3.5 w-3.5" /></Link></div>}
      <Lane bridge title="Optional prerequisite bridges" sub="Select only gaps shown by the entry check. Never required to start the main curriculum." nodes={bridges} />
      <Lane title="Theory · T01 → T12" sub="Suggested learning order. Nothing is locked." nodes={theory} />
      <Lane title="Practical projects · P01 → P05" sub="Each project extends the previous system, as stated in the sample builds." nodes={projects} />
      <p className="text-xs text-subtle">Legend: dashed marker = optional · filled = completed · blue ring = in progress · amber ring = needs revision.</p>
    </Page>
  );
}
