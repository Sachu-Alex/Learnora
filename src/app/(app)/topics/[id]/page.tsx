"use client";
import { use, useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Clock, ExternalLink, FileText, FolderKanban, Info } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Section as Block, EmptyState, Progress, StatusBadge } from "@/components/ui";
import { Section } from "@/components/checklist";
import { BookmarkButton, FocusButton, TopicStatusMenu } from "@/components/topic-bits";
import { LinkedNote } from "@/components/linked-note";
import { Markdown } from "@/components/markdown";
import { topicStats } from "@/lib/progress";
import { supabase } from "@/lib/supabase";
import { fmtDate, cn } from "@/lib/utils";
import type { Resource } from "@/lib/types";

export default function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params); const d = useData();
  const topic = d.topics.find((t) => t.id === id);
  const [res, setRes] = useState<Resource[]>([]);
  const loadRes = useCallback(async () => { const r = await supabase().from("learning_resources").select("*").contains("topic_ids", [id]).order("created_at"); if (r.data) setRes(r.data as Resource[]); }, [id]);
  useEffect(() => { loadRes(); window.addEventListener("learnora:resources", loadRes); return () => window.removeEventListener("learnora:resources", loadRes); }, [loadRes]);
  const touch = d.a.touch;
  useEffect(() => { if (topic) touch("topic", id); }, [id, topic, touch]);
  useEffect(() => { if (topic) document.title = `${topic.id} · ${topic.title} · Learnora`; }, [topic]);

  const stats = useMemo(() => (topic ? topicStats(d, id) : null), [d, id, topic]);
  if (!topic || !stats) return d.status === "ready" ? notFound() : null;
  const concepts = d.concepts.filter((c) => c.topic_id === id);
  const items = d.items.filter((i) => i.topic_id === id);
  const mine = items.filter((i) => i.user_id);
  const sameKind = d.topics.filter((t) => t.kind === topic.kind); const pos = sameKind.findIndex((t) => t.id === id);
  const prev = sameKind[pos - 1], next = sameKind[pos + 1];
  const tp = d.topicProgress[id]; const ms = d.milestones.find((m) => m.target_type === "topic" && m.target_id === id);
  const supp = topic.supplementary;
  const related = d.projects.filter((p) => p.suggested_related.includes(id));
  const refs = res.filter((r) => r.is_reference || !r.item_ids.length);
  const linkedNotes = d.notes.filter((n) => n.links.some((l) => l.type === "topic" && l.id === id) && n.kind !== "topic");
  const incomplete = items.filter((i) => i.is_required && !d.checklist[i.id]?.done).slice(0, 6);
  const bridge = topic.kind === "bridge";

  return (
    <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-8 sm:px-8 sm:py-12 xl:grid-cols-[minmax(0,1fr)_260px]">
      <article className="min-w-0">
        {/* Header */}
        <header className="mb-10">
          <p className="eyebrow mb-2">{bridge ? "Optional prerequisite bridge" : "Theory topic"} · {topic.id}</p>
          <h1 className="h-serif text-[2.2rem] leading-tight sm:text-[2.7rem]">{topic.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-subtle">
            <TopicStatusMenu topicId={id} />
            <span className="tabular-nums"><b className="font-medium text-fg">{stats.pct}%</b> · {stats.done}/{stats.total} required tasks</span>
            <span className="flex items-center gap-1" title="Supplementary estimate, not part of the source curriculum"><Clock className="h-3.5 w-3.5" />≈ {topic.est_hours} h</span>
            {topic.difficulty && <span>{topic.difficulty}</span>}
            <label className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Target
              <input type="date" className="rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-fg" value={ms?.target_date ?? ""} onChange={(e) => d.a.setMilestone("topic", id, e.target.value || null)} /></label>
            <span className="ml-auto flex"><FocusButton type="topic" id={id} label /><BookmarkButton type="topic" id={id} label /></span>
          </div>
          <Progress value={stats.pct} className="mt-4" />
          <div className="mt-6 rounded-md border border-border bg-surface p-4">
            <p className="eyebrow mb-1.5">Concepts to learn · original</p>
            <p className="text-[15px] leading-7">{topic.description}</p>
            <p className="eyebrow mb-1.5 mt-4">Tools / technologies · original</p>
            <div className="flex flex-wrap gap-1.5">{topic.tools.split(";").map((t) => <span key={t} className="chip !text-[12.5px]">{t.trim()}</span>)}</div>
            {topic.path && <p className="mt-3 text-xs text-subtle">Path: {topic.path}</p>}
          </div>
          {bridge && <BridgeAssess id={id} />}
        </header>

        {/* Objectives + checklist */}
        <Block title="Learning objectives & checklist" aside={stats.status === "Completed" ? "All required tasks complete" : `${stats.total - stats.done} required remaining`}>
          <p className="mb-5 flex items-start gap-2 text-sm text-subtle"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>Each heading is a sentence from your curriculum, unchanged. The tasks beneath are a finer breakdown of the same wording. {bridge ? "Bridge tasks never count toward overall curriculum progress." : "The topic is complete when every required task is checked."} <span className="hidden sm:inline">Keys: ↑↓ move · Space toggle · Enter details · Alt+↑↓ reorder.</span></span></p>
          {concepts.map((c) => <Section key={c.id} source title={c.text} topicId={id} items={items.filter((i) => i.concept_id === c.id)} resources={res} />)}
          <Section title="My tasks" sub={mine.length ? undefined : "optional"} topicId={id} items={mine} resources={res} allowAdd />
        </Block>

        {/* Supplementary */}
        {(supp.summary || supp.terms?.length) && (
          <Block title="In plain words" aside="Supplementary — not part of the curriculum">
            {supp.summary && <p className="max-w-2xl text-[15.5px] leading-7">{supp.summary}</p>}
            {!!supp.terms?.length && (
              <dl className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {supp.terms.map(([t, def]) => <div key={t}><dt className="text-sm font-semibold">{t}</dt><dd className="text-sm text-subtle">{def}</dd></div>)}
              </dl>
            )}
            {supp.code && <div className="mt-6"><p className="mb-1 text-xs font-medium text-subtle">Example · {supp.code.title}</p><Markdown>{"```" + supp.code.lang + "\n" + supp.code.body + "\n```"}</Markdown></div>}
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {!!supp.mistakes?.length && <div><p className="mb-1.5 text-sm font-semibold">Common mistakes</p><ul className="list-disc space-y-1 pl-5 text-sm text-subtle">{supp.mistakes.map((m) => <li key={m}>{m}</li>)}</ul></div>}
              {!!supp.takeaways?.length && <div><p className="mb-1.5 text-sm font-semibold">Key takeaways</p><ul className="list-disc space-y-1 pl-5 text-sm text-subtle">{supp.takeaways.map((m) => <li key={m}>{m}</li>)}</ul></div>}
            </div>
          </Block>
        )}

        <Block title="Learning notes" aside="Markdown · autosaved"><LinkedNote type="topic" id={id} title={topic.title} /></Block>

        <nav className="flex justify-between border-t border-border pt-5 text-sm" aria-label="Previous and next topic">
          {prev ? <Link href={`/topics/${prev.id}`} className="flex items-center gap-2 text-subtle hover:text-fg"><ArrowLeft className="h-4 w-4" />{prev.id} · {prev.title}</Link> : <span />}
          {next ? <Link href={`/topics/${next.id}`} className="flex items-center gap-2 text-subtle hover:text-fg">{next.id} · {next.title}<ArrowRight className="h-4 w-4" /></Link> : <span />}
        </nav>
      </article>

      {/* Right panel */}
      <aside className="space-y-7 text-sm xl:sticky xl:top-8 xl:max-h-[calc(100vh-5rem)] xl:self-start xl:overflow-y-auto">
        <div><p className="eyebrow mb-2">Progress</p><div className="flex items-baseline gap-2"><span className="h-serif text-3xl tabular-nums">{stats.pct}%</span><StatusBadge status={stats.status} /></div>
          <Progress value={stats.pct} className="mt-2" /><p className="mt-1.5 text-xs text-subtle">{stats.done} of {stats.total} required{stats.extraTotal ? ` · ${stats.extraDone}/${stats.extraTotal} optional` : ""}</p>
          {tp?.completed_at && <p className="mt-1 text-xs text-subtle">Completed {fmtDate(tp.completed_at)}</p>}</div>
        <div><p className="eyebrow mb-2">Next up</p>
          {incomplete.length === 0 ? <p className="text-subtle">{stats.complete ? "Everything required is done." : "—"}</p> : <ul className="space-y-1.5">{incomplete.map((i) => <li key={i.id}><a href={`#item-${i.id}`} onClick={() => setTimeout(() => window.dispatchEvent(new HashChangeEvent("hashchange")), 0)} className="block truncate text-subtle hover:text-fg">○ {i.title}</a></li>)}</ul>}</div>
        <div><p className="eyebrow mb-2">Documentation</p>
          {refs.length === 0 ? <p className="text-subtle">None linked. Add some in <Link className="underline" href="/resources">Resources</Link>.</p> : <ul className="space-y-1.5">{refs.map((r) => <li key={r.id}>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-blue hover:underline"><ExternalLink className="h-3 w-3 shrink-0" /><span className="truncate">{r.title}</span></a> : <Link href={`/resources?open=${r.id}`} className="text-blue hover:underline">{r.title}</Link>}</li>)}</ul>}</div>
        {!bridge && <div><p className="eyebrow mb-2">Related projects <span className="normal-case tracking-normal">(suggested)</span></p>
          {related.length === 0 ? <p className="text-subtle">—</p> : <ul className="space-y-1.5">{related.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`} className="flex items-center gap-1.5 text-subtle hover:text-fg"><FolderKanban className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{p.id} · {p.title}</span></Link></li>)}</ul>}</div>}
        {bridge && topic.suggested_related.length > 0 && <div><p className="eyebrow mb-2">Useful before <span className="normal-case tracking-normal">(suggested)</span></p><ul className="space-y-1.5">{topic.suggested_related.map((t) => { const x = d.topics.find((y) => y.id === t); return <li key={t}><Link href={`/topics/${t}`} className="text-subtle hover:text-fg">{t} · {x?.title}</Link></li>; })}</ul></div>}
        <div><p className="eyebrow mb-2">Personal notes</p>
          {linkedNotes.length === 0 ? <p className="text-subtle">Notes you link to this topic appear here.</p> : <ul className="space-y-1.5">{linkedNotes.map((n) => <li key={n.id}><Link href={`/notes/${n.id}`} className="flex items-center gap-1.5 text-subtle hover:text-fg"><FileText className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{n.title || "Untitled"}</span></Link></li>)}</ul>}</div>
        <div className="space-y-1.5"><p className="eyebrow mb-2">Navigate</p>
          {prev && <Link href={`/topics/${prev.id}`} className="block truncate text-subtle hover:text-fg">← {prev.id} {prev.title}</Link>}
          {next && <Link href={`/topics/${next.id}`} className="block truncate text-subtle hover:text-fg">→ {next.id} {next.title}</Link>}</div>
      </aside>
    </div>
  );
}

function BridgeAssess({ id }: { id: string }) {
  const d = useData(); const tp = d.topicProgress[id]; const flag = tp?.bridge_flag ?? "unassessed"; const rating = tp?.self_rating ?? null;
  const flags: [typeof flag, string][] = [["recommended", "Recommended for me"], ["not_required", "Not required"], ["unassessed", "Not assessed"]];
  return (
    <div className="mt-4 rounded-md border border-border bg-muted/50 p-4">
      <p className="text-sm font-medium">Entry check</p>
      <p className="mt-0.5 text-sm text-subtle">Rate how comfortable you already are with this area, then decide whether it is a gap. Bridges are optional and never block anything else.</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="radiogroup" aria-label="Self rating" className="flex items-center gap-1">
          <span className="mr-1 text-xs text-subtle">Comfort</span>
          {[0, 1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={rating === n} onClick={() => d.a.setBridge(id, { self_rating: n })} className={cn("h-7 w-7 rounded border text-xs", rating === n ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface hover:bg-hover")}>{n}</button>)}
        </div>
        <div role="radiogroup" aria-label="Bridge decision" className="flex gap-1">
          {flags.map(([f, l]) => <button key={f} role="radio" aria-checked={flag === f} onClick={() => d.a.setBridge(id, { bridge_flag: f })} className={cn("rounded border px-2.5 py-1 text-xs", flag === f ? "border-accent bg-accent/10 font-medium text-accent" : "border-border bg-surface hover:bg-hover")}>{l}</button>)}
        </div>
      </div>
    </div>
  );
}
