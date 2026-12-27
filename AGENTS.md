# CekPotongan (nama kerja)

Aplikasi web untuk memeriksa potongan marketplace per pesanan terhadap aturan bertanggal, termasuk diskon biaya layanan untuk UMK. Pengguna: penjual UMK dan admin keuangannya.

Status: perencanaan selesai sebagai draf, **belum divalidasi** dengan penjual atau laporan asli. Dokumen lengkap (Discovery, PRD, Analisis Sistem): https://claude.ai/artifact/5ywoRwZSMinUQkHuGmgHXD

## Lingkup MVP
Akun, profil toko, unggah .xlsx/.csv, pemetaan kolom (dengan cadangan manual), buang data pribadi pembeli, audit per baris, daftar selisih beserta dasar aturan, ekspor CSV/PDF, kelola versi aturan (admin), hapus data, audit log.
Di luar lingkup: login ke akun marketplace, mengirim klarifikasi atas nama penjual, pembayaran dan paket (fase lanjutan), AI.

## Aturan bisnis
- Tarif dipilih menurut platform, kategori, jenis biaya, dan tanggal. Acuan tanggal (pesan atau cair) belum dipastikan; data uji memakai tanggal pesan.
- Diskon 50% hanya untuk SKU terdaftar, mulai tanggal aktif toko.
- Status baris: sesuai, selisih, atau tidak_dapat_dipastikan. Tanpa aturan atau data lengkap, jangan pernah "sesuai".
- Untuk pemeriksaan diskon, biaya yang golongannya belum jelas berstatus tidak_dapat_dipastikan; tarifnya tetap dicocokkan jika aturannya ada.
- Uang disimpan sebagai bilangan bulat rupiah. Hasil audit menyimpan versi aturan yang dipakai.

## Arsitektur
Monolit modular TypeScript: `apps/web` (Next.js), `apps/worker` (Node.js), `packages/audit-engine` (fungsi murni), `packages/db` (PostgreSQL, Drizzle), antrean pg-boss, penyimpanan file sementara maksimal 24 jam.

## Data uji (letakkan di `testdata/`)
`Income_sintetis_shopee.xlsx`, `aturan_uji.csv`, `kunci_jawaban.csv`.
Semuanya sintetis dan tarifnya ilustratif. Kolom SKU dan jumlah barang adalah asumsi. Di sheet `Penghasilan`, header ada di baris 3 dan biaya bernilai negatif.

## Cara kerja
- Iteratif-inkremental, satu potongan yang bisa diuji per langkah.
- Jelaskan rencana dan tunggu persetujuan sebelum menambah dependensi atau mengubah arsitektur.
- Jangan mengarang tarif, format, atau API. Tandai asumsi.

## Tugas pertama
Buat `packages/audit-engine` beserta tesnya. Masukan: baris laporan dan aturan. Keluaran: hasil per (pesanan, pemeriksaan) yang cocok dengan `kunci_jawaban.csv`. Belum perlu UI atau database.