"use client";
import { useEffect, useState, type FormEvent } from "react";
import type { Row } from "../lib/modules";
import { browserClient } from "../lib/supabase";
import { Modal } from "./ui";
const methods = {
  equal: "Merata",
  area: "Berdasarkan luas",
  population: "Berdasarkan populasi",
  usage: "Bobot penggunaan",
  percent: "Persentase",
  amount: "Nominal IDR",
} as const;
type Method = keyof typeof methods;
export default function Allocation({
  row,
  close,
  done,
}: {
  row: Row;
  close: () => void;
  done: (message: string) => void;
}) {
  const [units, setUnits] = useState<Row[]>([]),
    [weights, setWeights] = useState<Record<string, string>>({}),
    [method, setMethod] = useState<Method>("equal"),
    [status, setStatus] = useState("Memuat unit…"),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void browserClient()
      .from("agricultural_units")
      .select("id,name")
      .eq("farm_id", row.farm_id)
      .is("archived_at", null)
      .order("name")
      .limit(1000)
      .then(({ data, error }) => {
        if (!live) return;
        if (error) setStatus("Unit tidak dapat dimuat.");
        else {
          setUnits((data || []) as Row[]);
          setStatus(data?.length ? "" : "Tambahkan unit terlebih dahulu.");
        }
      });
    return () => {
      live = false;
    };
  }, [row.farm_id]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!Object.keys(weights).length) {
      setStatus("Pilih setidaknya satu unit.");
      return;
    }
    setBusy(true);
    const { error } = await browserClient().rpc("allocate_expense", {
      target: row.id,
      allocation_method: method,
      weights,
    });
    setBusy(false);
    if (error) {
      setStatus("Alokasi gagal. Periksa izin, bobot, dan jumlah total.");
      return;
    }
    done("Alokasi disimpan.");
  }
  async function clear() {
    setBusy(true);
    const { error } = await browserClient().rpc("clear_expense_allocation", {
      target: row.id,
    });
    setBusy(false);
    if (error) setStatus("Alokasi tidak dapat dihapus.");
    else done("Alokasi dihapus.");
  }
  const needsWeight = ["usage", "percent", "amount"].includes(method);
  return (
    <Modal title={`Alokasi · ${row.name}`} close={close}>
      <form className="editor" onSubmit={save}>
        <p>
          Jumlah biaya Rp{" "}
          {new Intl.NumberFormat("id-ID").format(Number(row.amount))}. Sisa
          rupiah dari pembulatan diberikan berdasarkan sisa pecahan terbesar.
        </p>
        <label>
          Metode
          <select
            value={method}
            onChange={(e) => {
              setMethod(e.target.value as Method);
              setWeights({});
            }}
          >
            {Object.entries(methods).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="allocation-units">
          {units.map((unit) => (
            <div key={unit.id}>
              <label>
                <input
                  type="checkbox"
                  checked={Object.hasOwn(weights, unit.id)}
                  onChange={(e) => {
                    const next = { ...weights };
                    if (e.target.checked) next[unit.id] = "1";
                    else delete next[unit.id];
                    setWeights(next);
                  }}
                />
                {unit.name}
              </label>
              {needsWeight && Object.hasOwn(weights, unit.id) && (
                <input
                  aria-label={`Nilai alokasi ${unit.name}`}
                  type="number"
                  min={0}
                  step={method === "amount" ? 1 : "any"}
                  required
                  value={weights[unit.id]}
                  onChange={(e) =>
                    setWeights({ ...weights, [unit.id]: e.target.value })
                  }
                />
              )}
            </div>
          ))}
        </div>
        {status && <p role="status">{status}</p>}
        <div className="actions">
          <button className="primary" disabled={busy || !units.length}>
            Simpan alokasi
          </button>
          <button
            className="outline"
            disabled={busy}
            type="button"
            onClick={() => void clear()}
          >
            Hapus alokasi saat ini
          </button>
        </div>
      </form>
    </Modal>
  );
}
