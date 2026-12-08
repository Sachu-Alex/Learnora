"use client";
import Link from "next/link";
import { Bookmark, BookmarkX, ExternalLink, FileText, FolderKanban, Library, NotebookPen } from "lucide-react";
import { useData } from "@/components/data-provider";
import { EmptyState, Page, PageHeader } from "@/components/ui";

export default function Bookmarks() {
  const d = useData();
  const rows = d.bookmarks.map((b) => {
    if (b.target_type === "topic") { const t = d.topics.find((x) => x.id === b.target_id); return t && { b, kind: "Topic", href: `/topics/${t.id}`, label: `${t.id} · ${t.title}`, icon: <FileText className="h-4 w-4" /> }; }
    if (b.target_type === "project") { const p = d.projects.find((x) => x.id === b.target_id); return p && { b, kind: "Project", href: `/projects/${p.id}`, label: `${p.id} · ${p.title}`, icon: <FolderKanban className="h-4 w-4" /> }; }
    if (b.target_type === "note") { const n = d.notes.find((x) => x.id === b.target_id); return n && { b, kind: "Note", href: `/notes/${n.id}`, label: n.title || "Untitled", icon: <NotebookPen className="h-4 w-4" /> }; }
    return { b, kind: "Resource", href: `/resources?open=${b.target_id}`, label: "Resource", icon: <Library className="h-4 w-4" /> };
  }).filter(Boolean) as { b: (typeof d.bookmarks)[number]; kind: string; href: string; label: string; icon: React.ReactNode }[];
  return (
    <Page>
      <PageHeader eyebrow="Knowledge" title="Bookmarks" description="Pages you want within reach. They also appear under Pinned in the sidebar." />
      {rows.length === 0 ? <EmptyState icon={<Bookmark className="h-6 w-6" />} title="No bookmarks yet">Use the bookmark button on any topic, project, note or resource.</EmptyState> : (
        <ul className="divide-y divide-border/70 border-y border-border/70">{rows.map(({ b, kind, href, label, icon }) => (
          <li key={b.id} className="group row-hover flex items-center gap-3 px-2 py-2.5"><span className="text-subtle">{icon}</span><Link href={href} className="min-w-0 flex-1 truncate font-medium hover:underline">{label}</Link><span className="text-xs text-subtle">{kind}</span>
            <button className="btn btn-ghost h-7 w-7 p-0" aria-label={`Remove bookmark ${label}`} onClick={() => d.a.toggleBookmark(b.target_type, b.target_id)}><BookmarkX className="h-4 w-4" /></button></li>))}</ul>
      )}
    </Page>
  );
}
void ExternalLink;
