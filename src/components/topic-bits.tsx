"use client";
import { CheckCheck, ChevronDown, Flag, PlayCircle, RotateCcw, Pin, PinOff, Bookmark, BookmarkCheck } from "lucide-react";
import { useData } from "./data-provider";
import { ActionMenu, StatusBadge, ConfirmButton } from "./ui";
import { topicStats } from "@/lib/progress";
import { todayStr } from "@/lib/utils";

/** Quick status updates. Status is derived from checklist progress (a topic is Completed only when every required item is done);
 *  these actions change the underlying records rather than overriding the rule. */
export function TopicStatusMenu({ topicId, compact }: { topicId: string; compact?: boolean }) {
  const d = useData(); const s = topicStats(d, topicId); const tp = d.topicProgress[topicId];
  return (
    <ActionMenu align="start" label="Change status"
      trigger={<button className="inline-flex items-center gap-1 rounded hover:bg-hover" aria-label={`Status: ${s.status}. Change status`} onClick={(e) => e.stopPropagation()}><StatusBadge status={s.status} />{!compact && <ChevronDown className="h-3 w-3 text-subtle" />}</button>}
      items={[
        { label: "Start / mark in progress", icon: <PlayCircle className="h-4 w-4" />, hidden: s.status !== "Not Started", onSelect: () => d.a.setStarted(topicId, true) },
        { label: "Needs revision", icon: <Flag className="h-4 w-4" />, hidden: !!tp?.needs_revision, onSelect: () => d.a.setNeedsRevision(topicId, true) },
        { label: "Revision done", icon: <CheckCheck className="h-4 w-4" />, hidden: !tp?.needs_revision, onSelect: () => d.a.setNeedsRevision(topicId, false) },
        { label: "Complete all required tasks", icon: <CheckCheck className="h-4 w-4" />, hidden: s.complete, onSelect: () => d.a.completeTopic(topicId) },
        "sep",
        { label: "Reset progress", icon: <RotateCcw className="h-4 w-4" />, danger: true, hidden: s.status === "Not Started", onSelect: () => { if (confirm("Reset this topic? All its checklist items will be unchecked.")) d.a.resetTopicProgress(topicId); } },
      ]} />
  );
}
void ConfirmButton;

export function FocusButton({ type, id, label }: { type: "topic" | "item" | "project"; id: string; label?: boolean }) {
  const d = useData(); const on = d.focus.some((f) => f.focus_date === todayStr() && f.target_type === type && f.target_id === id);
  return (
    <button className="btn btn-ghost h-7 gap-1.5 px-2 text-xs" onClick={(e) => { e.stopPropagation(); d.a.toggleFocus(type, id); }} aria-pressed={on} title={on ? "Remove from today’s focus" : "Pin to today’s focus"}>
      {on ? <PinOff className="h-3.5 w-3.5 text-accent" /> : <Pin className="h-3.5 w-3.5" />}{label && (on ? "In today’s focus" : "Focus today")}
    </button>
  );
}
export function BookmarkButton({ type, id, label }: { type: "topic" | "project" | "note" | "resource"; id: string; label?: boolean }) {
  const d = useData(); const on = d.bookmarks.some((b) => b.target_type === type && b.target_id === id);
  return (
    <button className="btn btn-ghost h-7 gap-1.5 px-2 text-xs" onClick={(e) => { e.stopPropagation(); d.a.toggleBookmark(type, id); }} aria-pressed={on} title={on ? "Remove bookmark" : "Bookmark"}>
      {on ? <BookmarkCheck className="h-3.5 w-3.5 text-accent" /> : <Bookmark className="h-3.5 w-3.5" />}{label && (on ? "Bookmarked" : "Bookmark")}
    </button>
  );
}
