import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serverClient } from "../../../lib/server";
import { key, url } from "../../../lib/supabase";

const removal = z.object({
  confirmation: z.literal("HAPUS AKUN"),
  password: z.string().min(1).max(1024),
});
export async function DELETE(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json(
      { error: "Asal permintaan tidak valid." },
      { status: 403 },
    );
  const parsed = removal.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Konfirmasi atau kata sandi belum lengkap." },
      { status: 400 },
    );
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !secret)
    return NextResponse.json(
      { error: "Penghapusan akun belum dikonfigurasi." },
      { status: 503 },
    );
  const client = await serverClient(),
    {
      data: { user },
    } = await client.auth.getUser();
  if (!user?.email)
    return NextResponse.json(
      { error: "Silakan masuk dengan akun email." },
      { status: 401 },
    );
  const options = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  };
  const verify = createClient(url, key, options);
  const { data, error } = await verify.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.password,
  });
  if (error || data.user?.id !== user.id)
    return NextResponse.json(
      { error: "Kata sandi tidak dapat diverifikasi." },
      { status: 403 },
    );
  const admin = createClient(url, secret, options);
  const deletion = await admin.auth.admin.deleteUser(user.id);
  if (deletion.error)
    return NextResponse.json(
      { error: "Penghapusan akun gagal. Data belum dikonfirmasi terhapus." },
      { status: 502 },
    );
  await client.auth.signOut({ scope: "local" }).catch(() => {});
  return NextResponse.json({ ok: true });
}
