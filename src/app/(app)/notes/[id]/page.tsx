"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, notFound } from "next/navigation";
import { ArrowLeft, Archive, Copy, Link2, Pin, PinOff, Trash2, X, Maximize2, Minimize2 } from "lucide-react";
import { useData } from "@/components/data-provider";
import { ActionMenu, Skeleton } from "@/components/ui";
import { BookmarkButton } from "@/components/topic-bits";
import { MdEditor } from "@/components/md-editor";
import { useAutosave } from "@/hooks/use-autosave";
import { supabase } from "@/lib/supabase";
import { descendants, duplicateNote } from "@/lib/notes";
import { cn, fmtDate } from "@/lib/utils";

export default function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params); const d = useData(); const [init, setInit] = useState<{ content: string } | null | undefined>(undefined);
  const meta = d.notes.find((n) => n.id === id);
  useEffect(() => { let live = true; setInit(undefined); supabase().from("notes").select("content").eq("id", id).maybeSingle().then((r) => live && setInit(r.data ? { content: r.data.content } : null)); return () => { live = false; }; }, [id]);
  const touch = d.a.touch; useEffect(() => { if (meta && !meta.is_folder) touch("note", id); }, [id, !!meta, touch]); // eslint-disable-line
  if (init === null || (d.status === "ready" && !meta)) return notFound();
  if (init === undefined || !meta) return <div className="mx-auto max-w-3xl space-y-4 px-8 py-10"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64" /></div>;
  return <Editor key={id} id={id} initial={init.content} />;
}

