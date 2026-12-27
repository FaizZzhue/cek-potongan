# Panduan Deploy Docker Compose (CekPotongan)

## 1. Build Image di CI atau Laptop (Bukan di VPS Kecil)
Jangan menjalankan `docker build` (Next.js build) langsung di VPS RAM kecil. Bangun image di CI atau laptop, beri tag commit SHA, lalu push ke container registry:

```bash
export APP_IMAGE=ghcr.io/<org>/cek-potongan:$(git rev-parse --short HEAD)
docker build -t "$APP_IMAGE" .
docker push "$APP_IMAGE"
```
Image produksi berjalan sebagai user **non-root (`1001:1001`)**, tidak memuat `.env` (diblokir `.dockerignore`), dan dapat menjalankan `web`, `worker`, `migrate`, maupun `seed-illustrative`.

## 2. Konfigurasi Lingkungan di VPS
Siapkan `.env` di VPS (jangan pernah di-commit ke Git):
- `APP_IMAGE=ghcr.io/<org>/cek-potongan:<git-sha>`
- `POSTGRES_USER=postgres`
- `POSTGRES_PASSWORD=<kata-sandi-acak-kuat>`
- `POSTGRES_DB=cek_potongan`
- `APP_ORIGIN=https://<domain-anda>`
- `SITE_ADDRESS=<domain-anda>`
- `CADDY_TLS_DIRECTIVE=` *(kosongkan di produksi agar Caddy mengaktifkan Let's Encrypt HTTPS otomatis)*
- `BETTER_AUTH_SECRET=<minimal-32-karakter-acak>`
- `RESEND_API_KEY=<kunci-resend>`
- `EMAIL_FROM=CekPotongan <noreply@domain-anda>` *(pastikan SPF, DKIM, dan DMARC domain aktif)*
- `ALLOW_ILLUSTRATIVE_RULES=false` *(default `false`; ubah ke `true` HANYA untuk server demo publik)*

### Jaringan & Keamanan Proxy
- `postgres` dan `worker` hanya berada di `db_net` (`internal: true`, tanpa akses keluar).
- `web` berada di `public_net` (perlu akses keluar untuk memanggil Resend API) dan `db_net`, tanpa mem-publish port `3000` ke host.
- `reverse-proxy` (Caddy) menimpa `X-Real-IP` dari soket klien (`{remote_host}`) dan menghapus `X-Forwarded-For` dari klien agar pemalsuan IP diabaikan.
- Log akses Caddy menyensor parameter `token` di URL (`/verify-email`, `/reset-password`) serta menghapus header `Cookie` dan `Authorization`.

## 3. Deploy & Migrasi
```bash
docker compose pull
docker compose run --rm migrate
docker compose up -d web worker reverse-proxy
```
Periksa kesehatan layanan melalui `https://<domain-anda>/api/v1/health` (harus mengembalikan HTTP `200` dengan `{"status":"ok","db":"ok",...}`).

### Mode Demo Publik (Opsional & Disengaja)
Jika server dipakai sebagai demo publik dengan tarif ilustratif:
1. Set `ALLOW_ILLUSTRATIVE_RULES=true` di `.env` — banner **Mode Demo — Tarif Ilustratif Aktif** akan otomatis tampil di seluruh halaman.
2. Jalankan seed ilustratif secara sengaja (idempoten):
   ```bash
   docker compose --profile demo run --rm seed-illustrative
   ```

## 4. Backup & Uji Pemulihan
- Jalankan `deploy/scripts/backup.sh` secara berkala (cron/systemd timer harian) dengan `BACKUP_AGE_RECIPIENT` aktif, lalu unggah hasil terenkripsi ke penyimpanan di luar server (S3/R2/Backblaze B2).
- **Kunci dekripsi backup wajib disimpan di luar server produksi** (mis. password manager tim / KMS terpisah).
- Jalankan uji pemulihan berkala ke **database kosong yang baru** (tidak pernah menyentuh DB produksi):
  ```bash
  sh deploy/scripts/restore-drill.sh ./backups/cek_potongan_<timestamp>.dump
  ```

## 5. Rollback
- **Rollback aplikasi (migrasi aditif / *expand-and-contract*):** ubah `APP_IMAGE` di `.env` ke `<git-sha-sebelumnya>`, lalu jalankan:
  ```bash
  docker compose up -d web worker
  ```
- **Rollback darurat dari backup database:**
  > **PERINGATAN:** Memulihkan database dari backup akan **menghilangkan seluruh data yang ditulis setelah waktu backup tersebut** (akun baru, unggahan baru, dan hasil audit setelah backup).
  1. Hentikan `web` dan `worker`: `docker compose stop web worker`
  2. Buat database bersih / pulihkan dari dump pra-deploy via `pg_restore`.
  3. Kembalikan `APP_IMAGE` ke `<git-sha-sebelumnya>` lalu `docker compose up -d web worker`.
