export type TopicKind = "theory" | "bridge";
export interface Topic {
  id: string; kind: TopicKind; sort_order: number; title: string; description: string; tools: string;
  path: string | null; category: string; est_hours: number | null; difficulty: string | null;
  supplementary: Supp; suggested_related: string[];
}
export interface Supp {
  summary?: string; terms?: [string, string][]; mistakes?: string[]; takeaways?: string[];
  code?: { lang: string; title: string; body: string };
}
export interface Concept { id: string; topic_id: string; sort_order: number; text: string }
export interface Item {
  id: string; topic_id: string; concept_id: string | null; user_id: string | null; sort_order: number;
  title: string; detail: string | null; is_required: boolean;
}
export interface TopicProgress {
  topic_id: string; started: boolean; needs_revision: boolean; bridge_flag: "unassessed" | "recommended" | "not_required";
  self_rating: number | null; last_accessed_at: string | null; completed_at: string | null; updated_at?: string;
}
export interface ItemProgress {
  item_id: string; done: boolean; completed_at: string | null; note: string | null;
  difficulty: "easy" | "medium" | "hard" | null; position: number | null; updated_at?: string;
}
export interface Project {
  id: string; sort_order: number; title: string; build: string; evidence: string; stack: string[];
  suggested_related: string[]; depends_on: string | null; dependency_note: string | null;
}
export interface ProjectItem { id: string; project_id: string; user_id: string | null; sort_order: number; title: string }
export interface Criterion { id: string; project_id: string; sort_order: number; text: string; required: boolean }
export interface ProjectProgress {
  project_id: string; started: boolean; repo_url: string | null; last_accessed_at: string | null; completed_at: string | null; updated_at?: string;
}
export interface CriterionProgress { criterion_id: string; verified: boolean; verified_at: string | null; comment: string | null }
export type EvidenceType = "commit" | "pull_request" | "test_report" | "screenshot" | "api_docs" | "diagram" | "other";
export interface Evidence {
  id: string; project_id: string; criterion_id: string | null; type: EvidenceType; title: string;
  url: string | null; storage_path: string | null; created_at: string;
}
export interface NoteMeta {
  id: string; parent_id: string | null; kind: "note" | "topic" | "project"; title: string; is_folder: boolean;
  pinned: boolean; archived: boolean; created_at: string; updated_at: string; tags: string[];
  links: { type: "topic" | "project"; id: string }[];
}
export interface Note extends NoteMeta { content: string }
export type ResourceKind = "pdf" | "docx" | "image" | "markdown" | "text" | "youtube" | "github" | "link";
export interface Resource {
  id: string; user_id: string | null; title: string; kind: ResourceKind; url: string | null; storage_path: string | null;
  file_name: string | null; mime_type: string | null; size_bytes: number | null; category: string | null;
  description: string | null; tags: string[]; topic_ids: string[]; project_ids: string[]; item_ids: string[];
  is_reference: boolean; source_label: string | null; created_at: string;
}
export interface Session {
  id: string; target_type: "general" | "topic" | "project"; target_id: string | null;
  status: "running" | "paused" | "finished"; started_at: string; last_resumed_at: string | null;
  ended_at: string | null; accumulated_seconds: number; summary: string | null;
}
export interface Milestone { id: string; target_type: "topic" | "project"; target_id: string; target_date: string | null; note: string | null }
export interface Bookmark { id: string; target_type: "topic" | "project" | "note" | "resource"; target_id: string }
export interface FocusItem { id: string; focus_date: string; target_type: "topic" | "item" | "project"; target_id: string }
export interface Recent { kind: "topic" | "project" | "note"; ref_id: string; accessed_at: string }
export interface Prefs {
  theme: "light" | "dark" | "system"; daily_target_minutes: number; weekly_target_minutes: number;
  preferred_session_minutes: number; sidebar_collapsed: boolean;
}
export interface Profile { id: string; display_name: string | null }
export type Status = "Not Started" | "In Progress" | "Completed" | "Needs Revision";
