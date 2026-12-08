"use client";
import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { ChevronDown, ChevronRight, GripVertical, Plus, Trash2, ExternalLink, Link2 } from "lucide-react";
import { useData, orderItems } from "./data-provider";
import { Checkbox, Progress } from "./ui";
import { FocusButton } from "./topic-bits";
import { useAutosave } from "@/hooks/use-autosave";
import { cn, fmtDate, isUrl } from "@/lib/utils";
import { kindFromUrl } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import type { Item, Resource } from "@/lib/types";

function ItemDetail({ item, resources }: { item: Item; resources: Resource[] }) {
  const d = useData(); const p = d.checklist[item.id];
  const [note, setNote] = useState(p?.note ?? ""); const [url, setUrl] = useState("");
  const { state } = useAutosave(note, (v) => d.a.setItemNote(item.id, v), 700);
  const addLink = async () => {
    if (!isUrl(url)) return d.a.toast("Enter a full http(s) link.", "error");
    const { error } = await supabase().from("learning_resources").insert({ user_id: d.userId, title: new URL(url).hostname.replace(/^www\./, "") + " — " + item.title, kind: kindFromUrl(url), url, category: "Task link", topic_ids: [item.topic_id], item_ids: [item.id] });
    if (error) return d.a.toast(error.message, "error"); setUrl(""); d.a.toast("Link attached"); window.dispatchEvent(new Event("learnora:resources"));
  };
  return (
    <div className="ml-7 mt-1 space-y-3 rounded-md border border-border bg-muted/40 p-3 text-sm">
      <div>
        <label className="mb-1 flex justify-between text-xs font-medium text-subtle" htmlFor={`n-${item.id}`}><span>Personal notes</span><span aria-live="polite">{state === "saving" ? "Saving…" : state === "dirty" ? "Unsaved" : state === "error" ? "Save failed" : note ? "Saved" : ""}</span></label>
        <textarea id={`n-${item.id}`} className="input min-h-[64px] resize-y bg-surface" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What clicked? What’s still fuzzy?" />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-subtle">
        <label className="flex items-center gap-1.5">Difficulty
          <select className="rounded border border-border bg-surface px-1.5 py-1 text-xs text-fg" value={p?.difficulty ?? ""} onChange={(e) => d.a.setItemDifficulty(item.id, (e.target.value || null) as any)}>
            <option value="">—</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select></label>
        <span>Completed: {p?.done ? fmtDate(p.completed_at) : "—"}</span>
        <FocusButton type="item" id={item.id} label />
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-subtle">Resources for this task</p>
        {resources.map((r) => <a key={r.id} href={r.url ?? "#"} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 py-0.5 text-blue hover:underline"><ExternalLink className="h-3 w-3" />{r.title}</a>)}
        <div className="mt-1 flex gap-2"><input className="input h-8 bg-surface" placeholder="Paste a link…" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addLink()} /><button className="btn h-8" onClick={addLink}><Link2 className="h-3.5 w-3.5" />Attach</button></div>
      </div>
    </div>
  );
}

function Row({ item, resources, open, onToggleOpen, dragProps, onKey, rowRef }: { item: Item; resources: Resource[]; open: boolean; onToggleOpen: () => void; dragProps: any; onKey: (e: KeyboardEvent) => void; rowRef: (el: HTMLDivElement | null) => void }) {
  const d = useData(); const p = d.checklist[item.id]; const done = !!p?.done; const custom = !!item.user_id;
  const [edit, setEdit] = useState(false); const [val, setVal] = useState(item.title);
  const hasNote = !!p?.note;
  return (
    <div id={`item-${item.id}`} {...dragProps} className={cn("scroll-mt-24", dragProps.className)}>
      <div ref={rowRef} tabIndex={0} data-row onKeyDown={onKey} className="group row-hover flex items-start gap-2 rounded px-1.5 py-1 outline-none focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-accent/40">
        <span className="mt-[5px] cursor-grab text-subtle/0 group-hover:text-subtle/70 group-focus-within:text-subtle/70" aria-hidden><GripVertical className="h-3.5 w-3.5" /></span>
        <Checkbox checked={done} onChange={(v) => d.a.toggleItem(item.id, v)} label={`${item.title} — ${done ? "completed" : "not completed"}`} />
        {edit ? (
          <input autoFocus className="input h-7 flex-1" value={val} onChange={(e) => setVal(e.target.value)} onBlur={() => { setEdit(false); if (val.trim() && val !== item.title) d.a.renameCustomItem(item.id, val.trim()); else setVal(item.title); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setVal(item.title); setEdit(false); } e.stopPropagation(); }} />
        ) : (
          <button className={cn("min-w-0 flex-1 text-left text-[14.5px] leading-6", done && "text-subtle line-through decoration-subtle/40")} onClick={onToggleOpen} onDoubleClick={() => custom && setEdit(true)} aria-expanded={open}>
            {item.title}
            {custom && <span className="chip ml-2 align-middle">optional · mine</span>}
            {hasNote && <span className="ml-2 align-middle text-[11px] text-subtle">· note</span>}
            {p?.difficulty && <span className="ml-2 align-middle text-[11px] text-subtle">· {p.difficulty}</span>}
          </button>
        )}
        <span className="mt-1 hidden text-[11px] text-subtle sm:block">{done ? fmtDate(p?.completed_at, "MMM d") : ""}</span>
        {custom && <button className="btn btn-ghost h-6 w-6 p-0 opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Delete task" onClick={() => d.a.deleteCustomItem(item.id)}><Trash2 className="h-3.5 w-3.5" /></button>}
        <button className="mt-0.5 text-subtle/60 hover:text-fg" onClick={onToggleOpen} aria-label={open ? "Hide details" : "Show details"}>{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button>
      </div>
      {open && <ItemDetail item={item} resources={resources} />}
    </div>
  );
}

export function Section({ title, sub, items, resources, allowAdd, topicId, defaultOpen = true, source }: { title: string; sub?: string; items: Item[]; resources: Resource[]; allowAdd?: boolean; topicId: string; defaultOpen?: boolean; source?: boolean }) {
  const d = useData(); const [open, setOpen] = useState(defaultOpen); const [openItem, setOpenItem] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null); const [over, setOver] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState(""); const rows = useRef<Record<string, HTMLDivElement | null>>({});
  const ordered = useMemo(() => orderItems(d, items), [d, items]);
  const done = ordered.filter((i) => d.checklist[i.id]?.done).length;
  useEffect(() => {
    const h = () => { const m = /^#item-(.+)$/.exec(location.hash); if (m && items.some((i) => i.id === m[1])) { setOpen(true); setOpenItem(m[1]); setTimeout(() => document.getElementById("item-" + m[1])?.scrollIntoView({ block: "center" }), 60); } };
    h(); window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h);
  }, [items]);

  const move = (id: string, to: number) => { const ids = ordered.map((i) => i.id); const from = ids.indexOf(id); if (from < 0 || to < 0 || to >= ids.length || from === to) return; ids.splice(to, 0, ids.splice(from, 1)[0]); d.a.reorder(ids); requestAnimationFrame(() => rows.current[id]?.focus()); };
  const keyFor = (item: Item, idx: number) => (e: KeyboardEvent) => {
    const t = e.target as HTMLElement; if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); const dir = e.key === "ArrowDown" ? 1 : -1;
      if (e.altKey) return move(item.id, idx + dir);
      const all = Array.from(document.querySelectorAll<HTMLElement>("[data-row]")); const i = all.indexOf(e.currentTarget as HTMLElement); all[i + dir]?.focus();
    } else if (e.key === " " && t === e.currentTarget) { e.preventDefault(); d.a.toggleItem(item.id, !d.checklist[item.id]?.done); }
    else if (e.key === "Enter" && t === e.currentTarget) { e.preventDefault(); setOpenItem(openItem === item.id ? null : item.id); }
  };
  const drop = (e: DragEvent, target: string) => { e.preventDefault(); if (drag && drag !== target) move(drag, ordered.findIndex((i) => i.id === target)); setDrag(null); setOver(null); };
  return (
    <div className="mb-5">
      <button className="flex w-full items-start gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-subtle" /> : <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-subtle" />}
        <span className="min-w-0 flex-1">
          {source && <span className="eyebrow !text-[10.5px]">From the curriculum</span>}
          <span className={cn("block text-[15px] font-medium leading-6", source && "h-serif text-[1.05rem]")}>{title}</span>
        </span>
        <span className="mt-1 whitespace-nowrap text-xs tabular-nums text-subtle">{sub ?? `${done}/${ordered.length}`}</span>
      </button>
      {ordered.length > 0 && <Progress value={ordered.length ? (done / ordered.length) * 100 : 0} className="ml-6 mt-1.5 w-[calc(100%-1.5rem)]" />}
      {open && (
        <div className="mt-2 pl-4" role="group" aria-label={title}>
          {ordered.map((it, idx) => (
            <Row key={it.id} item={it} open={openItem === it.id} onToggleOpen={() => setOpenItem(openItem === it.id ? null : it.id)} onKey={keyFor(it, idx)}
              rowRef={(el) => { rows.current[it.id] = el; }} resources={resources.filter((r) => r.item_ids.includes(it.id))}
              dragProps={{ draggable: true, onDragStart: (e: DragEvent) => { setDrag(it.id); e.dataTransfer.effectAllowed = "move"; }, onDragOver: (e: DragEvent) => { if (drag) { e.preventDefault(); setOver(it.id); } }, onDrop: (e: DragEvent) => drop(e, it.id), onDragEnd: () => { setDrag(null); setOver(null); }, className: cn(over === it.id && drag !== it.id && "border-t-2 border-accent", drag === it.id && "opacity-40") }} />
          ))}
          {allowAdd && (
            <form className="mt-2 flex items-center gap-2 pl-6" onSubmit={(e) => { e.preventDefault(); const t = newTitle.trim(); if (t) { d.a.addCustomItem(topicId, t); setNewTitle(""); } }}>
              <Plus className="h-4 w-4 text-subtle" />
              <input className="input h-8 border-transparent bg-transparent px-1 hover:border-border" placeholder="Add your own task (optional, not counted toward completion)…" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} aria-label="Add custom task" maxLength={200} />
            </form>
          )}
        </div>
      )}
    </div>
  );
}
