"use client";
import { useRef, useState, type KeyboardEvent, type ClipboardEvent } from "react";
import { Bold, Code, FileCode, Heading1, Heading2, Heading3, ImagePlus, Info, Italic, Link2, List, ListChecks, ListOrdered, Quote, Table, Eye, Pencil, Columns2 } from "lucide-react";
import { Markdown } from "./markdown";
import { cn } from "@/lib/utils";
import { uploadFile } from "@/lib/storage";
import { useData } from "./data-provider";
import type { SaveState } from "@/hooks/use-autosave";

type Mode = "write" | "split" | "preview";
const labels: Record<SaveState, string> = { saved: "Saved", dirty: "Unsaved changes", saving: "Saving…", error: "Save failed — retrying" };

export function MdEditor({ value, onChange, state, placeholder = "Write in Markdown — headings, lists, [ ] checklists, code fences, tables, > [!NOTE] callouts…", minHeight = 360, focusMode }: {
  value: string; onChange: (v: string) => void; state?: SaveState; placeholder?: string; minHeight?: number; focusMode?: boolean;
}) {
  const ta = useRef<HTMLTextAreaElement>(null); const file = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("write"); const d = useData();
  const [busy, setBusy] = useState(false);

  const edit = (fn: (s: string, a: number, b: number) => { text: string; a: number; b: number }) => {
    const el = ta.current!; const r = fn(el.value, el.selectionStart, el.selectionEnd);
    onChange(r.text); requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r.a, r.b); });
  };
  const wrap = (l: string, r = l, ph = "text") => edit((s, a, b) => { const sel = s.slice(a, b) || ph; return { text: s.slice(0, a) + l + sel + r + s.slice(b), a: a + l.length, b: a + l.length + sel.length }; });
  const linePrefix = (p: string | ((i: number) => string)) => edit((s, a, b) => {
    const start = s.lastIndexOf("\n", a - 1) + 1; let end = s.indexOf("\n", b); if (end < 0) end = s.length;
    const lines = s.slice(start, end).split("\n").map((l, i) => (typeof p === "string" ? p : p(i)) + l.replace(/^(#{1,6}\s|[-*]\s(\[[ x]\]\s)?|\d+\.\s|>\s)/, ""));
    const t = lines.join("\n"); return { text: s.slice(0, start) + t + s.slice(end), a: start, b: start + t.length };
  });
  const block = (snippet: string, cursor?: [number, number]) => edit((s, a, b) => {
    const pre = a > 0 && s[a - 1] !== "\n" ? "\n" : ""; const t = pre + snippet + "\n";
    const base = a + pre.length; return { text: s.slice(0, a) + t + s.slice(b), a: base + (cursor?.[0] ?? snippet.length), b: base + (cursor?.[1] ?? snippet.length) };
  });
  const insertImage = async (f: File) => {
    if (!f.type.startsWith("image/")) return d.a.toast("Only image files can be embedded.", "error");
    setBusy(true);
    try { const path = await uploadFile(d.userId, f, "note-images"); edit((s, a, b) => { const t = `![${f.name.replace(/\.[^.]+$/, "")}](storage://${path})`; return { text: s.slice(0, a) + t + s.slice(b), a: a + t.length, b: a + t.length }; }); }
    catch (e: any) { d.a.toast(e.message, "error"); } finally { setBusy(false); }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.metaKey || e.ctrlKey; const k = e.key.toLowerCase();
    if (mod && k === "b") { e.preventDefault(); wrap("**"); }
    else if (mod && k === "i") { e.preventDefault(); wrap("*"); }
    else if (mod && k === "e") { e.preventDefault(); wrap("`", "`", "code"); }
    else if (mod && e.shiftKey && k === "l") { e.preventDefault(); linePrefix("- [ ] "); }
    else if (e.key === "Tab") {
      e.preventDefault(); const el = e.currentTarget;
      edit((s, a, b) => {
        const start = s.lastIndexOf("\n", a - 1) + 1; let end = s.indexOf("\n", b); if (end < 0) end = s.length;
        const lines = s.slice(start, end).split("\n"); const out = lines.map((l) => (e.shiftKey ? l.replace(/^( {1,2}|\t)/, "") : "  " + l)); const t = out.join("\n");
        if (a === b && !e.shiftKey) return { text: s.slice(0, a) + "  " + s.slice(b), a: a + 2, b: a + 2 };
        return { text: s.slice(0, start) + t + s.slice(end), a: start, b: start + t.length };
      }); void el;
    } else if (e.key === "Enter" && !e.shiftKey && !mod) {
      const el = e.currentTarget; const s = el.value, a = el.selectionStart; if (a !== el.selectionEnd) return;
      const ls = s.lastIndexOf("\n", a - 1) + 1; const line = s.slice(ls, a);
      const m = /^(\s*)([-*]|\d+\.)\s(\[[ x]\]\s)?/.exec(line);
      if (m) {
        e.preventDefault();
        if (line.trim() === m[0].trim()) { onChange(s.slice(0, ls) + s.slice(a)); requestAnimationFrame(() => el.setSelectionRange(ls, ls)); return; }
        const num = /^\d+/.test(m[2]) ? `${parseInt(m[2]) + 1}.` : m[2]; const ins = `\n${m[1]}${num} ${m[3] ? "[ ] " : ""}`;
        onChange(s.slice(0, a) + ins + s.slice(a)); requestAnimationFrame(() => el.setSelectionRange(a + ins.length, a + ins.length));
      }
    }
  };
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => { const f = Array.from(e.clipboardData.files).find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); insertImage(f); } };
  const tb = (icon: React.ReactNode, label: string, fn: () => void) => <button key={label} type="button" className="btn btn-ghost h-7 w-7 shrink-0 p-0" aria-label={label} title={label} onClick={fn}>{icon}</button>;
  const sep = (k: string) => <span key={k} className="mx-1 h-4 w-px shrink-0 bg-border" />;
  const modeBtn = (m: Mode, icon: React.ReactNode, label: string) => (
    <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={cn("flex items-center gap-1 rounded px-2 py-1 text-xs", mode === m ? "bg-hover font-medium" : "text-subtle hover:text-fg", m === "split" && "hidden lg:flex")}>{icon}{label}</button>
  );
  return (
    <div className={cn("overflow-hidden rounded-md border border-border bg-surface", focusMode && "border-transparent")}>
      <div className="flex items-center gap-0.5 overflow-x-auto border-b border-border px-1.5 py-1">
        {tb(<Heading1 className="h-4 w-4" />, "Heading 1", () => linePrefix("# "))}{tb(<Heading2 className="h-4 w-4" />, "Heading 2", () => linePrefix("## "))}{tb(<Heading3 className="h-4 w-4" />, "Heading 3", () => linePrefix("### "))}{sep("1")}
        {tb(<Bold className="h-4 w-4" />, "Bold (Ctrl/⌘ B)", () => wrap("**"))}{tb(<Italic className="h-4 w-4" />, "Italic (Ctrl/⌘ I)", () => wrap("*"))}{tb(<Code className="h-4 w-4" />, "Inline code", () => wrap("`", "`", "code"))}{sep("2")}
        {tb(<List className="h-4 w-4" />, "Bulleted list", () => linePrefix("- "))}{tb(<ListOrdered className="h-4 w-4" />, "Numbered list", () => linePrefix((i) => `${i + 1}. `))}{tb(<ListChecks className="h-4 w-4" />, "Checklist (Ctrl/⌘ Shift L)", () => linePrefix("- [ ] "))}{sep("3")}
        {tb(<Quote className="h-4 w-4" />, "Quote", () => linePrefix("> "))}{tb(<Info className="h-4 w-4" />, "Callout", () => block("> [!NOTE]\n> Callout text", [14, 14 + 12]))}
        {tb(<FileCode className="h-4 w-4" />, "Code block", () => block("```python\n\n```", [10, 10]))}{tb(<Table className="h-4 w-4" />, "Table", () => block("| Column | Column |\n| --- | --- |\n| Cell | Cell |"))}{sep("4")}
        {tb(<Link2 className="h-4 w-4" />, "Link", () => edit((s, a, b) => { const sel = s.slice(a, b) || "text"; return { text: s.slice(0, a) + `[${sel}](https://)` + s.slice(b), a: a + sel.length + 3, b: a + sel.length + 11 }; }))}
        {tb(<ImagePlus className="h-4 w-4" />, busy ? "Uploading…" : "Insert image", () => file.current?.click())}
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) insertImage(f); e.target.value = ""; }} />
        <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
          {state && <span className={cn("mr-2 text-xs", state === "error" ? "text-danger" : "text-subtle")} aria-live="polite">{labels[state]}</span>}
          {modeBtn("write", <Pencil className="h-3 w-3" />, "Write")}{modeBtn("split", <Columns2 className="h-3 w-3" />, "Split")}{modeBtn("preview", <Eye className="h-3 w-3" />, "Preview")}
        </div>
      </div>
      <div className={cn("grid", mode === "split" && "lg:grid-cols-2 lg:divide-x lg:divide-border")} style={{ minHeight }}>
        {mode !== "preview" && (
          <textarea ref={ta} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} onPaste={onPaste} placeholder={placeholder} spellCheck aria-label="Markdown editor"
            className="block w-full resize-y bg-transparent p-4 font-mono text-[13.5px] leading-6 outline-none placeholder:text-subtle/70" style={{ minHeight }} />
        )}
        {mode !== "write" && (
          <div className="overflow-auto p-4" style={{ minHeight }}>{value.trim() ? <Markdown>{value}</Markdown> : <p className="text-sm text-subtle">Nothing to preview yet.</p>}</div>
        )}
      </div>
    </div>
  );
}
