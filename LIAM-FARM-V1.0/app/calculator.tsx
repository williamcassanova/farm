"use client";
import { useState } from "react";
import { Calculator, Search, Star, Download, Sprout } from "lucide-react";
import {
  calculate,
  categories,
  formulas,
  planting,
  plantingFields,
  sources,
} from "../lib/formulas";
import { evaluate } from "../lib/expression";
import type { Row } from "../lib/modules";
import { download } from "./ui";
const labels = [
  "Barisan per bedengan",
  "Lubang per barisan",
  "Lubang per bedengan",
  "Total lubang",
  "Target tanaman",
  "Benih tanam langsung",
  "Estimasi benih semai",
  "Estimasi kehilangan",
  "Bibit cadangan",
  "Wadah semai diperlukan",
  "Sel tersisa",
  "Kemasan dibutuhkan",
  "Berat benih (g)",
  "Biaya benih (Rp)",
];
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 5 });
export default function Agro({
  custom,
  apply,
  canApply,
}: {
  custom: Row[];
  apply: (value: number) => void;
  canApply: boolean;
}) {
  const [id, setId] = useState<number | string>(0),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [inputs, setInputs] = useState<string[]>([]),
    [favorite, setFavorite] = useState<number[]>(() =>
      typeof window === "undefined"
        ? []
        : JSON.parse(localStorage.getItem("liam-favorite") || "[]"),
    ),
    [only, setOnly] = useState(false);
  const formula = typeof id === "number" ? formulas[id - 1] : null;
  const own = custom.find((row) => row.id === id);
  const fields =
    formula?.fields ||
    (own
      ? String(own.variables)
          .split(",")
          .map((x) => x.trim())
      : plantingFields);
  let result: string | number | undefined,
    advanced: ReturnType<typeof planting> | undefined,
    error = "";
  if (fields.every((_, i) => inputs[i]?.trim())) {
    try {
      if (formula) result = calculate(formula.id, inputs);
      else if (own)
        result = evaluate(
          String(own.expression),
          Object.fromEntries(fields.map((v, i) => [v, Number(inputs[i])])),
        );
      else advanced = planting(inputs.map(Number));
    } catch (e) {
      error = e instanceof Error ? e.message : "Periksa masukan.";
    }
  }
  function choose(next: number | string) {
    setId(next);
    setInputs([]);
  }
  return (
    <div className="calc-grid">
      <section className="panel catalog">
        <h3>
          <Calculator size={18} /> Daftar rumus
        </h3>
        <label className="search">
          <Search size={17} />
          <input
            placeholder="Cari rumus..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select
          aria-label="Kategori rumus"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className="outline" onClick={() => setOnly(!only)}>
          <Star size={15} /> {only ? "Tampilkan semua" : "Favorit"}
        </button>
        {!only && !query && !category && (
          <button
            className={id === 0 ? "formula active" : "formula"}
            onClick={() => choose(0)}
          >
            Perencana tanam
          </button>
        )}
        {formulas
          .filter(
            (f) =>
              (!only || favorite.includes(f.id)) &&
              (!category || f.category === category) &&
              f.name.toLowerCase().includes(query.toLowerCase()),
          )
          .map((f) => (
            <button
              key={f.id}
              onClick={() => choose(f.id)}
              className={id === f.id ? "formula active" : "formula"}
            >
              {f.name}
            </button>
          ))}
        {!only &&
          !category &&
          custom
            .filter((x) => x.name.toLowerCase().includes(query.toLowerCase()))
            .map((x) => (
              <button
                key={x.id}
                onClick={() => choose(x.id)}
                className={id === x.id ? "formula active" : "formula"}
              >
                {x.name}
              </button>
            ))}
      </section>
      <section className="panel calc-detail">
        <div className="panel-head">
          <div>
            <h3>{formula?.name || own?.name || "Perencana tanam"}</h3>
            <p>{formula?.category || "Perencanaan pertanian"}</p>
          </div>
          {formula && (
            <button
              className="icon"
              aria-label="Ubah favorit"
              aria-pressed={favorite.includes(formula.id)}
              onClick={() => {
                const list = favorite.includes(formula.id)
                  ? favorite.filter((x) => x !== formula.id)
                  : [...favorite, formula.id];
                setFavorite(list);
                localStorage.setItem("liam-favorite", JSON.stringify(list));
              }}
            >
              <Star
                fill={favorite.includes(formula.id) ? "currentColor" : "none"}
                size={19}
              />
            </button>
          )}
        </div>
        <p>
          {formula?.id === 34
            ? "FAO Irrigation and Drainage Paper 56 · ETc = Kc × ET₀"
            : own
              ? String(own.notes || own.expression)
              : formula
                ? sources[formula.id]
                  ? "Rumus versi 1 · Hasil berdasarkan masukan Anda."
                  : "Rumus versi 1 · Perhitungan atau estimasi yang belum diverifikasi secara independen."
                : "Masukkan keempat margin secara eksplisit. Titik pertama berada pada margin awal dan titik terakhir harus berada di dalam margin akhir. Daya kecambah dan kelangsungan bibit dihitung terpisah sebagai estimasi."}
        </p>
        {formula && sources[formula.id] && (
          <a
            className="text-button"
            target="_blank"
            rel="noreferrer"
            href={sources[formula.id].url}
          >
            {sources[formula.id].title}
          </a>
        )}
        <div className="form-grid">
          {fields.map((name, i) => (
            <label key={name}>
              {name}
              <input
                type={name.startsWith("Tanggal") ? "date" : "number"}
                step="any"
                value={inputs[i] || ""}
                onChange={(e) =>
                  setInputs(
                    fields.map((_, j) =>
                      i === j ? e.target.value : inputs[j] || "",
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {result !== undefined && (
          <div className="result">
            <small>Hasil</small>
            <strong>
              {typeof result === "number" ? number.format(result) : result}{" "}
              {formula?.unit === "tanggal"
                ? ""
                : formula?.unit || String(own?.measure || "")}
            </strong>
            <button
              className="outline"
              onClick={() => download("hasil-liam-farm.txt", String(result))}
            >
              <Download size={16} /> Ekspor hasil
            </button>
          </div>
        )}
        {advanced && (
          <>
            <div className="form-grid result">
              {Object.values(advanced).map((value, i) => (
                <div key={labels[i]}>
                  <small>{labels[i]}</small>
                  <strong>{number.format(value)}</strong>
                </div>
              ))}
            </div>
            {advanced.rows > 0 && advanced.columns > 0 && (
              <div
                className="plant-layout"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(advanced.columns, 16)},1fr)`,
                }}
                aria-label="Representasi susunan titik tanam"
              >
                {Array.from(
                  {
                    length:
                      Math.min(advanced.rows, 10) *
                      Math.min(advanced.columns, 16),
                  },
                  (_, i) => (
                    <Sprout key={i} size={16} />
                  ),
                )}
              </div>
            )}
            <div className="actions">
              <button
                className="outline"
                onClick={() =>
                  download(
                    "rencana-tanam.json",
                    JSON.stringify(advanced, null, 2),
                  )
                }
              >
                <Download size={16} /> Ekspor hasil
              </button>
              {canApply && (
                <button
                  className="primary"
                  onClick={() => apply(advanced.population)}
                >
                  Terapkan ke siklus
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
