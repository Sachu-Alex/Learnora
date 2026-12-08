"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "saved" | "dirty" | "saving" | "error";

/** Debounced, serialized autosave. Flushes on blur-away, tab hide and unmount; warns before leaving with unsaved work. */
export function useAutosave<T>(value: T, save: (v: T) => Promise<void>, delay = 900) {
  const [state, setState] = useState<SaveState>("saved");
  const latest = useRef(value), saved = useRef(value), saveFn = useRef(save);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const busy = useRef(false), failed = useRef(false);
  saveFn.current = save; latest.current = value;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (busy.current || Object.is(latest.current, saved.current)) return;
    busy.current = true; setState("saving");
    const v = latest.current;
    try { await saveFn.current(v); saved.current = v; failed.current = false; }
    catch { failed.current = true; }
    busy.current = false;
    if (failed.current) { setState("error"); timer.current = setTimeout(flush, 5000); }
    else if (!Object.is(latest.current, saved.current)) { setState("dirty"); flush(); }
    else setState("saved");
  }, []);

  useEffect(() => {
    if (Object.is(value, saved.current)) return;
    setState((s) => (s === "saving" ? s : "dirty"));
    clearTimeout(timer.current); timer.current = setTimeout(flush, delay);
    return () => clearTimeout(timer.current);
  }, [value, delay, flush]);

  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") flush(); };
    const unload = (e: BeforeUnloadEvent) => { if (!Object.is(latest.current, saved.current)) { flush(); e.preventDefault(); e.returnValue = ""; } };
    document.addEventListener("visibilitychange", hide); window.addEventListener("beforeunload", unload);
    return () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("beforeunload", unload); flush(); };
  }, [flush]);
  return { state, flush };
}
