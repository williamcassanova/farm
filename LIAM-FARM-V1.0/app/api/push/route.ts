import { configured } from "../../../lib/supabase";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serverClient } from "../../../lib/server";
import { allowedEndpoint, sendPush } from "../../../lib/push";
const schema = z.object({
  action: z.enum(["enable", "disable", "test"]),
  subscription: z.object({
    endpoint: z.string().url().max(1800).refine(allowedEndpoint),
    keys: z.object({
      p256dh: z.string().regex(/^[\w-]{87}$/),
      auth: z.string().regex(/^[\w-]{22}$/),
    }),
  }),
});
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json(
      { error: "Asal permintaan tidak valid." },
      { status: 403 },
    );
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return NextResponse.json(
      { error: "Langganan tidak valid atau layanan push belum didukung." },
      { status: 400 },
    );
  if (!configured)
    return NextResponse.json(
      { error: "Penyimpanan awan belum dikonfigurasi." },
      { status: 503 },
    );
  const client = await serverClient(),
    {
      data: { user },
    } = await client.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Silakan masuk." }, { status: 401 });
  const {
    action,
    subscription: { endpoint, keys },
  } = input.data;
  const table = client.from("push_subscriptions");
  if (action === "test") {
    const { data } = await table
      .select("*")
      .eq("endpoint", endpoint)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!data)
      return NextResponse.json(
        { error: "Daftarkan perangkat terlebih dahulu." },
        { status: 404 },
      );
    const limit = await client.rpc("reserve_push_test");
    if (!limit.data)
      return NextResponse.json(
        { error: "Tunggu satu menit sebelum mengirim lagi." },
        { status: 429 },
      );
    try {
      await sendPush(data, {
        title: "LIAM FARM",
        body: "Notifikasi uji perangkat Anda.",
        url: "/?view=schedules",
      });
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410)
        await table.delete().eq("id", data.id);
      return NextResponse.json(
        {
          error:
            "Pengiriman gagal. Periksa konfigurasi VAPID atau daftarkan perangkat kembali.",
        },
        { status: 502 },
      );
    }
  } else {
    const result =
      action === "enable"
        ? await table.upsert(
            {
              user_id: user.id,
              endpoint,
              p256dh: keys.p256dh,
              auth_key: keys.auth,
            },
            { onConflict: "endpoint" },
          )
        : await table.delete().eq("endpoint", endpoint).eq("user_id", user.id);
    if (result.error)
      return NextResponse.json(
        { error: "Pengaturan perangkat tidak dapat disimpan." },
        { status: 422 },
      );
  }
  return NextResponse.json({ ok: true });
}
