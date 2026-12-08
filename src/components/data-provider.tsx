"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { todayStr } from "@/lib/utils";
import { orderItems, type Snapshot } from "@/lib/progress";
import type {
  Bookmark, Concept, Criterion, CriterionProgress, Evidence, EvidenceType, FocusItem, Item, ItemProgress, Milestone,
  NoteMeta, Prefs, Profile, Project, ProjectItem, ProjectProgress, Recent, Session, Topic, TopicProgress,
} from "@/lib/types";

interface State extends Snapshot {
  concepts: Concept[]; evidence: Evidence[]; milestones: Milestone[]; focus: FocusItem[]; bookmarks: Bookmark[];
  recents: Recent[]; sessions: Session[]; notes: NoteMeta[]; prefs: Prefs; profile: Profile | null;
}
const DEFAULT_PREFS: Prefs = { theme: "system", daily_target_minutes: 60, weekly_target_minutes: 300, preferred_session_minutes: 45, sidebar_collapsed: false };
const EMPTY: State = {
  topics: [], items: [], checklist: {}, topicProgress: {}, projects: [], criteria: [], criteriaProgress: {}, projectItems: [],
  projectItemProgress: {}, projectProgress: {}, concepts: [], evidence: [], milestones: [], focus: [], bookmarks: [], recents: [],
  sessions: [], notes: [], prefs: DEFAULT_PREFS, profile: null,
};

type Toast = { id: number; msg: string; kind: "ok" | "error" };
export interface Actions {
  reload(): Promise<void>; toast(msg: string, kind?: "ok" | "error"): void;
  toggleItem(id: string, done: boolean): Promise<void>;
  setItemNote(id: string, note: string): Promise<void>;
  setItemDifficulty(id: string, d: ItemProgress["difficulty"]): Promise<void>;
  addCustomItem(topicId: string, title: string): Promise<void>;
  renameCustomItem(id: string, title: string): Promise<void>;
  deleteCustomItem(id: string): Promise<void>;
  reorder(orderedIds: string[]): Promise<void>;
  setStarted(topicId: string, v: boolean): Promise<void>;
  setNeedsRevision(topicId: string, v: boolean): Promise<void>;
  completeTopic(topicId: string): Promise<void>;
  resetTopicProgress(topicId: string): Promise<void>;
  setBridge(topicId: string, patch: Partial<Pick<TopicProgress, "bridge_flag" | "self_rating">>): Promise<void>;
  touch(kind: "topic" | "project" | "note", id: string): void;
  toggleProjectItem(id: string, done: boolean): Promise<void>;
  addProjectItem(projectId: string, title: string): Promise<void>;
  deleteProjectItem(id: string): Promise<void>;
  verifyCriterion(id: string, verified: boolean, comment?: string | null): Promise<void>;
  setProjectStarted(projectId: string, v: boolean): Promise<void>;
  setRepo(projectId: string, url: string | null): Promise<void>;
  addEvidence(e: { project_id: string; criterion_id: string | null; type: EvidenceType; title: string; url?: string | null; storage_path?: string | null }): Promise<void>;
  deleteEvidence(id: string): Promise<void>;
  setMilestone(type: "topic" | "project", id: string, date: string | null): Promise<void>;
  toggleFocus(type: FocusItem["target_type"], id: string): Promise<void>;
  toggleBookmark(type: Bookmark["target_type"], id: string): Promise<void>;
  savePrefs(p: Partial<Prefs>): Promise<void>;
  saveProfile(name: string): Promise<void>;
  startSession(t: Session["target_type"], id: string | null): Promise<void>;
  pauseSession(): Promise<void>; resumeSession(): Promise<void>;
  finishSession(summary: string): Promise<void>; deleteSession(id: string): Promise<void>;
  patchNoteMeta(n: NoteMeta): void; removeNoteMeta(ids: string[]): void;
}
interface Ctx extends State { status: "loading" | "ready" | "error"; error: string | null; userId: string; email: string; a: Actions; activeSession: Session | undefined }
const C = createContext<Ctx | null>(null);
export const useData = () => { const c = useContext(C); if (!c) throw new Error("DataProvider missing"); return c; };

