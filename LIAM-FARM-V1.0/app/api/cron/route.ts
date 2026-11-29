import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { sendPush } from "../../../lib/push";
export const maxDuration = 45;
export async function POST(request: NextRequest) {
  const expected = process.env.CRON_SECRET,
    incoming = request.headers.get("authorization") || "";
  if (
    !expected ||
    expected.length < 32 ||
    Buffer.byteLength(incoming) !== Buffer.byteLength("Bearer " + expected) ||
    !timingSafeEqual(Buffer.from(incoming), Buffer.from("Bearer " + expected))
  )
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    return NextResponse.json(
      { error: "Konfigurasi basis data belum lengkap." },
      { status: 503 },
    );
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (new Date().getUTCMinutes() % 15 === 0)
    await client.rpc("refresh_schedules");
  const { data, error } = await client.rpc("claim_push_jobs");
  if (error)
    return NextResponse.json(
      { error: "Antrean pengingat tidak tersedia." },
      { status: 503 },
    );
  let delivered = 0,
    failed = 0;
  for (let i = 0; i < (data || []).length; i += 10)
    await Promise.all(
      data
        .slice(i, i + 10)
        .map(
          async (job: {
            job_id: string;
            occurrence_id: string;
            attempt: number;
            endpoint: string;
            p256dh: string;
            auth_key: string;
            title: string;
          }) => {
            let outcome = "delivered";
            try {
              await sendPush(job, {
                title: "Pengingat LIAM FARM",
                body: job.title,
                url: `/?view=schedules&occurrence=${job.occurrence_id}`,
                tag: job.job_id,
              });
              delivered++;
            } catch (e) {
              const status = (e as { statusCode?: number }).statusCode;
              outcome = status === 404 || status === 410 ? "expired" : "retry";
              failed++;
            }
            await client.rpc("finish_push_job", {
              target: job.job_id,
              seq: job.attempt,
              outcome,
            });
          },
        ),
    );
  return NextResponse.json({ delivered, failed });
}
