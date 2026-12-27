# API Contract (REST) — CekPotongan

> **Sumber dokumen:** *Arsitektur & API CekPotongan* (Halaman 13–14)  
> **Base Path:** `/api/v1`  
> **Status:** Kontrak awal MVP (belum terimplementasi; payload detail dapat disempurnakan setelah validasi format file laporan nyata).

---

## 1. Konvensi Global

### Autentikasi & Otorisasi
- **Mekanisme sesi:** Cookie sesi berbasis `HttpOnly`, `Secure`, dan `SameSite=Lax` (atau `Strict` sesuai konfigurasi origin).
- **Isolasi data (TC-01):** Setiap permintaan terautentikasi memeriksa sesi aktif lalu memverifikasi kepemilikan `shop_id` (atau `upload_id` / `audit_id` yang berelasi ke `shop_id` milik `user_id` yang login). Pelanggaran kepemilikan mengembalikan `403 Forbidden` atau `404 Not Found` (tanpa membocorkan eksistensi resource milik akun lain).
- **Rute Admin:** Semua rute `/api/v1/admin/*` wajib memeriksa `user.role === "admin"`.

### Format Response & Error
- **Content-Type:** `application/json` (kecuali unggah file `multipart/form-data` dan unduhan berkas `text/csv` / `application/pdf`).
- **Format Error standar (sesuai dokumen):**
  ```json
  {
    "error": {
      "code": "MAPPING_REQUIRED",
      "message": "Pemetaan kolom wajib dikonfirmasi sebelum menjalankan audit."
    }
  }
  ```
- **Kode status HTTP standar:**
  - `200 OK` — Permintaan berhasil (GET, PATCH, PUT, DELETE dengan body)
  - `201 Created` — Resource baru berhasil dibuat
  - `202 Accepted` — Pekerjaan asinkron diterima ke antrean (`pg-boss`)
  - `204 No Content` — Penghapusan berhasil tanpa body
  - `400 Bad Request` — Payload tidak valid / file rusak / ukuran > 10 MB
  - `401 Unauthorized` — Belum login atau sesi kedaluwarsa
  - `403 Forbidden` — Tidak memiliki hak akses (misal non-admin mengakses `/admin/*`)
  - `404 Not Found` — Resource tidak ditemukan (atau bukan milik akun aktif)
  - `409 Conflict` — Duplikasi (misal email terdaftar, `file_hash` duplikat, bentrok tanggal `fee_rules`)
  - `422 Unprocessable Entity` — Aturan bisnis tidak terpenuhi (misal `MAPPING_REQUIRED`)

---

## 2. Daftar Endpoint MVP (`/api/v1`)

### 2.1 Autentikasi & Akun (FR-01, FR-10)

| Method | Endpoint | Auth | Fungsi |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Publik | Daftar akun baru & kirim email verifikasi |
| `POST` | `/api/v1/auth/login` | Publik | Masuk dan menerbitkan cookie sesi `HttpOnly` + `Secure` |
| `POST` | `/api/v1/auth/reset` | Publik | Meminta atau menyelesaikan atur ulang kata sandi |
| `DELETE` | `/api/v1/account` | Sesi (`seller`/`admin`) | Menghapus akun beserta seluruh data toko, unggahan, dan hasil audit; mencatat peristiwa di `audit_logs` tanpa isi data |

> **Catatan pelengkap implementasi (untuk dilengkapi saat coding FR-01):** Endpoint pendukung seperti verifikasi token email (`POST /api/v1/auth/verify-email`), keluar (`POST /api/v1/auth/logout`), dan cek sesi aktif (`GET /api/v1/auth/me`) akan ditambahkan ke kontrak ini sebelum implementasi fitur autentikasi.

---

### 2.2 Profil Toko (FR-02)

