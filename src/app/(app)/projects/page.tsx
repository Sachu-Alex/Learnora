"use client";
import Link from "next/link";
import { useState } from "react";
import { ExternalLink, Kanban, LayoutList, Table2 } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Page, PageHeader, Progress, StatusBadge, TabBar } from "@/components/ui";
import { projectStats } from "@/lib/progress";
import { fmtDate } from "@/lib/utils";
import type { Status } from "@/lib/types";

export default function Projects() {
  const d = useData(); const [view, setView] = useState<"table" | "list" | "board">("table");
  const rows = d.projects.map((p) => ({ p, s: projectStats(d, p.id), pp: d.projectProgress[p.id], ms: d.milestones.find((m) => m.target_type === "project" && m.target_id === p.id) }));
  const done = rows.filter((r) => r.s.complete).length;
  return (
    <Page wide>
      <PageHeader eyebrow="Workspace" title="Projects" description={`${done} of ${rows.length} complete. A project is complete only when every required acceptance criterion is verified.`} />
      <TabBar value={view} onChange={setView} tabs={[{ id: "table", label: "Table", icon: <Table2 className="h-3.5 w-3.5" /> }, { id: "list", label: "List", icon: <LayoutList className="h-3.5 w-3.5" /> }, { id: "board", label: "Board", icon: <Kanban className="h-3.5 w-3.5" /> }]} />
      <div className="mt-5">
        {view === "table" && (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-border text-left text-xs text-subtle"><tr>{["ID", "Project", "Status", "Acceptance", "Implementation", "Repository", "Target"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
            <tbody>{rows.map(({ p, s, pp, ms }) => (
              <tr key={p.id} className="row-hover border-b border-border/60">
                <td className="px-3 py-2.5 font-mono text-xs text-subtle">{p.id}</td>
                <td className="px-3 py-2.5"><Link href={`/projects/${p.id}`} className="font-medium hover:underline">{p.title}</Link>{p.depends_on && <p className="text-xs text-subtle">extends {p.depends_on}</p>}</td>
                <td className="px-3 py-2.5"><StatusBadge status={s.status} /></td>
                <td className="px-3 py-2.5"><div className="flex items-center gap-2"><Progress value={s.pct} className="w-20" /><span className="text-xs tabular-nums text-subtle">{s.verified}/{s.total}</span></div></td>
                <td className="px-3 py-2.5 text-xs tabular-nums text-subtle">{s.itemsDone}/{s.itemsTotal}</td>
                <td className="px-3 py-2.5">{pp?.repo_url ? <a className="inline-flex items-center gap-1 text-blue hover:underline" href={pp.repo_url} target="_blank" rel="noopener noreferrer">{pp.repo_url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 28)}<ExternalLink className="h-3 w-3" /></a> : <span className="text-subtle">—</span>}</td>
                <td className="px-3 py-2.5 text-subtle">{fmtDate(ms?.target_date, "MMM d")}</td>
              </tr>))}</tbody>
          </table></div>
        )}
        {view === "list" && rows.map(({ p, s }) => (
          <Link key={p.id} href={`/projects/${p.id}`} className="row-hover -mx-2 block rounded px-2 py-4">
            <div className="flex items-center gap-3"><span className="font-mono text-xs text-subtle">{p.id}</span><h3 className="h-serif flex-1 text-xl">{p.title}</h3><StatusBadge status={s.status} /></div>
            <p className="mt-1 line-clamp-2 max-w-3xl text-sm text-subtle">{p.build}</p>
            <div className="mt-2 flex items-center gap-3 text-xs text-subtle"><Progress value={s.pct} className="max-w-[160px]" />{s.verified}/{s.total} criteria verified · {s.itemsDone}/{s.itemsTotal} build tasks</div>
          </Link>
        ))}
        {view === "board" && (
          <div className="grid gap-4 md:grid-cols-3">
            {(["Not Started", "In Progress", "Completed"] as Status[]).map((st) => (
              <section key={st} className="rounded-md bg-muted/50 p-2.5" aria-label={st}>
                <h3 className="mb-2 flex justify-between px-1"><StatusBadge status={st} /><span className="text-xs text-subtle">{rows.filter((r) => r.s.status === st).length}</span></h3>
                <div className="space-y-2">{rows.filter((r) => r.s.status === st).map(({ p, s }) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className="block rounded border border-border bg-surface p-3 hover:border-accent/50">
                    <span className="font-mono text-[11px] text-subtle">{p.id}</span><p className="text-sm font-medium leading-snug">{p.title}</p><Progress value={s.pct} className="mt-2.5" /><p className="mt-1 text-[11px] text-subtle">{s.verified}/{s.total} criteria</p>
                  </Link>))}</div>
              </section>))}
          </div>
        )}
      </div>
    </Page>
  );
}