function Editor({ id, initial }: { id: string; initial: string }) {
  const d = useData(); const router = useRouter(); const meta = d.notes.find((n) => n.id === id)!;
  const [content, setContent] = useState(initial); const [title, setTitle] = useState(meta.title); const [focus, setFocus] = useState(false);
  const [tagText, setTagText] = useState(""); const [linkSel, setLinkSel] = useState("");
  const sb = supabase();
  const { state: cs } = useAutosave(content, async (v) => { const r = await sb.from("notes").update({ content: v }).eq("id", id); if (r.error) throw new Error(r.error.message); d.a.patchNoteMeta({ ...(d.notes.find((n) => n.id === id) ?? meta), updated_at: new Date().toISOString() }); }, 800);
  const { state: ts } = useAutosave(title, async (v) => { const r = await sb.from("notes").update({ title: v }).eq("id", id); if (r.error) throw new Error(r.error.message); d.a.patchNoteMeta({ ...(d.notes.find((n) => n.id === id) ?? meta), title: v }); }, 600);
  const state = cs === "error" || ts === "error" ? "error" : cs === "saving" || ts === "saving" ? "saving" : cs === "dirty" || ts === "dirty" ? "dirty" : "saved";
  const cur = () => d.notes.find((n) => n.id === id) ?? meta;
  const addTag = async (raw: string) => {
    const t = raw.trim().toLowerCase().replace(/^#/, "").slice(0, 40); if (!t || cur().tags.includes(t)) return setTagText("");
    d.a.patchNoteMeta({ ...cur(), tags: [...cur().tags, t] }); setTagText("");
    const r = await sb.from("note_tags").insert({ user_id: d.userId, note_id: id, tag: t }); if (r.error) { d.a.toast(r.error.message, "error"); d.a.patchNoteMeta(meta); }
  };
  const delTag = async (t: string) => { d.a.patchNoteMeta({ ...cur(), tags: cur().tags.filter((x) => x !== t) }); await sb.from("note_tags").delete().eq("note_id", id).eq("tag", t); };
  const addLink = async (v: string) => {
    const [type, tid] = v.split(":"); if (!tid || cur().links.some((l) => l.type === type && l.id === tid)) return setLinkSel("");
    d.a.patchNoteMeta({ ...cur(), links: [...cur().links, { type: type as any, id: tid }] }); setLinkSel("");
    const r = await sb.from("note_relations").insert({ user_id: d.userId, note_id: id, target_type: type, target_id: tid }); if (r.error) d.a.toast(r.error.message, "error");
  };
  const delLink = async (type: string, tid: string) => { d.a.patchNoteMeta({ ...cur(), links: cur().links.filter((l) => !(l.type === type && l.id === tid)) }); await sb.from("note_relations").delete().eq("note_id", id).eq("target_type", type).eq("target_id", tid); };
  const patch = async (p: Partial<typeof meta>) => { d.a.patchNoteMeta({ ...cur(), ...p }); const r = await sb.from("notes").update(p).eq("id", id); if (r.error) { d.a.toast(r.error.message, "error"); d.a.patchNoteMeta(meta); } };
  const targetLabel = (type: string, tid: string) => type === "topic" ? `${tid} · ${d.topics.find((t) => t.id === tid)?.title ?? ""}` : `${tid} · ${d.projects.find((p) => p.id === tid)?.title ?? ""}`;
  const folders = d.notes.filter((n) => n.id !== id && !descendants(d.notes, id).includes(n.id) && !n.archived);

  return (
    <div className={cn("mx-auto px-5 py-6 sm:px-8 sm:py-10", focus ? "max-w-3xl" : "max-w-4xl")}>
      <div className="mb-4 flex items-center gap-1 text-sm">
        <Link href="/notes" className="btn btn-ghost h-7 gap-1 px-2 text-subtle md:hidden"><ArrowLeft className="h-4 w-4" />Notes</Link>
        <span className="text-xs text-subtle">Edited {fmtDate(meta.updated_at, "MMM d, h:mm a")}{meta.kind !== "note" && ` · ${meta.kind} note`}</span>
        <span className="ml-auto flex items-center gap-0.5">
          <BookmarkButton type="note" id={id} />
          <button className="btn btn-ghost h-7 w-7 p-0" aria-label={meta.pinned ? "Unpin" : "Pin"} title={meta.pinned ? "Unpin" : "Pin"} onClick={() => patch({ pinned: !meta.pinned })}>{meta.pinned ? <PinOff className="h-4 w-4 text-accent" /> : <Pin className="h-4 w-4" />}</button>
          <button className="btn btn-ghost h-7 w-7 p-0" aria-label="Focus mode" title="Distraction-free" onClick={() => setFocus(!focus)}>{focus ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>
          <ActionMenu items={[
            { label: "Duplicate", icon: <Copy className="h-4 w-4" />, onSelect: async () => { try { const c = await duplicateNote(d.userId, cur()); d.a.patchNoteMeta(c); router.push(`/notes/${c.id}`); } catch (e: any) { d.a.toast(e.message, "error"); } } },
            { label: meta.archived ? "Unarchive" : "Archive", icon: <Archive className="h-4 w-4" />, onSelect: () => patch({ archived: !meta.archived }) },
            "sep", { label: "Delete", icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: async () => { if (!confirm("Delete this note permanently?")) return; const ids = [id, ...descendants(d.notes, id)]; const r = await sb.from("notes").delete().eq("id", id); if (r.error) return d.a.toast(r.error.message, "error"); d.a.removeNoteMeta(ids); router.push("/notes"); } },
          ]} />
        </span>
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Untitled" aria-label="Note title" maxLength={200} className="h-serif w-full bg-transparent text-[2.2rem] leading-tight outline-none placeholder:text-subtle/50 sm:text-[2.7rem]" />
      {!focus && (
        <div className="mb-5 mt-3 space-y-2 text-sm">
          <div className="flex flex-wrap items-center gap-1.5"><span className="w-12 text-xs text-subtle">Tags</span>
            {meta.tags.map((t) => <span key={t} className="chip">#{t}<button aria-label={`Remove tag ${t}`} onClick={() => delTag(t)} className="hover:text-fg"><X className="h-3 w-3" /></button></span>)}
            <input className="w-28 bg-transparent text-xs outline-none placeholder:text-subtle/60" placeholder="add tag…" aria-label="Add tag" value={tagText} onChange={(e) => setTagText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(tagText); } }} onBlur={() => tagText && addTag(tagText)} /></div>
          <div className="flex flex-wrap items-center gap-1.5"><span className="w-12 text-xs text-subtle">Links</span>
            {meta.links.map((l) => <span key={l.type + l.id} className="chip"><Link2 className="h-3 w-3" /><Link href={`/${l.type === "topic" ? "topics" : "projects"}/${l.id}`} className="hover:text-fg hover:underline">{targetLabel(l.type, l.id)}</Link><button aria-label="Remove link" onClick={() => delLink(l.type, l.id)} className="hover:text-fg"><X className="h-3 w-3" /></button></span>)}
            <select className="rounded border border-transparent bg-transparent py-0.5 text-xs text-subtle hover:border-border" aria-label="Link to topic or project" value={linkSel} onChange={(e) => addLink(e.target.value)}><option value="">+ link to…</option>
              <optgroup label="Topics">{d.topics.map((t) => <option key={t.id} value={`topic:${t.id}`}>{t.id} · {t.title}</option>)}</optgroup><optgroup label="Projects">{d.projects.map((p) => <option key={p.id} value={`project:${p.id}`}>{p.id} · {p.title}</option>)}</optgroup></select></div>
          <div className="flex flex-wrap items-center gap-1.5"><span className="w-12 text-xs text-subtle">Folder</span>
            <select className="rounded border border-transparent bg-transparent py-0.5 text-xs text-subtle hover:border-border" aria-label="Move to" value={meta.parent_id ?? ""} onChange={(e) => patch({ parent_id: e.target.value || null })}><option value="">Top level</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.is_folder ? "📁 " : ""}{f.title || "Untitled"}</option>)}</select></div>
        </div>
      )}
      <MdEditor value={content} onChange={setContent} state={state} minHeight={focus ? 520 : 420} focusMode={focus} />
    </div>
  );
}
