#!/usr/bin/env sh
set -eu

# Jalankan di host VPS lewat cron/systemd timer.
# Simpan kunci dekripsi (age/gpg) DI LUAR server produksi (mis. password manager / KMS terpisah).
BACKUP_DIR="${BACKUP_DIR:-./backups}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_DB="${POSTGRES_DB:-cek_potongan}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${BACKUP_DIR}/cek_potongan_${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"
docker compose exec -T postgres pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --format=custom > "${DUMP_FILE}"

if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
  age -r "${BACKUP_AGE_RECIPIENT}" -o "${DUMP_FILE}.age" "${DUMP_FILE}"
  rm -f "${DUMP_FILE}"
  echo "Backup terenkripsi tersimpan di ${DUMP_FILE}.age (segera unggah ke object storage off-site)."
else
  echo "Backup tersimpan di ${DUMP_FILE} (enkripsi & unggah ke object storage off-site sebelum produksi)."
fi
