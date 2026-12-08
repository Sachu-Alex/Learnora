"use client";
import { useRouter } from "next/navigation";
import { NotebookPen } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { useData } from "@/components/data-provider";
import { createNote } from "@/lib/notes";

export default function NotesHome() {
  const d = useData(); const router = useRouter();
  return (
    <EmptyState icon={<NotebookPen className="h-7 w-7" />} title="Your technical knowledge base" action={<button className="btn btn-primary" onClick={async () => { try { const n = await createNote(d.userId); d.a.patchNoteMeta(n); router.push(`/notes/${n.id}`); } catch (e: any) { d.a.toast(e.message, "error"); } }}>New note</button>}>
      Pick a note from the left, or start a new one. Notes support Markdown, code blocks, tables, checklists, callouts and images — and can link to topics and projects.
    </EmptyState>
  );
}
