export default function Setup() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24">
      <p className="eyebrow">Learnora · setup</p>
      <h1 className="h-serif mt-2 text-3xl">Connect Supabase to continue</h1>
      <p className="mt-4 text-subtle">This deployment has no Supabase credentials yet. Add these environment variables, then restart (locally) or redeploy (Vercel):</p>
      <pre className="mt-4 overflow-x-auto rounded-md border border-border bg-muted p-4 text-[13px]">{`NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable (anon) key>`}</pre>
      <p className="mt-4 text-sm text-subtle">Then run <code className="rounded-sm bg-muted px-1">supabase/migrations/0001_schema.sql</code> and <code className="rounded-sm bg-muted px-1">supabase/seed.sql</code> in the Supabase SQL editor. The README walks through each step.</p>
    </main>
  );
}
