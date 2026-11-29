# LIAM FARM

Ruang kerja pertanian berbahasa Indonesia. Mata uang bawaan IDR dan kalender menggunakan WITA. Akun baru tidak memiliki data kebun. Kalkulator bawaan dapat digunakan tanpa akun.

## Menjalankan aplikasi

Memerlukan Node.js 24 dan npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Buka http://localhost:3000. Isi konfigurasi Supabase dan terapkan migrasi untuk menggunakan akun serta data awan. Lihat [DEPLOYMENT.md](DEPLOYMENT.md) untuk langkah konfigurasi.

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

Untuk Chromium yang sudah tersedia, jalankan `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:e2e`.

## Struktur

- `app/` berisi antarmuka, manifest, rute autentikasi, penulisan catatan, pengujian push, dan pekerja notifikasi.
- `lib/` berisi registri rumus, parser rumus, klien Supabase, validasi, dan basis data offline.
- `supabase/migrations/` berisi skema PostgreSQL dan fungsi transaksi.
- `public/` berisi aset PWA dan service worker.
- `tests/` berisi pengujian kalkulator, integrasi PostgreSQL tertanam, dan pengujian browser.

Lihat [FINAL_REPORT.md](FINAL_REPORT.md) untuk cakupan dan pekerjaan tersisa.


## Alur tambahan

- Buka **Lampiran** pada unit, jurnal, transaksi, panen, siklus, rumah kaca, pembibitan, jadwal atau penjualan.
- Buka **Peta Kebun** untuk membuat tata letak, menggeser unit, memakai pegangan ukuran dan putar, menambahkan objek peta, atau mengunduh PNG.
- Buka **Penjualan** untuk membuat pesanan dengan beberapa hasil panen. Buka **Keuangan** untuk laporan XLSX/PDF.
- Pada **Kalender**, pilih **Ubah kejadian** untuk pengecualian satu aktivitas. Gunakan **Antrean sinkronisasi** dari pengaturan untuk meninjau konflik.
