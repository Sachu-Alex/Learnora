import { supabase } from "./supabase";
import { overall, projectStats, topicStats, type Snapshot } from "./progress";
import { toCsv } from "./utils";

export const TABLES = ["profiles", "user_preferences", "topic_progress", "checklist_progress", "project_progress", "project_item_progress", "project_criteria_progress", "project_evidence", "notes", "note_tags", "note_relations", "learning_resources", "study_sessions", "learning_milestones", "bookmarks", "focus_items", "recent_pages"] as const;
export const CUSTOM = ["learning_checklist_items", "project_checklist_items"] as const;

/** Reads every user-owned table (RLS limits rows to the signed-in user). */
export async function fetchAll(userId: string) {
  const sb = supabase(); const out: Record<string, any[]> = {};
  for (const t of TABLES) {
    const q = sb.from(t).select("*"); const r = t === "learning_resources" ? await q.eq("user_id", userId) : await q;
    if (r.error) throw new Error(`${t}: ${r.error.message}`); out[t] = r.data ?? [];
  }
  for (const t of CUSTOM) { const r = await sb.from(t).select("*").eq("user_id", userId); if (r.error) throw new Error(`${t}: ${r.error.message}`); out[t] = r.data ?? []; }
  return out;
}

/** Human-friendly rollup: one row per topic/bridge/project with computed progress. */
export function progressSummary(s: Snapshot) {
  const o = overall(s);
  const rows: Record<string, unknown>[] = [
    ...s.topics.map((t) => { const x = topicStats(s, t.id); return { id: t.id, type: t.kind, title: t.title, status: x.status, required_done: x.done, required_total: x.total, percent: x.pct, completed_at: s.topicProgress[t.id]?.completed_at ?? "" }; }),
    ...s.projects.map((p) => { const x = projectStats(s, p.id); return { id: p.id, type: "project", title: p.title, status: x.status, required_done: x.verified, required_total: x.total, percent: x.pct, completed_at: s.projectProgress[p.id]?.completed_at ?? "" }; }),
  ];
  return { rows, overall: o };
}
