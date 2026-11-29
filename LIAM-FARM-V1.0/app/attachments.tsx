"use client";
import { useCallback, useEffect, useState } from "react";
import { browserClient } from "../lib/supabase";
import { Modal } from "./ui";
import type { Module, Row } from "../lib/modules";
export const attachmentModules: Module[] = [
  "agricultural_units",
  "journal_entries",
  "transactions",
  "harvests",
  "planting_cycles",
  "greenhouse_records",
  "nursery_trays",
  "schedules",
  "sales",
];
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
export default function Attachments({
  table,
  row,
  close,
}: {
  table: Module;
  row: Row;
  close: () => void;
}) {
  const folder = `${row.farm_id}/${table}/${row.id}`;
  const [files, setFiles] = useState<string[]>([]),
    [message, setMessage] = useState("Memuat lampiran…"),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await browserClient()
      .storage.from("liam-private")
      .list(folder, {
        limit: 100,
        sortBy: { column: "created_at", order: "desc" },
      });
    setFiles((data || []).map((item) => item.name));
    setMessage(
      error
        ? "Lampiran tidak dapat dimuat."
        : data?.length
          ? ""
          : "Belum ada lampiran.",
    );
  }, [folder]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  async function upload(file: File) {
    const ext = extensions[file.type];
    if (!ext || file.size > 10485760 || !file.size) {
      setMessage("Pilih foto JPEG, PNG, WebP, atau PDF hingga 10 MB.");
      return;
    }
    const base =
      file.name
        .replace(/\.[^.]*$/, "")
        .replace(/[^A-Za-z0-9_-]/g, "_")
        .slice(0, 70) || "lampiran";
    setBusy(true);
    const { error } = await browserClient()
      .storage.from("liam-private")
      .upload(`${folder}/${crypto.randomUUID()}-${base}.${ext}`, file, {
        upsert: false,
        contentType: file.type,
        cacheControl: "0",
      });
    if (error) setMessage("Unggahan ditolak. Periksa izin dan jenis berkas.");
    else await load();
    setBusy(false);
  }
  async function download(name: string) {
    const { data, error } = await browserClient()
      .storage.from("liam-private")
      .download(`${folder}/${name}`);
    if (error || !data) {
      setMessage("Lampiran tidak dapat diunduh.");
      return;
    }
    const href = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = href;
    link.download = name.slice(37);
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1500);
  }
  async function remove(name: string) {
    setBusy(true);
    const { error } = await browserClient()
      .storage.from("liam-private")
      .remove([`${folder}/${name}`]);
    if (error) setMessage("Lampiran tidak dapat dihapus.");
    else await load();
    setConfirm("");
    setBusy(false);
  }
  return (
    <Modal title={`Lampiran · ${row.name}`} close={close}>
      <div className="editor">
        <label>
          Unggah foto atau PDF
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
        {message && <p role="status">{message}</p>}
        {files.map((name) => (
          <div className="record" key={name}>
            <span>{name.slice(37)}</span>
            <div className="actions">
              <button className="outline" onClick={() => void download(name)}>
                Unduh
              </button>
              {confirm === name ? (
                <>
                  <button
                    className="outline danger"
                    disabled={busy}
                    onClick={() => void remove(name)}
                  >
                    Konfirmasi hapus
                  </button>
                  <button className="outline" onClick={() => setConfirm("")}>
                    Batal
                  </button>
                </>
              ) : (
                <button className="outline" onClick={() => setConfirm(name)}>
                  Hapus
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
