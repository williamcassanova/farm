# Laporan pengujian

Pengujian dijalankan di Linux dengan Node.js 24.

## Terverifikasi secara lokal

- **93 uji Vitest lulus.** Seluruh 60 kalkulator tetap diuji. Uji PostgreSQL mencakup migrasi, RLS lintas akun, peran peninjau, 1.000 unit, 3.000 transaksi, 200 jadwal, penjualan multi-item dan pengembalian stok, kebijakan objek privat, geometri dan konflik versi tata letak, penjadwalan ulang dan penundaan kejadian, serta deduplikasi pengingat.
- Penyelesaian konflik diuji menggunakan IndexedDB emulasi dan respons HTTP terkontrol. Mutasi independen dapat dilanjutkan, akun lain tidak dapat menyelesaikan konflik, dan pilihan pengguna memakai versi server terbaru.
- Uji laporan memeriksa struktur XLSX, konten teks literal, jumlah numerik, dan PDF berpaginasi. Pemeriksaan terpisah menggunakan openpyxl membaca XLSX dan memverifikasi nilai teks serta angka.
- ESLint, TypeScript, dan build produksi Next.js lulus. Build menggunakan bundler webpack. Audit npm untuk dependensi produksi melaporkan nol advisori.
- **16 uji Playwright lulus** di Chromium pada viewport komputer, tablet, Android, dan iPhone, dengan pemeriksaan 17 rute modul pada setiap ukuran layar, navigasi, pengaturan tema, panduan PWA, dan kalkulator setelah memuat ulang tanpa koneksi.

## Memerlukan layanan atau perangkat

Katalog Storage minimal di PostgreSQL membantu menguji kebijakan. Uji tersebut tidak melakukan permintaan terhadap layanan Supabase Storage nyata. Uji peramban lokal menggunakan aplikasi tanpa kredensial cloud. Verifikasi proyek nyata meliputi Auth dan email, pengunggahan dan unduhan Storage, pekerjaan Supabase Cron, sinkronisasi PostgREST, serta pengiriman Web Push. Uji viewport seluler menggunakan Chromium dan tidak mengukur perilaku Home Screen pada perangkat fisik.

## Verifikasi paket V1.0

Pengujian akhir menggunakan salinan sumber bersih dan instalasi baru dengan `npm ci` pada Node.js 24.22.3. Lint, pemeriksaan tipe, 93 uji Vitest, build produksi, dan 16 uji Playwright lulus. Pemeriksaan kompatibilitas Vercel mencakup preset Next.js, versi Node.js yang didukung, dan build lokal. Tidak ada pengujian dengan proyek Vercel yang aktif.
