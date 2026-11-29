# Arsitektur

Next.js menyajikan kerangka Bahasa Indonesia yang netral terhadap akun. Supabase Auth menyediakan sesi. Supabase PostgREST melayani pembacaan data dengan RLS. Penulisan biasa melalui handler dengan validasi Zod dan versi optimistis. RPC PostgreSQL menangani langkah yang harus atomik, termasuk pesanan, tata letak, dan kejadian kalender.

- **Penyimpanan.** Bucket privat menyimpan berkas di jalur `kebun/jenis-catatan/id-catatan/id-lampiran-nama`. Aplikasi mengunduh berkas dengan sesi pengguna dan URL Blob lokal. Respons Storage dan halaman berisi data akun tidak masuk cache service worker.
- **Peta.** Tata letak utama menggunakan geometri pada unit. Tata letak alternatif menyimpan geometri per unit dengan versi tata letak. Objek peta disimpan terpisah dari unit pertanian. Semua ukuran layar terpisah dari luas fisik. PNG dibuat di peramban.
- **Keuangan.** Baris pesanan tersimpan di tabel `sales` yang sudah digunakan oleh guard stok dan laporan. Header mengelompokkan baris. XLSX dan PDF dibuat dari pembacaan transaksi dan penjualan yang diizinkan RLS.
- **Kalender.** Jadwal disimpan dalam WITA dan ditulis sebagai timestamp berzona. Kejadian mempertahankan waktu asli dan dapat mempunyai waktu efektif. Revisi pengingat memisahkan pekerjaan pengiriman baru dari pekerjaan lama.
- **Offline.** IndexedDB mengikat data dan antrean pada akun. Perubahan baru memiliki ID stabil. Pembaruan mengirim versi asal. Konflik karantina hanya menahan operasi lanjutan pada catatan yang sama. Pengguna meninjau hasil dan memilih untuk membuang, mencoba ulang, atau menerapkan perubahan secara eksplisit.
- **Kalkulator.** Enam puluh rumus bawaan dan perencana tanam berjalan di peramban. Parser rumus kustom membatasi ekspresi pada operasi matematika yang didukung.
