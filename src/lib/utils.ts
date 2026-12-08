import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns";

export const cn = (...a: ClassValue[]) => twMerge(clsx(a));
export const todayStr = () => format(new Date(), "yyyy-MM-dd");
export const dayKey = (iso: string) => format(parseISO(iso), "yyyy-MM-dd");
export function fmtDate(iso?: string | null, f = "MMM d, yyyy") {
  if (!iso) return "—"; const d = iso.length === 10 ? parseISO(iso) : new Date(iso); return isValid(d) ? format(d, f) : "—";
}
export const ago = (iso?: string | null) => (iso ? formatDistanceToNowStrict(new Date(iso), { addSuffix: true }) : "never");
export function fmtDuration(sec: number, compact = false) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (compact) return h ? `${h}h ${m}m` : m ? `${m}m` : `${s}s`;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export const pluralize = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());
export function csvCell(v: unknown) {
  const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  return [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
}
export function download(name: string, text: string, mime: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
