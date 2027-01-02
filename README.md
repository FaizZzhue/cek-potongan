# CekPotongan

[![CI](https://github.com/FaizZzhue/cek-potongan/actions/workflows/ci.yml/badge.svg)](https://github.com/FaizZzhue/cek-potongan/actions/workflows/ci.yml)

**Status:** MVP — **siap deploy (Docker Compose terverifikasi lokal), belum di-deploy publik.**  
*Bukan produk resmi Shopee atau marketplace mana pun. Seluruh pengujian saat ini memakai data sintetis, tarif ilustratif, dan kunci jawaban buatan sendiri.*

---

## Masalah (Riset Sekunder) & Solusi
- **Landasan masalah dari sumber publik (berita, regulasi, & jurnal — tanpa wawancara langsung):**
  - **Potongan berlapis & biaya baru:** Pemberitaan media ekonomi (*Kontan*, *Katadata*, *Kompas TV*) mencatat keluhan penjual UMKM atas akumulasi potongan (biaya administrasi, biaya layanan program XTRA, dan **Biaya Proses Pesanan Rp1.250** yang berlaku di Shopee Indonesia sejak **20 Juli 2025**) yang dapat menggerus margin secara signifikan, khususnya pada produk berharga rendah.
  - **Diskon biaya layanan 50% UMK:** **Permen UMKM No. 3 Tahun 2026** dan **Kepmen UMKM No. 398 Tahun 2026** (efektif **25 Oktober 2026**) mengatur insentif potongan biaya layanan minimal 50% bagi UMK produk dalam negeri yang lolos verifikasi **SAPA UMKM** dengan daftar SKU terdaftar.
  - **Kebutuhan rekonsiliasi:** Literatur akuntansi/pajak UMKM (*JOECY*, *Mekari*, *IDTax*) menekankan pentingnya rekonsiliasi rutin antara omzet kotor, potongan platform, dan dana cair bersih (*net settlement*).
  - **Struktur laporan publik:** Dokumentasi Seller Centre dan panduan publik Excel Shopee (*Penghasilan Saya → Sudah Dilepas*) mengonfirmasi kolom inti (`No. Pesanan`, `Waktu Pesanan Dibuat`, `Tanggal Dana Dilepaskan`, `Biaya Administrasi`, `Biaya Layanan`, `Total Penghasilan`) serta keberadaan baris level Order sekaligus baris level SKU di sheet penghasilan.
- **Solusi:** CekPotongan adalah aplikasi monolit modular TypeScript yang mem-parse laporan penghasilan (membuang kolom data pribadi pembeli lewat *allowlist* dan hanya memproses baris `Order`), memproses audit di *background worker* terhadap aturan tarif bertanggal yang terkunci versinya, menampilkan selisih per jenis pemeriksaan beserta alasan, dan menyediakan ekspor CSV/PDF.

---

## Arsitektur

```mermaid
flowchart LR
  Browser["Browser (Penjual / Admin)"] --> Proxy["Caddy Reverse Proxy (HTTPS, X-Real-IP, redaksi token log)"]
  Proxy --> Web["apps/web (Next.js 15 + Better Auth)"]
  Web -->|"Simpan file sementara (<= 24 jam)"| TempVol[("Volume temp_uploads")]
  Web -->|"Antrean job (pg-boss)"| DB[("PostgreSQL 16 (Drizzle ORM)")]
  Worker["apps/worker (pg-boss CLI)"] -->|"Baca & hapus file sementara"| TempVol
  Worker -->|"Parse + Audit + Cleanup 23 jam"| DB
  Worker --> Engine["packages/audit-engine (fungsi murni)"]
  Web -.->|"Email verifikasi & reset (produksi)"| Resend["Resend HTTPS API"]
```

### Struktur Monorepo
- `packages/audit-engine`: fungsi murni perhitungan & pencocokan tarif bertanggal (bilangan bulat rupiah).
- `packages/db`: skema PostgreSQL + Drizzle ORM, migrasi, trigger penguncian aturan terbit, serta skrip migrasi/seed/admin.
- `apps/worker`: parser `.xlsx`/`.csv` (pemetaan otomatis & manual, proteksi *zip-bomb*), job `pg-boss` transaksional, dan CLI daemon.
- `apps/web`: Next.js App Router, autentikasi Better Auth, isolasi data lintas akun (`404`), unggah *streaming* (batas 10 MB), hasil audit terpaginasi, ekspor CSV/PDF, dan hapus data/akun.

---

## Tantangan Teknis yang Diselesaikan
1. **Audit deterministik & dapat diulang:** `packages/audit-engine` lolos **606/606 baris** *(terhadap data sintetis dan kunci jawaban buatan sendiri)*. Aturan terbit dikunci dengan trigger PostgreSQL (`UPDATE`/`DELETE` ditolak), dan `audit_runs.config_snapshot` menyimpan salinan SKU diskon saat audit berjalan.
2. **Keamanan parsing `.xlsx`/`.csv`:** Proteksi *zip-bomb* berbasis *streaming inflate* yang menghitung byte dekompresi aktual (tidak mempercayai ukuran deklarasi di header ZIP), batas 10 MB sebelum muat ke memori, normalisasi angka format Indonesia (`-1.250`), serta *allowlist* kolom agar data pribadi pembeli tidak pernah disimpan.
3. **Antrean idempoten & bersih:** `pg-boss` dengan kebijakan `singleton`, kunci `SELECT ... FOR UPDATE`, pemisahan galat sementara vs fatal, serta pembersihan file sementara otomatis (ambang 23 jam).
4. **Keamanan aplikasi & ekspor:** Autentikasi dengan verifikasi email wajib, token verifikasi ter-hash, rate-limit atomik (`IP+email`, per-IP, dan `userId`), CSRF origin check, CSP ketat tanpa `'unsafe-eval'` di produksi, netralisasi formula CSV (`=`, `+`, `-`, `@`, tab, CR), dan sanitasi karakter non-Latin/emoji pada PDF dengan rujukan ke CSV UTF-8.

---

## Tangkapan Layar & Video Demo
*(Sebagai pengganti sementara sebelum deploy publik. Seluruh tangkapan layar dan video hanya memakai akun serta data uji; token verifikasi, `.env`, dan secret tidak ditampilkan.)*
- Naskah video demo 3 menit dari laptop: [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md)
- Letakkan tangkapan layar uji Anda di `docs/screenshots/` (mis. `landing.png`, `audit-results.png`, `mobile-view.png`).

---

## Menjalankan Secara Lokal (Dari Clone Sampai Hasil Audit)

### Prasyarat
- Node.js 22+ (diuji pada Node.js 24) dan npm 10+
- PostgreSQL 16 (bisa lewat Docker Desktop)

### 1. Clone dan pasang dependensi
```bash
git clone https://github.com/FaizZzhue/cek-potongan.git
cd cek-potongan
npm install
```

### 2. Siapkan `.env`
```bash
# PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```
Pastikan `DATABASE_URL` dan `TEMP_UPLOAD_DIR` tidak kosong. Baik `apps/web` maupun `apps/worker` membaca `.env` root dan me-resolve `TEMP_UPLOAD_DIR` relatif terhadap root repositori.

### 3. Nyalakan PostgreSQL 16
```bash
docker run -d --name cek-potongan-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=cek_potongan \
  -p 5432:5432 postgres:16-alpine
```
*(Jika port `5432` bentrok dengan PostgreSQL lokal, gunakan `-p 5433:5432` dan ubah port di `.env` menjadi `5433`.)*

### 4. Migrasi & seed aturan ilustratif (idempoten)
```bash
npm run db:migrate
npm run db:seed:illustrative
```
`db:seed:illustrative` hanya berjalan jika `ALLOW_ILLUSTRATIVE_RULES=true`.

### 5. Jalankan worker dan web di dua terminal terpisah
```bash
# Terminal 1 — Worker
npm --workspace @cek-potongan/worker run dev

# Terminal 2 — Web
npm --workspace @cek-potongan/web run dev
```

### 6. Alur Uji Lengkap di Browser
1. Buka `http://localhost:3000/register`, daftarkan akun uji.
2. Ambil tautan `[DEV EMAIL] purpose=verify_email ...` dari konsol **Terminal 2 (web)**, buka di browser, lalu klik **Verifikasi Email Sekarang**.
3. Masuk di `http://localhost:3000/login`.
4. Buka `http://localhost:3000/shop`, buat profil toko (`shopee`, kategori `busana`, SKU diskon `BJU-01`, `BJU-02`, `TAS-01` dengan tanggal aktif `2026-11-05`).
5. Buka `http://localhost:3000/uploads/new` dan unggah `docs/Income_sintetis_shopee.xlsx`.
6. Worker memproses `parse-upload` → `run-audit` dan menghapus file sementara. Buka `/audits/<id>` untuk melihat **606/606 hasil** *(terhadap data sintetis dan kunci jawaban buatan sendiri)*, ekspor CSV/PDF, dan uji hapus akun di `/settings`.

### Deploy Docker Compose & Pengujian
- Panduan deploy produksi/demo, backup terenkripsi `age`, uji pemulihan, dan rollback: [deploy/DEPLOYMENT.md](deploy/DEPLOYMENT.md)
- Pengujian lokal penuh:
  ```bash
  npm run lint
  npm run typecheck
  npm --workspace @cek-potongan/web run build
  npm run test
  ```

---

## Keterbatasan & Hal yang Belum Divalidasi
- **Belum di-deploy publik:** Belum memiliki domain, VPS, akun Resend terverifikasi, dan penyimpanan backup off-site; sertifikat Let's Encrypt dan pengiriman email ke Resend sungguhan belum diverifikasi.
- **Belum divalidasi dengan berkas `.xlsx` mentah asli & observasi langsung penjual:** Landasan kebutuhan berasal dari riset sekunder (regulasi, berita, jurnal, dan dokumentasi publik), bukan wawancara langsung; seluruh data uji, tarif, dan kunci jawaban di repositori bersifat sintetis/ilustratif.
- **Detail template ekspor asli yang masih perlu diverifikasi:** Posisi baris header persis pada seluruh versi template 2026, ejaan pasti kolom *Biaya Proses Pesanan* dan potongan *Diskon UMK 50%* pasca-Oktober 2026, keberadaan kolom SKU/jumlah barang langsung pada baris `Order` (vs baris anak SKU / *Order report* terpisah), perhitungan proporsional biaya proses pesanan untuk pesanan multi-produk, serta acuan tanggal tarif (tanggal pesan vs tanggal cair).
