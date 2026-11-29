import { configured } from "../../../lib/supabase";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { serverClient } from "../../../lib/server";
import { mutation, validateFields } from "../../../lib/records";
import { type Module } from "../../../lib/modules";
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json(
      { error: "Asal permintaan tidak valid." },
      { status: 403 },
    );
  if (Number(request.headers.get("content-length")) > 200000)
    return NextResponse.json({ error: "Data terlalu besar." }, { status: 413 });
  const input = mutation.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  const { id, version, farm, archive, count } = input.data;
  const requestedTable = input.data.table;
  if (!configured)
    return NextResponse.json(
      { error: "Penyimpanan awan belum dikonfigurasi." },
      { status: 503 },
    );
  const client = await serverClient();
  const user = (await client.auth.getUser()).data.user;
  if (!user)
    return NextResponse.json({ error: "Silakan masuk lagi." }, { status: 401 });
  if (input.data.expectedUser && input.data.expectedUser !== user.id)
    return NextResponse.json(
      { error: "Masuk sebagai pemilik catatan yang dibuat tanpa koneksi." },
      { status: 409 },
    );
  if (requestedTable === "schedule_occurrences") {
    const body = z
      .object({
        action: z
          .enum(["move", "snooze", "rename", "restore", "complete", "skip"])
          .optional(),
        status: z.enum(["Selesai", "Dilewati"]).optional(),
        label: z.string().trim().max(160).nullish(),
        at_time: z.iso.datetime({ offset: true }).nullish(),
      })
      .safeParse(input.data.data);
    if (!id || !body.success || (!body.data.action && !body.data.status))
      return NextResponse.json(
        { error: "Tindakan kalender tidak valid." },
        { status: 400 },
      );
    const action =
      body.data.action ||
      (body.data.status === "Selesai" ? "complete" : "skip");
    const { data: current } = await client
      .from(requestedTable)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!current)
      return NextResponse.json(
        { error: "Kejadian tidak tersedia atau izin akses dicabut." },
        { status: 409 },
      );
    const matches =
      (action === "complete" && current.status === "Selesai") ||
      (action === "skip" && current.status === "Dilewati") ||
      (action === "move" &&
        body.data.at_time &&
        Date.parse(current.moved_to) === Date.parse(body.data.at_time)) ||
      (action === "snooze" &&
        body.data.at_time &&
        Date.parse(current.snoozed_until) === Date.parse(body.data.at_time)) ||
      (action === "rename" &&
        current.custom_title === (body.data.label || null)) ||
      (action === "restore" &&
        current.status === "Terjadwal" &&
        !current.moved_to &&
        !current.custom_title &&
        !current.snoozed_until);
    if (matches) return NextResponse.json({ rows: [current] });
    if (version && current.updated_at !== version)
      return NextResponse.json(
        { error: "Kejadian telah berubah di server.", current },
        { status: 409 },
      );
    const { data, error } = await client.rpc("edit_occurrence", {
      target: id,
      version: version || current.updated_at,
      action,
      at_time: body.data.at_time || null,
      label: body.data.label || null,
    });
    if (data?.id && !error) return NextResponse.json({ rows: [data] });
    return NextResponse.json(
      {
        error: error
          ? "Perubahan kalender ditolak. Periksa waktu dan status."
          : "Kejadian telah berubah atau izin akses dicabut.",
        ...(error ? {} : { current }),
      },
      { status: error ? 422 : 409 },
    );
  }
  const table = requestedTable as Module;
  let data;
  try {
    data =
      archive === undefined
        ? validateFields(table, input.data.data)
        : { archived_at: archive ? new Date().toISOString() : null };
  } catch {
    return NextResponse.json(
      { error: "Periksa nilai dan kolom wajib." },
      { status: 400 },
    );
  }
  if (id && version) {
    const { data: row, error } = await client
      .from(table)
      .update(data)
      .eq("id", id)
      .eq("updated_at", version)
      .select()
      .maybeSingle();
    if (error)
      return NextResponse.json(
        { error: "Perubahan ditolak. Periksa data, stok, dan izin." },
        { status: 422 },
      );
    if (!row) {
      const { data: current } = await client
        .from(table)
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (
        current &&
        archive === undefined &&
        Object.entries(data).every(([key, value]) => current[key] === value)
      )
        return NextResponse.json({ rows: [current] });
      return NextResponse.json(
        { error: "Data telah berubah. Muat ulang sebelum menyimpan.", current },
        { status: 409 },
      );
    }
    return NextResponse.json({ rows: [row] });
  }
  if (
    archive !== undefined ||
    ((count || 1) > 1 && table !== "agricultural_units") ||
    (table !== "farms" && !farm)
  )
    return NextResponse.json(
      { error: "Permintaan tidak valid." },
      { status: 400 },
    );
  const entries = Array.from({ length: count || 1 }, (_, i) => ({
    ...data,
    ...(table === "farms" ? {} : { farm_id: farm }),
    ...(id ? { id } : {}),
    ...((count || 1) > 1
      ? {
          name: `${data.name} ${i + 1}`,
          code: data.code ? `${data.code}-${i + 1}` : null,
          x: 20 + (i % 8) * 100,
          y: 20 + Math.floor(i / 8) * 65,
        }
      : {}),
  }));
  const { data: rows, error } = await client
    .from(table)
    .insert(entries)
    .select();
  if (error?.code === "23505" && id && count === undefined) {
    const { data: existing } = await client
      .from(table)
      .select()
      .eq("id", id)
      .maybeSingle();
    if (
      existing &&
      Object.entries(entries[0]).every(
        ([column, value]) => existing[column] === value,
      )
    )
      return NextResponse.json({ rows: [existing] });
  }
  if (error)
    return NextResponse.json(
      { error: "Penyimpanan ditolak. Periksa data, kode, stok, dan izin." },
      { status: 422 },
    );
  return NextResponse.json({ rows });
}
