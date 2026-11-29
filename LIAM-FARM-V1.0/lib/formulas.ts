type Definition = readonly [string, string, (v: number[]) => number, string];
export const categories = [
  "Lahan & Penanaman",
  "Benih & Pembibitan",
  "Pemupukan",
  "Air & Irigasi",
  "Pertumbuhan & Panen",
  "Ekonomi Pertanian",
];
const definitions: Definition[][] = [
  [
    ["Luas bedengan", "Panjang (m)|Lebar (m)", ([a, b]) => a * b, "m²"],
    [
      "Volume bedengan",
      "Panjang (m)|Lebar (m)|Tinggi (m)",
      ([a, b, c]) => a * b * c,
      "m³",
    ],
    [
      "Luas total bedengan",
      "Luas tiap bedengan (m²)|Jumlah bedengan",
      ([a, b]) => a * b,
      "m²",
    ],
    [
      "Estimasi populasi berdasarkan luas",
      "Luas (m²)|Jarak baris (m)|Jarak tanaman (m)",
      ([a, b, c]) => Math.floor(a / (b * c)),
      "tanaman",
    ],
    [
      "Jumlah barisan tanaman",
      "Lebar (m)|Margin kiri (m)|Margin kanan (m)|Jarak baris (m)",
      ([a, b, c, d]) => slots(a, b, c, d),
      "baris",
    ],
    [
      "Jumlah lubang per barisan",
      "Panjang (m)|Margin depan (m)|Margin belakang (m)|Jarak tanaman (m)",
      ([a, b, c, d]) => slots(a, b, c, d),
      "lubang",
    ],
    [
      "Total lubang tanam",
      "Jumlah baris|Lubang per baris",
      ([a, b]) => a * b,
      "lubang",
    ],
    [
      "Estimasi jarak tanam persegi",
      "Luas (m²)|Jumlah tanaman",
      ([a, b]) => Math.sqrt(a / b),
      "m",
    ],
    [
      "Estimasi populasi pola segitiga",
      "Luas (m²)|Jarak tanam (m)",
      ([a, b]) => Math.floor(a / ((Math.sqrt(3) / 2) * b * b)),
      "tanaman",
    ],
    [
      "Efisiensi penggunaan lahan",
      "Luas terpakai (m²)|Luas total (m²)",
      ratio,
      "%",
    ],
  ],
  [
    [
      "Kebutuhan jumlah biji",
      "Lubang|Biji per lubang",
      ([a, b]) => Math.ceil(a * b),
      "biji",
    ],
    ["Daya kecambah", "Biji berkecambah|Biji disemai", ratio, "%"],
    [
      "Kebutuhan benih terkoreksi",
      "Target bibit|Daya kecambah (%)",
      ([a, b]) => Math.ceil((a * 100) / b),
      "biji",
    ],
    [
      "Kebutuhan bibit cadangan",
      "Target bibit|Cadangan (%)",
      ([a, b]) => Math.ceil((a * b) / 100),
      "bibit",
    ],
    [
      "Berat benih",
      "Jumlah biji|Bobot 1.000 biji (g)",
      ([a, b]) => (a * b) / 1000,
      "g",
    ],
    [
      "Jumlah biji berdasarkan berat",
      "Berat benih (g)|Bobot 1.000 biji (g)",
      ([a, b]) => Math.floor((a * 1000) / b),
      "biji",
    ],
    [
      "Kebutuhan wadah semai",
      "Jumlah sel yang dibutuhkan|Kapasitas sel per wadah semai",
      ([a, b]) => Math.ceil(a / b),
      "wadah semai",
    ],
    [
      "Kebutuhan polybag",
      "Jumlah tanaman|Tanaman per polybag",
      ([a, b]) => Math.ceil(a / b),
      "polybag",
    ],
    ["Keberhasilan pembibitan", "Bibit sehat|Biji disemai", ratio, "%"],
    [
      "Kebutuhan volume media semai",
      "Jumlah sel|Volume per sel (mL)",
      ([a, b]) => (a * b) / 1000,
      "L",
    ],
    [
      "Komposisi campuran media tanam",
      "Total media (L)|Porsi bahan (%)",
      ([a, b]) => (a * b) / 100,
      "L",
    ],
    [
      "Kebutuhan kemasan benih",
      "Jumlah biji|Biji per kemasan",
      ([a, b]) => Math.ceil(a / b),
      "kemasan",
    ],
  ],
  [
    [
      "Konversi dosis pupuk per hektare",
      "Dosis yang direkomendasikan (kg/ha)|Luas (m²)",
      ([a, b]) => (a * b) / 10000,
      "kg",
    ],
    [
      "Kebutuhan pupuk per tanaman",
      "Dosis yang direkomendasikan (g/tanaman)|Jumlah tanaman",
      ([a, b]) => (a * b) / 1000,
      "kg",
    ],
    [
      "Kandungan nitrogen",
      "Berat pupuk (kg)|Nitrogen pada label (%)",
      mass,
      "kg N",
    ],
    [
      "Kandungan fosfat P₂O₅",
      "Berat pupuk (kg)|P₂O₅ pada label (%)",
      mass,
      "kg P₂O₅",
    ],
    [
      "Kandungan kalium K₂O",
      "Berat pupuk (kg)|K₂O pada label (%)",
      mass,
      "kg K₂O",
    ],
    [
      "Total kandungan NPK",
      "Berat pupuk (kg)|N (%)|P₂O₅ (%)|K₂O (%)",
      ([a, b, c, d]) => (b + c + d <= 100 ? (a * (b + c + d)) / 100 : NaN),
      "kg",
    ],
    [
      "Kebutuhan kompos",
      "Dosis yang direkomendasikan (kg/m²)|Luas (m²)",
      ([a, b]) => a * b,
      "kg",
    ],
    [
      "Estimasi biaya pemupukan",
      "Berat pupuk (kg)|Harga per kg (Rp)",
      ([a, b]) => a * b,
      "Rp",
    ],
  ],
  [
    [
      "Volume kebutuhan penyiraman",
      "Luas (m²)|Kedalaman air (mm)",
      ([a, b]) => a * b,
      "L",
    ],
    ["Debit air", "Volume (L)|Durasi (menit)", ([a, b]) => a / b, "L/menit"],
    [
      "Durasi penyiraman",
      "Volume (L)|Debit (L/menit)",
      ([a, b]) => a / b,
      "menit",
    ],
    [
      "Evapotranspirasi tanaman ETc",
      "ET₀ (mm/hari)|Koefisien tanaman Kc",
      ([a, b]) => a * b,
      "mm/hari",
    ],
    [
      "Kebutuhan irigasi bersih",
      "ETc (mm)|Hujan efektif (mm)",
      ([a, b]) => Math.max(0, a - b),
      "mm",
    ],
    [
      "Estimasi penampungan air hujan",
      "Curah hujan (mm)|Luas tangkapan (m²)|Efisiensi (%)",
      ([a, b, c]) => (a * b * c) / 100,
      "L",
    ],
    [
      "Kapasitas tandon kotak",
      "Panjang (m)|Lebar (m)|Kedalaman air (m)",
      ([a, b, c]) => a * b * c * 1000,
      "L",
    ],
    [
      "Kapasitas tandon silinder",
      "Diameter (m)|Kedalaman air (m)",
      ([a, b]) => Math.PI * (a / 2) ** 2 * b * 1000,
      "L",
    ],
  ],
  [
    [
      "Umur tanaman dalam HST",
      "Tanggal tanam|Tanggal pengamatan",
      ([a, b]) => (b >= a ? b - a : NaN),
      "hari",
    ],
    [
      "Estimasi tanggal panen",
      "Tanggal tanam|Umur panen (hari)",
      ([a, b]) => a + b,
      "tanggal",
    ],
    [
      "Persentase tanaman hidup",
      "Tanaman hidup|Jumlah tanaman awal",
      ratio,
      "%",
    ],
    ["Persentase tanaman mati", "Tanaman mati|Jumlah tanaman awal", ratio, "%"],
    [
      "Estimasi hasil panen",
      "Tanaman produktif|Hasil per tanaman (kg)",
      ([a, b]) => a * b,
      "kg",
    ],
    ["Produktivitas lahan", "Hasil (kg)|Luas (m²)", ([a, b]) => a / b, "kg/m²"],
    [
      "Rata-rata hasil per tanaman",
      "Hasil (kg)|Jumlah tanaman",
      ([a, b]) => a / b,
      "kg/tanaman",
    ],
    ["Persentase hasil afkir", "Hasil afkir (kg)|Total hasil (kg)", ratio, "%"],
    [
      "Persentase susut hasil panen",
      "Berat awal (kg)|Berat akhir (kg)",
      ([a, b]) => ratio([a - b, a]),
      "%",
    ],
    [
      "Intensitas pertanaman",
      "Total luas tanam dalam setahun (m²)|Luas lahan (m²)",
      ([a, b]) => (a / b) * 100,
      "%",
    ],
  ],
  [
    [
      "Total biaya produksi",
      "Biaya tetap (Rp)|Biaya variabel (Rp)",
      ([a, b]) => a + b,
      "Rp",
    ],
    [
      "Pendapatan kotor",
      "Jumlah terjual|Harga jual (Rp/unit)",
      ([a, b]) => a * b,
      "Rp",
    ],
    [
      "Laba bersih",
      "Pendapatan (Rp)|Total biaya (Rp)",
      ([a, b]) => a - b,
      "Rp",
    ],
    [
      "Tingkat pengembalian investasi",
      "Laba sebelum pengurangan biaya (Rp)|Biaya investasi (Rp)",
      ([a, b]) => ((a - b) / b) * 100,
      "%",
    ],
    [
      "Rasio penerimaan terhadap biaya (R/C)",
      "Pendapatan (Rp)|Total biaya (Rp)",
      ([a, b]) => a / b,
      "rasio",
    ],
    [
      "Rasio manfaat terhadap biaya (B/C) sederhana",
      "Pendapatan (Rp)|Total biaya (Rp)",
      ([a, b]) => (a - b) / b,
      "rasio",
    ],
    [
      "BEP harga",
      "Total biaya (Rp)|Jumlah produksi",
      ([a, b]) => a / b,
      "Rp/unit",
    ],
    [
      "BEP unit",
      "Biaya tetap (Rp)|Harga jual per unit (Rp)|Biaya variabel per unit (Rp)",
      ([a, b, c]) => (b > c ? Math.ceil(a / (b - c)) : NaN),
      "unit",
    ],
    [
      "Harga Pokok Produksi",
      "Biaya produksi (Rp)|Jumlah produksi",
      ([a, b]) => a / b,
      "Rp/unit",
    ],
    [
      "Margin keuntungan",
      "Pendapatan (Rp)|Total biaya (Rp)",
      ([a, b]) => ((a - b) / a) * 100,
      "%",
    ],
    [
      "Laba per meter persegi",
      "Pendapatan (Rp)|Biaya (Rp)|Luas (m²)",
      ([a, b, c]) => (a - b) / c,
      "Rp/m²",
    ],
    [
      "Penyusutan metode garis lurus",
      "Harga perolehan (Rp)|Nilai sisa (Rp)|Masa pakai (tahun)",
      ([a, b, c]) => (a >= b ? (a - b) / c : NaN),
      "Rp/tahun",
    ],
  ],
];
function ratio([a, b]: number[]) {
  return a >= 0 && a <= b ? (a / b) * 100 : NaN;
}
function mass([a, b]: number[]) {
  return (a * b) / 100;
}
export function slots(
  length: number,
  near: number,
  far: number,
  spacing: number,
) {
  if (spacing <= 0) return NaN;
  const span = length - near - far;
  const tolerance = 8 * Number.EPSILON * Math.max(1, length, near, far);
  return span < -tolerance
    ? 0
    : Math.floor((Math.max(0, span) + tolerance) / spacing) + 1;
}
export const formulas = definitions
  .flatMap((group, index) =>
    group.map(([name, fields, compute, unit]) => ({
      name,
      fields: fields.split("|"),
      compute,
      unit,
      category: categories[index],
      version: 1,
    })),
  )
  .map((formula, index) => ({ ...formula, id: index + 1 }));