| Method | Endpoint | Auth | Fungsi |
|---|---|---|---|
| `POST` | `/api/v1/shops` | Sesi (`seller`) | Membuat profil toko (platform, kategori, tanggal aktif diskon / daftar SKU) |
| `PATCH` | `/api/v1/shops/{id}` | Sesi (pemilik `shop_id`) | Memperbarui profil toko, kategori, atau konfigurasi diskon SKU |

#### Contoh Request `POST /api/v1/shops`
```json
{
  "platform": "shopee",
  "category": "busana",
  "discountSkus": [
    {
      "sku": "BSN-001",
      "activeFrom": "2026-11-01"
    }
  ]
}
```
- **Response `201 Created`:** Data toko yang baru dibuat beserta `id`.

---

### 2.3 Unggah Laporan & Pemetaan Kolom (FR-03, FR-04, FR-05, FR-10)

| Method | Endpoint | Auth | Fungsi |
|---|---|---|---|
| `POST` | `/api/v1/shops/{id}/uploads` | Sesi (pemilik `shop_id`) | Unggah file laporan `.xlsx` atau `.csv` (maks. 10 MB) |
| `PUT` | `/api/v1/uploads/{id}/mapping` | Sesi (pemilik upload) | Konfirmasi / simpan pemetaan kolom manual |
| `DELETE` | `/api/v1/uploads/{id}` | Sesi (pemilik upload) | Hapus unggahan, baris transaksi, dan hasil audit terkait; catat ke `audit_logs` |

#### Detail `POST /api/v1/shops/{id}/uploads`
- **Request:** `multipart/form-data` dengan field `file` (`.xlsx` atau `.csv`, maksimal 10 MB).
- **Validasi:**
  - Tolak file > 10 MB atau tipe/format rusak dengan `400 Bad Request` dan pesan alasan jelas (US-01).
  - Cek duplikasi `(shop_id, file_hash)` → `409 Conflict` jika file identik sudah pernah diunggah.
- **Perilaku privasi (FR-05 / US-03):** File mentah disimpan di penyimpanan sementara (maks. 24 jam), diproses oleh worker untuk membuang PII pembeli (nama, telepon, alamat), lalu file mentah dihapus.
- **Response `201 Created` / `202 Accepted`:** Mengembalikan `uploadId`, `status` (mis. `parsed` / `needs_mapping`), dan hasil deteksi format/kolom.

#### Detail `PUT /api/v1/uploads/{id}/mapping`
- **Request:**
  ```json
  {
    "format": "custom_v1",
    "saveForReuse": true,
    "mapping": {
      "orderNo": "No. Pesanan",
      "sku": "Nomor Referensi SKU",
      "date": "Waktu Pesanan Dibuat",
      "feeColumns": {
        "admin_fee": "Biaya Administrasi",
        "service_fee": "Biaya Layanan"
      }
    }
  }
  ```
- **Response `200 OK`:** Status pemetaan tersimpan dan siap diaudit.

---

### 2.4 Audit Potongan & Hasil (FR-06, FR-07)

| Method | Endpoint | Auth | Fungsi |
|---|---|---|---|
| `POST` | `/api/v1/uploads/{id}/audits` | Sesi (pemilik upload) | Memicu job audit asinkron di antrean `pg-boss` |
| `GET` | `/api/v1/audits/{id}/results?status=` | Sesi (pemilik audit) | Mengambil ringkasan cakupan dan daftar hasil audit (opsional filter `status`) |

#### Detail `POST /api/v1/uploads/{id}/audits`
- **Prasyarat:** Kolom wajib sudah terpetakan (US-02). Jika belum, kembalikan `422 Unprocessable Entity`:
  ```json
  {
    "error": {
      "code": "MAPPING_REQUIRED",
      "message": "Pemetaan kolom wajib dilengkapi sebelum audit dapat dijalankan."
    }
  }
  ```
- **Response `202 Accepted`:**
  ```json
  {
    "auditId": "aud_01...",
    "status": "queued"
  }
  ```