const fail = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };
const nowIso = () => new Date().toISOString();

export function DataProvider({ userId, email, children }: { userId: string; email: string; children: ReactNode }) {
  const [state, setState] = useState<State>(EMPTY);
  const [status, setStatus] = useState<Ctx["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const S = useRef(state); S.current = state;
  const sb = supabase();

  const load = useCallback(async () => {
    try {
      await Promise.all([
        sb.from("profiles").upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true }),
        sb.from("user_preferences").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true }),
      ]);
      const q = await Promise.all([
        sb.from("curriculum_topics").select("*").order("sort_order"),
        sb.from("curriculum_concepts").select("*").order("sort_order"),
        sb.from("learning_checklist_items").select("*").order("sort_order"),
        sb.from("topic_progress").select("*"),
        sb.from("checklist_progress").select("*"),
        sb.from("projects").select("*").order("sort_order"),
        sb.from("project_checklist_items").select("*").order("sort_order"),
        sb.from("project_acceptance_criteria").select("*").order("sort_order"),
        sb.from("project_progress").select("*"),
        sb.from("project_item_progress").select("*"),
        sb.from("project_criteria_progress").select("*"),
        sb.from("project_evidence").select("*").order("created_at", { ascending: false }),
        sb.from("learning_milestones").select("*"),
        sb.from("focus_items").select("*"),
        sb.from("bookmarks").select("*"),
        sb.from("recent_pages").select("*").order("accessed_at", { ascending: false }).limit(30),
        sb.from("study_sessions").select("*").order("started_at", { ascending: false }).limit(3000),
        sb.from("notes").select("id,parent_id,kind,title,is_folder,pinned,archived,created_at,updated_at"),
        sb.from("note_tags").select("note_id,tag"),
        sb.from("note_relations").select("note_id,target_type,target_id"),
        sb.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
        sb.from("profiles").select("*").eq("id", userId).maybeSingle(),
      ]);
      q.forEach(fail);
      const d = q.map((r) => r.data) as any[];
      if (!d[0]?.length) throw new Error("The curriculum has not been seeded. Run supabase/seed.sql (see README).");
      const by = <T, K extends string>(rows: T[], k: (r: T) => K) => Object.fromEntries(rows.map((r) => [k(r), r])) as Record<K, T>;
      const tags: Record<string, string[]> = {}, links: Record<string, NoteMeta["links"]> = {};
      d[18].forEach((t: any) => (tags[t.note_id] ??= []).push(t.tag));
      d[19].forEach((r: any) => (links[r.note_id] ??= []).push({ type: r.target_type, id: r.target_id }));
      setState({
        topics: d[0], concepts: d[1], items: d[2], topicProgress: by(d[3], (r: any) => r.topic_id), checklist: by(d[4], (r: any) => r.item_id),
        projects: d[5], projectItems: d[6], criteria: d[7], projectProgress: by(d[8], (r: any) => r.project_id),
        projectItemProgress: Object.fromEntries(d[9].map((r: any) => [r.item_id, r.done])),
        criteriaProgress: by(d[10], (r: any) => r.criterion_id), evidence: d[11], milestones: d[12], focus: d[13], bookmarks: d[14],
        recents: d[15].map((r: any) => ({ kind: r.kind, ref_id: r.ref_id, accessed_at: r.accessed_at })), sessions: d[16],
        notes: d[17].map((n: any) => ({ ...n, tags: tags[n.id] ?? [], links: links[n.id] ?? [] })),
        prefs: { ...DEFAULT_PREFS, ...(d[20] ?? {}) }, profile: d[21],
      });
      setStatus("ready"); setError(null);
    } catch (e: any) { setError(e.message ?? String(e)); setStatus("error"); }
  }, [sb, userId]);
  useEffect(() => { load(); }, [load]);

  const toast = useCallback((msg: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 2200);
  }, []);

  const a: Actions = useMemo(() => {
    const set = (f: (s: State) => Partial<State>) => setState((s) => ({ ...s, ...f(s) }));
    /** Optimistic write: apply locally first, persist, and resync from the server on failure. */
    const write = async (optimistic: (s: State) => Partial<State>, persist: () => PromiseLike<{ error: { message: string } | null }>[] | PromiseLike<{ error: { message: string } | null }>, after?: () => Promise<void>) => {
      set(optimistic);
      try {
        const p = persist(); const rs = await Promise.all(Array.isArray(p) ? p : [p]); rs.forEach(fail);
        if (after) await after();
      } catch (e: any) { toast(e.message ?? "Save failed", "error"); await load(); }
    };
    const refreshTopic = async (topicId: string) => {
      const [tp] = await Promise.all([sb.from("topic_progress").select("*").eq("topic_id", topicId).maybeSingle()]);
      if (tp.data) set((s) => ({ topicProgress: { ...s.topicProgress, [topicId]: tp.data as TopicProgress } }));
    };
    const refreshProject = async (projectId: string) => {
      const r = await sb.from("project_progress").select("*").eq("project_id", projectId).maybeSingle();
      if (r.data) set((s) => ({ projectProgress: { ...s.projectProgress, [projectId]: r.data as ProjectProgress } }));
    };
    const tpUpsert = (topicId: string, patch: Record<string, unknown>) =>
      sb.from("topic_progress").upsert({ user_id: userId, topic_id: topicId, ...patch, updated_at: nowIso() }, { onConflict: "user_id,topic_id" });
    const blankTp = (topicId: string): TopicProgress => ({ topic_id: topicId, started: false, needs_revision: false, bridge_flag: "unassessed", self_rating: null, last_accessed_at: null, completed_at: null });
    const touched = new Map<string, number>();

    return {
      reload: load, toast,
      async toggleItem(id, done) {
        const item = S.current.items.find((i) => i.id === id)!; const at = done ? nowIso() : null;
        await write((s) => ({ checklist: { ...s.checklist, [id]: { ...(s.checklist[id] ?? { item_id: id, note: null, difficulty: null, position: null }), done, completed_at: at } } }),
          () => sb.from("checklist_progress").upsert({ user_id: userId, item_id: id, done, completed_at: at, updated_at: nowIso() }, { onConflict: "user_id,item_id" }),
          () => refreshTopic(item.topic_id));
      },
      async setItemNote(id, note) {
        await write((s) => ({ checklist: { ...s.checklist, [id]: { ...(s.checklist[id] ?? { item_id: id, done: false, completed_at: null, difficulty: null, position: null }), note } } }),
          () => sb.from("checklist_progress").upsert({ user_id: userId, item_id: id, note, updated_at: nowIso() }, { onConflict: "user_id,item_id" }));
      },
      async setItemDifficulty(id, difficulty) {
        await write((s) => ({ checklist: { ...s.checklist, [id]: { ...(s.checklist[id] ?? { item_id: id, done: false, completed_at: null, note: null, position: null }), difficulty } } }),
          () => sb.from("checklist_progress").upsert({ user_id: userId, item_id: id, difficulty, updated_at: nowIso() }, { onConflict: "user_id,item_id" }));
      },
      async addCustomItem(topicId, title) {
        const mine = S.current.items.filter((i) => i.topic_id === topicId && i.user_id);
        const row = { id: crypto.randomUUID(), topic_id: topicId, concept_id: null, user_id: userId, sort_order: mine.length + 1, title, detail: null, is_required: false };
        await write((s) => ({ items: [...s.items, row] }), () => sb.from("learning_checklist_items").insert(row));
      },
      async renameCustomItem(id, title) { await write((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, title } : i)) }), () => sb.from("learning_checklist_items").update({ title }).eq("id", id)); },
      async deleteCustomItem(id) {
        const item = S.current.items.find((i) => i.id === id);
        await write((s) => ({ items: s.items.filter((i) => i.id !== id) }), () => sb.from("learning_checklist_items").delete().eq("id", id), item ? () => refreshTopic(item.topic_id) : undefined);
      },
      async reorder(ids) {
        await write((s) => { const c = { ...s.checklist }; ids.forEach((id, n) => (c[id] = { ...(c[id] ?? { item_id: id, done: false, completed_at: null, note: null, difficulty: null }), position: n + 1 })); return { checklist: c }; },
          () => sb.from("checklist_progress").upsert(ids.map((item_id, n) => ({ user_id: userId, item_id, position: n + 1 })), { onConflict: "user_id,item_id" }));
      },
      async setStarted(topicId, v) {
        await write((s) => ({ topicProgress: { ...s.topicProgress, [topicId]: { ...(s.topicProgress[topicId] ?? blankTp(topicId)), started: v } } }), () => tpUpsert(topicId, { started: v }));
      },
      async setNeedsRevision(topicId, v) {
        await write((s) => ({ topicProgress: { ...s.topicProgress, [topicId]: { ...(s.topicProgress[topicId] ?? blankTp(topicId)), needs_revision: v } } }), () => tpUpsert(topicId, { needs_revision: v }));
      },
      async completeTopic(topicId) {
        const rem = S.current.items.filter((i) => i.topic_id === topicId && i.is_required && !S.current.checklist[i.id]?.done);
        if (!rem.length) return; const at = nowIso();
        await write((s) => { const c = { ...s.checklist }; rem.forEach((i) => (c[i.id] = { ...(c[i.id] ?? { item_id: i.id, note: null, difficulty: null, position: null }), done: true, completed_at: at })); return { checklist: c }; },
          () => sb.from("checklist_progress").upsert(rem.map((i) => ({ user_id: userId, item_id: i.id, done: true, completed_at: at, updated_at: at })), { onConflict: "user_id,item_id" }),
          () => refreshTopic(topicId));
      },
      async resetTopicProgress(topicId) {
        const ids = S.current.items.filter((i) => i.topic_id === topicId && S.current.checklist[i.id]?.done).map((i) => i.id);
        await write((s) => { const c = { ...s.checklist }; ids.forEach((id) => (c[id] = { ...c[id], done: false, completed_at: null })); return { checklist: c, topicProgress: { ...s.topicProgress, [topicId]: { ...(s.topicProgress[topicId] ?? blankTp(topicId)), started: false, needs_revision: false } } }; },
          () => [ids.length ? sb.from("checklist_progress").update({ done: false, completed_at: null }).eq("user_id", userId).in("item_id", ids) : Promise.resolve({ error: null }), tpUpsert(topicId, { started: false, needs_revision: false })] as any,
          () => refreshTopic(topicId));
      },
      async setBridge(topicId, patch) {
        await write((s) => ({ topicProgress: { ...s.topicProgress, [topicId]: { ...(s.topicProgress[topicId] ?? blankTp(topicId)), ...patch } } }), () => tpUpsert(topicId, patch));
      },
      touch(kind, id) {
        const key = `${kind}:${id}`; const last = touched.get(key) ?? 0; if (Date.now() - last < 30_000) return; touched.set(key, Date.now());
        const at = nowIso();
        set((s) => ({ recents: [{ kind, ref_id: id, accessed_at: at }, ...s.recents.filter((r) => !(r.kind === kind && r.ref_id === id))].slice(0, 30) }));
        sb.from("recent_pages").upsert({ user_id: userId, kind, ref_id: id, accessed_at: at }, { onConflict: "user_id,kind,ref_id" }).then(() => {});
        if (kind === "topic") { set((s) => ({ topicProgress: { ...s.topicProgress, [id]: { ...(s.topicProgress[id] ?? blankTp(id)), last_accessed_at: at } } })); tpUpsert(id, { last_accessed_at: at }).then(() => {}); }
        if (kind === "project") { set((s) => ({ projectProgress: { ...s.projectProgress, [id]: { ...(s.projectProgress[id] ?? { project_id: id, started: false, repo_url: null, last_accessed_at: null, completed_at: null }), last_accessed_at: at } } })); sb.from("project_progress").upsert({ user_id: userId, project_id: id, last_accessed_at: at, updated_at: at }, { onConflict: "user_id,project_id" }).then(() => {}); }
      },
      async toggleProjectItem(id, done) {
        await write((s) => ({ projectItemProgress: { ...s.projectItemProgress, [id]: done } }), () => sb.from("project_item_progress").upsert({ user_id: userId, item_id: id, done, completed_at: done ? nowIso() : null }, { onConflict: "user_id,item_id" }));
      },
      async addProjectItem(projectId, title) {
        const n = S.current.projectItems.filter((i) => i.project_id === projectId).length + 1;
        const row = { id: crypto.randomUUID(), project_id: projectId, user_id: userId, sort_order: n, title };
        await write((s) => ({ projectItems: [...s.projectItems, row] }), () => sb.from("project_checklist_items").insert(row));
      },
      async deleteProjectItem(id) { await write((s) => ({ projectItems: s.projectItems.filter((i) => i.id !== id) }), () => sb.from("project_checklist_items").delete().eq("id", id)); },
      async verifyCriterion(id, verified, comment) {
        const crit = S.current.criteria.find((c) => c.id === id)!; const at = verified ? nowIso() : null;
        const prev = S.current.criteriaProgress[id];
        const row = { criterion_id: id, verified, verified_at: at, comment: comment === undefined ? prev?.comment ?? null : comment };
        await write((s) => ({ criteriaProgress: { ...s.criteriaProgress, [id]: row } }),
          () => sb.from("project_criteria_progress").upsert({ user_id: userId, ...row }, { onConflict: "user_id,criterion_id" }), () => refreshProject(crit.project_id));
      },
      async setProjectStarted(projectId, v) {
        await write((s) => ({ projectProgress: { ...s.projectProgress, [projectId]: { ...(s.projectProgress[projectId] ?? { project_id: projectId, repo_url: null, last_accessed_at: null, completed_at: null }), started: v } } }),
          () => sb.from("project_progress").upsert({ user_id: userId, project_id: projectId, started: v, updated_at: nowIso() }, { onConflict: "user_id,project_id" }));
      },
      async setRepo(projectId, url) {
        await write((s) => ({ projectProgress: { ...s.projectProgress, [projectId]: { ...(s.projectProgress[projectId] ?? { project_id: projectId, started: false, last_accessed_at: null, completed_at: null }), repo_url: url } } }),
          () => sb.from("project_progress").upsert({ user_id: userId, project_id: projectId, repo_url: url, updated_at: nowIso() }, { onConflict: "user_id,project_id" }));
      },
      async addEvidence(e) {
        const row: Evidence = { id: crypto.randomUUID(), created_at: nowIso(), url: e.url ?? null, storage_path: e.storage_path ?? null, project_id: e.project_id, criterion_id: e.criterion_id, type: e.type, title: e.title };
        await write((s) => ({ evidence: [row, ...s.evidence] }), () => sb.from("project_evidence").insert({ ...row, user_id: userId }));
      },
      async deleteEvidence(id) {
        const ev = S.current.evidence.find((e) => e.id === id);
        await write((s) => ({ evidence: s.evidence.filter((e) => e.id !== id) }), () => sb.from("project_evidence").delete().eq("id", id));
        if (ev?.storage_path) await sb.storage.from("learnora-files").remove([ev.storage_path]);
      },
      async setMilestone(type, id, date) {
        const ex = S.current.milestones.find((m) => m.target_type === type && m.target_id === id);
        if (!date) { if (ex) await write((s) => ({ milestones: s.milestones.filter((m) => m.id !== ex.id) }), () => sb.from("learning_milestones").delete().eq("id", ex.id)); return; }
        const row: Milestone = { id: ex?.id ?? crypto.randomUUID(), target_type: type, target_id: id, target_date: date, note: ex?.note ?? null };
        await write((s) => ({ milestones: [...s.milestones.filter((m) => m.id !== row.id), row] }), () => sb.from("learning_milestones").upsert({ ...row, user_id: userId }, { onConflict: "user_id,target_type,target_id" }));
      },
      async toggleFocus(type, id) {
        const today = todayStr(); const ex = S.current.focus.find((f) => f.focus_date === today && f.target_type === type && f.target_id === id);
        if (ex) await write((s) => ({ focus: s.focus.filter((f) => f.id !== ex.id) }), () => sb.from("focus_items").delete().eq("id", ex.id));
        else { const row: FocusItem = { id: crypto.randomUUID(), focus_date: today, target_type: type, target_id: id }; await write((s) => ({ focus: [...s.focus, row] }), () => sb.from("focus_items").insert({ ...row, user_id: userId })); }
      },
      async toggleBookmark(type, id) {
        const ex = S.current.bookmarks.find((b) => b.target_type === type && b.target_id === id);
        if (ex) await write((s) => ({ bookmarks: s.bookmarks.filter((b) => b.id !== ex.id) }), () => sb.from("bookmarks").delete().eq("id", ex.id));
        else { const row: Bookmark = { id: crypto.randomUUID(), target_type: type, target_id: id }; await write((s) => ({ bookmarks: [...s.bookmarks, row] }), () => sb.from("bookmarks").insert({ ...row, user_id: userId })); }
      },
      async savePrefs(p) { await write((s) => ({ prefs: { ...s.prefs, ...p } }), () => sb.from("user_preferences").upsert({ user_id: userId, ...p, updated_at: nowIso() }, { onConflict: "user_id" })); },
      async saveProfile(name) { await write((s) => ({ profile: { id: userId, display_name: name } }), () => sb.from("profiles").upsert({ id: userId, display_name: name, updated_at: nowIso() }, { onConflict: "id" })); },
      async startSession(t, id) {
        if (S.current.sessions.some((x) => x.status !== "finished")) { toast("Finish the current session first", "error"); return; }
        const at = nowIso(); const row: Session = { id: crypto.randomUUID(), target_type: t, target_id: id, status: "running", started_at: at, last_resumed_at: at, ended_at: null, accumulated_seconds: 0, summary: null };
        await write((s) => ({ sessions: [row, ...s.sessions] }), () => sb.from("study_sessions").insert({ ...row, user_id: userId }));
      },
      async pauseSession() {
        const x = S.current.sessions.find((s) => s.status === "running"); if (!x?.last_resumed_at) return;
        const acc = x.accumulated_seconds + Math.max(0, Math.round((Date.now() - new Date(x.last_resumed_at).getTime()) / 1000));
        const p = { status: "paused" as const, accumulated_seconds: acc, last_resumed_at: null };
        await write((s) => ({ sessions: s.sessions.map((q) => (q.id === x.id ? { ...q, ...p } : q)) }), () => sb.from("study_sessions").update(p).eq("id", x.id));
      },
      async resumeSession() {
        const x = S.current.sessions.find((s) => s.status === "paused"); if (!x) return; const p = { status: "running" as const, last_resumed_at: nowIso() };
        await write((s) => ({ sessions: s.sessions.map((q) => (q.id === x.id ? { ...q, ...p } : q)) }), () => sb.from("study_sessions").update(p).eq("id", x.id));
      },
      async finishSession(summary) {
        const x = S.current.sessions.find((s) => s.status !== "finished"); if (!x) return;
        const acc = x.accumulated_seconds + (x.status === "running" && x.last_resumed_at ? Math.max(0, Math.round((Date.now() - new Date(x.last_resumed_at).getTime()) / 1000)) : 0);
        const p = { status: "finished" as const, accumulated_seconds: acc, last_resumed_at: null, ended_at: nowIso(), summary: summary.trim() || null };
        await write((s) => ({ sessions: s.sessions.map((q) => (q.id === x.id ? { ...q, ...p } : q)) }), () => sb.from("study_sessions").update(p).eq("id", x.id));
      },
      async deleteSession(id) { await write((s) => ({ sessions: s.sessions.filter((x) => x.id !== id) }), () => sb.from("study_sessions").delete().eq("id", id)); },
      patchNoteMeta(n) { set((s) => ({ notes: s.notes.some((x) => x.id === n.id) ? s.notes.map((x) => (x.id === n.id ? n : x)) : [n, ...s.notes] })); },
      removeNoteMeta(ids) { set((s) => ({ notes: s.notes.filter((n) => !ids.includes(n.id)) })); },
    };
  }, [sb, userId, load, toast]);

  const value = useMemo<Ctx>(() => ({ ...state, status, error, userId, email, a, activeSession: state.sessions.find((s) => s.status !== "finished") }), [state, status, error, userId, email, a]);
  return (
    <C.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto animate-fade rounded border px-3 py-2 text-sm shadow-sm ${t.kind === "error" ? "border-danger/40 bg-surface text-danger" : "border-border bg-surface"}`}>{t.msg}</div>
        ))}
      </div>
    </C.Provider>
  );
}

export { orderItems };
