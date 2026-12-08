import { supabase } from "./supabase";
import type { Note, NoteMeta } from "./types";

export async function createNote(userId: string, patch: Partial<Pick<Note, "title" | "content" | "parent_id" | "is_folder">> = {}): Promise<NoteMeta> {
  const row = { id: crypto.randomUUID(), user_id: userId, title: "", content: "", parent_id: null, is_folder: false, ...patch };
  const { data, error } = await supabase().from("notes").insert(row).select("id,parent_id,kind,title,is_folder,pinned,archived,created_at,updated_at").single();
  if (error) throw new Error(error.message);
  return { ...(data as any), tags: [], links: [] };
}
export const descendants = (notes: NoteMeta[], id: string): string[] => notes.filter((n) => n.parent_id === id).flatMap((n) => [n.id, ...descendants(notes, n.id)]);
export async function duplicateNote(userId: string, n: NoteMeta): Promise<NoteMeta> {
  const sb = supabase(); const full = await sb.from("notes").select("content").eq("id", n.id).single();
  if (full.error) throw new Error(full.error.message);
  const copy = await createNote(userId, { title: `${n.title} (copy)`, content: full.data.content, parent_id: n.parent_id, is_folder: n.is_folder });
  if (n.tags.length) await sb.from("note_tags").insert(n.tags.map((tag) => ({ user_id: userId, note_id: copy.id, tag })));
  const links = n.links; if (links.length) await sb.from("note_relations").insert(links.map((l) => ({ user_id: userId, note_id: copy.id, target_type: l.type, target_id: l.id })));
  return { ...copy, tags: n.tags, links };
}
