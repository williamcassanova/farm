"use client";
import { useCallback, useEffect, useState } from "react";
import { browserClient } from "../lib/supabase";
import { Modal } from "./ui";
import type { Row } from "../lib/modules";
const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
export default function SaleReceipt({
  row,
  close,
  updated,
}: {
  row: Row;
  close: () => void;
  updated: () => void;
}) {
  const [lines, setLines] = useState<Row[]>([]),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState("Memuat penjualan…"),
    [confirm, setConfirm] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await browserClient()
      .from("sales")
      .select("*,harvests(name,measure)")
      .eq("order_id", row.order_id)
      .order("id");
    setLines(data || []);
    setMessage(error ? "Penjualan tidak dapat dimuat." : "");
  }, [row.order_id]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  async function edit(payment: string | null, archive: boolean | null) {
    setPending(true);
    setMessage("");
    const { error } = await browserClient().rpc("update_sale_order", {
      target: row.order_id,
      payment,
      archive,
    });
    if (error)
      setMessage(
        "Perubahan ditolak. Pastikan stok tersedia dan periksa izin kebun.",
      );
    else {
      await load();
      updated();
    }
    setPending(false);
    setConfirm(false);
  }
  const active = lines.some((line) => !line.archived_at);
  return (
    <Modal title={`Rincian penjualan · ${row.name}`} close={close}>
      <div className="editor">
        {lines.map((line) => {
          const product = line.harvests as {
            name: string;
            measure: string;
          } | null;
          return (
            <div className="record" key={line.id}>
              <div>
                <strong>{product?.name || line.name}</strong>
                <p>
                  {String(line.quantity)} {product?.measure} ·{" "}
                  {String(line.status)}
                </p>
              </div>
              <span>{idr.format(BigInt(String(line.amount)))}</span>
            </div>
          );
        })}
        {lines.length > 0 && (
          <strong>
            Total{" "}
            {idr.format(
              lines.reduce(
                (sum, line) => sum + BigInt(String(line.amount)),
                BigInt(0),
              ),
            )}
          </strong>
        )}
        {message && <p role="status">{message}</p>}
        {lines.length > 0 && (
          <div className="actions">
            {active && (
              <>
                <button
                  className="outline"
                  disabled={pending}
                  onClick={() => void edit("Lunas", null)}
                >
                  Tandai lunas
                </button>
                <button
                  className="outline"
                  disabled={pending}
                  onClick={() => void edit("Belum lunas", null)}
                >
                  Tandai belum lunas
                </button>
              </>
            )}
            {confirm ? (
              <>
                <button
                  className="outline"
                  disabled={pending}
                  onClick={() => void edit(null, active)}
                >
                  {active
                    ? "Konfirmasi arsipkan semua"
                    : "Konfirmasi pulihkan semua"}
                </button>
                <button className="outline" onClick={() => setConfirm(false)}>
                  Batal
                </button>
              </>
            ) : (
              <button
                className="outline"
                disabled={pending}
                onClick={() => setConfirm(true)}
              >
                {active ? "Arsipkan penjualan" : "Pulihkan penjualan"}
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
