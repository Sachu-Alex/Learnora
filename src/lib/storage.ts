import { supabase } from "./supabase";
import type { ResourceKind } from "./types";

export const BUCKET = "learnora-files";
export const MAX_BYTES = 50 * 1024 * 1024;
const cache = new Map<string, { url: string; exp: number }>();

export function kindFromFile(name: string, mime: string): ResourceKind | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (ext === "docx") return "docx";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return "image";
  if (["md", "markdown"].includes(ext)) return "markdown";
  if (["txt", "log", "csv", "json", "yaml", "yml"].includes(ext) || mime.startsWith("text/")) return "text";
  return null;
}
export const kindFromUrl = (u: string): ResourceKind => {
  try { const h = new URL(u).hostname.replace(/^www\./, ""); if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) return "youtube"; if (/(^|\.)github\.com$/.test(h)) return "github"; } catch {}
  return "link";
};
export const youtubeId = (u: string) => { try { const x = new URL(u); return x.hostname.includes("youtu.be") ? x.pathname.slice(1) : x.searchParams.get("v") ?? x.pathname.split("/").filter(Boolean).pop() ?? null; } catch { return null; } };

export async function uploadFile(userId: string, file: File, folder: string) {
  if (file.size > MAX_BYTES) throw new Error(`“${file.name}” is larger than 50 MB.`);
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-90);
  const path = `${userId}/${folder}/${crypto.randomUUID()}-${safe}`;
  const { error } = await supabase().storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}
export async function signedUrl(path: string, download?: string | boolean) {
  const key = path + String(download);
  const hit = cache.get(key); if (hit && hit.exp > Date.now()) return hit.url;
  const { data, error } = await supabase().storage.from(BUCKET).createSignedUrl(path, 3600, download ? { download } : undefined);
  if (error || !data) throw new Error(error?.message ?? "Could not create link");
  cache.set(key, { url: data.signedUrl, exp: Date.now() + 50 * 60_000 });
  return data.signedUrl;
}
export const removeFile = (path: string) => supabase().storage.from(BUCKET).remove([path]);
export const fmtBytes = (n?: number | null) => (n == null ? "" : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);
