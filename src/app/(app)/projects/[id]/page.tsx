"use client";
import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, CalendarDays, CheckCircle2, ExternalLink, FileText, GitBranch, Paperclip, Plus, Trash2, Upload } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Checkbox, Modal, Progress, Section, StatusBadge } from "@/components/ui";
import { BookmarkButton, FocusButton } from "@/components/topic-bits";
import { LinkedNote } from "@/components/linked-note";
import { projectStats } from "@/lib/progress";
import { signedUrl, uploadFile } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import { cn, fmtDate, isUrl } from "@/lib/utils";
import type { Criterion, Evidence, EvidenceType, Resource } from "@/lib/types";

const TYPES: [EvidenceType, string][] = [["commit", "GitHub commit"], ["pull_request", "Pull request"], ["test_report", "Test report"], ["screenshot", "Screenshot"], ["api_docs", "API documentation"], ["diagram", "Architecture diagram"], ["other", "Other"]];
const typeLabel = (t: EvidenceType) => TYPES.find((x) => x[0] === t)?.[1] ?? t;

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params); const d = useData(); const project = d.projects.find((p) => p.id === id);
  const touch = d.a.touch; const [res, setRes] = useState<Resource[]>([]);
  useEffect(() => { if (project) touch("project", id); }, [id, project, touch]);
  useEffect(() => { (async () => { const r = await supabase().from("learning_resources").select("*").contains("project_ids", [id]); if (r.data) setRes(r.data as Resource[]); })(); }, [id]);
  const [repo, setRepo] = useState<string | null>(null); const [ev, setEv] = useState<Criterion | "general" | null>(null); const [newItem, setNewItem] = useState("");
  if (!project) return d.status === "ready" ? notFound() : null;
  const s = projectStats(d, id); const pp = d.projectProgress[id]; const crit = d.criteria.filter((c) => c.project_id === id); const items = d.projectItems.filter((i) => i.project_id === id);
  const dep = project.depends_on ? d.projects.find((p) => p.id === project.depends_on) : null;
  const ms = d.milestones.find((m) => m.target_type === "project" && m.target_id === id);
  const evidence = d.evidence.filter((e) => e.project_id === id);
  const repoVal = repo ?? pp?.repo_url ?? "";
  const saveRepo = () => { const v = repoVal.trim(); if (v && !isUrl(v)) { d.a.toast("Repository must be a full http(s) URL.", "error"); return; } if (v !== (pp?.repo_url ?? "")) d.a.setRepo(id, v || null); setRepo(null); };
  const related = d.topics.filter((t) => project.suggested_related.includes(t.id));

  return (
    <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-8 sm:px-8 sm:py-12 xl:grid-cols-[minmax(0,1fr)_260px]">
      <article className="min-w-0">
        <header className="mb-10">
          <p className="eyebrow mb-2">Practical project · {project.id}</p>
          <h1 className="h-serif text-[2.2rem] leading-tight sm:text-[2.7rem]">{project.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-subtle">
            <StatusBadge status={s.status} /><span><b className="font-medium text-fg tabular-nums">{s.verified}/{s.total}</b> acceptance criteria verified</span>
            <label className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Target<input type="date" className="rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-fg" value={ms?.target_date ?? ""} onChange={(e) => d.a.setMilestone("project", id, e.target.value || null)} /></label>
            {!s.itemsDone && !s.verified && !pp?.started && <button className="btn h-7" onClick={() => d.a.setProjectStarted(id, true)}>Mark started</button>}
            <span className="ml-auto flex"><FocusButton type="project" id={id} label /><BookmarkButton type="project" id={id} label /></span>
          </div>
          <Progress value={s.pct} className="mt-4" />
          {s.complete ? <p className="mt-3 flex items-center gap-1.5 text-sm text-accent"><CheckCircle2 className="h-4 w-4" />Complete — every required criterion is verified{pp?.completed_at ? ` (${fmtDate(pp.completed_at)})` : ""}.</p>
            : <p className="mt-3 flex items-center gap-1.5 text-sm text-subtle"><AlertCircle className="h-4 w-4" />Not complete: {s.total - s.verified} required criteri{s.total - s.verified === 1 ? "on" : "a"} still unverified.</p>}
          {dep && <p className="mt-2 text-sm text-subtle">Builds on <Link className="underline" href={`/projects/${dep.id}`}>{dep.id} · {dep.title}</Link> <span className="text-xs">({project.dependency_note})</span></p>}
        </header>

        <Section title="Overview · original">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-md border border-border bg-surface p-4"><p className="eyebrow mb-1.5">Sample build</p><p className="text-[15px] leading-7">{project.build}</p></div>
            <div className="rounded-md border border-border bg-surface p-4"><p className="eyebrow mb-1.5">Acceptance evidence</p><p className="text-[15px] leading-7">{project.evidence}</p></div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2"><span className="eyebrow mr-1">Technology</span>{project.stack.map((t) => <span key={t} className="chip !text-[12.5px]">{t}</span>)}<span className="text-[11px] text-subtle">· from related topics’ tools, supplementary</span></div>
          <div className="mt-4 flex max-w-xl items-center gap-2"><GitBranch className="h-4 w-4 text-subtle" /><input className="input" type="url" placeholder="GitHub repository URL" aria-label="GitHub repository URL" value={repoVal} onChange={(e) => setRepo(e.target.value)} onBlur={saveRepo} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />{pp?.repo_url && <a className="btn h-8 w-8 p-0" href={pp.repo_url} target="_blank" rel="noopener noreferrer" aria-label="Open repository"><ExternalLink className="h-3.5 w-3.5" /></a>}</div>
        </Section>

        <Section title="Implementation checklist" aside={`${s.itemsDone}/${s.itemsTotal}`}>
          <p className="mb-3 text-sm text-subtle">The sample build, split into steps. These help you track work; completion is decided by acceptance criteria below.</p>
          <ul>{items.map((it) => (
            <li key={it.id} className="group row-hover -mx-1.5 flex items-start gap-2 rounded px-1.5 py-1">
              <Checkbox checked={!!d.projectItemProgress[it.id]} onChange={(v) => d.a.toggleProjectItem(it.id, v)} label={it.title} />
              <span className={cn("flex-1 text-[14.5px] leading-6", d.projectItemProgress[it.id] && "text-subtle line-through decoration-subtle/40")}>{it.title}{it.user_id && <span className="chip ml-2">mine</span>}</span>
              {it.user_id && <button className="btn btn-ghost h-6 w-6 p-0 opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Delete" onClick={() => d.a.deleteProjectItem(it.id)}><Trash2 className="h-3.5 w-3.5" /></button>}
            </li>))}</ul>
          <form className="mt-2 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (newItem.trim()) { d.a.addProjectItem(id, newItem.trim()); setNewItem(""); } }}><Plus className="h-4 w-4 text-subtle" /><input className="input h-8 border-transparent bg-transparent px-1 hover:border-border" placeholder="Add your own build step…" aria-label="Add build step" value={newItem} onChange={(e) => setNewItem(e.target.value)} maxLength={200} /></form>
        </Section>

        <Section title="Acceptance criteria" aside="Required · each verified individually">
          <ul className="divide-y divide-border">
            {crit.map((c) => {
              const cp = d.criteriaProgress[c.id]; const list = evidence.filter((e) => e.criterion_id === c.id);
              return (
                <li key={c.id} className="py-4">
                  <div className="flex items-start gap-3">
                    <Checkbox checked={!!cp?.verified} onChange={(v) => d.a.verifyCriterion(c.id, v)} label={`Verify: ${c.text}`} />
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-[15px] leading-6", cp?.verified && "text-fg")}>{c.text} {c.required && <span className="chip ml-1 align-middle">required</span>}</p>
                      {cp?.verified && <p className="mt-0.5 text-xs text-accent">Verified {fmtDate(cp.verified_at)}{list.length === 0 && <span className="ml-2 text-warn">· no evidence attached</span>}</p>}
                      {list.length > 0 && <ul className="mt-2 space-y-1">{list.map((e) => <EvidenceRow key={e.id} e={e} />)}</ul>}
                      <CriterionComment id={c.id} initial={cp?.comment ?? ""} />
                      <button className="btn btn-ghost mt-1 h-7 px-1.5 text-xs text-subtle" onClick={() => setEv(c)}><Paperclip className="h-3.5 w-3.5" />Attach evidence</button>
                    </div>
                  </div>
                </li>);
            })}
          </ul>
          {evidence.filter((e) => !e.criterion_id).length > 0 && <div className="mt-4"><p className="eyebrow mb-1.5">General evidence</p><ul className="space-y-1">{evidence.filter((e) => !e.criterion_id).map((e) => <EvidenceRow key={e.id} e={e} />)}</ul></div>}
          <button className="btn mt-4" onClick={() => setEv("general")}><Paperclip className="h-4 w-4" />Attach general evidence</button>
        </Section>

        <Section title="Implementation notes" aside="Markdown · autosaved"><LinkedNote type="project" id={id} title={project.title} /></Section>
      </article>

      <aside className="space-y-7 text-sm xl:sticky xl:top-8 xl:self-start">
        <div><p className="eyebrow mb-2">Progress</p><span className="h-serif text-3xl tabular-nums">{s.pct}%</span><Progress value={s.pct} className="mt-2" /><p className="mt-1.5 text-xs text-subtle">{s.verified}/{s.total} criteria · {s.itemsDone}/{s.itemsTotal} build steps</p></div>
        <div><p className="eyebrow mb-2">Documentation</p>{res.length === 0 ? <p className="text-subtle">None linked yet.</p> : <ul className="space-y-1.5">{res.map((r) => <li key={r.id}>{r.url ? <a className="flex items-center gap-1.5 text-blue hover:underline" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-3 w-3 shrink-0" /><span className="truncate">{r.title}</span></a> : <Link className="text-blue hover:underline" href={`/resources?open=${r.id}`}>{r.title}</Link>}</li>)}</ul>}</div>
        <div><p className="eyebrow mb-2">Related topics <span className="normal-case tracking-normal">(suggested)</span></p><ul className="space-y-1.5">{related.map((t) => <li key={t.id}><Link href={`/topics/${t.id}`} className="flex items-center gap-1.5 text-subtle hover:text-fg"><FileText className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{t.id} · {t.title}</span></Link></li>)}</ul></div>
        <div><p className="eyebrow mb-2">Evidence</p><p className="text-subtle">{evidence.length} item{evidence.length === 1 ? "" : "s"} attached</p></div>
      </aside>
      <EvidenceDialog target={ev} projectId={id} onClose={() => setEv(null)} />
    </div>
  );
}

function CriterionComment({ id, initial }: { id: string; initial: string }) {
  const d = useData(); const [v, setV] = useState(initial); const [open, setOpen] = useState(!!initial);
  if (!open) return <button className="mt-1 mr-3 text-xs text-subtle hover:text-fg" onClick={() => setOpen(true)}>Add note</button>;
  return <textarea className="input mt-2 min-h-[56px] text-sm" placeholder="How did you verify this?" aria-label="Verification note" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== initial && d.a.verifyCriterion(id, !!d.criteriaProgress[id]?.verified, v)} />;
}

function EvidenceRow({ e }: { e: Evidence }) {
  const d = useData(); const open = useCallback(async () => { try { window.open(e.url ?? (await signedUrl(e.storage_path!)), "_blank", "noopener"); } catch (x: any) { d.a.toast(x.message, "error"); } }, [e, d.a]);
  return (
    <li className="group flex items-center gap-2 text-sm">
      <span className="chip shrink-0">{typeLabel(e.type)}</span>
      <button onClick={open} className="min-w-0 flex-1 truncate text-left text-blue hover:underline">{e.title}</button>
      <span className="hidden text-xs text-subtle sm:block">{fmtDate(e.created_at, "MMM d")}</span>
      <button className="btn btn-ghost h-6 w-6 p-0 opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Remove ${e.title}`} onClick={() => d.a.deleteEvidence(e.id)}><Trash2 className="h-3.5 w-3.5" /></button>
    </li>
  );
}

function EvidenceDialog({ target, projectId, onClose }: { target: Criterion | "general" | null; projectId: string; onClose: () => void }) {
  const d = useData(); const [type, setType] = useState<EvidenceType>("commit"); const [title, setTitle] = useState(""); const [url, setUrl] = useState(""); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { if (target) { setTitle(""); setUrl(""); setFile(null); setErr(""); setType("commit"); } }, [target]);
  const submit = async () => {
    setErr(""); if (!title.trim()) return setErr("Give the evidence a title."); if (!file && !isUrl(url)) return setErr("Add a full http(s) link or upload a file.");
    setBusy(true);
    try { const path = file ? await uploadFile(d.userId, file, `evidence/${projectId}`) : null; await d.a.addEvidence({ project_id: projectId, criterion_id: target && target !== "general" ? target.id : null, type, title: title.trim(), url: file ? null : url.trim(), storage_path: path }); onClose(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!target} onOpenChange={(o) => !o && onClose()} title="Attach evidence" description={target && target !== "general" ? target.text : "Applies to the project as a whole."}>
      <div className="space-y-3">
        <label className="block text-xs font-medium text-subtle">Type<select className="input mt-1" value={type} onChange={(e) => setType(e.target.value as EvidenceType)}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="block text-xs font-medium text-subtle">Title<input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. PR #12 — upload validation" maxLength={140} /></label>
        <label className="block text-xs font-medium text-subtle">Link<input className="input mt-1" value={url} disabled={!!file} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/…" /></label>
        <div className="text-xs text-subtle">or <label className="inline-flex cursor-pointer items-center gap-1 text-blue hover:underline"><Upload className="h-3 w-3" />{file ? file.name : "upload a file (screenshot, report, diagram…)"}<input type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>{file && <button className="ml-2 underline" onClick={() => setFile(null)}>remove</button>}</div>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Attach"}</button></div>
      </div>
    </Modal>
  );
}
