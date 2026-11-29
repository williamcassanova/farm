# Security report

The implementation uses RLS for application tables, composite farm-scoped references, mutation validation, origin checks on cookie-authenticated POST handlers, explicit push-provider host validation, private worker credentials, a constant-time scheduler token comparison, bounded custom mathematical parsing, expiring job leases, and rate limiting of push tests.

Local PostgreSQL integration tests cover a second account's inability to read, change, or insert another farm's records and a viewer's read-only membership. Tests also cover record archiving, seedling transfer idempotency, stock limits, exact IDR totals, and push-job deduplication. The npm advisory check reported zero vulnerabilities for the production dependency tree at the time of the check. The hosted Supabase Auth and PostgREST environment still needs separate verification.

Open work includes a broader role matrix audit, hosted account-deletion verification, durable audit logging, hosted Storage verification, generalized write rate limits, concurrent load testing, and an external security review. IndexedDB is local browser storage, so anyone who controls the browser profile can inspect it. A lease expiry following acceptance by an external push service can trigger a duplicate send. The visible notification uses the same browser tag for retries.


## Kontrol V1 lanjutan

- Lampiran memakai bucket privat, daftar MIME yang dibatasi, batas 10 MB, dan kebijakan untuk melihat, menambah, dan menghapus berkas berdasarkan relasi kebun serta catatan yang sudah ada.
- Penjualan multi-item mengunci sumber stok dengan urutan ID, menyimpan seluruh pesanan secara atomik, dan menolak pengubahan baris kelompok melalui CRUD biasa.
- Pengubahan kejadian, penyimpanan tata letak, dan pengiriman ulang antrean memeriksa versi. Pengingat perangkat hanya dapat diubah dari akun pemilik langganan.
- Uji Storage menggunakan katalog minimal PostgreSQL. Akses objek melalui layanan Storage, pemindaian konten berkas, dan alur menghapus akun yang memiliki objek belum diverifikasi pada proyek nyata. Berkas disajikan sebagai unduhan terautentikasi.
