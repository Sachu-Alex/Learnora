"use client";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Download, Monitor, Moon, Sun } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Page, PageHeader, Section } from "@/components/ui";
import { TABLES, CUSTOM, fetchAll, progressSummary } from "@/lib/export";
import { download, toCsv, cn } from "@/lib/utils";

const schema = z.object({
  display_name: z.string().trim().min(1, "Required").max(60),
  daily_target_minutes: z.coerce.number().int().min(5, "At least 5").max(1440, "At most 1440"),
  weekly_target_minutes: z.coerce.number().int().min(5, "At least 5").max(10080, "At most 10080"),
  preferred_session_minutes: z.coerce.number().int().min(5, "At least 5").max(480, "At most 480"),
}).refine((v) => v.weekly_target_minutes >= v.daily_target_minutes, { path: ["weekly_target_minutes"], message: "Weekly target should be at least the daily target" });
type F = z.input<typeof schema>;

export default function Settings() {
  const d = useData(); const { setTheme, theme } = useTheme();
  const { register, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } = useForm<F>({ resolver: zodResolver(schema) as any });
  useEffect(() => { reset({ display_name: d.profile?.display_name ?? "", daily_target_minutes: d.prefs.daily_target_minutes, weekly_target_minutes: d.prefs.weekly_target_minutes, preferred_session_minutes: d.prefs.preferred_session_minutes }); }, [d.profile, d.prefs, reset]);
  const [dataset, setDataset] = useState("summary"); const [busy, setBusy] = useState(false);
  const save = handleSubmit(async (v: any) => { await d.a.saveProfile(v.display_name); await d.a.savePrefs({ daily_target_minutes: v.daily_target_minutes, weekly_target_minutes: v.weekly_target_minutes, preferred_session_minutes: v.preferred_session_minutes }); d.a.toast("Preferences saved"); });
  const stamp = new Date().toISOString().slice(0, 10);
  const exportJson = async () => { setBusy(true); try { const data = await fetchAll(d.userId); const { rows, overall } = progressSummary(d); download(`learnora-export-${stamp}.json`, JSON.stringify({ exported_at: new Date().toISOString(), summary: { overall, topics: rows }, ...data }, null, 2), "application/json"); } catch (e: any) { d.a.toast(e.message, "error"); } finally { setBusy(false); } };
  const exportCsv = async () => { setBusy(true); try { if (dataset === "summary") download(`learnora-progress-${stamp}.csv`, toCsv(progressSummary(d).rows), "text/csv"); else { const data = await fetchAll(d.userId); download(`learnora-${dataset}-${stamp}.csv`, toCsv(data[dataset] ?? []), "text/csv"); } } catch (e: any) { d.a.toast(e.message, "error"); } finally { setBusy(false); } };
  const themes = [["light", "Light", <Sun key="s" className="h-4 w-4" />], ["dark", "Dark", <Moon key="m" className="h-4 w-4" />], ["system", "System", <Monitor key="y" className="h-4 w-4" />]] as const;
  const num = (name: keyof F, label: string, unit: string) => (
    <label className="block text-xs font-medium text-subtle">{label}<div className="mt-1 flex items-center gap-2"><input type="number" inputMode="numeric" className="input w-28" aria-invalid={!!errors[name]} {...register(name)} /><span className="font-normal">{unit}</span></div>{errors[name] && <span className="mt-1 block text-danger">{String(errors[name]?.message)}</span>}</label>
  );
  return (
    <Page>
      <PageHeader eyebrow="Settings" title="Preferences" />
      <form onSubmit={save}>
        <Section title="Profile"><label className="block max-w-sm text-xs font-medium text-subtle">Display name<input className="input mt-1" {...register("display_name")} aria-invalid={!!errors.display_name} />{errors.display_name && <span className="mt-1 block text-danger">{errors.display_name.message}</span>}</label></Section>
        <Section title="Appearance">
          <div role="radiogroup" aria-label="Theme" className="flex gap-2">{themes.map(([v, l, i]) => <button type="button" key={v} role="radio" aria-checked={(theme ?? "system") === v} onClick={() => { setTheme(v); d.a.savePrefs({ theme: v }); }} className={cn("btn gap-2", (theme ?? "system") === v && "border-accent bg-accent/10 text-accent")}>{i}{l}</button>)}</div>
        </Section>
        <Section title="Study targets" aside="used by Home and Study Sessions">
          <div className="flex flex-wrap gap-x-10 gap-y-4">{num("daily_target_minutes", "Daily target", "minutes")}{num("weekly_target_minutes", "Weekly target", "minutes")}{num("preferred_session_minutes", "Preferred session", "minutes")}</div>
        </Section>
        <button className="btn btn-primary" disabled={!isDirty || isSubmitting}>Save changes</button>
      </form>
      <Section title="Export your data" className="mt-12" aside="your records only">
        <p className="mb-4 max-w-xl text-sm text-subtle">Download a complete JSON export (progress, notes with full content, resources metadata, sessions, evidence…) or a CSV of one dataset. Uploaded files stay in storage and can be downloaded from Resources.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn" onClick={exportJson} disabled={busy}><Download className="h-4 w-4" />Everything (JSON)</button>
          <span className="mx-1 text-subtle">or</span>
          <select className="input !w-auto" aria-label="CSV dataset" value={dataset} onChange={(e) => setDataset(e.target.value)}><option value="summary">Progress summary</option>{[...TABLES, ...CUSTOM].map((t) => <option key={t} value={t}>{t}</option>)}</select>
          <button className="btn" onClick={exportCsv} disabled={busy}><Download className="h-4 w-4" />CSV</button>
        </div>
      </Section>
    </Page>
  );
}
