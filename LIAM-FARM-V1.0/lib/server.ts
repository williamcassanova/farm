import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { url, key } from "./supabase";
export async function serverClient() {
  if (!url || !key) throw new Error("Supabase belum dikonfigurasi.");
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values)
          jar.set(name, value, options);
      },
    },
  });
}
