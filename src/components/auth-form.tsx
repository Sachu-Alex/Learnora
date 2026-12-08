"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { Loader2 } from "lucide-react";

const email = z.string().trim().email("Enter a valid email address");
const password = z.string().min(8, "Use at least 8 characters");
const schemas = {
  login: z.object({ email, password: z.string().min(1, "Enter your password") }),
  register: z.object({ name: z.string().trim().min(1, "Tell us what to call you").max(60), email, password }),
  forgot: z.object({ email }),
  reset: z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" }),
};
type Mode = keyof typeof schemas;
const copy: Record<Mode, { title: string; sub: string; cta: string }> = {
  login: { title: "Welcome back", sub: "Sign in to pick up where you left off.", cta: "Sign in" },
  register: { title: "Create your workspace", sub: "Your curriculum is loaded the moment you sign in.", cta: "Create account" },
  forgot: { title: "Reset your password", sub: "We’ll email you a link to choose a new one.", cta: "Send reset link" },
  reset: { title: "Choose a new password", sub: "You’ll be signed in afterwards.", cta: "Update password" },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter(); const sp = useSearchParams();
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(sp.get("error") === "link" ? { kind: "error", text: "That link is invalid or has expired. Request a new one." } : null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<any>({ resolver: zodResolver(schemas[mode] as z.ZodType<any>) });
  const sb = supabase();
  const site = typeof window !== "undefined" ? (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin) : "";

  async function submit(v: any) {
    setMsg(null);
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email: v.email, password: v.password });
      if (error) return setMsg({ kind: "error", text: error.message });
      const next = sp.get("next"); router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/"); router.refresh();
    } else if (mode === "register") {
      const { data, error } = await sb.auth.signUp({ email: v.email, password: v.password, options: { data: { display_name: v.name }, emailRedirectTo: `${site}/auth/callback` } });
      if (error) return setMsg({ kind: "error", text: error.message });
      if (data.session) { router.replace("/"); router.refresh(); } else setMsg({ kind: "ok", text: "Check your inbox to confirm your email, then sign in." });
    } else if (mode === "forgot") {
      const { error } = await sb.auth.resetPasswordForEmail(v.email, { redirectTo: `${site}/auth/callback?next=/reset-password` });
      setMsg(error ? { kind: "error", text: error.message } : { kind: "ok", text: "If that address has an account, a reset link is on its way." });
    } else {
      const { error } = await sb.auth.updateUser({ password: v.password });
      if (error) return setMsg({ kind: "error", text: error.message });
      router.replace("/"); router.refresh();
    }
  }
  const field = (name: string, label: string, type = "text", auto?: string) => (
    <div>
      <label htmlFor={name} className="mb-1 block text-xs font-medium text-subtle">{label}</label>
      <input id={name} type={type} autoComplete={auto} className="input" aria-invalid={!!errors[name]} {...register(name)} />
      {errors[name] && <p className="mt-1 text-xs text-danger">{String(errors[name]?.message)}</p>}
    </div>
  );
  return (
    <div className="w-full max-w-sm">
      <h1 className="h-serif text-3xl">{copy[mode].title}</h1>
      <p className="mt-1.5 text-sm text-subtle">{copy[mode].sub}</p>
      <form onSubmit={handleSubmit(submit)} className="mt-7 space-y-4" noValidate>
        {mode === "register" && field("name", "Name", "text", "name")}
        {mode !== "reset" && field("email", "Email", "email", "email")}
        {(mode === "login" || mode === "register") && field("password", "Password", "password", mode === "login" ? "current-password" : "new-password")}
        {mode === "reset" && <>{field("password", "New password", "password", "new-password")}{field("confirm", "Confirm password", "password", "new-password")}</>}
        {msg && <p role="alert" className={`rounded border px-3 py-2 text-sm ${msg.kind === "error" ? "border-danger/40 text-danger" : "border-accent/40 text-accent"}`}>{msg.text}</p>}
        <button className="btn btn-primary w-full py-2" disabled={isSubmitting}>{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{copy[mode].cta}</button>
      </form>
      <div className="mt-6 flex justify-between text-sm text-subtle">
        {mode === "login" && <><Link className="hover:text-fg" href="/forgot-password">Forgot password?</Link><Link className="hover:text-fg" href="/register">Create account</Link></>}
        {mode === "register" && <Link className="hover:text-fg" href="/login">Already have an account? Sign in</Link>}
        {mode === "forgot" && <Link className="hover:text-fg" href="/login">Back to sign in</Link>}
      </div>
    </div>
  );
}
