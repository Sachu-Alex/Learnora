"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Download, ExternalLink, File as FileIcon, FileText, Github, Image as ImageIcon, Library, Link as LinkIcon, Pencil, Plus, Search, Trash2, Upload, Youtube } from "lucide-react";
import { useData } from "@/components/data-provider";
import { EmptyState, ErrorState, Modal, Page, PageHeader, Skeleton } from "@/components/ui";
import { BookmarkButton } from "@/components/topic-bits";
import { Markdown } from "@/components/markdown";
import { fmtBytes, kindFromFile, kindFromUrl, removeFile, signedUrl, uploadFile, youtubeId } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import { cn, fmtDate, isUrl } from "@/lib/utils";
import type { Resource, ResourceKind } from "@/lib/types";

const ICON: Record<ResourceKind, React.ReactNode> = { pdf: <FileText className="h-4 w-4" />, docx: <FileText className="h-4 w-4" />, image: <ImageIcon className="h-4 w-4" />, markdown: <FileText className="h-4 w-4" />, text: <FileText className="h-4 w-4" />, youtube: <Youtube className="h-4 w-4" />, github: <Github className="h-4 w-4" />, link: <LinkIcon className="h-4 w-4" /> };
const CATS = ["Reference documentation", "Course", "Article", "Video", "Cheat sheet", "Project artifact", "Personal"];

export default function ResourcesPage() { return <Suspense><Resources /></Suspense>; }