#### Detail `GET /api/v1/audits/{id}/results`
- **Query params:**
  - `status` *(opsional)*: `matched` | `mismatch` | `uncertain` (Sesuai / Selisih / Tidak dapat dipastikan).
  - `page`, `limit` *(opsional, untuk paginasi laporan besar hingga 10.000+ baris)*.
- **Response `200 OK`:**
  - Ringkasan audit: total baris, jumlah `matched`, `mismatch`, `uncertain`, total potensi selisih (Rupiah integer), cakupan audit.
  - Daftar item hasil per baris biaya: `orderNo`, `sku`, `date`, `feeType`, `actualAmount`, `expectedAmount`, `diffAmount`, `status`, `formula`, `ruleVersion`, `ruleSourceUrl` (memenuhi US-04 & US-05).

---

### 2.5 Ekspor Berkas Klarifikasi (FR-08, FR-11)

| Method | Endpoint | Auth | Fungsi |
|---|---|---|---|
| `POST` | `/api/v1/audits/{id}/exports` | Sesi (pemilik audit) | Membuat dan mengembalikan berkas klarifikasi (`csv` atau `pdf`) untuk baris selisih yang dipilih |

#### Detail `POST /api/v1/audits/{id}/exports`
- **Request:**
  ```json
  {
    "format": "csv",
    "resultIds": ["res_01...", "res_02..."]
  }
  ```
- **Keamanan & Audit:**
  - Wajib sanitasi sel untuk mencegah **CSV formula injection** (`=`, `+`, `-`, `@`, tab, CR) pada ekspor CSV (TC-04).
  - Berkas berisi nomor pesanan, rincian selisih, dan dasar aturan + tautan sumber untuk baris terpilih (US-06).
  - Mencatat aktivitas ekspor ke `audit_logs` (UC-06).

---

### 2.6 Manajemen Aturan Tarif — Khusus Admin (FR-09)

| Method | Endpoint | Auth | Fungsi |
|---|---|---|---|
| `POST` | `/api/v1/admin/fee-rules` | Sesi (`role === "admin"`) | Membuat dan menerbitkan versi aturan tarif baru |

#### Detail `POST /api/v1/admin/fee-rules`
- **Request:**
  ```json
  {
    "platform": "shopee",
    "feeType": "admin_fee",
    "category": "busana",
    "rate": "0.0650",
    "validFrom": "2026-10-25",
    "validTo": null,
    "sourceUrl": "https://..."
  }
  ```
- **Aturan validasi (US-07 / UC-08 / TC-05):**
  - Wajib menyertakan `validFrom` dan `sourceUrl` yang valid.
  - Tolak jika bentrok rentang tanggal dengan versi aktif lain (`409 Conflict`).
  - Versi aturan yang sudah terbit **tidak pernah diubah (immutable)**; pembaruan selalu menghasilkan nomor `version` baru.
  - Mencatat aktivitas penerbitan ke `audit_logs`.

---

## 3. Ringkasan Kode Error Utama

| Error Code | HTTP | Kapan Digunakan |
|---|---|---|
| `UNAUTHORIZED` | `401` | Sesi tidak ada atau kedaluwarsa |
| `FORBIDDEN` | `403` | Peran tidak mencukupi (misal non-admin ke `/admin/*`) |
| `NOT_FOUND` | `404` | Resource tidak ditemukan atau bukan milik pengguna |
| `INVALID_FILE` | `400` | File rusak, ekstensi tidak didukung, atau ukuran > 10 MB |
| `DUPLICATE_UPLOAD` | `409` | File dengan `file_hash` yang sama sudah diunggah untuk toko ini |
| `MAPPING_REQUIRED` | `422` | Audit dijalankan sebelum kolom wajib terpetakan |
| `RULE_CONFLICT` | `409` | Rentang tanggal aturan tarif baru bentrok dengan aturan aktif |
| `VALIDATION_ERROR` | `400` | Input tidak lolos validasi skema |
