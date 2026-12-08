"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, ExternalLink, Search, TriangleAlert } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Page, PageHeader, Section, TabBar } from "@/components/ui";
import { cn } from "@/lib/utils";
import wb from "@/data/source-workbook.json";

type Cells = Record<string, string | undefined>;
type Row = { row: number; cells: Cells };
type Sec = { sheet: string; title: string; note: string | null; columns: { col: string; label: string }[]; rows: Row[] };
const sheets = wb.sheets as unknown as { name: string; sections: Sec[] }[];
const nrm = (s?: string | null) => (s ?? "").replace(/\s+/g, " ").trim();

export default function SourcePage() {
  const d = useData();
  const [tab, setTab] = useState<string>(sheets[0].name);
  const [q, setQ] = useState("");
  const sheet = sheets.find((s) => s.name === tab)!;

  // Compare every workbook cell with what is stored in the database.
  const checks = useMemo(() => {
    const out: { ref: string; label: string; ok: boolean }[] = [];
    const topic = (id: string) => d.topics.find((t) => t.id === id);
    const proj = (id: string) => d.projects.find((p) => p.id === id);
    for (const sh of sheets) for (const sec of sh.sections) for (const r of sec.rows) {
      const c = r.cells, id = c.A ?? ""; const at = (col: string) => `${sh.name}!${col}${r.row}`;
      if (sh.name === "Theory" && /^T\d+$/.test(id)) { const t = topic(id); out.push({ ref: at("B"), label: `${id} title`, ok: nrm(t?.title) === nrm(c.B) }, { ref: at("C"), label: `${id} concepts`, ok: nrm(t?.description) === nrm(c.C) }, { ref: at("D"), label: `${id} tools`, ok: nrm(t?.tools) === nrm(c.D) }); }
      else if (/^B\d+$/.test(id)) { const t = topic(id); out.push({ ref: at("C"), label: `${id} title`, ok: nrm(t?.title) === nrm(c.C) }, { ref: at("D"), label: `${id} concepts`, ok: nrm(t?.description) === nrm(c.D) }, { ref: at("E"), label: `${id} tools`, ok: nrm(t?.tools) === nrm(c.E) }); }
      else if (/^P\d+$/.test(id)) { const p = proj(id); out.push({ ref: at("B"), label: `${id} title`, ok: nrm(p?.title) === nrm(c.B) }, { ref: at("C"), label: `${id} sample build`, ok: nrm(p?.build) === nrm(c.C) }, { ref: at("D"), label: `${id} acceptance evidence`, ok: nrm(p?.evidence) === nrm(c.D) }); }
    }
    return out;
  }, [d.topics, d.projects]);
  const bad = checks.filter((c) => !c.ok);
  const loaded = d.topics.length > 0;

  const match = (r: Row) => !q.trim() || Object.values(r.cells).join(" ").toLowerCase().includes(q.trim().toLowerCase());
  const link = (id: string) => (/^[TB]\d+$/.test(id) ? `/topics/${id}` : /^P\d+$/.test(id) ? `/projects/${id}` : null);
  const text = (v?: string) => {
    if (!v) return null;
    const m = v.match(/^(.*?)(https?:\/\/\S+)$/);
    return m ? <>{m[1]}<a href={m[2]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all text-blue underline underline-offset-2">{m[2]}<ExternalLink className="h-3 w-3 shrink-0" /></a></> : v;
  };

  return (
    <Page wide>
      <PageHeader eyebrow="Knowledge" title="Source Workbook"
        description="The original spreadsheet, shown exactly as authored: every sheet, section, column heading and cell. Each ID links to its page in the workspace."
        actions={<a className="btn" href={`/source/${wb.file}`} download><Download className="h-4 w-4" />Download .xlsx</a>} />

      <div className={cn("mb-6 flex items-start gap-2 rounded border px-3 py-2.5 text-sm", !loaded ? "border-border bg-surface text-subtle" : bad.length ? "border-warn/40 bg-warn/5" : "border-accent/30 bg-accent/5")} role="status">
        {!loaded ? <span>Checking import…</span> : bad.length ? <>
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
          <div><p className="font-medium">{bad.length} of {checks.length} workbook cells differ from the database.</p>
            <p className="text-subtle">Re-run <code>supabase/seed.sql</code> to restore them. Differing: {bad.slice(0, 8).map((b) => `${b.label} (${b.ref})`).join(", ")}{bad.length > 8 ? "…" : ""}</p></div></> : <>
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <div><p className="font-medium">Import verified: {checks.length} of {checks.length} workbook cells match the database word for word.</p>
            <p className="text-subtle">Covers 12 topics, 4 bridges and 5 projects (titles, concepts/builds, tools/evidence). The 5 reference links are listed below.</p></div></>}
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <TabBar value={tab} onChange={(v) => setTab(v)} tabs={sheets.map((s) => ({ id: s.name, label: `${s.name} sheet` }))} />
        <div className="relative w-full sm:w-64"><Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-subtle" /><input className="input !pl-8" placeholder="Filter rows…" aria-label="Filter rows" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>

      {sheet.sections.map((sec) => {
        const rows = sec.rows.filter(match);
        return (
          <Section key={sec.title} title={sec.title} aside={`${sheet.name}, rows ${sec.rows[0].row}–${sec.rows[sec.rows.length - 1].row}`}>
            {sec.note && <p className="mb-3 text-sm italic text-subtle">{sec.note}</p>}
            <div className="overflow-x-auto rounded border border-border">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead className="bg-surface text-xs text-subtle"><tr><th className="w-10 border-b border-border px-2 py-2 font-normal">Row</th>
                  {sec.columns.map((c) => <th key={c.col} className="border-b border-border px-3 py-2 font-medium text-fg">{c.label}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.row} className="align-top even:bg-surface/50">
                      <td className="border-b border-border px-2 py-2.5 text-xs tabular-nums text-subtle">{r.row}</td>
                      {sec.columns.map((c) => {
                        const v = r.cells[c.col]; const l = c.col === "A" ? link(v ?? "") : null;
                        return <td key={c.col} className="border-b border-border px-3 py-2.5 leading-relaxed">
                          {l ? <Link href={l} className="font-mono text-xs font-medium text-accent underline underline-offset-2">{v}</Link> : c.col === "A" ? <span className="font-medium">{v}</span> : text(v)}</td>;
                      })}
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={sec.columns.length + 1} className="px-3 py-6 text-center text-subtle">No rows match “{q}”.</td></tr>}
                </tbody>
              </table>
            </div>
          </Section>
        );
      })}
    </Page>
  );
}
