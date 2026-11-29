"use client";
import { useEffect, useState, type FormEvent } from "react";
import { browserClient } from "../lib/supabase";
import { Modal } from "./ui";
const blank = () => ({
  id: crypto.randomUUID(),
  harvest_id: "",
  quantity: "",
  unit_price: "",
});
const money = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
type Product = { id: string; name: string; available: number; measure: string };
export default function SaleOrder({
  farm,
  close,
  done,
}: {
  farm: string;
  close: () => void;
  done: () => void;
}) {
  const [order] = useState(() => crypto.randomUUID()),
    [lines, setLines] = useState(() => [blank()]),
    [products, setProducts] = useState<Product[]>([]),
    [buyers, setBuyers] = useState<{ id: string; name: string }[]>([]),
    [message, setMessage] = useState("Memuat persediaan hasil panen…"),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const client = browserClient();
    void Promise.all([
      client
        .from("harvest_balances")
        .select("*")
        .eq("farm_id", farm)
        .gt("available", 0)
        .order("name"),
      client
        .from("customers")
        .select("id,name")
        .eq("farm_id", farm)
        .is("archived_at", null)
        .order("name"),
    ]).then(([stock, customers]) => {
      setProducts(stock.data || []);
      setBuyers(customers.data || []);
      setMessage(
        stock.error || customers.error
          ? "Data penjualan tidak dapat dimuat."
          : stock.data?.length
            ? ""
            : "Belum ada hasil panen dengan stok tersedia.",
      );
    });
  }, [farm]);
  function update(
    id: string,
    key: "harvest_id" | "quantity" | "unit_price",
    value: string,
  ) {
    setLines((old) =>
      old.map((line) => (line.id === id ? { ...line, [key]: value } : line)),
    );
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const { error } = await browserClient().rpc("create_sale_order", {
        target: farm,
        order_uuid: order,
        label: form.get("label"),
        buyer: form.get("buyer") || null,
        sold_on: form.get("date"),
        payment: form.get("payment"),
        lines: lines.map(({ harvest_id, quantity, unit_price }) => ({
          harvest_id,
          quantity,
          unit_price,
        })),
      });
      if (error) throw error;
      done();
    } catch {
      setMessage(
        "Penjualan tidak dapat disimpan. Periksa stok, izin, dan pastikan subtotal setiap baris berupa rupiah bulat.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Penjualan beberapa hasil panen" close={close}>
      <form className="editor" onSubmit={save}>
        <div className="form-grid">
          <label>
            Nama penjualan
            <input required name="label" maxLength={160} />
          </label>
          <label>
            Tanggal penjualan
            <input
              required
              name="date"
              type="date"
              defaultValue={new Intl.DateTimeFormat("sv-SE", {
                timeZone: "Asia/Makassar",
              }).format()}
            />
          </label>
          <label>
            Pelanggan
            <select name="buyer">
              <option value="">Tanpa pelanggan</option>
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Pembayaran
            <select name="payment">
              <option>Lunas</option>
              <option>Belum lunas</option>
            </select>
          </label>
        </div>
        {lines.map((line, index) => (
          <fieldset key={line.id} className="editor">
            <legend>Baris {index + 1}</legend>
            <label>
              Hasil panen
              <select
                required
                value={line.harvest_id}
                onChange={(e) => update(line.id, "harvest_id", e.target.value)}
              >
                <option value="">Pilih hasil panen</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.available} {p.measure}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-grid">
              <label>
                Jumlah
                <input
                  type="number"
                  required
                  min="0.000001"
                  step="any"
                  value={line.quantity}
                  onChange={(e) => update(line.id, "quantity", e.target.value)}
                />
              </label>
              <label>
                Harga satuan (Rp)
                <input
                  type="number"
                  required
                  min={0}
                  step={1}
                  value={line.unit_price}
                  onChange={(e) =>
                    update(line.id, "unit_price", e.target.value)
                  }
                />
              </label>
            </div>
            {lines.length > 1 && (
              <button
                type="button"
                className="outline"
                onClick={() =>
                  setLines((old) => old.filter((row) => row.id !== line.id))
                }
              >
                Hapus baris
              </button>
            )}
          </fieldset>
        ))}
        <p>
          Perkiraan total{" "}
          {money.format(
            lines.reduce(
              (total, line) =>
                total + Number(line.quantity) * Number(line.unit_price),
              0,
            ),
          )}
        </p>
        {message && <p role="status">{message}</p>}
        <div className="actions">
          <button
            className="outline"
            type="button"
            disabled={lines.length >= 50 || !products.length}
            onClick={() => setLines((old) => [...old, blank()])}
          >
            Tambah baris
          </button>
          <button className="primary" disabled={busy || !products.length}>
            Simpan penjualan
          </button>
        </div>
      </form>
    </Modal>
  );
}
