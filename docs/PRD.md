# Product Requirements Document (PRD) — CekPotongan

> **Sumber dokumen:** *Product Discovery & Perancangan Sistem CekPotongan* (25 Desember 2026, @Kensa Ganteng)  
> **Status:** Draf belum tervalidasi (belum ada wawancara penjual UMK maupun file laporan penghasilan nyata; kebutuhan dapat berubah setelah tahap validasi 2–3 minggu).

---

## 1. Ringkasan Produk & Masalah

- **Nama proyek:** CekPotongan
- **Produk:** Aplikasi web untuk mengaudit potongan marketplace per pesanan terhadap aturan tarif bertanggal, termasuk pemeriksaan penerapan diskon biaya layanan minimal 50% untuk penjual UMK.
- **Problem statement:** Penjual UMK sulit memastikan potongan pada setiap pesanan sesuai tarif dan insentif yang menjadi haknya, sehingga selisih bisa lolos tanpa diketahui.
- **Konteks regulasi (perlu verifikasi teks resmi saat validasi):**
  - Permen UMKM 3/2026 mewajibkan platform yang tercakup memberi potongan minimal 50% atas biaya admin, komisi, atau biaya aplikasi dasar (berlaku sejak 25 Oktober 2026); iklan dan promosi tidak termasuk.
  - Penjual harus usaha mikro/kecil, hanya menjual produk dalam negeri, mendaftar lewat SAPA UMKM beserta daftar SKU, lalu diverifikasi dua tahap.
  - Cakupan kategori memprioritaskan kriya dan busana serta mengecualikan pangan olahan siap saji dan elektronik buatan industri besar (wajib diverifikasi pada Kepmen UMKM 398/2026).
- **USP (Unique Selling Proposition):** Bukan sekadar menghitung laba, tetapi membuktikan potongan mana yang perlu dipertanyakan berdasarkan mesin aturan tarif berversi yang dapat diaudit.
- **Diferensiasi utama:**
  1. Mesin aturan tarif berversi, lengkap dengan tanggal berlaku (`valid_from`–`valid_to`) dan tautan sumber.
  2. Audit diskon 50% per pesanan setelah verifikasi penjual aktif (berdasarkan tanggal aktif per SKU).
  3. Status jujur per baris: `sesuai`, `selisih`, atau `tidak dapat dipastikan`.
  4. Berkas klarifikasi siap kirim (CSV & PDF) untuk diajukan ke platform oleh penjual.
- **Penggunaan AI:** Tidak ada di MVP. Perhitungan audit harus deterministik dan dapat diaudit ulang (AI opsional di fase lanjutan hanya untuk pemetaan kolom berubah atau draf klarifikasi dengan cadangan manual).

---

## 2. Pengguna, Aktor, dan Stakeholder

### Pengguna Utama & Aktor Sistem
- **Penjual (`seller`):** Pemilik toko UMK dan admin/staf keuangan toko. Bertanggung jawab atas profil toko, unggah laporan, menjalankan audit, meninjau selisih, mengunduh berkas klarifikasi, dan menghapus data.
- **Admin aturan (`admin`):** Pengelola versi aturan tarif, tanggal berlaku, dan tautan sumber resmi.

### Persona (Asumsi)
- **Rina:** Penjual busana buatan lokal di dua platform; ingin memastikan diskon 50% sudah diterapkan dan mengetahui SKU mana yang rugi.
- **Dimas:** Admin keuangan yang mengurus tiga toko; ingin rekap bulanan tanpa menyalin angka manual ke spreadsheet.

### Stakeholder Lain
- Pendamping UMKM, konsultan, komunitas seller (mengaudit banyak toko).
- Platform marketplace (sengketa/klarifikasi dengan data yang jelas).
- Kementerian UMKM (memastikan insentif diterima penjual UMK).

---

## 3. Gerbang Validasi Sebelum Coding

Target validasi: **2–3 minggu sebelum menulis kode aplikasi**.

