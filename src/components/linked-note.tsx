"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useData } from "./data-provider";
import { MdEditor } from "./md-editor";
import { Skeleton } from "./ui";
import { useAutosave } from "@/hooks/use-autosave";

/** The single autosaved note attached to a topic or project page. Lives in `notes` (kind topic/project) + `note_relations`,
 *  so it also appears in My Notes. Created lazily on first keystroke. */
export function LinkedNote({ type, id, title }: { type: "topic" | "project"; id: string; title: string }) {
  const d = useData(); const [init, setInit] = useState<string | null>(null); const noteId = useRef<string | null>(null);
  useEffect(() => {
    let live = true; const sb = supabase();
    (async () => {
      const rel = await sb.from("note_relations").select("note_id").eq("target_type", type).eq("target_id", id);
      const ids = (rel.data ?? []).map((r: any) => r.note_id);
      const n = ids.length ? await sb.from("notes").select("id,content").in("id", ids).eq("kind", type).order("created_at").limit(1) : null;
      if (!live) return;
      const row: any = n?.data?.[0]; noteId.current = row?.id ?? null; setInit(row?.content ?? "");
    })();
    return () => { live = false; };
  }, [type, id]);
  if (init === null) return <Skeleton className="h-64 w-full" />;
  return <Editor key={type + id} type={type} id={id} title={title} initial={init} noteId={noteId} d={d} />;
}

function Editor({ type, id, title, initial, noteId, d }: { type: "topic" | "project"; id: string; title: string; initial: string; noteId: React.MutableRefObject<string | null>; d: ReturnType<typeof useData> }) {
  const [text, setText] = useState(initial);
  const { state } = useAutosave(text, async (v) => {
    const sb = supabase();
    if (!noteId.current) {
      const nid = crypto.randomUUID();
      const n = await sb.from("notes").insert({ id: nid, user_id: d.userId, kind: type, title: `${id} · ${title}`, content: v }).select("*").single();
      if (n.error) throw new Error(n.error.message);
      const r = await sb.from("note_relations").insert({ user_id: d.userId, note_id: nid, target_type: type, target_id: id });
      if (r.error) throw new Error(r.error.message);
      noteId.current = nid;
      d.a.patchNoteMeta({ id: nid, parent_id: null, kind: type, title: n.data.title, is_folder: false, pinned: false, archived: false, created_at: n.data.created_at, updated_at: n.data.updated_at, tags: [], links: [{ type, id }] });
    } else {
      const r = await sb.from("notes").update({ content: v }).eq("id", noteId.current); if (r.error) throw new Error(r.error.message);
    }
  });
  return (
    <div>
      <MdEditor value={text} onChange={setText} state={state} minHeight={280} />
      <p className="mt-2 flex items-center gap-1 text-xs text-subtle">Autosaved. This note also lives in My Notes{noteId.current && <Link className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-fg" href={`/notes/${noteId.current}`}>open <ExternalLink className="h-3 w-3" /></Link>}.</p>
    </div>
  );
}
