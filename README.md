# CekPotongan

Aplikasi web untuk memeriksa potongan marketplace per pesanan terhadap aturan bertanggal, termasuk diskon biaya layanan untuk penjual UMK.

## Prasyarat
- Node.js 22+ (diuji pada Node.js 24) dan npm 10+
- PostgreSQL 16 (bisa lewat Docker Desktop)

## Menjalankan Secara Lokal (Dari Clone Sampai Hasil Audit)

### 1. Clone dan pasang dependensi
```bash
git clone https://github.com/FaizZzhue/cek-potongan.git
cd cek-potongan
npm install
```

### 2. Siapkan konfigurasi `.env`
Salin `.env.example` menjadi `.env` di root repositori:
```bash
# PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```
Pastikan `DATABASE_URL` dan `TEMP_UPLOAD_DIR` di `.env` tidak kosong. Baik `apps/web` maupun `apps/worker` membaca `.env` root dan menyelesaikan `TEMP_UPLOAD_DIR` relatif terhadap root repositori sehingga keduanya berbagi folder sementara yang sama.

### 3. Nyalakan PostgreSQL 16
Jika menggunakan Docker:
```bash
docker run -d --name cek-potongan-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=cek_potongan \
  -p 5432:5432 postgres:16-alpine
```

### 4. Jalankan migrasi dan seed aturan ilustratif
```bash
npm run db:migrate
npm run db:seed:illustrative
```
`db:seed:illustrative` hanya berjalan jika `ALLOW_ILLUSTRATIVE_RULES=true` dan bersifat idempoten (aman dijalankan ulang).

### 5. Jalankan worker dan web di dua terminal terpisah
**Terminal 1 — Worker (`pg-boss` parse, audit, dan pembersihan file 23 jam):**
```bash
npm --workspace @cek-potongan/worker run dev
```
*(Untuk mode tanpa watch: `npm --workspace @cek-potongan/worker run start`.)*

**Terminal 2 — Web (Next.js):**
```bash
npm --workspace @cek-potongan/web run dev
```

### 6. Alur Uji Lengkap di Browser
1. Buka `http://localhost:3000/register`, daftarkan akun baru.
2. Di mode pengembangan, tautan verifikasi dicetak di konsol **Terminal 2 (web)** dengan awalan `[DEV EMAIL] purpose=verify_email ...`.
3. Buka tautan tersebut di browser (`/verify-email?token=...`), lalu klik tombol **Verifikasi Email Sekarang**.
4. Masuk di `http://localhost:3000/login`.
5. Buka `http://localhost:3000/shop`, buat profil toko (platform `shopee`, kategori `busana`, dan daftarkan SKU diskon: `BJU-01`, `BJU-02`, `TAS-01` dengan tanggal aktif `2026-11-05`).
6. Buka `http://localhost:3000/uploads/new` dan unggah berkas sintetis `docs/Income_sintetis_shopee.xlsx`.
7. Worker di Terminal 1 otomatis memproses `parse-upload` lalu `run-audit` dan menghapus berkas sementara setelah selesai.
8. Buka halaman hasil audit (`/audits/<id>`) untuk memeriksa **606 baris hasil**, mengunduh ekspor **CSV** atau **PDF**, dan mencoba penghapusan akun di `/settings`.

## Mode Produksi & Catatan Keamanan
- Build dan jalankan produksi:
  ```bash
  npm --workspace @cek-potongan/web run build
  npm --workspace @cek-potongan/web run start
  ```
- Di mode produksi (`NODE_ENV=production`), CSP **tidak** mengizinkan `'unsafe-eval'`, dan endpoint autentikasi wajib berjalan di belakang reverse proxy tepercaya (`TRUSTED_IP_HEADER` atau `TRUSTED_PROXY_COUNT >= 1`), `BETTER_AUTH_SECRET` minimal 32 karakter, serta penyedia email (`SMTP_URL` atau `RESEND_API_KEY`). Tanpa itu, permintaan produksi akan ditolak (`503 PROXY_IP_REQUIRED` atau gagal start) sesuai rancangan.
- Di mode produksi, tetapkan juga batas memori container pada proses worker (`mem_limit` / `resources.limits.memory`) karena `--max-old-space-size` tidak membatasi seluruh alokasi `Buffer` off-heap.

## Mengangkat Admin Pertama
```bash
# PowerShell
$env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/cek_potongan"
npx tsx packages/db/src/scripts/promote-admin.ts email-admin@toko.id
```

## Pengujian & Pemeriksaan Kualitas
```bash
npm run lint
npm run typecheck
npm --workspace @cek-potongan/web run build

# Seluruh tes unit + integrasi PostgreSQL (termasuk uji asap dua proses HTTP)
# Set DATABASE_URL ke database uji yang kosong/terpisah sebelum menjalankan:
npm run test
```