### Checklist Validasi
- [ ] Baca teks resmi Permen UMKM 3/2026 dan Kepmen UMKM 398/2026 (biaya yang didiskon, kategori dikecualikan, waktu berlaku).
- [ ] Wawancarai 10–12 penjual UMK aktif di marketplace.
- [ ] Kumpulkan minimal 5 file laporan penghasilan per platform (dengan izin dan data pembeli dihapus).
- [ ] Hitung ulang potongan di spreadsheet secara manual dan catat selisihnya.
- [ ] Uji produk pesaing (Metseller, FinKami, VINFO, REKAPIN) menggunakan file yang sama.

### Kriteria Lanjut (Go / No-Go)
| Uji | Kriteria Lanjut |
|---|---|
| Kebutuhan | Minimal 6 penjual kesulitan memverifikasi potongan |
| Teknis (Gerbang wajib) | File laporan memuat rincian biaya per pesanan yang cukup untuk dihitung ulang |
| Nilai | Ditemukan selisih nyata, atau penjual menghemat waktu secara berarti |
| Komersial | Minimal 3 penjual bersedia membayar uji coba |

> **Aturan gerbang:** Jika uji teknis gagal (file laporan tidak memuat rincian biaya per pesanan), ruang lingkup dirancang ulang atau ide dihentikan.

---

## 4. Ruang Lingkup & Kebutuhan Fungsional

MVP mencakup **1 toko per akun**, **2 format laporan** (platform dipilih setelah file nyata terkumpul), dan alur lengkap dari unggah hingga berkas klarifikasi.

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-01 | Daftar, masuk, verifikasi email, atur ulang kata sandi | MVP |
| FR-02 | Buat profil toko: platform, kategori, tanggal aktif diskon (beserta SKU terdaftar) | MVP |
| FR-03 | Unggah laporan `.xlsx` atau `.csv` | MVP |
| FR-04 | Kenali format dan petakan kolom, dengan pemetaan manual sebagai cadangan | MVP |
| FR-05 | Buang data pribadi pembeli sebelum disimpan | MVP |
| FR-06 | Audit tiap baris terhadap aturan bertanggal | MVP |
| FR-07 | Tampilkan ringkasan, daftar selisih, dan dasar aturannya | MVP |
| FR-08 | Ekspor berkas klarifikasi (CSV dan PDF) | MVP |
| FR-09 | Admin mengelola versi aturan beserta sumbernya | MVP |
| FR-10 | Hapus laporan dan akun beserta datanya | MVP |
| FR-11 | Catat aktivitas penting (audit log) | MVP |
| FR-12 | Notifikasi audit selesai dan aturan berubah | Lanjutan |
| FR-13 | Paket Free, Pro, Business, kuota, pembayaran, faktur | Lanjutan |
| FR-14 | Multi-toko, tim, peran, API | Lanjutan |
| FR-15 | Laba per SKU dengan harga modal | Lanjutan |

### Di Luar Lingkup (Out of Scope)
- Login ke akun marketplace pengguna (scraping/integrasi akun langsung).
- Mengirim klarifikasi/sengketa atas nama penjual ke platform.
- Memberikan nasihat hukum atau pajak.

---

## 5. User Stories & Kriteria Terima

**Alur pengguna utama:** Daftar → buat profil toko → unggah laporan → konfirmasi pemetaan kolom → tunggu audit → tinjau selisih → unduh berkas klarifikasi.

