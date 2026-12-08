"use client";
import { addDays, format, startOfWeek } from "date-fns";
import { cn, fmtDuration } from "@/lib/utils";

/** Minimal contribution-style grid: columns are weeks (Mon→Sun). Intensity is relative to the daily target. */
export function ActivityGrid({ byDay, weeks = 14, target = 3600, onPick, selected }: { byDay: Map<string, number>; weeks?: number; target?: number; onPick?: (k: string) => void; selected?: string | null }) {
  const start = startOfWeek(addDays(new Date(), -(weeks - 1) * 7), { weekStartsOn: 1 }); const today = format(new Date(), "yyyy-MM-dd");
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => { const dt = addDays(start, w * 7 + d); const k = format(dt, "yyyy-MM-dd"); return { k, dt, v: byDay.get(k) ?? 0, future: k > today }; }));
  const lvl = (v: number) => (v <= 0 ? 0 : v < target * 0.34 ? 1 : v < target * 0.75 ? 2 : v < target * 1.2 ? 3 : 4);
  const bg = ["bg-muted", "bg-accent/25", "bg-accent/50", "bg-accent/75", "bg-accent"];
  return (
    <div className="flex gap-[3px] overflow-x-auto pb-1" role="img" aria-label="Study activity by day">
      {cols.map((c, i) => (
        <div key={i} className="flex flex-col gap-[3px]">
          {c.map((x) => (
            <button key={x.k} disabled={x.future || !onPick} onClick={() => onPick?.(x.k)} title={`${format(x.dt, "EEE, MMM d")} — ${x.v ? fmtDuration(x.v, true) : "no study"}`}
              className={cn("h-3 w-3 rounded-[2px] sm:h-[13px] sm:w-[13px]", x.future ? "opacity-0" : bg[lvl(x.v)], selected === x.k && "ring-2 ring-fg/70", x.k === today && "outline outline-1 outline-fg/40")} aria-label={`${x.k}: ${fmtDuration(x.v, true)}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
