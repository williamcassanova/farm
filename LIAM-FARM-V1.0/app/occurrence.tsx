"use client";
import { useState, type FormEvent } from "react";
import type { Row } from "../lib/modules";
import { Modal } from "./ui";
export default function Occurrence({
  row,
  close,
  save,
  message,
}: {
  row: Row;
  close: () => void;
  message: string;
  save: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [action, setAction] = useState("rename"),
    [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const date = String(form.get("date") || "");
    setBusy(true);
    try {
      await save({
        action,
        label: form.get("label") || null,
        at_time:
          action === "snooze"
            ? new Date(
                Date.now() + Number(form.get("minutes")) * 60000,
              ).toISOString()
            : date
              ? `${date}:00+08:00`
              : null,
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Ubah satu kejadian" close={close}>
      <form className="editor" onSubmit={submit}>
        <p>
          Perubahan ini hanya berlaku untuk kejadian yang dipilih. Waktu
          menggunakan WITA.
        </p>
        <label>
          Tindakan
          <select value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="rename">Ganti judul</option>
            {row.status === "Terjadwal" && (
              <>
                <option value="move">Jadwalkan ulang</option>
                <option value="snooze">Tunda pengingat</option>
                <option value="skip">Lewati kejadian</option>
              </>
            )}
            <option value="restore">Pulihkan jadwal semula</option>
          </select>
        </label>
        {action === "rename" && (
          <label>
            Judul pengganti
            <input
              name="label"
              maxLength={160}
              defaultValue={String(row.custom_title || "")}
            />
          </label>
        )}
        {action === "move" && (
          <label>
            Tanggal dan waktu baru
            <input name="date" required type="datetime-local" />
          </label>
        )}
        {action === "snooze" && (
          <label>
            Tunda pengingat selama
            <select name="minutes">
              <option value="15">15 menit</option>
              <option value="60">1 jam</option>
              <option value="1440">1 hari</option>
            </select>
          </label>
        )}
        {message && <p role="status">{message}</p>}
        <button className="primary" disabled={busy}>
          Simpan perubahan
        </button>
      </form>
    </Modal>
  );
}