| ID | Sebagai penjual atau admin, saya ingin... | Kriteria terima | FR |
|---|---|---|---|
| US-01 | mengunggah laporan tanpa mengubahnya | File yang formatnya dikenal diproses; file rusak atau lebih dari 10 MB ditolak dengan alasan jelas | FR-03, FR-04 |
| US-02 | memetakan kolom yang tidak dikenali | Audit tidak berjalan sebelum kolom wajib terpetakan; pemetaan bisa dipakai ulang | FR-04 |
| US-03 | yakin data pembeli tidak disimpan | Nama, telepon, dan alamat pembeli tidak ada di database atau penyimpanan setelah proses selesai | FR-05 |
| US-04 | melihat baris yang berselisih | Tiap selisih menampilkan nilai aktual, nilai seharusnya, rumus, versi aturan, dan sumber | FR-06, FR-07 |
| US-05 | tahu jika sistem tidak bisa memastikan | Baris tanpa aturan atau data lengkap diberi status `Tidak dapat dipastikan`, bukan `Sesuai` | FR-06 |
| US-06 | mengunduh berkas klarifikasi | Berkas berisi nomor pesanan, selisih, dan dasar aturan untuk baris yang dipilih | FR-08 |
| US-07 | memperbarui tarif (admin) | Aturan terbit hanya bila ada tanggal berlaku dan sumber; versi lama tidak diubah | FR-09 |
| US-08 | menghapus data saya | File dan hasil audit terhapus; audit log hanya menyimpan peristiwa tanpa isi data | FR-10, FR-11 |

---

## 6. Aturan Bisnis (Business Rules)

- **BR-01:** Tarif dipilih menurut `platform`, `category`, `fee_type`, dan tanggal transaksi. *(Catatan validasi: acuan tanggal pesan vs tanggal cair harus dipastikan dari file laporan nyata).*
- **BR-02:** Diskon 50% hanya diperiksa untuk SKU terdaftar (`discount_skus`), mulai tanggal aktif (`active_from`) yang diisi penjual — bukan otomatis sejak 25 Oktober 2026.
- **BR-03:** Iklan, promosi, dan ongkir tidak dihitung sebagai objek diskon. Biaya yang golongannya belum jelas (seperti biaya proses pesanan) diberi status `Tidak dapat dipastikan`.
- **BR-04:** Uang disimpan sebagai **bilangan bulat rupiah** (integer/BIGINT); pembulatan mengikuti perilaku laporan asli dengan toleransi yang dicatat.
- **BR-05:** Hasil audit menyimpan versi aturan (`rule_id`) yang dipakai beserta `expected` dan `diff`, sehingga hasil audit dapat direproduksi dan diaudit ulang.

---

## 7. Kebutuhan Non-Fungsional (Target Usulan)

- **Kinerja:** Audit 10.000 baris selesai dalam ≤ 60 detik.
- **Akurasi:** 100% cocok pada kumpulan data uji yang dihitung manual.
- **Keamanan:** HTTPS, kata sandi di-hash, isolasi data per akun (`shop_id` ownership check), pembatasan unggahan (maks. 10 MB, tipe file tervalidasi), perlindungan dari CSV formula injection saat ekspor.
- **Privasi:** Data minimal sesuai UU PDP; PII pembeli (nama, telepon, alamat) dibuang sebelum disimpan; file mentah di penyimpanan sementara dihapus setelah diproses (maks. retensi 24 jam).
- **Aksesibilitas:** WCAG 2.1 AA dan responsif/nyaman di ponsel.

---

## 8. Use Case & Aliran Data (DFD)

### Ringkasan Use Case
| UC | Nama | Aktor | Prasyarat | Alur Utama | Alur Alternatif | Hasil Akhir | FR |
|---|---|---|---|---|---|---|---|
| UC-01 | Daftar dan masuk | Penjual, Admin | Email belum/sudah terdaftar | Isi data, verifikasi, masuk | Tautan kedaluwarsa: kirim ulang | Sesi aktif | FR-01 |
| UC-02 | Kelola profil toko | Penjual | Sudah masuk | Isi platform, kategori, tanggal aktif diskon | Belum aktif: audit diskon dilewati | Profil tersimpan | FR-02 |
| UC-03 | Unggah laporan | Penjual | Profil ada | Unggah, kenali format, konfirmasi kolom, buang PII | Format asing: pemetaan manual; file rusak: ditolak | Baris bersih tersimpan | FR-03–05 |
| UC-04 | Jalankan audit | Penjual | Kolom wajib terpetakan | Pilih aturan, hitung, beri status | Aturan tidak ada: `Tidak dapat dipastikan` | Hasil audit tersimpan | FR-06 |
| UC-05 | Tinjau selisih | Penjual | Audit selesai | Lihat ringkasan, saring, buka rincian | Tidak ada selisih: tampilkan cakupan audit | Baris terpilih | FR-07 |
| UC-06 | Ekspor berkas klarifikasi | Penjual | Ada baris selisih terpilih | Buat CSV atau PDF, unduh | Gagal dibuat: coba lagi | Berkas terunduh, tercatat di log | FR-08, FR-11 |
| UC-07 | Hapus data | Penjual | Sudah masuk | Pilih data, konfirmasi, hapus | Batal: tidak ada perubahan | Data terhapus, tercatat di log | FR-10, FR-11 |
| UC-08 | Kelola aturan tarif | Admin | Peran `admin` | Buat versi aturan, isi sumber, uji, terbitkan | Tanpa sumber atau bentrok tanggal: ditolak | Versi baru aktif | FR-09 |

