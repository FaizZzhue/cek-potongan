# Naskah Video Demo 3 Menit (Rekam Lokal dari Laptop)

> **Aturan Privasi Rekaman:**
> - Gunakan **hanya akun uji dan data sintetis** (`docs/Income_sintetis_shopee.xlsx`).
> - **Jangan pernah menampilkan** isi file `.env`, API key, atau kata sandi sungguhan.
> - **Potong atau buramkan** bagian terminal yang menampilkan tautan/token verifikasi `[DEV EMAIL]` saat mengedit video.

## Persiapan Sebelum Rekam (Gratis via OBS Studio)
1. Nyalakan PostgreSQL Docker, jalankan `npm run db:migrate` dan `npm run db:seed:illustrative`.
2. Jalankan `npm --workspace @cek-potongan/worker run dev` (Terminal 1) dan `npm --workspace @cek-potongan/web run dev` (Terminal 2).
3. Siapkan browser bersih pada `http://localhost:3000/` (tutup tab pribadi) dan siapkan file `docs/Income_sintetis_shopee.xlsx`.

---

## Alur Rekaman (Total ~3 Menit)

### 0:00 – 0:25 | Pembuka & Status Jujur
- **Layar:** Halaman `/` (landing page).
- **Narasi:** “Ini CekPotongan, MVP aplikasi audit potongan marketplace per pesanan untuk penjual UMK. Masalah yang diangkat masih berupa hipotesis awal yang belum divalidasi ke penjual asli, dan proyek ini berstatus siap deploy (Docker Compose terverifikasi lokal), belum di-deploy publik. Demo ini memakai data sintetis dan tarif ilustratif.”

### 0:25 – 0:55 | Arsitektur & CI Hijau
- **Layar:** Diagram arsitektur di `README.md` + halaman GitHub Actions CI yang hijau.
- **Narasi:** “Arsitekturnya monolit modular TypeScript: Next.js untuk web, worker terpisah memakai `pg-boss` untuk parse dan audit, PostgreSQL + Drizzle ORM, serta `audit-engine` berupa fungsi murni yang teruji 606/606 baris terhadap data sintetis dan kunci jawaban buatan sendiri. Seluruh 25 berkas tes termasuk PostgreSQL berjalan otomatis di GitHub Actions.”

### 0:55 – 1:40 | Daftar, Verifikasi, & Profil Toko
- **Layar:** `/register` → `/verify-email` *(potong/buramkan token di terminal & URL bar)* → `/login` → `/shop`.
- **Narasi:** “Akun baru wajib verifikasi email sebelum mendapat sesi, dengan konfirmasi tombol eksplisit agar aman dari scanner tautan. Setelah masuk, saya buat profil toko Shopee kategori `busana` dan daftarkan SKU diskon 50% (`BJU-01`, `BJU-02`, `TAS-01`) mulai tanggal `2026-11-05`.”

### 1:40 – 2:25 | Unggah Laporan & Hasil Audit 606 Baris
- **Layar:** `/uploads/new` → log worker di Terminal 1 → `/audits/<id>` (termasuk filter `selisih` & tampilan layar ponsel).
- **Narasi:** “Saat mengunggah `Income_sintetis_shopee.xlsx`, file di-stream dengan batas 10 MB dan proteksi zip-bomb. Worker mengambil job, membuang data pribadi pembeli, menghitung audit otomatis, lalu menghapus file sementara. Hasil menampilkan 606 baris terhadap data sintetis dan kunci jawaban buatan sendiri, banner mode ilustratif, ringkasan per jenis pemeriksaan, alasan selisih, dan nyaman dibuka di layar ponsel.”

### 2:25 – 2:50 | Ekspor CSV/PDF & Hapus Akun
- **Layar:** Unduh CSV & PDF (tunjukkan label ilustratif) → `/settings` → hapus akun dengan kata sandi.
- **Narasi:** “Hasil bisa diekspor ke CSV yang aman dari formula injection dan PDF dengan sanitasi karakter non-Latin. Di pengaturan, penghapusan akun meminta kata sandi ulang dan membersihkan data secara menyeluruh.”

### 2:50 – 3:00 | Penutup
- **Layar:** `compose.yaml` / `README.md` bagian keterbatasan.
- **Narasi:** “Aplikasi siap di-deploy lewat Docker Compose dengan Caddy HTTPS dan backup PostgreSQL; langkah berikutnya adalah validasi terhadap laporan asli penjual sebelum rilis publik.”
