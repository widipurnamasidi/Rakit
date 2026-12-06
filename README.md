# Rakit — Platform Inventory Peralatan Teknisi

Dua proyek: `be-inventori` (API) dan `fe-inventori` (antarmuka). Lihat README masing-masing, `docs/superpowers/specs/` (desain), `docs/superpowers/plans/` (rencana), `docs/testing/` (log pengujian), `docs/handover/` (deploy), `docs/provenance.md` (asal kode).

Nama aplikasi di antarmuka adalah **Rakit** (RAK + KIT), diatur di `fe-inventori/lib/brand.ts`. Nama folder, URL Vercel, dan dokumen lama masih memakai "inventori".

## Perubahan 24 Okt 2026 (revisi alat saja + QR)
- Stok bahan/aksesori dihapus total; Rakit hanya untuk peminjaman alat. Dokumen spesifikasi, rencana, dan log uji lama masih menyebut stok sebagai riwayat; yang berlaku adalah `CLAUDE.md`.
- Tiga kategori (OTDR, Mesin Fusion Splicer, Lain-lain) dan satu QR per kategori. Scan membuka `/scan/c/<idKategori>`: unit tersedia punya tombol Pinjam, unit dipinjam terkunci, hanya peminjam yang bisa Kembalikan.
- Cetak QR: menu Kategori, tombol QR per baris, atau `/admin/categories/qr`.
- Data awal: `npm run seed:catalog` lalu `npm run seed:equipment` (daftar alat Biznet Duri Pulo di `be-inventori/src/data/sample-data.ts`).
- Koleksi lama `stockitems` dan `stockmovements` sudah dikosongkan di Atlas; modelnya dihapus dari kode.

## Struktur repo
- `be/be-inventori` — API Express + TypeScript + MongoDB (service Vercel `be-inventori`, internal kecuali webhook Telegram).
- `fe/fe-inventori` — antarmuka Next.js (service Vercel `fe-inventori`, publik; proxy API memakai binding ke backend).
- `vercel.json` — konfigurasi deployment multi-service Vercel untuk monorepo ini.
- `docs/` — spesifikasi, rencana, log pengujian, panduan serah terima, asal kode.

## Menjalankan
Salin `be/be-inventori/.env.example` menjadi `.env` lalu isi sendiri nilainya (jangan di-commit). Backend: `npm install && npm run dev`. Frontend: `npm install && npm run dev` (port 3001). Seed admin membuat admin aktif hanya jika email belum ada; untuk mengganti password dan mengaktifkan admin yang sudah ada, jalankan `npm run seed:admin -- --reset`. Seed katalog: `npm run seed:catalog` dan `npm run seed:equipment`.

## Keamanan
Repo ini publik. Rahasia (`DATABASE_URL`, `SECRET`, kredensial) hanya disimpan di Environment Variables Vercel dan file `.env` lokal yang diabaikan git.
Untuk deployment multi-service, binding `INVENTORY_API_URL` diinjeksi Vercel ke frontend; jangan atur variabel binding itu secara manual. Atur `CLIENT_HOST` pada backend ke origin publik frontend agar tautan aktivasi akun mengarah ke aplikasi yang benar. Admin dapat mengirim ulang tautan untuk akun yang masih menunggu aktivasi dari daftar Pengguna. `ACTIVATE_USER_EMAIL` menentukan alamat admin penerima notifikasi setelah akun teknisi aktif; pengiriman email memerlukan konfigurasi SMTP.
