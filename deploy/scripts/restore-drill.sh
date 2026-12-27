#!/usr/bin/env sh
set -eu

# Uji pemulihan selalu memakai database kosong yang BARU (tidak pernah menyentuh DB produksi).
if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.dump>" >&2
  exit 1
fi

DUMP_FILE="$1"
if [ ! -f "${DUMP_FILE}" ]; then
  echo "File backup tidak ditemukan: ${DUMP_FILE}" >&2
  exit 1
fi

CONTAINER_NAME="cek-potongan-restore-drill-$$"
cleanup() {
  docker rm -f "${CONTAINER_NAME}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker run -d --name "${CONTAINER_NAME}" \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=restore_drill \
  postgres:16-alpine >/dev/null

i=0
while [ "$i" -lt 30 ]; do
  if docker exec "${CONTAINER_NAME}" pg_isready -U postgres -d restore_drill >/dev/null 2>&1; then
    break
  fi
  i=$((i + 1))
  sleep 1
done

docker exec -i "${CONTAINER_NAME}" pg_restore -U postgres -d restore_drill --no-owner --no-privileges < "${DUMP_FILE}"

docker exec "${CONTAINER_NAME}" psql -U postgres -d restore_drill -c "
SELECT 'users' AS tbl, count(*) FROM users
UNION ALL SELECT 'fee_rules', count(*) FROM fee_rules
UNION ALL SELECT 'audit_runs', count(*) FROM audit_runs
UNION ALL SELECT 'audit_results', count(*) FROM audit_results;
"
echo "Uji pemulihan ke database kosong berhasil."
