# Entity Relationship Diagram (ERD) — CekPotongan

> **Database & ORM:** PostgreSQL + Drizzle ORM (`packages/db`)  
> **Ruang lingkup aktif:** 11 tabel inti MVP (`users`, `shops`, `discount_skus`, `column_mappings`, `audit_logs`, `uploads`, `order_lines`, `fee_lines`, `fee_rules`, `audit_runs`, `audit_results`). Tabel fase lanjutan (`notifications`, `plans`, `subscriptions`, `invoices`, `payments`) ditunda hingga fase pembayaran & notifikasi agar tidak mengganggu penghapusan akun MVP.
> **Konvensi tipe data:**
> - **Uang:** Bilangan bulat Rupiah (`BIGINT`, tidak menggunakan `FLOAT`/`DOUBLE`).
> - **Tarif persentase:** `NUMERIC(7, 4)`.
> - **Waktu:** `TIMESTAMPTZ` untuk timestamp peristiwa; `DATE` untuk tanggal transaksi/berlaku.
> - **Privasi:** Tidak ada kolom data pribadi pembeli di seluruh skema.
> - **Indeks FK:** Seluruh kolom Foreign Key di-index secara eksplisit.

---

## 1. Diagram Relasi MVP (Mermaid)

```mermaid
erDiagram
    users ||--o{ shops : "owns"
    users |o--o{ audit_logs : "triggers"

    shops ||--o{ discount_skus : "registers"
    shops ||--o{ column_mappings : "saves"
    shops ||--o{ uploads : "has"

    uploads ||--o{ order_lines : "contains"
    uploads ||--o{ audit_runs : "audited_by"

    order_lines ||--o{ fee_lines : "has"
    order_lines ||--o{ audit_results : "evaluated_in"
    audit_runs ||--o{ audit_results : "produces"
    fee_lines |o--o{ audit_results : "checked_by"
    fee_rules |o--o{ audit_results : "applied_in"

    users {
        uuid id PK
        text email "UNIQUE case-insensitive lower(email)"
        text password_hash
        text role "CHECK IN (seller, admin)"
        timestamptz email_verified_at
        timestamptz created_at
    }

    shops {
        uuid id PK
        uuid user_id FK
        text platform
        text category
        timestamptz created_at
    }

    discount_skus {
        uuid id PK
        uuid shop_id FK
        text sku
        date active_from
    }

    column_mappings {
        uuid id PK
        uuid shop_id FK
        text format
        jsonb mapping
        timestamptz created_at
    }

    uploads {
        uuid id PK
        uuid shop_id FK
        text file_hash
        text status "CHECK IN (uploaded, needs_mapping, parsed, failed)"
        text_arr unknown_fee_columns
        text_arr duplicate_order_numbers
        timestamptz created_at
    }

    order_lines {
        uuid id PK
        uuid upload_id FK
        text order_no
        text sku "NULL allowed, no default"
        integer quantity "NULL allowed, no default"
        date order_date
        date release_date
        bigint product_price
        bigint refund_amount
        bigint total_income
        boolean is_duplicate
    }

    fee_lines {
        uuid id PK
        uuid order_line_id FK
        text fee_type
        bigint amount "NULL only if is_unknown_column"
        boolean is_unknown_column
    }

    fee_rules {
        uuid id PK
        text platform
        text fee_type
        text category
        numeric rate
        bigint fixed_amount
        date valid_from
        date valid_to
        integer version
        text source_url
        timestamptz published_at "Locked via trigger when NOT NULL"
        timestamptz created_at
    }

    audit_runs {
        uuid id PK
        uuid upload_id FK
        jsonb config_snapshot
        timestamptz started_at
        timestamptz finished_at
        text status "CHECK IN (queued, running, completed, failed)"
    }

    audit_results {
        uuid id PK
        uuid run_id FK
        uuid order_line_id FK
        text check_type "CHECK non-empty"
        uuid fee_line_id FK "NULL allowed"
        uuid rule_id FK "NULL allowed, ON DELETE RESTRICT"
        bigint actual
        bigint expected
        bigint diff
        text status "CHECK IN (sesuai, selisih, tidak_dapat_dipastikan)"
        text reason
    }

    audit_logs {
        uuid id PK
        uuid user_id FK "NULL allowed, ON DELETE SET NULL"
        text action
        timestamptz created_at
    }
```

