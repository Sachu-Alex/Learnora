import { BookMarked } from "lucide-react";
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden flex-col justify-between border-r border-border bg-muted/60 p-12 lg:flex">
        <div className="flex items-center gap-2 text-sm font-medium"><BookMarked className="h-4 w-4 text-accent" /> Learnora</div>
        <div>
          <p className="h-serif text-4xl leading-tight">A quiet workspace for a<br />technical curriculum.</p>
          <p className="mt-4 max-w-sm text-sm text-subtle">Twelve theory topics, four optional bridges and five projects — each with its own page, checklist and notes. Your progress is yours alone.</p>
        </div>
        <p className="text-xs text-subtle">Track B · Technical AI curriculum</p>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">{children}</main>
    </div>
  );
}
