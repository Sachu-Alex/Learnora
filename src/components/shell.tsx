"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTheme } from "next-themes";
import {
  BookMarked, Bookmark, ChevronDown, ChevronRight, Compass, FileText, FolderKanban, History, Home, Library, Map, Menu as MenuIcon,
  NotebookPen, PanelLeft, Pause, Search, Settings, Timer, User, X, LogOut, Moon, Sun, Pin, Layers, FileSpreadsheet,
} from "lucide-react";
import { useData } from "./data-provider";
import { Crumbs, ErrorState, PageSkeleton, ActionMenu, useNow, Progress } from "./ui";
import { CommandPalette } from "./command-palette";
import { topicStats } from "@/lib/progress";
import { cn, fmtDuration } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { sessionSeconds } from "@/lib/sessions";

const NAV: { group: string; items: { href: string; label: string; icon: ReactNode }[] }[] = [
  { group: "Workspace", items: [
    { href: "/", label: "Home", icon: <Home className="h-4 w-4" /> },
    { href: "/learning", label: "My Learning", icon: <Compass className="h-4 w-4" /> },
    { href: "/curriculum", label: "Curriculum", icon: <Layers className="h-4 w-4" /> },
    { href: "/projects", label: "Projects", icon: <FolderKanban className="h-4 w-4" /> },
    { href: "/roadmap", label: "Learning Roadmap", icon: <Map className="h-4 w-4" /> },
  ] },
  { group: "Knowledge", items: [
    { href: "/notes", label: "My Notes", icon: <NotebookPen className="h-4 w-4" /> },
    { href: "/source", label: "Source Workbook", icon: <FileSpreadsheet className="h-4 w-4" /> },
    { href: "/resources", label: "Resources", icon: <Library className="h-4 w-4" /> },
    { href: "/bookmarks", label: "Bookmarks", icon: <Bookmark className="h-4 w-4" /> },
  ] },
  { group: "Activity", items: [
    { href: "/sessions", label: "Study Sessions", icon: <Timer className="h-4 w-4" /> },
    { href: "/history", label: "Learning History", icon: <History className="h-4 w-4" /> },
  ] },
  { group: "Settings", items: [
    { href: "/settings", label: "Preferences", icon: <Settings className="h-4 w-4" /> },
    { href: "/account", label: "Account", icon: <User className="h-4 w-4" /> },
  ] },
];

function useLabel(pathname: string) {
  const d = useData();
  return useMemo(() => {
    const seg = pathname.split("/").filter(Boolean);
    const first: Record<string, string> = { learning: "My Learning", curriculum: "Curriculum", projects: "Projects", roadmap: "Learning Roadmap", source: "Source Workbook", notes: "My Notes", resources: "Resources", bookmarks: "Bookmarks", sessions: "Study Sessions", history: "Learning History", settings: "Preferences", account: "Account", topics: "Curriculum" };
    if (!seg.length) return [{ label: "Home" }];
    const crumbs: { label: string; href?: string }[] = [];
    const root = first[seg[0]] ?? seg[0];
    const rootHref = seg[0] === "topics" ? "/curriculum" : "/" + seg[0];
    crumbs.push(seg.length > 1 ? { label: root, href: rootHref } : { label: root });
    if (seg[0] === "topics" && seg[1]) { const t = d.topics.find((x) => x.id === seg[1]); crumbs.push({ label: t ? `${t.id} · ${t.title}` : seg[1] }); }
    if (seg[0] === "projects" && seg[1]) { const p = d.projects.find((x) => x.id === seg[1]); crumbs.push({ label: p ? `${p.id} · ${p.title}` : seg[1] }); }
    if (seg[0] === "notes" && seg[1]) { const n = d.notes.find((x) => x.id === seg[1]); crumbs.push({ label: n?.title || "Untitled" }); }
    return crumbs;
  }, [pathname, d.topics, d.projects, d.notes]);
}

