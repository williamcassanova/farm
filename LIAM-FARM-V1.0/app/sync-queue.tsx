"use client";
import { useEffect, useState } from "react";
import { offline, resolvePending, sync, type Pending } from "../lib/offline";
import { modules, type Module } from "../lib/modules";
import { Modal } from "./ui";
const dictionary: Record<string, string> = {
  status: "Status",
  action: "Tindakan",
  at_time: "Waktu pengganti",
  label: "Judul pengganti",
  name: "Nama",
  notes: "Catatan",
  date: "Tanggal",
  amount: "Jumlah",
  quantity: "Kuantitas",
};
const actionLabels: Record<string, string> = {
  complete: "Selesai",
  skip: "Lewati",
  rename: "Ganti judul",
  move: "Jadwalkan ulang",
  snooze: "Tunda pengingat",
  restore: "Pulihkan",
};
function display(key: string, value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "action")
    return actionLabels[String(value)] || "Perubahan kalender";
  if (key === "at_time" && typeof value === "string")
    return new Date(value).toLocaleString("id-ID", {
      timeZone: "Asia/Makassar",
    });
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
export default function SyncQueue({
  user,
  online,
  close,
  updated,
}: {
  user: string;
  online: boolean;
  close: () => void;
  updated: () => void;
}) {
  const [entries, setEntries] = useState<Pending[]>([]),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [discard, setDiscard] = useState("");
  const load = () =>
    offline.pending.where("user").equals(user).sortBy("created");
  useEffect(() => {
    void offline.pending
      .where("user")
      .equals(user)
      .sortBy("created")
      .then(setEntries);
  }, [user]);
  async function run(
    entry?: Pending,
    decision?: "discard" | "retry" | "replace",
    data?: Record<string, unknown>,
  ) {
    setBusy(true);
    setMessage("");
    try {
      if (entry && decision)
        await resolvePending(user, entry.id, decision, data);
      if (online && decision !== "discard") await sync(user);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Sinkronisasi gagal.",
      );
    } finally {
      setEntries(await load());
      setBusy(false);
      setDiscard("");
      updated();
    }
  }
  return (
    <Modal title="Antrean sinkronisasi" close={close}>
      <div className="editor">
        <p>
          Perubahan disimpan di perangkat ini sampai server menerimanya. Periksa
          kedua versi sebelum menyelesaikan konflik.
        </p>
        {!entries.length && <p>Antrean kosong.</p>}
        {entries.map((entry) => {
          const table = String(entry.payload.table) as Module,
            local = entry.payload.data as Record<string, unknown>,
            current = entry.conflict?.current;
          const label = Object.hasOwn(modules, table)
            ? modules[table].singular
            : "Kejadian kalender";
          return (
            <section className="queue-item" key={entry.id}>
              <strong>
                {label} · {String(local?.name || local?.label || "Perubahan")}
              </strong>
              <p>
                {entry.conflict?.message ||
                  "Menunggu koneksi atau sinkronisasi."}
              </p>
              {entry.conflict && (
                <dl>
                  {Object.entries(local || {}).map(([key, value]) => (
                    <div key={key}>
                      <dt>
                        {(Object.hasOwn(modules, table)
                          ? modules[table].fields.find((f) => f.key === key)
                              ?.label
                          : undefined) ||
                          dictionary[key] ||
                          "Nilai"}
                      </dt>
                      <dd>
                        Perangkat · {display(key, value)}
                        {current && (
                          <>
                            <br />
                            Server ·{" "}
                            {display(
                              key === "label"
                                ? "custom_title"
                                : key === "at_time"
                                  ? "effective_at"
                                  : key,
                              current[
                                key === "label"
                                  ? "custom_title"
                                  : key === "at_time"
                                    ? "effective_at"
                                    : key
                              ],
                            )}
                          </>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {entry.conflict &&
                ["transactions", "harvests", "journal_entries"].includes(
                  table,
                ) && (
                  <form
                    className="editor"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget),
                        changes = Object.fromEntries(
                          [...data.entries()].map(([key, value]) => [
                            key,
                            ["amount", "quantity"].includes(key)
                              ? Number(value)
                              : String(value),
                          ]),
                        );
                      void run(entry, current ? "replace" : "retry", {
                        ...local,
                        ...changes,
                      });
                    }}
                  >
                    <div className="form-grid">
                      {table === "transactions" && (
                        <label>
                          Jumlah baru (Rp)
                          <input
                            name="amount"
                            type="number"
                            min={0}
                            step={1}
                            defaultValue={Number(local.amount)}
                            required
                          />
                        </label>
                      )}
                      {table === "harvests" && (
                        <label>
                          Kuantitas baru
                          <input
                            name="quantity"
                            type="number"
                            min="0.000001"
                            step="any"
                            defaultValue={Number(local.quantity)}
                            required
                          />
                        </label>
                      )}
                      {table === "journal_entries" && (
                        <label>
                          Catatan revisi
                          <textarea
                            name="notes"
                            defaultValue={String(local.notes || "")}
                            required
                          />
                        </label>
                      )}
                    </div>
                    <button className="outline" disabled={!online || busy}>
                      Kirim perubahan yang disesuaikan
                    </button>
                  </form>
                )}
              <div className="actions">
                {entry.conflict &&
                  (current ? (
                    <button
                      className="primary"
                      disabled={!online || busy}
                      onClick={() => void run(entry, "replace")}
                    >
                      Terapkan versi perangkat
                    </button>
                  ) : (
                    <button
                      className="outline"
                      disabled={!online || busy}
                      onClick={() => void run(entry, "retry")}
                    >
                      Coba ulang perubahan
                    </button>
                  ))}
                {discard === entry.id ? (
                  <>
                    <button
                      className="outline danger"
                      disabled={busy}
                      onClick={() => void run(entry, "discard")}
                    >
                      {current ? "Gunakan versi server" : "Konfirmasi buang"}
                    </button>
                    <button className="outline" onClick={() => setDiscard("")}>
                      Batal
                    </button>
                  </>
                ) : (
                  <button
                    className="outline"
                    onClick={() => setDiscard(entry.id)}
                  >
                    Buang perubahan
                  </button>
                )}
              </div>
            </section>
          );
        })}
        {message && <p role="status">{message}</p>}
        <button
          className="outline"
          disabled={busy || !online || !entries.length}
          onClick={() => void run()}
        >
          {busy ? "Menyinkronkan…" : "Sinkronkan sekarang"}
        </button>
      </div>
    </Modal>
  );
}
