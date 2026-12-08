import { NextResponse } from "next/server";
import { CONCEPTS } from "@/data/ai-tips";

// Server-side proxy for free, keyless public APIs. Nothing about the user is sent;
// results are cached for an hour so the upstream services see very little traffic.
export const revalidate = 3600;
const UA = { "User-Agent": "LearnoraApp/1.0 (personal learning workspace)" };

export interface ExploreItem { id: string; title: string; url: string; source: string; summary?: string; meta?: string; date?: string; score?: number; discuss?: string }
const strip = (s = "") => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, " ").trim();
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

async function get(url: string): Promise<Response> {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } });
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`);
  return r;
}

async function papers(): Promise<ExploreItem[]> {
  try { // Hugging Face daily papers, community-curated
    const j: any[] = await (await get("https://huggingface.co/api/daily_papers?limit=12")).json();
    const out = j.map((x) => ({ id: "hf-" + x.paper.id, title: strip(x.paper.title), url: `https://huggingface.co/papers/${x.paper.id}`, source: "Hugging Face Papers",
      summary: clip(strip(x.paper.summary), 260), meta: x.paper.upvotes != null ? `${x.paper.upvotes} upvotes` : undefined, date: x.paper.publishedAt }));
    if (out.length) return out;
  } catch { /* fall through to arXiv */ }
  const xml = await (await get("https://export.arxiv.org/api/query?search_query=cat:cs.LG+OR+cat:cs.CL+OR+cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=12")).text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
    const e = m[1], f = (t: string) => strip(e.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1]);
    const id = f("id"); return { id: "ax-" + id, title: f("title"), url: id, source: "arXiv", summary: clip(f("summary"), 260), date: f("published") };
  });
}

async function articles(): Promise<ExploreItem[]> {
  const tags = ["machinelearning", "llm", "ai", "rag"];
  const lists = await Promise.allSettled(tags.map(async (t) => (await (await get(`https://dev.to/api/articles?tag=${t}&per_page=8&top=7`)).json()) as any[]));
  const seen = new Set<number>(); const out: ExploreItem[] = [];
  for (const l of lists) if (l.status === "fulfilled") for (const a of l.value) if (!seen.has(a.id)) { seen.add(a.id);
    out.push({ id: "dv-" + a.id, title: strip(a.title), url: a.url, source: "DEV Community", summary: clip(strip(a.description), 200), meta: `${a.reading_time_minutes} min read · ${a.public_reactions_count} reactions`, score: a.public_reactions_count, date: a.published_at }); }
  if (!out.length) throw new Error("dev.to unavailable");
  return out.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 12);
}

async function discussions(): Promise<ExploreItem[]> {
  const since = Math.floor(Date.now() / 1000) - 7 * 86400;
  const qs = ["LLM", "machine learning"];
  const lists = await Promise.allSettled(qs.map(async (q) => ((await (await get(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&numericFilters=points>40,created_at_i>${since}&hitsPerPage=10`)).json()) as any).hits as any[]));
  const seen = new Set<string>(); const out: ExploreItem[] = [];
  for (const l of lists) if (l.status === "fulfilled") for (const h of l.value) if (!seen.has(h.objectID)) { seen.add(h.objectID);
    out.push({ id: "hn-" + h.objectID, title: strip(h.title), url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, source: "Hacker News",
      meta: `${h.points} points · ${h.num_comments ?? 0} comments`, score: h.points, date: h.created_at,
      discuss: `https://news.ycombinator.com/item?id=${h.objectID}` }); }
  if (!out.length) throw new Error("hn unavailable");
  return out.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 12);
}

async function concept(title: string) {
  const j: any = await (await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`)).json();
  return { title: j.title as string, extract: clip(strip(j.extract), 420), url: j.content_urls?.desktop?.page as string, thumbnail: j.thumbnail?.source as string | undefined };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const offset = Math.max(0, parseInt(url.searchParams.get("c") ?? "0", 10) || 0);
  const day = Math.floor(Date.now() / 86400000);
  const [p, a, d, c] = await Promise.allSettled([papers(), articles(), discussions(), concept(CONCEPTS[(day + offset) % CONCEPTS.length])]);
  const ok = <T,>(r: PromiseSettledResult<T>, empty: T) => (r.status === "fulfilled" ? r.value : empty);
  return NextResponse.json({
    papers: ok(p, [] as ExploreItem[]), articles: ok(a, [] as ExploreItem[]), discussions: ok(d, [] as ExploreItem[]), concept: ok(c, null),
    failed: [p, a, d, c].map((r, i) => (r.status === "rejected" ? ["papers", "articles", "discussions", "concept"][i] : null)).filter(Boolean),
    fetchedAt: new Date().toISOString(),
  }, { headers: { "Cache-Control": "private, max-age=600" } });
}