---

## 2. Aturan Kunci, Kendala, dan Indeks

### Penguncian Aturan Terbit (`fee_rules`)
- Baris dengan `published_at IS NOT NULL` dikunci oleh trigger PostgreSQL (`fee_rules_lock_published_trg`) sehingga `UPDATE` dan `DELETE` ditolak di level database.
- Masa berlaku versi lama berakhir tanpa mengubah barisnya: pemilihan aturan mengambil versi terbit terbaru dengan `valid_from <= tanggal transaksi`, sehingga penerbitan versi baru dengan `valid_from` lebih baru otomatis menggantikan versi lama sejak tanggal tersebut.

### Reproducibility & Temuan Parser
- `audit_runs.config_snapshot` (`jsonb`) menyimpan salinan konfigurasi diskon SKU saat audit dijalankan agar hasil audit tetap dapat diulang walau pengguna mengubah `discount_skus` di kemudian hari.
- `order_lines.sku` dan `order_lines.quantity` boleh `NULL` tanpa default (tidak mengarang data bila kolom belum ada di laporan asli).
- Temuan kolom biaya tak dikenal disimpan di `uploads.unknown_fee_columns`, `fee_lines` (`is_unknown_column = true`), dan `audit_results` (`rule_id = NULL`, `status = 'tidak_dapat_dipastikan'`).
- Pesanan ganda disimpan di `uploads.duplicate_order_numbers` dan ditandai `order_lines.is_duplicate = true`.

### Unique Constraints & CHECK Constraints
- **Unique:**
  - `users`: unique index `lower(email)` (case-insensitive)
  - `discount_skus(shop_id, sku, active_from)`
  - `column_mappings(shop_id, format)`
  - `uploads(shop_id, file_hash)`
  - `fee_rules(platform, fee_type, category, version)`
  - `audit_results(run_id, order_line_id, check_type)`
- **CHECK:**
  - `users.role IN ('seller', 'admin')`
  - `uploads.status IN ('uploaded', 'needs_mapping', 'parsed', 'failed')`
  - `audit_runs.status IN ('queued', 'running', 'completed', 'failed')`
  - `audit_results.status IN ('sesuai', 'selisih', 'tidak_dapat_dipastikan')`
  - `length(trim(audit_results.check_type)) > 0`
  - `fee_lines.amount IS NOT NULL OR fee_lines.is_unknown_column`

### Indeks
- Query indexes: `order_lines(upload_id, order_no)`, `audit_results(run_id, status)`, `fee_rules(platform, fee_type, category, valid_from)`.
- FK indexes: `shops(user_id)`, `discount_skus(shop_id)`, `column_mappings(shop_id)`, `uploads(shop_id)`, `fee_lines(order_line_id)`, `audit_runs(upload_id)`, `audit_results(order_line_id)`, `audit_results(fee_line_id)`, `audit_results(rule_id)`, `audit_logs(user_id)`.

### Referential Integrity
- `DELETE` pada `uploads` → `ON DELETE CASCADE` ke `order_lines`, `fee_lines`, `audit_runs`, `audit_results`.
- `DELETE` pada `users` → `ON DELETE CASCADE` ke `shops`, `discount_skus`, `column_mappings`, `uploads`, dan `ON DELETE SET NULL` pada `audit_logs.user_id`.
- `DELETE` pada `fee_rules` yang dirujuk `audit_results` → `ON DELETE RESTRICT` (plus trigger penguncian untuk aturan terbit).
- `INSERT`/`UPDATE` pada `audit_results` → trigger `audit_results_same_upload_trg` memastikan `order_line_id` milik `audit_runs.upload_id` dan `fee_line_id` (jika diisi) milik `order_line_id` tersebut.

---

## 3. Tabel Fase Lanjutan (Ditunda)
`notifications`, `plans`, `subscriptions`, `invoices`, dan `payments` ditunda hingga fase notifikasi & pembayaran; belum dibuat di `packages/db`.