function Group({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mb-1">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-1 px-2 py-1 text-left text-xs font-medium text-subtle hover:text-fg" aria-expanded={open}>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}{title}
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const d = useData(); const path = usePathname();
  const link = (href: string, label: string, icon: ReactNode, extra?: ReactNode) => {
    const active = href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
    return (
      <Link key={href + label} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
        className={cn("group flex items-center gap-2 rounded px-2 py-[5px] text-[13.5px] transition-colors", active ? "bg-hover font-medium text-fg" : "text-fg/80 hover:bg-hover/70")}>
        <span className="text-subtle group-hover:text-fg">{icon}</span><span className="min-w-0 flex-1 truncate">{label}</span>{extra}
      </Link>
    );
  };
  const snap = d;
  const theory = d.topics.filter((t) => t.kind === "theory"), bridges = d.topics.filter((t) => t.kind === "bridge");
  const dot = (id: string) => { const s = topicStats(snap, id); return <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", s.status === "Completed" ? "bg-accent" : s.status === "Needs Revision" ? "bg-warn" : s.status === "In Progress" ? "bg-blue" : "bg-border")} aria-label={s.status} />; };
  const pinnedNotes = d.notes.filter((n) => n.pinned && !n.archived);
  const bm = d.bookmarks.map((b) => {
    if (b.target_type === "topic") { const t = d.topics.find((x) => x.id === b.target_id); return t && { key: b.id, href: `/topics/${t.id}`, label: `${t.id} ${t.title}`, icon: <FileText className="h-4 w-4" /> }; }
    if (b.target_type === "project") { const p = d.projects.find((x) => x.id === b.target_id); return p && { key: b.id, href: `/projects/${p.id}`, label: `${p.id} ${p.title}`, icon: <FolderKanban className="h-4 w-4" /> }; }
    if (b.target_type === "note") { const n = d.notes.find((x) => x.id === b.target_id); return n && { key: b.id, href: `/notes/${n.id}`, label: n.title || "Untitled", icon: <NotebookPen className="h-4 w-4" /> }; }
    return null;
  }).filter(Boolean) as { key: string; href: string; label: string; icon: ReactNode }[];
  const recents = d.recents.slice(0, 5).map((r) => {
    if (r.kind === "topic") { const t = d.topics.find((x) => x.id === r.ref_id); return t && { key: "t" + t.id, href: `/topics/${t.id}`, label: `${t.id} ${t.title}`, icon: <FileText className="h-4 w-4" /> }; }
    if (r.kind === "project") { const p = d.projects.find((x) => x.id === r.ref_id); return p && { key: "p" + p.id, href: `/projects/${p.id}`, label: `${p.id} ${p.title}`, icon: <FolderKanban className="h-4 w-4" /> }; }
    const n = d.notes.find((x) => x.id === r.ref_id); return n && { key: "n" + n.id, href: `/notes/${n.id}`, label: n.title || "Untitled", icon: <NotebookPen className="h-4 w-4" /> };
  }).filter(Boolean) as { key: string; href: string; label: string; icon: ReactNode }[];
  const name = d.profile?.display_name || d.email.split("@")[0];
  const router = useRouter();
  const out = async () => { await supabase().auth.signOut(); router.replace("/login"); router.refresh(); };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 pb-3 pt-4">
        <span className="flex h-6 w-6 items-center justify-center rounded bg-accent text-accent-fg"><BookMarked className="h-3.5 w-3.5" /></span>
        <div className="min-w-0 leading-tight"><p className="truncate text-sm font-semibold">Learnora</p><p className="truncate text-[11px] text-subtle">Track B · AI curriculum</p></div>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="Primary">
        {NAV.map((g, gi) => (
          <div key={g.group}>
            <p className="eyebrow px-2 pb-1 pt-3 !text-[10.5px]">{g.group}</p>
            {g.items.map((i) => link(i.href, i.label, i.icon))}
            {gi === 0 && (
              <div className="mt-2 border-t border-border/70 pt-2">
                <Group title="Theory">{theory.map((t) => link(`/topics/${t.id}`, `${t.id}  ${t.title}`, dot(t.id)))}</Group>
                <Group title="Optional bridges" defaultOpen={false}>{bridges.map((t) => link(`/topics/${t.id}`, `${t.id}  ${t.title}`, dot(t.id)))}</Group>
                <Group title="Projects" defaultOpen={false}>{d.projects.map((p) => link(`/projects/${p.id}`, `${p.id}  ${p.title}`, <FolderKanban className="h-3.5 w-3.5" />))}</Group>
              </div>
            )}
          </div>
        ))}
        {(bm.length > 0 || pinnedNotes.length > 0) && (
          <div className="mt-2 border-t border-border/70 pt-2">
            <Group title="Pinned">
              {bm.map((b) => link(b.href, b.label, <Pin className="h-3.5 w-3.5" />))}
              {pinnedNotes.filter((n) => !bm.some((b) => b.href === `/notes/${n.id}`)).map((n) => link(`/notes/${n.id}`, n.title || "Untitled", <Pin className="h-3.5 w-3.5" />))}
            </Group>
          </div>
        )}
        {recents.length > 0 && (
          <div className="mt-1"><Group title="Recent">{recents.map((r) => link(r.href, r.label, r.icon))}</Group></div>
        )}
      </nav>
      <div className="border-t border-border p-2">
        <ActionMenu align="start" trigger={
          <button className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-hover">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium uppercase">{name[0]}</span>
            <span className="min-w-0 flex-1 truncate text-sm">{name}</span><ChevronDown className="h-3.5 w-3.5 text-subtle" />
          </button>}
          items={[{ label: "Preferences", icon: <Settings className="h-4 w-4" />, onSelect: () => router.push("/settings") }, { label: "Account", icon: <User className="h-4 w-4" />, onSelect: () => router.push("/account") }, "sep", { label: "Sign out", icon: <LogOut className="h-4 w-4" />, onSelect: out }]} />
      </div>
    </div>
  );
}