### Ringkasan Aliran Data (DFD)
- **Konteks:** 3 entitas luar (`Penjual`, `Admin aturan`, `Layanan email`) ↔ sistem `0 CekPotongan`.
- **Level 0:**
  - `1.0 Akun dan toko` → `D1 Akun, toko` (+ `Layanan email` untuk verifikasi)
  - `2.0 Impor laporan` → `D2 Transaksi` (baris bersih tanpa PII)
  - `3.0 Audit potongan` (membaca `D1`, `D2`, `D3 Aturan tarif`) → `D4 Hasil audit`
  - `4.0 Sajikan hasil` (membaca `D4`) → ringkasan & berkas klarifikasi ke `Penjual`
  - `5.0 Kelola aturan` → `D3 Aturan tarif`
  - Proses `1.0`, `4.0`, dan `5.0` juga mencatat peristiwa ke `audit_logs`.
- **Level 1 Proses 3.0 (Audit potongan):** `3.1 Pilih aturan` → `3.2 Hitung seharusnya` → `3.3 Bandingkan` → `3.4 Simpan dan ringkas`.

---

## 9. Metrik & Traceability

### Metrik Awal
| Metrik | Cara Menghitung | Baseline |
|---|---|---|
| Waktu rekap | Menit per bulan per toko | Diukur saat wawancara |
| Cakupan audit | Baris berstatus pasti ÷ semua baris | Belum ada |
| Ketepatan temuan | Selisih yang dikonfirmasi ÷ selisih yang dilaporkan | Belum ada |
| Aktivasi | Akun yang menyelesaikan audit pertama ÷ akun terdaftar | Belum ada |

### Matriks Traceability & Rencana Iterasi
Pengembangan menggunakan metode **iteratif-inkremental**: (1) satu format terbaca, (2) audit satu jenis biaya, (3) hasil dan ekspor, (4) platform kedua.

| Kebutuhan Pengguna | FR | UC | Proses | Tabel | Uji | Metrik |
|---|---|---|---|---|---|---|
| Akun dan toko aman | FR-01, FR-02 | UC-01, UC-02 | 1.0 | `users`, `shops`, `discount_skus` | TC-01 isolasi akun | Aktivasi |
| Tidak menyalin manual | FR-03–05 | UC-03 | 2.0 | `uploads`, `order_lines`, `fee_lines`, `column_mappings` | TC-02 impor & PII terbuang | Waktu rekap |
| Tahu potongan yang keliru | FR-06, FR-07 | UC-04, UC-05 | 3.0, 4.0 | `audit_runs`, `audit_results` | TC-03 data uji dihitung manual | Cakupan, ketepatan |
| Bisa menindaklanjuti | FR-08 | UC-06 | 4.0 | `audit_results`, `audit_logs` | TC-04 isi berkas & formula injection | Ketepatan |
| Aturan tetap benar | FR-09 | UC-08 | 5.0 | `fee_rules` | TC-05 versi & tanggal berlaku | Ketepatan |
| Kendali atas data | FR-10, FR-11 | UC-07 | 1.0, 4.0 | Semua data toko, `audit_logs` | TC-06 penghapusan | Belum ada |