export function calculate(id: number, raw: string[]) {
  const formula = formulas[id - 1];
  if (
    !formula ||
    raw.length !== formula.fields.length ||
    raw.some((x) => !x.trim())
  )
    throw new Error("Lengkapi semua nilai.");
  const values = raw.map((x, i) =>
    formula.fields[i].startsWith("Tanggal")
      ? /^\d{4}-\d{2}-\d{2}$/.test(x) &&
        new Date(x).toISOString().slice(0, 10) === x
        ? Date.parse(x) / 86400000
        : NaN
      : Number(x),
  );
  if (
    values.some(
      (x, i) =>
        !Number.isFinite(x) ||
        Math.abs(x) > 1e12 ||
        (!formula.fields[i].startsWith("Tanggal") && x < 0) ||
        (formula.fields[i].includes("(%)") && x > 100),
    )
  )
    throw new Error("Nilai berada di luar rentang yang diizinkan.");
  const result = formula.compute(values);
  if (!Number.isFinite(result) || Math.abs(result) > Number.MAX_SAFE_INTEGER)
    throw new Error("Periksa pembagi dan batas masukan.");
  return formula.unit === "tanggal"
    ? new Date(result * 86400000).toISOString().slice(0, 10)
    : result;
}
export const plantingFields = [
  "Panjang (m)",
  "Lebar (m)",
  "Jumlah bedengan",
  "Jarak baris (m)",
  "Jarak tanam (m)",
  "Margin kiri (m)",
  "Margin kanan (m)",
  "Margin depan (m)",
  "Margin belakang (m)",
  "Biji per lubang",
  "Target tanaman per lubang",
  "Daya kecambah (%)",
  "Kelangsungan bibit (%)",
  "Cadangan (%)",
  "Sel per wadah semai",
  "Biji per sel",
  "Biji per kemasan",
  "Harga kemasan (Rp)",
  "Bobot 1.000 biji (g)",
];
export function planting(v: number[]) {
  if (v.length !== 19 || v.some((x) => !Number.isFinite(x) || x < 0 || x > 1e9))
    throw new Error("Periksa nilai masukan.");
  const [
    l,
    w,
    n,
    rs,
    ps,
    left,
    right,
    front,
    back,
    per,
    target,
    g,
    s,
    r,
    capacity,
    perCell,
    pack,
    price,
    weight,
  ] = v;
  if (
    [l, w, n, rs, ps, per, target, g, s, capacity, perCell, pack].some(
      (x) => x <= 0,
    ) ||
    [g, s, r].some((x) => x > 100) ||
    [n, per, target, capacity, perCell, pack, price].some(
      (x) => !Number.isInteger(x),
    )
  )
    throw new Error("Periksa persentase, jarak, dan jumlah bulat.");
  const rows = slots(w, left, right, rs),
    columns = slots(l, front, back, ps),
    holes = rows * columns,
    total = holes * n,
    population = total * target,
    reserve = Math.ceil((population * r) / 100),
    seeds = Math.ceil((population + reserve) / ((g * s) / 10000)),
    cells = Math.ceil(seeds / perCell),
    trays = Math.ceil(cells / capacity),
    packages = Math.ceil(seeds / pack);
  const results = {
    rows,
    columns,
    holes,
    total,
    population,
    direct: total * per,
    seeds,
    losses: seeds - population - reserve,
    reserve,
    trays,
    remaining: trays * capacity - cells,
    packages,
    weight: (seeds * weight) / 1000,
    cost: packages * price,
  };
  if (
    Object.values(results).some(
      (x) => !Number.isFinite(x) || x > Number.MAX_SAFE_INTEGER,
    )
  )
    throw new Error("Hasil terlalu besar.");
  return results;
}

const fao = {
  title:
    "FAO Irrigation and Drainage Paper 56, Chapter 6 — ETc: Single crop coefficient",
  url: "https://www.fao.org/4/x0490e/x0490e0b.htm",
};
const umn = {
  title:
    "University of Minnesota Extension — Interpreting soil tests for fruit and vegetable crops",
  url: "https://extension.umn.edu/agriculture/specialty-crops/interpreting-soil-tests-for-fruit-and-vegetable-crops",
};
const penn = {
  title: "Penn State Extension — Budgeting for Agricultural Decision Making",
  url: "https://extension.psu.edu/budgeting-for-agricultural-decision-making",
};
export const sources: Record<number, { title: string; url: string }> = {
  25: umn,
  26: umn,
  27: umn,
  28: umn,
  34: fao,
  49: penn,
  50: penn,
  51: penn,
  55: penn,
};
