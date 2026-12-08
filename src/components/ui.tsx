"use client";
import * as Dialog from "@radix-ui/react-dialog";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronRight, Loader2, AlertTriangle, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Status } from "@/lib/types";

export function Progress({ value, className, tone = "accent" }: { value: number; className?: string; tone?: "accent" | "blue" }) {
  return (
    <div className={cn("h-1 w-full overflow-hidden rounded-full bg-border", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all duration-300", tone === "accent" ? "bg-accent" : "bg-blue")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Checkbox({ checked, onChange, label, className, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string; disabled?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      onKeyDown={(e) => { if (e.key === " ") { e.preventDefault(); e.stopPropagation(); onChange(!checked); } }}
      className={cn("mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border transition-colors", checked ? "border-accent bg-accent text-accent-fg" : "border-subtle/50 bg-surface hover:border-accent", className)}>
      {checked && <Check className="h-3 w-3" strokeWidth={3} />}
    </button>
  );
}

const statusTone: Record<Status, string> = {
  "Not Started": "bg-muted text-subtle", "In Progress": "bg-blue/15 text-blue", Completed: "bg-accent/15 text-accent", "Needs Revision": "bg-warn/15 text-warn",
};
export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-sm px-1.5 py-0.5 text-xs font-medium", statusTone[status], className)}>{status}</span>;
}

export function Modal({ open, onOpenChange, title, description, children, wide }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] data-[state=open]:animate-fade" />
        <Dialog.Content className={cn("fixed left-1/2 top-[12vh] z-50 max-h-[80vh] w-[calc(100vw-2rem)] -translate-x-1/2 overflow-y-auto rounded-lg border border-border bg-surface p-5 shadow-lg focus:outline-none", wide ? "max-w-2xl" : "max-w-md")}>
          <Dialog.Title className="h-serif text-xl">{title}</Dialog.Title>
          <Dialog.Description className={description ? "mt-1 text-sm text-subtle" : "sr-only"}>{description ?? title}</Dialog.Description>
          <div className="mt-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmButton({ children, onConfirm, title, message, confirmLabel = "Delete", className }: { children: ReactNode; onConfirm: () => void; title: string; message: string; confirmLabel?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      <Modal open={open} onOpenChange={setOpen} title={title} description={message}>
        <div className="flex justify-end gap-2">
          <button className="btn" onClick={() => setOpen(false)}>Cancel</button>
          <button className="btn border-danger bg-danger text-white hover:bg-danger/90" onClick={() => { setOpen(false); onConfirm(); }}>{confirmLabel}</button>
        </div>
      </Modal>
    </>
  );
}

export interface MenuItem { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean; hidden?: boolean }
export function ActionMenu({ items, label = "More actions", trigger, align = "end" }: { items: (MenuItem | "sep")[]; label?: string; trigger?: ReactNode; align?: "start" | "end" }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        {trigger ?? <button className="btn btn-ghost h-7 w-7 p-0" aria-label={label} onClick={(e) => e.stopPropagation()}><MoreHorizontal className="h-4 w-4" /></button>}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align={align} sideOffset={4} onClick={(e) => e.stopPropagation()} className="z-50 min-w-[11rem] rounded-md border border-border bg-surface p-1 shadow-md animate-fade">
          {items.map((it, i) => it === "sep" ? <Menu.Separator key={i} className="my-1 h-px bg-border" /> : it.hidden ? null : (
            <Menu.Item key={i} onSelect={it.onSelect} className={cn("flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-hover", it.danger && "text-danger")}>
              {it.icon}{it.label}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function Skeleton({ className }: { className?: string }) { return <div className={cn("animate-pulse rounded bg-muted", className)} />; }
export function PageSkeleton() {
  return <div className="mx-auto max-w-4xl space-y-4 px-6 py-10"><Skeleton className="h-9 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="mt-8 h-40 w-full" /><Skeleton className="h-40 w-full" /></div>;
}
export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-3 text-subtle">{icon}</div>}
      <p className="font-medium">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-subtle">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <AlertTriangle className="mb-3 h-6 w-6 text-warn" />
      <p className="font-medium">Something went wrong</p>
      <p className="mt-1 text-sm text-subtle">{message}</p>
      {onRetry && <button className="btn mt-4" onClick={onRetry}>Try again</button>}
    </div>
  );
}
export function Spinner() { return <Loader2 className="h-4 w-4 animate-spin text-subtle" />; }

export function PageHeader({ eyebrow, title, description, actions, children }: { eyebrow?: string; title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8">
      {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="h-serif text-[2rem] leading-tight sm:text-[2.4rem]">{title}</h1>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {description && <p className="mt-2 max-w-2xl text-subtle">{description}</p>}
      {children}
    </header>
  );
}
export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mb-10", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-border pb-2"><h2 className="text-sm font-semibold">{title}</h2>{aside && <div className="text-xs text-subtle">{aside}</div>}</div>
      {children}
    </section>
  );
}
export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <div className={cn("mx-auto w-full px-5 py-8 sm:px-8 sm:py-12", wide ? "max-w-6xl" : "max-w-4xl")}>{children}</div>;
}
export function TabBar<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string; icon?: ReactNode }[] }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cn("-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-1.5 text-sm transition-colors", value === t.id ? "border-fg font-medium" : "border-transparent text-subtle hover:text-fg")}>
          {t.icon}{t.label}
        </button>
      ))}
    </div>
  );
}
export function Crumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm text-subtle">
      {items.map((c, i) => (
        <span key={i} className="flex min-w-0 items-center gap-1">
          {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />}
          {c.href ? <Link href={c.href} className="truncate hover:text-fg">{c.label}</Link> : <span className="truncate text-fg">{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function useNow(interval = 1000, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), interval); return () => clearInterval(t); }, [interval, active]);
  return now;
}
export function useDebounced<T>(v: T, ms = 200) {
  const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]); return d;
}
