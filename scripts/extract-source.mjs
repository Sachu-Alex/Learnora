// Reads data/source/Track_B_Technical_AI_Curriculum.xlsx directly (no deps; uses system `unzip`)
// and writes src/data/source-workbook.json: every non-empty cell, grouped by sheet section.
import fs from "fs"; import path from "path"; import { execFileSync } from "child_process";
const root = path.resolve(import.meta.dirname, ".."); const xlsx = path.join(root, "data/source/Track_B_Technical_AI_Curriculum.xlsx");
const z = (p) => execFileSync("unzip", ["-p", xlsx, p], { maxBuffer: 1 << 26 }).toString("utf8");
const dec = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const ss = [...z("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => dec([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join("")));
const names = [...z("xl/workbook.xml").matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
const sheets = names.map((name, i) => {
  const x = z(`xl/worksheets/sheet${i + 1}.xml`); const rows = {};
  for (const r of x.matchAll(/<row [^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = {};
    for (const c of r[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = (c[3] || "").match(/<v>([\s\S]*?)<\/v>/); if (!v) continue;
      const val = /t="s"/.test(c[2]) ? ss[+v[1]] : v[1]; if (val !== "") cells[c[1]] = val;
    }
    if (Object.keys(cells).length) rows[r[1]] = cells;
  }
  return { name, rows };
});
const T = sheets[0].rows, P = sheets[1].rows; const out = { file: "Track_B_Technical_AI_Curriculum.xlsx", sheets: [] };
const range = (R, a, b) => { const o = []; for (let i = a; i <= b; i++) if (R[i]) o.push({ row: i, cells: R[i] }); return o; };
const secs = [];
const section = (sheet, R, titleRow, headRow, from, to, cols) => ({
  sheet, title: R[titleRow].A, note: R[titleRow].B && R[titleRow].B !== R[titleRow].A ? R[titleRow].B : null,
  columns: cols.map((c) => ({ col: c, label: R[headRow][c] })), rows: range(R, from, to),
});
out.sheets.push({ name: "Theory", sections: [
  section("Theory", T, 2, 4, 5, 16, ["A", "B", "C", "D"]),
  section("Theory", T, 19, 20, 21, 24, ["A", "B", "C", "D", "E"]),
  { sheet: "Theory", title: T[29].A, note: null, columns: [{ col: "A", label: "Type" }, { col: "C", label: "Reference" }],
    rows: range(T, 30, 34).map((r) => { const m = r.cells.C.match(/^(.*?): (https?:\S+)$/); return { row: r.row, cells: { A: r.cells.A, C: r.cells.C, title: m?.[1], url: m?.[2] } }; }) },
] });
out.sheets.push({ name: "Practical", sections: [section("Practical", P, 2, 4, 5, 9, ["A", "B", "C", "D"])] });
fs.mkdirSync(path.join(root, "src/data"), { recursive: true });
fs.writeFileSync(path.join(root, "src/data/source-workbook.json"), JSON.stringify(out, null, 1));
console.log("sections:", out.sheets.flatMap((s) => s.sections.map((x) => `${x.sheet}/${x.title} (${x.rows.length} rows)`)));