function SessionChip() {
  const d = useData(); const s = d.activeSession; const now = useNow(1000, s?.status === "running");
  if (!s) return null;
  const label = s.target_id ?? "General";
  return (
    <Link href="/sessions" className="flex items-center gap-1.5 rounded border border-border bg-surface px-2 py-1 text-xs hover:bg-hover" title="Study session in progress">
      {s.status === "running" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> : <Pause className="h-3 w-3 text-warn" />}
      <span className="tabular-nums">{fmtDuration(sessionSeconds(s, now))}</span><span className="hidden text-subtle sm:inline">{label}</span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const d = useData(); const path = usePathname(); const { theme, setTheme, resolvedTheme } = useTheme();
  const crumbs = useLabel(path);
  const [mobile, setMobile] = useState(false); const [palette, setPalette] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => { setMobile(false); }, [path]);
  useEffect(() => { if (d.status === "ready") { setCollapsed(d.prefs.sidebar_collapsed); if (d.prefs.theme !== theme) setTheme(d.prefs.theme); } /* eslint-disable-next-line */ }, [d.status]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") { e.preventDefault(); toggleSide(); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const toggleSide = () => { const v = !collapsed; setCollapsed(v); d.a.savePrefs({ sidebar_collapsed: v }); };
  const toggleTheme = () => { const v = resolvedTheme === "dark" ? "light" : "dark"; setTheme(v); d.a.savePrefs({ theme: v }); };

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className={cn("hidden shrink-0 border-r border-border bg-muted/50 transition-[width] duration-200 lg:block", collapsed ? "w-0 overflow-hidden border-r-0" : "w-[244px]")} aria-hidden={collapsed}>
        <div className="h-full w-[244px]"><Sidebar /></div>
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobile(false)} />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] border-r border-border bg-bg shadow-lg animate-fade">
            <button className="btn btn-ghost absolute right-2 top-3 h-7 w-7 p-0" onClick={() => setMobile(false)} aria-label="Close menu"><X className="h-4 w-4" /></button>
            <Sidebar onNavigate={() => setMobile(false)} />
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-bg/90 px-3 backdrop-blur">
          <button className="btn btn-ghost h-7 w-7 p-0 lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu"><MenuIcon className="h-4 w-4" /></button>
          <button className="btn btn-ghost hidden h-7 w-7 p-0 lg:inline-flex" onClick={toggleSide} aria-label="Toggle sidebar" title="Toggle sidebar (Ctrl/⌘ + \)"><PanelLeft className="h-4 w-4" /></button>
          <div className="min-w-0 flex-1"><Crumbs items={crumbs} /></div>
          <SessionChip />
          <button onClick={() => setPalette(true)} className="btn btn-ghost h-7 gap-2 px-2 text-subtle" aria-label="Search">
            <Search className="h-3.5 w-3.5" /><span className="hidden text-xs sm:inline">Search</span><kbd className="hidden rounded border border-border px-1 text-[10px] sm:inline">⌘K</kbd>
          </button>
          <button className="btn btn-ghost h-7 w-7 p-0" onClick={toggleTheme} aria-label="Toggle theme">{resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto" id="main">
          {d.status === "loading" ? <PageSkeleton /> : d.status === "error" ? <ErrorState message={d.error ?? "Failed to load"} onRetry={d.a.reload} /> : children}
        </main>
      </div>
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  );
}
