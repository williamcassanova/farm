# Laporan akhir LIAM FARM V1

## Implementasi pada perubahan ini

- **Lampiran privat.** Foto JPEG, PNG, WebP, dan dokumen PDF hingga 10 MB dapat diunggah, diunduh, dan dihapus dari catatan yang didukung. Bucket `liam-private` menggunakan kebijakan Storage berdasarkan kebun, jenis catatan, ID catatan, dan peran anggota.
- **Peta kebun.** Unit dapat digeser, diubah ukuran tampilannya, diputar, dan diperbesar. Posisi juga dapat diedit lewat input angka. Tata letak utama dan tata letak bernama tersimpan di PostgreSQL. Batas lahan berbentuk persegi panjang, jalur, saluran drainase, tandon, dan objek lain dapat ditempatkan. Peta dapat diunduh sebagai PNG. Mengubah ukuran tampilan tidak mengubah ukuran budidaya.
- **Penjualan multi-item.** Satu penyimpanan mencatat hingga 50 baris dari beberapa panen secara atomik. Stok dihitung dari sisa panen, rupiah dihitung secara eksak, dan penjualan lunas otomatis masuk ringkasan keuangan kebun dan unit. Rincian, status pembayaran, pengarsipan, dan pemulihan tersedia pada tingkat pesanan. Penjualan lama tetap dapat digunakan.
- **Laporan.** Laporan transaksi dan penjualan aktif per kebun dan rentang tanggal dapat diunduh sebagai XLSX atau PDF berpaginasi. Ekspor CSV yang sudah ada tetap tersedia.
- **Kalender.** Pengguna dapat mengganti judul, melewati, menyelesaikan, menjadwalkan ulang, menunda pengingat, atau memulihkan satu kejadian. Perubahan tidak menggeser kejadian lain dalam seri. Versi kejadian mencegah penimpaan perubahan yang lebih baru. Tampilan agenda, harian, mingguan, dan bulanan dapat difilter menurut tanggal WITA dan dipaginasi.
- **Sinkronisasi.** Antrean IndexedDB menampilkan konflik, nilai server dan perangkat yang tersedia, pengiriman ulang, pembatalan, serta pengiriman nilai yang sudah disesuaikan untuk catatan, transaksi, dan panen. Konflik pada satu catatan tidak memblokir catatan yang tidak berkaitan.
- **PWA dan desain.** Aplikasi menggunakan palet monokrom dengan aksen hijau terbatas, panel navigasi seluler, serta preferensi tema terang dan gelap. Panduan instalasi mencakup iOS, Android, dan komputer. Pengaturan perangkat menampilkan status izin dan menyediakan pendaftaran, uji, penghentian, serta jeda pengingat.
- **Regresi.** Semua 60 kalkulator bawaan, perencana tanam, rumus kustom, dan data lama dipertahankan. UI, laporan, dan panduan aplikasi menggunakan Bahasa Indonesia, rupiah, dan WITA.

## Hasil verifikasi lokal

Lint, pemeriksaan tipe, dan build produksi lulus. Sebanyak 93 uji Vitest dan 16 uji Playwright lulus. Audit dependensi produksi npm melaporkan nol advisori.

## Batasan dan verifikasi eksternal

- Deployment tidak dilakukan. Infrastruktur Supabase yang dipakai saat pengembangan adalah PostgreSQL tertanam dengan katalog Storage minimal untuk menguji migrasi dan kebijakan.
- Supabase Storage HTTP, pengiriman email Auth, pemulihan akun, Supabase Cron, serta Web Push harus diuji di proyek pengguna. Instalasi, izin, dan penerimaan notifikasi memerlukan perangkat fisik yang kompatibel.
- Batas lahan pada peta berbentuk persegi panjang. Jadwal masih memakai jenis pengulangan yang sudah ada. Editor mengubah satu kejadian, sementara pengaturan seri tersedia lewat formulir jadwal.
- Alur penjualan multi-item menggunakan hasil panen, bukan penjualan bibit. Rincian pesanan dapat dikelola dan laporan dapat diunduh. Pengubahan produk dan jumlah pesanan dilakukan dengan mengarsipkan pesanan lama lalu membuat pesanan baru.
- Beberapa permintaan dari spesifikasi awal tetap di luar perubahan ini, termasuk undangan anggota, foto profil, riwayat kalkulator yang tersinkron, kustomisasi kategori penuh, dan audit eksternal.

Lihat [TEST_REPORT.md](TEST_REPORT.md) untuk hasil aktual dan [DEPLOYMENT.md](DEPLOYMENT.md) untuk konfigurasi manual.

## Paket sumber V1.0

`LIAM-FARM-V1.0.zip` mencakup sumber yang diverifikasi, lockfile npm, 11 migrasi, konfigurasi Supabase, skrip jadwal manual, aset PWA, templat variabel lingkungan, dan dokumentasi. Paket menetapkan Node.js 24.x untuk deployment manual. Berkas kredensial, cache, dependensi terpasang, dan hasil build dikecualikan.
