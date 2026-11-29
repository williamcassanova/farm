"use client";
import { useState, type FormEvent } from "react";
import { browserClient } from "../lib/supabase";
import { Modal } from "./ui";
import { pdf, workbook, type ReportRow } from "../lib/report";
export default function Reports({
  farm,
  name,
  close,
}: {
  farm: string;
  name: string;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget),
      from = String(form.get("from") || ""),
      to = String(form.get("to") || "");
    if (from && to && from > to) {
      setMessage("Tanggal akhir harus sama dengan atau setelah tanggal awal.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const rows: ReportRow[] = [
        [
          "Tanggal WITA",
          "Nama",
          "Jenis",
          "Kategori",
          "Pembayaran",
          "Jumlah (Rp)",
        ],
      ];
      const client = browserClient();
      for (const table of ["transactions", "sales"]) {
        for (let offset = 0; ; offset += 500) {
          let query = client
            .from(table)
            .select("*")
            .eq("farm_id", farm)
            .is("archived_at", null)
            .order("date")
            .order("id")
            .range(offset, offset + 499);
          if (from) query = query.gte("date", from);
          if (to) query = query.lte("date", to);
          const { data, error } = await query;
          if (error) throw error;
          for (const row of data || [])
            rows.push([
              row.date,
              row.name,
              row.kind || "Pemasukan",
              row.category || "Penjualan",
              row.status,
              Number(row.amount),
            ]);
          if ((data?.length || 0) < 500) break;
        }
      }
      const kind = String(form.get("format")),
        filename = `laporan-liam-farm.${kind}`;
      const blob =
        kind === "pdf"
          ? await pdf(`Laporan keuangan · ${name}`, rows)
          : new Blob([new Uint8Array(workbook(rows))], {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            });
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setMessage(`Laporan diunduh dengan ${rows.length - 1} baris.`);
    } catch {
      setMessage("Laporan tidak dapat dibuat. Periksa koneksi dan izin kebun.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Unduh laporan keuangan" close={close}>
      <form className="editor" onSubmit={run}>
        <p>{name} · Penjualan dan transaksi aktif · Rupiah · WITA</p>
        <div className="form-grid">
          <label>
            Dari tanggal
            <input name="from" type="date" />
          </label>
          <label>
            Sampai tanggal
            <input name="to" type="date" />
          </label>
        </div>
        <label>
          Format berkas
          <select name="format">
            <option value="xlsx">Lembar kerja Excel (.xlsx)</option>
            <option value="pdf">Dokumen PDF (.pdf)</option>
          </select>
        </label>
        {message && <p role="status">{message}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Menyiapkan laporan…" : "Unduh laporan"}
        </button>
      </form>
    </Modal>
  );
}
