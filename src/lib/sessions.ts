import type { Session } from "./types";
/** Active seconds: paused time is never counted (accumulated + current running stretch). */
export const sessionSeconds = (s: Session, now: number) =>
  s.accumulated_seconds + (s.status === "running" && s.last_resumed_at ? Math.max(0, Math.floor((now - new Date(s.last_resumed_at).getTime()) / 1000)) : 0);
