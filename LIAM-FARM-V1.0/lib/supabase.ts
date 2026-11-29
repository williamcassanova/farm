import { createBrowserClient } from "@supabase/ssr";

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);
export function browserClient() {
  if (!url || !key) throw new Error("Supabase belum dikonfigurasi.");
  return createBrowserClient(url, key);
}
