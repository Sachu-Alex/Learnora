"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LogOut, Trash2 } from "lucide-react";
import { useData } from "@/components/data-provider";
import { Modal, Page, PageHeader, Section } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { BUCKET } from "@/lib/storage";

const schema = z.object({ password: z.string().min(8, "Use at least 8 characters"), confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
const WIPE = ["recent_pages", "focus_items", "bookmarks", "learning_milestones", "study_sessions", "learning_resources", "project_evidence", "project_criteria_progress", "project_item_progress", "project_progress", "project_checklist_items", "note_relations", "note_tags", "notes", "checklist_progress", "learning_checklist_items", "topic_progress"];

export default function Account() {
  const d = useData(); const router = useRouter(); const sb = supabase();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const [wipe, setWipe] = useState(false); const [confirmText, setConfirmText] = useState(""); const [busy, setBusy] = useState(false);
  const change = handleSubmit(async (v) => { const { error } = await sb.auth.updateUser({ password: v.password }); if (error) d.a.toast(error.message, "error"); else { d.a.toast("Password updated"); reset(); } });
  const out = async (scope: "local" | "global") => { await sb.auth.signOut({ scope }); router.replace("/login"); router.refresh(); };
  const erase = async () => {
    setBusy(true);
    try {
      const files: string[] = []; const walk = async (prefix: string) => { const l = await sb.storage.from(BUCKET).list(prefix, { limit: 1000 }); for (const f of l.data ?? []) { if (f.id) files.push(`${prefix}/${f.name}`); else await walk(`${prefix}/${f.name}`); } };
      await walk(d.userId); for (let i = 0; i < files.length; i += 100) await sb.storage.from(BUCKET).remove(files.slice(i, i + 100));
      for (const t of WIPE) { const col = "user_id"; const r = await sb.from(t).delete().eq(col, d.userId); if (r.error) throw new Error(`${t}: ${r.error.message}`); }
      d.a.toast("All learning data erased"); await d.a.reload(); setWipe(false); setConfirmText("");
    } catch (e: any) { d.a.toast(e.message, "error"); } finally { setBusy(false); }
  };
  return (
    <Page>
      <PageHeader eyebrow="Settings" title="Account" />
      <Section title="Sign-in"><p className="text-sm"><span className="text-subtle">Email</span> <span className="ml-2 font-medium">{d.email}</span></p>
        <div className="mt-4 flex flex-wrap gap-2"><button className="btn" onClick={() => out("local")}><LogOut className="h-4 w-4" />Sign out</button><button className="btn" onClick={() => out("global")}>Sign out of all devices</button></div></Section>
      <Section title="Change password">
        <form onSubmit={change} className="max-w-sm space-y-3" noValidate>
          <label className="block text-xs font-medium text-subtle">New password<input type="password" autoComplete="new-password" className="input mt-1" {...register("password")} />{errors.password && <span className="mt-1 block text-danger">{errors.password.message}</span>}</label>
          <label className="block text-xs font-medium text-subtle">Confirm<input type="password" autoComplete="new-password" className="input mt-1" {...register("confirm")} />{errors.confirm && <span className="mt-1 block text-danger">{errors.confirm.message}</span>}</label>
          <button className="btn btn-primary" disabled={isSubmitting}>Update password</button>
        </form>
      </Section>
      <Section title="Danger zone">
        <p className="mb-3 max-w-xl text-sm text-subtle">Erase all progress, notes, resources (including uploaded files), sessions and evidence. The curriculum and your login remain. Deleting the login itself needs an administrator action in the Supabase dashboard (Authentication → Users).</p>
        <button className="btn btn-danger border-danger/40" onClick={() => setWipe(true)}><Trash2 className="h-4 w-4" />Erase my learning data</button>
      </Section>
      <Modal open={wipe} onOpenChange={setWipe} title="Erase all learning data?" description="This cannot be undone. Consider exporting first (Preferences → Export).">
        <label className="block text-xs font-medium text-subtle">Type <b>ERASE</b> to confirm<input className="input mt-1" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} /></label>
        <div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={() => setWipe(false)}>Cancel</button><button className="btn border-danger bg-danger text-white hover:bg-danger/90" disabled={confirmText !== "ERASE" || busy} onClick={erase}>{busy ? "Erasing…" : "Erase everything"}</button></div>
      </Modal>
    </Page>
  );
}