function Resources() {
  const d = useData(); const sp = useSearchParams(); const router = useRouter();
  const [rows, setRows] = useState<Resource[] | null>(null); const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState(""); const [cat, setCat] = useState(""); const [kind, setKind] = useState(""); const [tag, setTag] = useState(""); const [link, setLink] = useState("");
  const [adding, setAdding] = useState(false); const [edit, setEdit] = useState<Resource | null>(null); const [view, setView] = useState<Resource | null>(null);
  const load = useCallback(async () => { const r = await supabase().from("learning_resources").select("*").order("created_at", { ascending: false }); if (r.error) setErr(r.error.message); else { setRows(r.data as Resource[]); setErr(null); } }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const o = sp.get("open"); if (o && rows) { const r = rows.find((x) => x.id === o); if (r) setView(r); } }, [sp, rows]);

  const cats = useMemo(() => Array.from(new Set((rows ?? []).map((r) => r.category).filter(Boolean))) as string[], [rows]);
  const tags = useMemo(() => Array.from(new Set((rows ?? []).flatMap((r) => r.tags))).sort(), [rows]);
  const shown = useMemo(() => (rows ?? []).filter((r) => {
    const s = q.trim().toLowerCase();
    return (!s || (r.title + " " + (r.description ?? "") + " " + (r.file_name ?? "") + " " + (r.url ?? "") + r.tags.join(" ")).toLowerCase().includes(s)) && (!cat || r.category === cat) && (!kind || r.kind === kind) && (!tag || r.tags.includes(tag)) && (!link || r.topic_ids.includes(link) || r.project_ids.includes(link));
  }), [rows, q, cat, kind, tag, link]);
  const remove = async (r: Resource) => {
    if (!confirm(`Delete “${r.title}”${r.storage_path ? " and its uploaded file" : ""}?`)) return;
    const x = await supabase().from("learning_resources").delete().eq("id", r.id); if (x.error) return d.a.toast(x.error.message, "error");
    if (r.storage_path) await removeFile(r.storage_path); setRows((p) => p?.filter((y) => y.id !== r.id) ?? p); setView(null); d.a.toast("Deleted");
  };
  if (err) return <ErrorState message={err} onRetry={load} />;

  return (
    <Page wide>
      <PageHeader eyebrow="Knowledge" title="Resources" description="Documents, files and links in one library. Uploads are private to you and stored exactly as you added them."
        actions={<button className="btn btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add resource</button>} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-sm"><Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-subtle" /><input className="input pl-8" placeholder="Search title, file, tag, link…" aria-label="Search resources" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input !w-auto" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input !w-auto" aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">All types</option>{Object.keys(ICON).map((k) => <option key={k} value={k}>{k}</option>)}</select>
        {tags.length > 0 && <select className="input !w-auto" aria-label="Tag" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">All tags</option>{tags.map((t) => <option key={t}>{t}</option>)}</select>}
        <select className="input !w-auto" aria-label="Linked to" value={link} onChange={(e) => setLink(e.target.value)}><option value="">Linked to anything</option>{d.topics.map((t) => <option key={t.id} value={t.id}>{t.id} · {t.title}</option>)}{d.projects.map((p) => <option key={p.id} value={p.id}>{p.id} · {p.title}</option>)}</select>
      </div>
      {rows === null ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div> : shown.length === 0 ? (
        <EmptyState icon={<Library className="h-7 w-7" />} title={rows.length ? "No resources match" : "Your library is empty"} action={<button className="btn btn-primary" onClick={() => setAdding(true)}>Add resource</button>}>Upload PDFs, DOCX, images, Markdown or text files, or save a YouTube, GitHub or documentation link.</EmptyState>
      ) : (
        <ul className="divide-y divide-border/70 border-y border-border/70">
          {shown.map((r) => (
            <li key={r.id} className="group row-hover flex items-center gap-3 px-2 py-2.5">
              <span className="text-subtle">{ICON[r.kind]}</span>
              <button className="min-w-0 flex-1 text-left" onClick={() => setView(r)}>
                <span className="block truncate text-[14.5px] font-medium hover:underline">{r.title}</span>
                <span className="block truncate text-xs text-subtle">{r.is_reference ? `Reference · ${r.source_label}` : r.category ?? r.kind}{r.file_name ? ` · ${r.file_name}` : ""}{r.size_bytes ? ` · ${fmtBytes(r.size_bytes)}` : ""}{r.tags.length ? ` · ${r.tags.map((t) => "#" + t).join(" ")}` : ""}</span>
              </button>
              <span className="hidden gap-1 md:flex">{[...r.topic_ids, ...r.project_ids].slice(0, 4).map((x) => <button key={x} className="chip hover:text-fg" onClick={() => setLink(x)}>{x}</button>)}</span>
              <span className="hidden w-24 text-right text-xs text-subtle sm:block">{fmtDate(r.created_at, "MMM d, yyyy")}</span>
              <span className="flex"><BookmarkButton type="resource" id={r.id} />
                {!r.is_reference && <><button className="btn btn-ghost h-7 w-7 p-0" aria-label={`Edit ${r.title}`} onClick={() => setEdit(r)}><Pencil className="h-3.5 w-3.5" /></button><button className="btn btn-ghost btn-danger h-7 w-7 p-0" aria-label={`Delete ${r.title}`} onClick={() => remove(r)}><Trash2 className="h-3.5 w-3.5" /></button></>}</span>
            </li>
          ))}
        </ul>
      )}
      <AddDialog open={adding} onClose={() => setAdding(false)} cats={cats} onAdded={(r) => setRows((p) => [...r, ...(p ?? [])])} />
      <EditDialog r={edit} onClose={() => setEdit(null)} cats={cats} onSaved={(r) => setRows((p) => p?.map((x) => (x.id === r.id ? r : x)) ?? p)} />
      <Modal open={!!view} onOpenChange={(o) => { if (!o) { setView(null); if (sp.get("open")) router.replace("/resources"); } }} title={view?.title ?? ""} description={view ? `${view.kind}${view.file_name ? " · " + view.file_name : ""}` : undefined} wide>{view && <Preview r={view} onDelete={() => remove(view)} />}</Modal>
    </Page>
  );
}

function Preview({ r, onDelete }: { r: Resource; onDelete: () => void }) {
  const [url, setUrl] = useState<string | null>(null); const [text, setText] = useState<string | null>(null); const [err, setErr] = useState("");
  useEffect(() => {
    let live = true; setUrl(null); setText(null); setErr("");
    (async () => {
      try {
        if (!r.storage_path) return; const u = await signedUrl(r.storage_path); if (!live) return; setUrl(u);
        if (r.kind === "markdown" || r.kind === "text") { const res = await fetch(u); if (!res.ok) throw new Error("Could not load file"); const t = await res.text(); if (live) setText(t.length > 200_000 ? t.slice(0, 200_000) + "\n\n… (truncated)" : t); }
      } catch (e: any) { if (live) setErr(e.message); }
    })(); return () => { live = false; };
  }, [r]);
  const yt = r.kind === "youtube" && r.url ? youtubeId(r.url) : null;
  return (
    <div className="space-y-3">
      {r.description && <p className="text-sm text-subtle">{r.description}</p>}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      {yt && <div className="aspect-video overflow-hidden rounded-md border border-border"><iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}`} title={r.title} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>}
      {r.storage_path && !url && !err && <Skeleton className="h-64" />}
      {url && r.kind === "image" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={url} alt={r.title} className="max-h-[60vh] w-full rounded-md border border-border object-contain" />}
      {url && r.kind === "pdf" && <iframe src={url} title={r.title} className="h-[60vh] w-full rounded-md border border-border" />}
      {text !== null && (r.kind === "markdown" ? <div className="max-h-[60vh] overflow-auto rounded-md border border-border p-4"><Markdown>{text}</Markdown></div> : <pre className="max-h-[60vh] overflow-auto rounded-md border border-border bg-muted p-3 text-xs">{text}</pre>)}
      {r.kind === "docx" && <p className="rounded-md border border-border bg-muted/50 p-3 text-sm text-subtle">Word documents can’t be previewed in the browser. Download the original to open it.</p>}
      {!yt && r.url && !r.storage_path && <a className="flex items-center gap-2 rounded-md border border-border p-3 text-sm text-blue hover:bg-hover" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" />{r.url}</a>}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {url && <a className="btn" href={url} download={r.file_name ?? undefined} target="_blank" rel="noopener noreferrer"><Download className="h-4 w-4" />Download original</a>}
        {r.url && <a className="btn" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" />Open link</a>}
        {!r.is_reference && <button className="btn btn-danger ml-auto" onClick={onDelete}><Trash2 className="h-4 w-4" />Delete</button>}
      </div>
    </div>
  );
}

function Meta({ cats, v, set }: { cats: string[]; v: { title: string; category: string; tags: string; description: string; topics: string[]; projects: string[] }; set: (p: any) => void }) {
  const d = useData(); const all = Array.from(new Set([...CATS, ...cats]));
  const toggle = (k: "topics" | "projects", id: string) => set({ [k]: v[k].includes(id) ? v[k].filter((x) => x !== id) : [...v[k], id] });
  return (
    <div className="space-y-3">
      <label className="block text-xs font-medium text-subtle">Title<input className="input mt-1" value={v.title} onChange={(e) => set({ title: e.target.value })} maxLength={160} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-subtle">Category<input className="input mt-1" list="res-cats" value={v.category} onChange={(e) => set({ category: e.target.value })} maxLength={60} /><datalist id="res-cats">{all.map((c) => <option key={c} value={c} />)}</datalist></label>
        <label className="block text-xs font-medium text-subtle">Tags (comma separated)<input className="input mt-1" value={v.tags} onChange={(e) => set({ tags: e.target.value })} placeholder="fastapi, auth" /></label>
      </div>
      <label className="block text-xs font-medium text-subtle">Description<textarea className="input mt-1 min-h-[56px]" value={v.description} onChange={(e) => set({ description: e.target.value })} maxLength={600} /></label>
      <details className="rounded border border-border p-2 text-sm"><summary className="cursor-pointer text-xs font-medium text-subtle">Link to topics & projects ({v.topics.length + v.projects.length})</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">{d.topics.map((t) => <button type="button" key={t.id} title={t.title} onClick={() => toggle("topics", t.id)} aria-pressed={v.topics.includes(t.id)} className={cn("chip", v.topics.includes(t.id) && "bg-accent/20 text-accent")}>{t.id}</button>)}{d.projects.map((p) => <button type="button" key={p.id} title={p.title} onClick={() => toggle("projects", p.id)} aria-pressed={v.projects.includes(p.id)} className={cn("chip", v.projects.includes(p.id) && "bg-accent/20 text-accent")}>{p.id}</button>)}</div></details>
    </div>
  );
}
const parseTags = (s: string) => Array.from(new Set(s.split(",").map((t) => t.trim().toLowerCase().replace(/^#/, "")).filter(Boolean))).slice(0, 12);

function AddDialog({ open, onClose, cats, onAdded }: { open: boolean; onClose: () => void; cats: string[]; onAdded: (r: Resource[]) => void }) {
  const d = useData(); const [mode, setMode] = useState<"file" | "url">("file"); const [files, setFiles] = useState<File[]>([]); const [url, setUrl] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [drag, setDrag] = useState(false);
  const [m, setM] = useState({ title: "", category: "", tags: "", description: "", topics: [] as string[], projects: [] as string[] }); const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setFiles([]); setUrl(""); setErr(""); setM({ title: "", category: "", tags: "", description: "", topics: [], projects: [] }); } }, [open]);
  const pick = (fl: FileList | File[]) => { const arr = Array.from(fl); const bad = arr.filter((f) => !kindFromFile(f.name, f.type)); if (bad.length) setErr(`Unsupported: ${bad.map((b) => b.name).join(", ")}. Allowed: PDF, DOCX, images, Markdown, text.`); else setErr(""); setFiles(arr.filter((f) => kindFromFile(f.name, f.type))); };
  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      const out: Resource[] = []; const base = { user_id: d.userId, category: m.category.trim() || null, description: m.description.trim() || null, tags: parseTags(m.tags), topic_ids: m.topics, project_ids: m.projects };
      if (mode === "url") {
        if (!isUrl(url)) throw new Error("Enter a full http(s) link."); const kind = kindFromUrl(url);
        const title = m.title.trim() || new URL(url).hostname.replace(/^www\./, "") + new URL(url).pathname.replace(/\/$/, "");
        const r = await supabase().from("learning_resources").insert({ ...base, title, kind, url }).select("*").single(); if (r.error) throw new Error(r.error.message); out.push(r.data as Resource);
      } else {
        if (!files.length) throw new Error("Choose at least one file.");
        for (const f of files) {
          const kind = kindFromFile(f.name, f.type)!; const path = await uploadFile(d.userId, f, "resources");
          const r = await supabase().from("learning_resources").insert({ ...base, title: files.length === 1 && m.title.trim() ? m.title.trim() : f.name.replace(/\.[^.]+$/, ""), kind, storage_path: path, file_name: f.name, mime_type: f.type || null, size_bytes: f.size }).select("*").single();
          if (r.error) { await removeFile(path); throw new Error(r.error.message); } out.push(r.data as Resource);
        }
      }
      onAdded(out); d.a.toast(`Added ${out.length} resource${out.length > 1 ? "s" : ""}`); onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title="Add resource" wide>
      <div className="mb-4 flex gap-1 text-sm">{(["file", "url"] as const).map((k) => <button key={k} onClick={() => setMode(k)} aria-pressed={mode === k} className={cn("rounded px-3 py-1", mode === k ? "bg-hover font-medium" : "text-subtle hover:text-fg")}>{k === "file" ? "Upload files" : "Save a link"}</button>)}</div>
      {mode === "file" ? (
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
          className={cn("mb-4 flex cursor-pointer flex-col items-center rounded-md border border-dashed border-border px-4 py-7 text-center text-sm", drag && "border-accent bg-accent/5")} onClick={() => inp.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && inp.current?.click()}>
          <Upload className="mb-2 h-5 w-5 text-subtle" />{files.length ? <span>{files.map((f) => `${f.name} (${fmtBytes(f.size)})`).join(", ")}</span> : <span>Drop files here or <span className="text-blue underline">browse</span><br /><span className="text-xs text-subtle">PDF, DOCX, images, Markdown, text · up to 50 MB each</span></span>}
          <input ref={inp} type="file" multiple hidden accept=".pdf,.docx,.png,.jpg,.jpeg,.gif,.webp,.svg,.md,.markdown,.txt,.log,.csv,.json,.yaml,.yml,image/*" onChange={(e) => e.target.files && pick(e.target.files)} />
        </div>
      ) : <label className="mb-4 block text-xs font-medium text-subtle">URL (YouTube, GitHub or any documentation page)<input className="input mt-1" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" autoFocus /></label>}
      <Meta cats={cats} v={m} set={(p) => setM((x) => ({ ...x, ...p }))} />
      {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
      <div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Add"}</button></div>
    </Modal>
  );
}

function EditDialog({ r, onClose, cats, onSaved }: { r: Resource | null; onClose: () => void; cats: string[]; onSaved: (r: Resource) => void }) {
  const d = useData(); const [m, setM] = useState({ title: "", category: "", tags: "", description: "", topics: [] as string[], projects: [] as string[] }); const [busy, setBusy] = useState(false);
  useEffect(() => { if (r) setM({ title: r.title, category: r.category ?? "", tags: r.tags.join(", "), description: r.description ?? "", topics: r.topic_ids, projects: r.project_ids }); }, [r]);
  const save = async () => {
    if (!r || !m.title.trim()) return; setBusy(true);
    const x = await supabase().from("learning_resources").update({ title: m.title.trim(), category: m.category.trim() || null, tags: parseTags(m.tags), description: m.description.trim() || null, topic_ids: m.topics, project_ids: m.projects }).eq("id", r.id).select("*").single();
    setBusy(false); if (x.error) return d.a.toast(x.error.message, "error"); onSaved(x.data as Resource); onClose();
  };
  return <Modal open={!!r} onOpenChange={(o) => !o && onClose()} title="Edit resource" wide><Meta cats={cats} v={m} set={(p) => setM((x) => ({ ...x, ...p }))} /><div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>Save</button></div></Modal>;
}
void FileIcon;
