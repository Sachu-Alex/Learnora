"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Kanban, LayoutList, Search, Table2, BarChart3, Layers } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "@/components/data-provider";
import { EmptyState, PageHeader, Progress, StatusBadge, TabBar, Page } from "@/components/ui";
import { TopicStatusMenu } from "@/components/topic-bits";
import { projectStats, topicStats } from "@/lib/progress";
import { cn, fmtDate } from "@/lib/utils";
import type { Status } from "@/lib/types";

interface Row { id: string; title: string; section: "Theory" | "Practical" | "Optional Bridges"; category: string; status: Status; pct: number; done: number; total: number; difficulty: string; updated: string | null; href: string; order: number; topic: boolean }
const STATUSES: Status[] = ["Not Started", "In Progress", "Needs Revision", "Completed"];
const FILTERS: ("All" | Status)[] = ["All", "Not Started", "In Progress", "Completed", "Needs Revision"];
const DIFF = { Foundation: 1, Intermediate: 2, Advanced: 3 } as Record<string, number>;
type SortKey = "order" | "id" | "title" | "category" | "status" | "pct" | "difficulty" | "updated";
type View = "table" | "list" | "board" | "progress";

export default function Curriculum() {
  const d = useData();
  const [view, setView] = useState<View>("table"); const [q, setQ] = useState(""); const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [group, setGroup] = useState<"none" | "section" | "category" | "status">("section"); const [sort, setSort] = useState<SortKey>("order"); const [asc, setAsc] = useState(true);

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    d.topics.forEach((t, i) => {
      const s = topicStats(d, t.id); const its = d.items.filter((x) => x.topic_id === t.id); const tp = d.topicProgress[t.id];
      const upd = [tp?.updated_at, tp?.last_accessed_at, ...its.map((x) => d.checklist[x.id]?.updated_at ?? d.checklist[x.id]?.completed_at)].filter(Boolean).sort().pop() ?? null;
      out.push({ id: t.id, title: t.title, section: t.kind === "bridge" ? "Optional Bridges" : "Theory", category: t.category, status: s.status, pct: s.pct, done: s.done, total: s.total, difficulty: t.difficulty ?? "—", updated: upd as string | null, href: `/topics/${t.id}`, order: i, topic: true });
    });
    d.projects.forEach((p, i) => {
      const s = projectStats(d, p.id); const pp = d.projectProgress[p.id];
      out.push({ id: p.id, title: p.title, section: "Practical", category: "Practical project", status: s.status, pct: s.pct, done: s.verified, total: s.total, difficulty: "—", updated: pp?.updated_at ?? pp?.last_accessed_at ?? null, href: `/projects/${p.id}`, order: 100 + i, topic: false });
    });
    return out;
  }, [d]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    let r = rows.filter((x) => (filter === "All" || x.status === filter) && (!s || (x.id + x.title + x.category).toLowerCase().includes(s)));
    const cmp = (a: Row, b: Row) => {
      const v = { order: a.order - b.order, id: a.id.localeCompare(b.id), title: a.title.localeCompare(b.title), category: a.category.localeCompare(b.category), status: STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status), pct: a.pct - b.pct, difficulty: (DIFF[a.difficulty] ?? 0) - (DIFF[b.difficulty] ?? 0), updated: (a.updated ?? "").localeCompare(b.updated ?? "") }[sort];
      return asc ? v : -v;
    };
    return [...r].sort(cmp);
  }, [rows, q, filter, sort, asc]);

  const groups = useMemo(() => {
    if (group === "none") return [{ name: "", rows: shown }];
    const key = (r: Row) => (group === "section" ? r.section : group === "category" ? r.category : r.status);
    const order = group === "section" ? ["Theory", "Practical", "Optional Bridges"] : group === "status" ? STATUSES : null;
    const m = new Map<string, Row[]>(); shown.forEach((r) => m.set(key(r), [...(m.get(key(r)) ?? []), r]));
    const names = [...m.keys()].sort((a, b) => (order ? order.indexOf(a) - order.indexOf(b) : (m.get(a)![0].order - m.get(b)![0].order)));
    return names.map((n) => ({ name: n, rows: m.get(n)! }));
  }, [shown, group]);

  const th = (k: SortKey, label: string, cls = "") => (
    <th scope="col" className={cn("px-3 py-2 text-left text-xs font-medium text-subtle", cls)} aria-sort={sort === k ? (asc ? "ascending" : "descending") : "none"}>
      <button className="inline-flex items-center gap-1 hover:text-fg" onClick={() => (sort === k ? setAsc(!asc) : (setSort(k), setAsc(true)))}>{label}{sort === k && (asc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</button>
    </th>
  );
  const quick = (r: Row) => (r.topic ? <TopicStatusMenu topicId={r.id} compact /> : <StatusBadge status={r.status} />);
  const counts = (f: (typeof FILTERS)[number]) => (f === "All" ? rows.length : rows.filter((r) => r.status === f).length);

  return (
    <Page wide>
      <PageHeader eyebrow="Workspace" title="Curriculum" description="Every topic, bridge and project from the source workbook in original order. Status is derived from your checklist and acceptance-criteria progress." />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs"><Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-subtle" /><input className="input pl-8" placeholder="Filter by ID, topic or category…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search curriculum" /></div>
        <label className="flex items-center gap-1.5 text-xs text-subtle">Group<select className="input !w-auto py-1" value={group} onChange={(e) => setGroup(e.target.value as any)}><option value="section">Theory / Practical / Bridges</option><option value="category">Category</option><option value="status">Status</option><option value="none">None</option></select></label>
        <label className="flex items-center gap-1.5 text-xs text-subtle">Sort<select className="input !w-auto py-1" value={sort} onChange={(e) => { setSort(e.target.value as SortKey); setAsc(true); }}><option value="order">Original order</option><option value="id">ID</option><option value="title">Topic</option><option value="category">Category</option><option value="status">Status</option><option value="pct">Completion</option><option value="difficulty">Difficulty</option><option value="updated">Last updated</option></select></label>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Status filter">
        {FILTERS.map((f) => <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={cn("rounded-full border px-3 py-1 text-xs transition-colors", filter === f ? "border-fg bg-fg text-bg" : "border-border hover:bg-hover")}>{f} <span className="opacity-60">{counts(f)}</span></button>)}
      </div>
      <TabBar value={view} onChange={setView} tabs={[{ id: "table", label: "Table", icon: <Table2 className="h-3.5 w-3.5" /> }, { id: "list", label: "List", icon: <LayoutList className="h-3.5 w-3.5" /> }, { id: "board", label: "Board", icon: <Kanban className="h-3.5 w-3.5" /> }, { id: "progress", label: "Progress", icon: <BarChart3 className="h-3.5 w-3.5" /> }]} />

      <div className="mt-5">
        {shown.length === 0 ? <EmptyState icon={<Layers className="h-6 w-6" />} title="Nothing matches" action={<button className="btn" onClick={() => { setQ(""); setFilter("All"); }}>Clear filters</button>}>Try a different search or status filter.</EmptyState> : view === "table" ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border"><tr>{th("id", "ID", "w-16")}{th("title", "Topic")}{th("category", "Category")}{th("status", "Status")}{th("pct", "Completion", "w-44")}{th("difficulty", "Difficulty")}{th("updated", "Last updated")}</tr></thead>
            {groups.map((g) => (
              <tbody key={g.name}>
                {g.name && <tr><td colSpan={7} className="px-3 pb-1 pt-5 text-xs font-semibold">{g.name} <span className="font-normal text-subtle">{g.rows.length}</span></td></tr>}
                {g.rows.map((r) => (
                  <tr key={r.id} className="row-hover border-b border-border/60">
                    <td className="px-3 py-2 font-mono text-xs text-subtle">{r.id}</td>
                    <td className="px-3 py-2"><Link href={r.href} className="font-medium hover:underline">{r.title}</Link></td>
                    <td className="px-3 py-2 text-subtle">{r.category}</td>
                    <td className="px-3 py-2">{quick(r)}</td>
                    <td className="px-3 py-2"><div className="flex items-center gap-2"><Progress value={r.pct} className="w-24" /><span className="w-9 text-xs tabular-nums text-subtle">{r.pct}%</span></div></td>
                    <td className="px-3 py-2 text-subtle">{r.difficulty}</td>
                    <td className="px-3 py-2 text-subtle">{fmtDate(r.updated, "MMM d, h:mm a")}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table></div>
        ) : view === "list" ? (
          groups.map((g) => (
            <div key={g.name} className="mb-6">{g.name && <p className="mb-1 text-xs font-semibold">{g.name} <span className="font-normal text-subtle">{g.rows.length}</span></p>}
              {g.rows.map((r) => (
                <div key={r.id} className="row-hover -mx-2 flex items-center gap-3 rounded px-2 py-2.5">
                  <span className="w-9 font-mono text-xs text-subtle">{r.id}</span>
                  <Link href={r.href} className="min-w-0 flex-1"><span className="block truncate font-medium hover:underline">{r.title}</span><span className="block truncate text-xs text-subtle">{r.category} · {r.done}/{r.total}</span></Link>
                  <span className="hidden w-16 text-xs tabular-nums text-subtle sm:block">{r.pct}%</span>{quick(r)}
                </div>
              ))}
            </div>
          ))
        ) : view === "board" ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUSES.map((st) => { const col = shown.filter((r) => r.status === st); return (
              <section key={st} aria-label={st} className="min-w-0 rounded-md bg-muted/50 p-2.5">
                <h3 className="mb-2 flex items-center justify-between px-1 text-xs font-semibold"><StatusBadge status={st} /><span className="font-normal text-subtle">{col.length}</span></h3>
                <div className="space-y-2">{col.map((r) => (
                  <div key={r.id} className="rounded border border-border bg-surface p-3">
                    <div className="flex items-start justify-between gap-2"><span className="font-mono text-[11px] text-subtle">{r.id} · {r.section}</span>{quick(r)}</div>
                    <Link href={r.href} className="mt-1 block text-sm font-medium leading-snug hover:underline">{r.title}</Link>
                    <Progress value={r.pct} className="mt-2.5" /><p className="mt-1 text-[11px] text-subtle">{r.done}/{r.total} · {r.pct}%</p>
                  </div>
                ))}{col.length === 0 && <p className="px-1 py-4 text-center text-xs text-subtle">Empty</p>}</div>
              </section>); })}
          </div>
        ) : (
          <div>
            <div style={{ height: Math.max(240, shown.length * 30 + 40) }} aria-label="Completion by item">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={shown.map((r) => ({ name: r.id, title: r.title, pct: r.pct, status: r.status }))} layout="vertical" margin={{ left: 0, right: 24, top: 4, bottom: 4 }}>
                  <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => v + "%"} tick={{ fontSize: 11, fill: "rgb(var(--subtle))" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={40} tick={{ fontSize: 11, fill: "rgb(var(--subtle))" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "rgb(var(--muted))" }} contentStyle={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--border))", borderRadius: 6, fontSize: 12 }} formatter={(v: number) => [v + "%", "Complete"]} labelFormatter={(l, p) => `${l} · ${(p as any)?.[0]?.payload?.title ?? ""}`} />
                  <Bar dataKey="pct" radius={[0, 3, 3, 0]} background={{ fill: "rgb(var(--muted))", radius: 3 as any }} barSize={14}>
                    {shown.map((r) => <Cell key={r.id} fill={r.status === "Completed" ? "rgb(var(--accent))" : r.status === "Needs Revision" ? "rgb(var(--warn))" : "rgb(var(--blue))"} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-subtle"><span className="mr-3"><i className="mr-1 inline-block h-2 w-2 rounded-full bg-blue" />In progress / not started</span><span className="mr-3"><i className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />Completed</span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-warn" />Needs revision</p>
          </div>
        )}
      </div>
    </Page>
  );
}
