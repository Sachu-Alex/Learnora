"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookmarkPlus, Check, ExternalLink, Lightbulb, MessageSquare, RefreshCw, Shuffle, Sparkles } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Section, Skeleton, TabBar } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { kindFromUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { TIPS, TOPIC_KEYWORDS, type Tip } from "@/data/ai-tips";
import type { ExploreItem } from "@/app/api/explore/route";

interface Payload { papers: ExploreItem[]; articles: ExploreItem[]; discussions: ExploreItem[]; concept: { title: string; extract: string; url: string; thumbnail?: string } | null; failed: string[]; fetchedAt: string }
type Tab = "papers" | "articles" | "discussions" | "tips";
const CACHE = "learnora.explore.v1";
const relatedTopic = (text: string) => TOPIC_KEYWORDS.find(([re]) => re.test(text))?.[1];

export function Explore() {
  const d = useData();
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [tab, setTab] = useState<Tab>("papers");
  const [tipIdx, setTipIdx] = useState<number | null>(null); // set after mount: date-based, so it can't mismatch SSR
  const [cOff, setCOff] = useState(0);
  const [saved, setSaved] = useState<Set<string>>(new Set());

  useEffect(() => { setTipIdx(Math.floor(Date.now() / 86400000) % TIPS.length); }, []);
  useEffect(() => {
    supabase().from("learning_resources").select("url").eq("category", "Explore").then((r) => { if (!r.error) setSaved(new Set((r.data ?? []).map((x: { url: string | null }) => x.url ?? ""))); });
  }, []);

  const load = useCallback(async (force = false, c = 0) => {
    setLoading(true);
    try {
      if (!force && c === 0) {
        const raw = sessionStorage.getItem(CACHE);
        if (raw) { const j = JSON.parse(raw) as Payload; if (Date.now() - new Date(j.fetchedAt).getTime() < 30 * 60_000) { setData(j); setOffline(false); setLoading(false); return; } }
      }
      const r = await fetch(`/api/explore?c=${c}`); if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as Payload;
      if (c === 0) sessionStorage.setItem(CACHE, JSON.stringify(j));
      setData((prev) => (c === 0 ? j : { ...(prev ?? j), concept: j.concept }));
      setOffline(false);
    } catch { setOffline(true); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (it: ExploreItem) => {
    if (saved.has(it.url)) return;
    setSaved((s) => new Set(s).add(it.url));
    const { error } = await supabase().from("learning_resources").insert({
      user_id: d.userId, title: it.title, kind: kindFromUrl(it.url), url: it.url, category: "Explore", description: it.summary ?? it.meta ?? null,
      tags: ["explore", it.source.toLowerCase()], topic_ids: relatedTopic(it.title + " " + (it.summary ?? "")) ? [relatedTopic(it.title + " " + (it.summary ?? ""))!] : [],
    });
    if (error) { setSaved((s) => { const n = new Set(s); n.delete(it.url); return n; }); d.a.toast(error.message, "error"); } else d.a.toast("Saved to Resources");
  };

  const tip: Tip | null = tipIdx === null ? null : TIPS[tipIdx % TIPS.length];
  const shuffleConcept = () => { const n = cOff + 1; setCOff(n); load(true, n); };
  const items = data ? (tab === "papers" ? data.papers : tab === "articles" ? data.articles : tab === "discussions" ? data.discussions : []) : [];
  const failedHere = data?.failed.includes(tab);
  const tabs = useMemo(() => [
    { id: "papers" as Tab, label: "New papers" }, { id: "articles" as Tab, label: "Articles" },
    { id: "discussions" as Tab, label: "Discussions" }, { id: "tips" as Tab, label: "All tips" },
  ], []);

  return (
    <Section title="Explore AI & ML" aside={<button className="inline-flex items-center gap-1 hover:text-fg" onClick={() => load(true, cOff)} disabled={loading} aria-label="Refresh feed"><RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />Refresh</button>} className="mt-4">
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="eyebrow mb-2 flex items-center gap-1.5"><Lightbulb className="h-3.5 w-3.5" />Tip of the day</p>
          {tip ? <>
            <h3 className="h-serif text-xl leading-snug">{tip.title}</h3>
            <p className="mt-1.5 text-sm text-subtle">{tip.body}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-subtle">
              <span className="rounded bg-muted px-1.5 py-0.5">{tip.tag}</span>
              {tip.topic && <Link href={`/topics/${tip.topic}`} className="underline underline-offset-2 hover:text-fg">Related: {tip.topic}</Link>}
              <button className="ml-auto inline-flex items-center gap-1 hover:text-fg" onClick={() => setTipIdx((i) => ((i ?? 0) + 1) % TIPS.length)}><Shuffle className="h-3 w-3" />Another tip</button>
            </div></> : <Skeleton className="h-24" />}
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="eyebrow mb-2 flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" />Concept to explore</p>
          {data?.concept ? <>
            <h3 className="h-serif text-xl leading-snug">{data.concept.title}</h3>
            <p className="mt-1.5 text-sm text-subtle">{data.concept.extract}</p>
            <div className="mt-3 flex items-center gap-3 text-xs text-subtle">
              <a href={data.concept.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-fg">Read on Wikipedia<ExternalLink className="h-3 w-3" /></a>
              <button className="ml-auto inline-flex items-center gap-1 hover:text-fg" onClick={shuffleConcept} disabled={loading}><Shuffle className="h-3 w-3" />Another concept</button>
            </div></> : loading ? <Skeleton className="h-24" /> : <p className="text-sm text-subtle">Concept of the day is unavailable right now.</p>}
        </div>
      </div>

      <TabBar value={tab} onChange={setTab} tabs={tabs} />
      <div className="mt-3">
        {tab === "tips" ? (
          <ul className="grid gap-3 sm:grid-cols-2">{TIPS.map((t) => (
            <li key={t.id} className="rounded border border-border p-3 text-sm">
              <div className="mb-1 flex items-center justify-between gap-2 text-xs text-subtle"><span>{t.tag}</span>{t.topic && <Link href={`/topics/${t.topic}`} className="underline underline-offset-2 hover:text-fg">{t.topic}</Link>}</div>
              <p className="font-medium">{t.title}</p><p className="mt-0.5 text-subtle">{t.body}</p>
            </li>))}</ul>
        ) : loading && !data ? (
          <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : offline && !data ? (
          <p className="rounded border border-border p-4 text-sm text-subtle">Live feeds couldn’t be loaded (offline or the services are busy). The tips above and under “All tips” still work. <button className="underline underline-offset-2" onClick={() => load(true)}>Try again</button></p>
        ) : failedHere || !items.length ? (
          <p className="rounded border border-border p-4 text-sm text-subtle">This feed is temporarily unavailable. Try another tab, or refresh in a few minutes.</p>
        ) : (
          <ul className="divide-y divide-border">{items.map((it) => {
            const rel = relatedTopic(it.title + " " + (it.summary ?? "")); const isSaved = saved.has(it.url);
            return (
              <li key={it.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <a href={it.url} target="_blank" rel="noreferrer" className="group inline-flex items-start gap-1 font-medium leading-snug hover:underline hover:underline-offset-2">{it.title}<ExternalLink className="mt-1 h-3 w-3 shrink-0 text-subtle opacity-0 group-hover:opacity-100" /></a>
                  {it.summary && <p className="mt-1 line-clamp-2 text-sm text-subtle">{it.summary}</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-subtle">
                    <span>{it.source}</span>{it.meta && <span>· {it.meta}</span>}
                    {rel && <Link href={`/topics/${rel}`} className="rounded bg-muted px-1.5 py-0.5 hover:text-fg" title="Suggested link to your curriculum">Related: {rel}</Link>}
                    {it.discuss && <a href={it.discuss} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-fg"><MessageSquare className="h-3 w-3" />Discussion</a>}
                  </p>
                </div>
                <button onClick={() => save(it)} disabled={isSaved} className="btn !px-2 !py-1 text-xs" aria-label={isSaved ? "Saved to Resources" : `Save “${it.title}” to Resources`} title={isSaved ? "Saved to Resources" : "Save to Resources"}>
                  {isSaved ? <Check className="h-3.5 w-3.5 text-accent" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
                </button>
              </li>);
          })}</ul>
        )}
      </div>
      <p className="mt-4 text-xs text-subtle">Live feeds from Hugging Face Papers (arXiv as backup), DEV Community, Hacker News and Wikipedia — all free, no sign-in, refreshed hourly. Tips are Learnora’s own and are not part of your workbook. Links are suggestions, not curriculum requirements.</p>
    </Section>
  );
}
