import { addDays, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import type { Session } from "./types";
import { sessionSeconds } from "./sessions";

export const byDay = (sessions: Session[], now = Date.now()) => {
  const m = new Map<string, number>();
  sessions.forEach((s) => { const k = format(new Date(s.started_at), "yyyy-MM-dd"); m.set(k, (m.get(k) ?? 0) + sessionSeconds(s, now)); });
  return m;
};
export function rangeSum(m: Map<string, number>, from: Date, to: Date) {
  const a = format(from, "yyyy-MM-dd"), b = format(to, "yyyy-MM-dd"); let t = 0;
  m.forEach((v, k) => { if (k >= a && k <= b) t += v; }); return t;
}
export function totals(sessions: Session[], now = Date.now()) {
  const m = byDay(sessions, now), today = new Date();
  return {
    day: m.get(format(today, "yyyy-MM-dd")) ?? 0,
    week: rangeSum(m, startOfWeek(today, { weekStartsOn: 1 }), endOfWeek(today, { weekStartsOn: 1 })),
    month: rangeSum(m, startOfMonth(today), endOfMonth(today)),
    all: sessions.reduce((a, s) => a + sessionSeconds(s, now), 0), m,
  };
}
export const lastDays = (m: Map<string, number>, n: number) => Array.from({ length: n }, (_, i) => { const d = addDays(new Date(), i - n + 1); const k = format(d, "yyyy-MM-dd"); return { date: k, label: format(d, "EEE d"), seconds: m.get(k) ?? 0, minutes: Math.round((m.get(k) ?? 0) / 60) }; });
export const parseDay = parseISO;
