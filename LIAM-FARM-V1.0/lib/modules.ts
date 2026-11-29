export type Field = {
  key: string;
  label: string;
  type?: string;
  options?: string[];
  optional?: boolean;
};
const field = (
  key: string,
  label: string,
  type?: string,
  optional = false,
): Field => ({ key, label, type, optional });
const select = (key: string, label: string, options: string[]): Field => ({
  key,
  label,
  options,
});
export const modules = {
  farms: {
    label: "Kebun",
    singular: "Kebun",
    fields: [
      field("name", "Nama kebun"),
      field("location", "Lokasi", "text", true),
      field("notes", "Deskripsi", "textarea", true),
    ],
  },
  agricultural_units: {
    label: "Unit pertanian",
    singular: "Unit",
    fields: [
      field("name", "Nama unit"),
      field("code", "Kode unit", "text", true),
      select("kind", "Jenis unit", [
        "Bedengan",
        "Greenhouse",
        "Rumah pembibitan",
        "Lahan terbuka",
        "Hidroponik",
        "Kebun buah",
        "Kolam",
        "Gudang",
        "Area kompos",
        "Fasilitas lain",
      ]),
      field("length", "Panjang (m)", "number"),
      field("width", "Lebar (m)", "number"),
      field("height", "Tinggi (m)", "number", true),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  crops: {
    label: "Tanaman",
    singular: "Tanaman",
    fields: [
      field("name", "Nama tanaman"),
      field("scientific_name", "Nama ilmiah", "text", true),
      field("variety", "Varietas", "text", true),
      field("spacing", "Jarak tanam (m)", "number", true),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  planting_cycles: {
    label: "Siklus tanam",
    singular: "Siklus",
    fields: [
      field("name", "Nama siklus"),
      field("unit_id", "Unit", "unit"),
      field("crop_id", "Tanaman", "crop"),
      field("date", "Tanggal tanam", "date"),
      field("population", "Populasi", "integer"),
      select("status", "Status", [
        "Direncanakan",
        "Pembibitan",
        "Siap tanam",
        "Pertumbuhan",
        "Pembungaan",
        "Pembuahan",
        "Panen",
        "Selesai",
        "Gagal",
      ]),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  nursery_trays: {
    label: "Pembibitan",
    singular: "Wadah semai",
    fields: [
      field("name", "Nama wadah semai"),
      field("unit_id", "Unit", "unit"),
      field("date", "Tanggal semai", "date"),
      field("capacity", "Kapasitas", "integer"),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  greenhouse_records: {
    label: "Rumah kaca",
    singular: "Catatan lingkungan",
    fields: [
      field("name", "Judul pengamatan"),
      field("unit_id", "Unit", "unit"),
      field("date", "Tanggal", "date"),
      field("temperature", "Suhu (°C)", "number", true),
      field("humidity", "Kelembapan (%)", "number", true),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  transactions: {
    label: "Keuangan",
    singular: "Transaksi",
    fields: [
      field("name", "Judul transaksi"),
      select("kind", "Jenis", ["Pengeluaran", "Pemasukan"]),
      field("category", "Kategori"),
      field("amount", "Jumlah (Rp)", "integer"),
      field("unit_id", "Unit", "unit", true),
      field("cycle_id", "Siklus tanam", "cycle", true),
      field("date", "Tanggal", "date"),
      select("status", "Pembayaran", ["Lunas", "Belum lunas"]),
    ],
  },
  budgets: {
    label: "Anggaran",
    singular: "Anggaran",
    fields: [
      field("name", "Judul"),
      field("amount", "Jumlah (Rp)", "integer"),
      field("unit_id", "Unit", "unit", true),
      field("cycle_id", "Siklus tanam", "cycle", true),
      field("date", "Tanggal", "date"),
    ],
  },
  inventory_items: {
    label: "Inventaris",
    singular: "Barang",
    fields: [
      field("name", "Nama barang"),
      field("kind", "Kategori"),
      field("measure", "Satuan"),
      field("minimum", "Stok minimum", "number"),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  inventory_movements: {
    label: "Pergerakan stok",
    singular: "Pergerakan",
    fields: [
      field("name", "Judul"),
      field("item_id", "Barang", "item"),
      select("kind", "Jenis", ["Masuk", "Keluar"]),
      field("quantity", "Jumlah", "number"),
      field("date", "Tanggal", "date"),
      field("unit_id", "Unit", "unit", true),
    ],
  },
  schedules: {
    label: "Kalender",
    singular: "Jadwal",
    fields: [
      field("name", "Judul kegiatan"),
      field("category", "Kategori"),
      field("unit_id", "Unit", "unit", true),
      field("date", "Mulai (WITA)", "datetime-local"),
      select("kind", "Pengulangan", [
        "Sekali",
        "Harian",
        "Mingguan",
        "Bulanan",
        "Interval hari",
      ]),
      field("interval_days", "Interval hari", "integer", true),
      field("end_date", "Tanggal akhir", "date", true),
      field("reminder", "Pengingat (menit sebelum)", "integer", true),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  harvests: {
    label: "Panen",
    singular: "Panen",
    fields: [
      field("name", "Nama hasil panen"),
      field("unit_id", "Unit", "unit"),
      field("cycle_id", "Siklus tanam", "cycle"),
      field("date", "Tanggal panen", "date"),
      field("quantity", "Jumlah baik", "number"),
      field("rejected", "Jumlah afkir", "number", true),
      field("measure", "Satuan"),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  customers: {
    label: "Pelanggan",
    singular: "Pelanggan",
    fields: [
      field("name", "Nama pelanggan"),
      field("contact", "Kontak", "text", true),
      field("notes", "Catatan", "textarea", true),
    ],
  },
  sales: {
    label: "Penjualan",
    singular: "Penjualan",
    fields: [
      field("name", "Judul penjualan"),
      field("harvest_id", "Hasil panen", "harvest"),
      field("customer_id", "Pelanggan", "customer", true),
      field("quantity", "Kuantitas", "number"),
      field("amount", "Total (Rp)", "integer"),
      field("date", "Tanggal", "date"),
      select("status", "Pembayaran", ["Lunas", "Belum lunas"]),
    ],
  },
  journal_entries: {
    label: "Jurnal",
    singular: "Catatan",
    fields: [
      field("name", "Judul"),
      field("date", "Tanggal", "date"),
      field("unit_id", "Unit", "unit", true),
      field("cycle_id", "Siklus tanam", "cycle", true),
      field("category", "Tag", "text", true),
      field("notes", "Pengamatan", "textarea"),
    ],
  },
  formula_definitions: {
    label: "Rumus kustom",
    singular: "Rumus",
    fields: [
      field("name", "Nama rumus"),
      field("category", "Kategori"),
      field("variables", "Variabel (pisahkan dengan koma)"),
      field("expression", "Ekspresi"),
      field("measure", "Satuan hasil"),
      field("notes", "Sumber dan deskripsi", "textarea", true),
    ],
  },
} satisfies Record<
  string,
  { label: string; singular: string; fields: Field[] }
>;
export type Module = keyof typeof modules;
export type Row = {
  id: string;
  name: string;
  farm_id?: string;
  archived_at?: string | null;
  updated_at: string;
  [key: string]: unknown;
};
export const relations: Record<string, Module> = {
  unit: "agricultural_units",
  crop: "crops",
  cycle: "planting_cycles",
  item: "inventory_items",
  harvest: "harvests",
  customer: "customers",
};
