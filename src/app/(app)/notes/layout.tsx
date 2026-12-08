"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Archive, ChevronDown, ChevronRight, Copy, FilePlus2, FileText, Folder, FolderPlus, Pin, PinOff, Search, Trash2, FolderInput, Tag } from "lucide-react";
import { useData } from "@/components/data-provider";
import { ActionMenu, useDebounced } from "@/components/ui";
import { createNote, descendants, duplicateNote } from "@/lib/notes";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { NoteMeta } from "@/lib/types";

type Scope = "all" | "pinned" | "archived";

export default function NotesLayout({ children }: { children: ReactNode }) {
  const d = useData(); const router = useRouter(); const params = useParams<{ id?: string }>(); const activeId = params?.id;
  const [q, setQ] = useState(""); const dq = useDebounced(q.trim(), 250); const [scope, setScope] = useState<Scope>("all"); const [tag, setTag] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set()); const [contentHits, setContentHits] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (dq.length < 2) { setContentHits(null); return; } let live = true; const like = `%${dq.replace(/[%,()]/g, " ")}%`;
    supabase().from("notes").select("id").ilike("content", like).limit(100).then((r) => live && setContentHits(new Set((r.data ?? []).map((x: any) => x.id))));
    return () => { live = false; };
  }, [dq]);
  const tags = useMemo(() => Array.from(new Set(d.notes.flatMap((n) => n.tags))).sort(), [d.notes]);
  const visible = useMemo(() => {
    const s = dq.toLowerCase();
    return d.notes.filter((n) => (scope === "archived" ? n.archived : !n.archived) && (scope !== "pinned" || n.pinned) && (!tag || n.tags.includes(tag)) && (!s || n.title.toLowerCase().includes(s) || n.tags.some((t) => t.toLowerCase().includes(s)) || contentHits?.has(n.id)));
  }, [d.notes, scope, tag, dq, contentHits]);
  useEffect(() => { // reveal the active note's ancestors
    if (!activeId) return; const s = new Set(open); let n = d.notes.find((x) => x.id === activeId); let ch = false;
    while (n?.parent_id) { if (!s.has(n.parent_id)) { s.add(n.parent_id); ch = true; } n = d.notes.find((x) => x.id === n!.parent_id); } if (ch) setOpen(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, d.notes.length]);

  const flat = scope !== "all" || !!dq || !!tag;
  const roots = flat ? visible : visible.filter((n) => !n.parent_id || !visible.some((v) => v.id === n.parent_id));
  const kids = (id: string) => visible.filter((n) => n.parent_id === id).sort(sortFn);

  const make = async (folder: boolean, parent: string | null = null) => {
    try { const n = await createNote(d.userId, { is_folder: folder, parent_id: parent, title: folder ? "New folder" : "" }); d.a.patchNoteMeta(n); if (parent) setOpen((o) => new Set(o).add(parent)); if (!folder) router.push(`/notes/${n.id}`); }
    catch (e: any) { d.a.toast(e.message, "error"); }
  };
  const update = async (n: NoteMeta, patch: Partial<NoteMeta>) => { d.a.patchNoteMeta({ ...n, ...patch }); const { error } = await supabase().from("notes").update(patch).eq("id", n.id); if (error) { d.a.toast(error.message, "error"); d.a.patchNoteMeta(n); } };
  const remove = async (n: NoteMeta) => {
    const ids = [n.id, ...descendants(d.notes, n.id)];
    if (!confirm(`Delete “${n.title || "Untitled"}”${ids.length > 1 ? ` and ${ids.length - 1} nested page(s)` : ""}? This can’t be undone.`)) return;
    const { error } = await supabase().from("notes").delete().eq("id", n.id); if (error) return d.a.toast(error.message, "error");
    d.a.removeNoteMeta(ids); if (activeId && ids.includes(activeId)) router.push("/notes");
  };
  const dup = async (n: NoteMeta) => { try { const c = await duplicateNote(d.userId, n); d.a.patchNoteMeta(c); if (!c.is_folder) router.push(`/notes/${c.id}`); d.a.toast("Duplicated"); } catch (e: any) { d.a.toast(e.message, "error"); } };

  const Node = ({ n, depth }: { n: NoteMeta; depth: number }) => {
    const c = flat ? [] : kids(n.id); const isOpen = open.has(n.id); const hasKids = c.length > 0 || (n.is_folder && !flat);
    return (
      <div>
        <div className={cn("group flex items-center gap-1 rounded pr-1 text-[13.5px]", activeId === n.id ? "bg-hover font-medium" : "hover:bg-hover/60")} style={{ paddingLeft: 4 + depth * 14 }}>
          <button className="flex h-6 w-5 shrink-0 items-center justify-center text-subtle" aria-label={isOpen ? "Collapse" : "Expand"} onClick={() => setOpen((o) => { const s = new Set(o); s.has(n.id) ? s.delete(n.id) : s.add(n.id); return s; })} style={{ visibility: hasKids ? "visible" : "hidden" }}>{isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}</button>
          {n.is_folder ? <Link href="#" onClick={(e) => { e.preventDefault(); setOpen((o) => { const s = new Set(o); s.has(n.id) ? s.delete(n.id) : s.add(n.id); return s; }); }} className="flex min-w-0 flex-1 items-center gap-1.5 py-1"><Folder className="h-3.5 w-3.5 shrink-0 text-subtle" /><span className="truncate">{n.title || "Untitled"}</span></Link>
            : <Link href={`/notes/${n.id}`} className="flex min-w-0 flex-1 items-center gap-1.5 py-1"><FileText className="h-3.5 w-3.5 shrink-0 text-subtle" /><span className="truncate">{n.title || "Untitled"}</span>{n.pinned && <Pin className="h-3 w-3 shrink-0 text-accent" />}</Link>}
          <span className="opacity-0 focus-within:opacity-100 group-hover:opacity-100">
            <ActionMenu items={[
              { label: "New page inside", icon: <FilePlus2 className="h-4 w-4" />, onSelect: () => make(false, n.id) },
              { label: n.pinned ? "Unpin" : "Pin", icon: n.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />, onSelect: () => update(n, { pinned: !n.pinned }), hidden: n.is_folder },
              { label: "Duplicate", icon: <Copy className="h-4 w-4" />, onSelect: () => dup(n) },
              { label: n.archived ? "Unarchive" : "Archive", icon: <Archive className="h-4 w-4" />, onSelect: () => update(n, { archived: !n.archived }) },
              ...(n.is_folder ? [{ label: "Rename", icon: <FolderInput className="h-4 w-4" />, onSelect: () => { const t = prompt("Folder name", n.title); if (t?.trim()) update(n, { title: t.trim() }); } }] : []),
              "sep", { label: "Delete", icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => remove(n) },
            ]} />
          </span>
        </div>
        {isOpen && !flat && c.map((x) => <Node key={x.id} n={x} depth={depth + 1} />)}
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0">
      <aside className={cn("w-full shrink-0 flex-col border-r border-border md:flex md:w-[272px]", activeId ? "hidden" : "flex")}>
        <div className="space-y-2 p-3">
          <div className="flex items-center gap-1"><h2 className="h-serif flex-1 text-lg">My Notes</h2>
            <button className="btn btn-ghost h-7 w-7 p-0" aria-label="New folder" title="New folder" onClick={() => make(true)}><FolderPlus className="h-4 w-4" /></button>
            <button className="btn btn-primary h-7 px-2" onClick={() => make(false)}><FilePlus2 className="h-3.5 w-3.5" />New</button></div>
          <div className="relative"><Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-subtle" /><input className="input pl-8" placeholder="Search notes…" aria-label="Search notes" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="flex gap-1 text-xs">{(["all", "pinned", "archived"] as Scope[]).map((s) => <button key={s} onClick={() => setScope(s)} aria-pressed={scope === s} className={cn("rounded px-2 py-1 capitalize", scope === s ? "bg-hover font-medium" : "text-subtle hover:text-fg")}>{s}</button>)}</div>
          {tags.length > 0 && <div className="flex flex-wrap gap-1">{tags.map((t) => <button key={t} onClick={() => setTag(tag === t ? null : t)} aria-pressed={tag === t} className={cn("chip", tag === t && "bg-accent/20 text-accent")}><Tag className="h-2.5 w-2.5" />{t}</button>)}</div>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-4" role="tree" aria-label="Notes">
          {roots.sort(sortFn).map((n) => <Node key={n.id} n={n} depth={0} />)}
          {roots.length === 0 && <p className="px-3 py-8 text-center text-sm text-subtle">{d.notes.length === 0 ? "No notes yet. Create your first one." : "No notes match."}</p>}
        </div>
      </aside>
      <section className={cn("min-w-0 flex-1 overflow-y-auto", !activeId && "hidden md:block")}>{children}</section>
    </div>
  );
}
const sortFn = (a: NoteMeta, b: NoteMeta) => Number(b.is_folder) - Number(a.is_folder) || b.updated_at.localeCompare(a.updated_at);
