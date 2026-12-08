"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckSquare, FileText, FolderKanban, Library, NotebookPen, Search, CornerDownLeft, Compass } from "lucide-react";
import { useData } from "./data-provider";
import { useDebounced } from "./ui";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

interface Hit { key: string; group: string; label: string; sub?: string; href: string; icon: React.ReactNode }
const PAGES = [["Home", "/"], ["My Learning", "/learning"], ["Curriculum", "/curriculum"], ["Projects", "/projects"], ["Learning Roadmap", "/roadmap"], ["My Notes", "/notes"], ["Resources", "/resources"], ["Bookmarks", "/bookmarks"], ["Study Sessions", "/sessions"], ["Learning History", "/history"], ["Preferences", "/settings"], ["Account", "/account"]];
const GROUP_ORDER = ["Topics", "Projects", "Checklist items", "Notes", "Resources", "Pages"];

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const d = useData(); const router = useRouter();
  const [q, setQ] = useState(""); const dq = useDebounced(q.trim(), 180);
  const [remote, setRemote] = useState<Hit[]>([]); const [idx, setIdx] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) { setQ(""); setRemote([]); } }, [open]);

  useEffect(() => {
    if (dq.length < 2) { setRemote([]); return; }
    let live = true; const esc = dq.replace(/[%,()]/g, " "); const like = `%${esc}%`; const sb = supabase();
    (async () => {
      const [n, r] = await Promise.all([
        sb.from("notes").select("id,title,content,archived").or(`title.ilike.${like},content.ilike.${like}`).eq("is_folder", false).limit(8),
        sb.from("learning_resources").select("id,title,kind,category").or(`title.ilike.${like},description.ilike.${like},file_name.ilike.${like}`).limit(6),
      ]);
      if (!live) return;
      const lower = dq.toLowerCase();
      const hits: Hit[] = [
        ...(n.data ?? []).map((x: any) => {
          const i = x.content.toLowerCase().indexOf(lower); const snip = i >= 0 && !x.title.toLowerCase().includes(lower) ? "…" + x.content.slice(Math.max(0, i - 24), i + 60).replace(/\s+/g, " ") + "…" : x.archived ? "Archived" : undefined;
          return { key: "n" + x.id, group: "Notes", label: x.title || "Untitled", sub: snip, href: `/notes/${x.id}`, icon: <NotebookPen className="h-4 w-4" /> };
        }),
        ...(r.data ?? []).map((x: any) => ({ key: "r" + x.id, group: "Resources", label: x.title, sub: x.category ?? x.kind, href: `/resources?open=${x.id}`, icon: <Library className="h-4 w-4" /> })),
      ];
      setRemote(hits);
    })();
    return () => { live = false; };
  }, [dq]);

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    const topicHit = (t: (typeof d.topics)[number]): Hit => ({ key: "t" + t.id, group: "Topics", label: `${t.id} · ${t.title}`, sub: t.kind === "bridge" ? "Optional bridge" : t.category, href: `/topics/${t.id}`, icon: <FileText className="h-4 w-4" /> });
    if (!s) return [...d.recents.slice(0, 6).map((r): Hit | null => {
      if (r.kind === "topic") { const t = d.topics.find((x) => x.id === r.ref_id); return t ? { ...topicHit(t), group: "Topics", sub: "Recent" } : null; }
      if (r.kind === "project") { const p = d.projects.find((x) => x.id === r.ref_id); return p ? { key: "p" + p.id, group: "Projects", label: `${p.id} · ${p.title}`, sub: "Recent", href: `/projects/${p.id}`, icon: <FolderKanban className="h-4 w-4" /> } : null; }
      const n = d.notes.find((x) => x.id === r.ref_id); return n ? { key: "n" + n.id, group: "Notes", label: n.title || "Untitled", sub: "Recent", href: `/notes/${n.id}`, icon: <NotebookPen className="h-4 w-4" /> } : null;
    }).filter(Boolean) as Hit[], ...PAGES.map(([l, h]): Hit => ({ key: "pg" + h, group: "Pages", label: l, href: h, icon: <Compass className="h-4 w-4" /> }))];
    const out: Hit[] = [];
    d.topics.forEach((t) => { if ((t.id + " " + t.title + " " + t.tools + " " + t.description).toLowerCase().includes(s)) out.push(topicHit(t)); });
    d.projects.forEach((p) => { if ((p.id + " " + p.title + " " + p.build + " " + p.evidence + p.stack.join(" ")).toLowerCase().includes(s)) out.push({ key: "p" + p.id, group: "Projects", label: `${p.id} · ${p.title}`, sub: "Project", href: `/projects/${p.id}`, icon: <FolderKanban className="h-4 w-4" /> }); });
    d.items.forEach((i) => { if (out.filter((o) => o.group === "Checklist items").length < 8 && i.title.toLowerCase().includes(s)) out.push({ key: "i" + i.id, group: "Checklist items", label: i.title, sub: i.topic_id + (d.checklist[i.id]?.done ? " · done" : ""), href: `/topics/${i.topic_id}#item-${i.id}`, icon: <CheckSquare className="h-4 w-4" /> }); });
    d.notes.forEach((n) => { if (!n.is_folder && n.title.toLowerCase().includes(s) && !remote.some((r) => r.key === "n" + n.id)) out.push({ key: "n" + n.id, group: "Notes", label: n.title || "Untitled", sub: n.tags.map((t) => "#" + t).join(" ") || undefined, href: `/notes/${n.id}`, icon: <NotebookPen className="h-4 w-4" /> }); });
    out.push(...remote);
    PAGES.forEach(([l, h]) => { if (l.toLowerCase().includes(s)) out.push({ key: "pg" + h, group: "Pages", label: l, href: h, icon: <Compass className="h-4 w-4" /> }); });
    return out.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  }, [q, d, remote]);

  useEffect(() => setIdx(0), [q]);
  useEffect(() => { list.current?.querySelector(`[data-i="${idx}"]`)?.scrollIntoView({ block: "nearest" }); }, [idx]);
  const go = (h?: Hit) => { if (!h) return; onOpenChange(false); router.push(h.href); };
  let last = "";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 data-[state=open]:animate-fade" />
        <Dialog.Content className="fixed left-1/2 top-[14vh] z-50 w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-surface shadow-lg focus:outline-none">
          <Dialog.Title className="sr-only">Search</Dialog.Title><Dialog.Description className="sr-only">Search topics, checklist items, notes, projects and resources</Dialog.Description>
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="h-4 w-4 text-subtle" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search topics, tasks, notes, projects, resources…" aria-label="Search"
              className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle"
              onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(hits.length - 1, i + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); } else if (e.key === "Enter") go(hits[idx]); }} />
          </div>
          <div ref={list} className="max-h-[52vh] overflow-y-auto p-1.5" role="listbox">
            {hits.length === 0 && <p className="px-3 py-8 text-center text-sm text-subtle">No results for “{q}”.</p>}
            {hits.map((h, i) => {
              const head = h.group !== last ? ((last = h.group), <p className="eyebrow px-2 pb-1 pt-2 !text-[10.5px]">{h.group}</p>) : null;
              return (
                <div key={h.key}>{head}
                  <button data-i={i} role="option" aria-selected={i === idx} onMouseMove={() => setIdx(i)} onClick={() => go(h)}
                    className={cn("flex w-full items-center gap-2.5 rounded px-2 py-1.5 text-left text-sm", i === idx && "bg-hover")}>
                    <span className="text-subtle">{h.icon}</span><span className="min-w-0 flex-1 truncate">{h.label}</span>
                    {h.sub && <span className="max-w-[45%] truncate text-xs text-subtle">{h.sub}</span>}{i === idx && <CornerDownLeft className="h-3 w-3 text-subtle" />}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex gap-3 border-t border-border px-3 py-1.5 text-[11px] text-subtle"><span>↑↓ navigate</span><span>↵ open</span><span>esc close</span></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
