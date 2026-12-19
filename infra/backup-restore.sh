#!/usr/bin/env bash
set -euo pipefail

# AEVORA PostgreSQL Backup & Restore Verification Script
# Usage:
#   ./infra/backup-restore.sh backup <output-file.dump>
#   ./infra/backup-restore.sh verify-restore <backup-file.dump> <isolated_restore_db_url>

MODE="${1:-}"
BACKUP_FILE="${2:-}"

if [[ -z "${MODE}" || -z "${BACKUP_FILE}" ]]; then
  echo "Usage: $0 <backup|verify-restore> <backup-file.dump> [isolated_restore_db_url]" >&2
  exit 1
fi

case "${MODE}" in
  backup)
    : "${DATABASE_URL:?DATABASE_URL must be set}"
    pg_dump --format=custom --no-owner --no-privileges --dbname="${DATABASE_URL}" --file="${BACKUP_FILE}"
    sha256sum "${BACKUP_FILE}" > "${BACKUP_FILE}.sha256"
    echo "Backup created and checksum recorded: ${BACKUP_FILE}"
    ;;
  verify-restore)
    RESTORE_DB_URL="${3:-}"
    if [[ -z "${RESTORE_DB_URL}" ]]; then
      echo "Provide an ISOLATED target database URL for restore verification." >&2
      exit 1
    fi
    if [[ "${RESTORE_DB_URL}" == "${DATABASE_URL:-}" ]]; then
      echo "Refusing to restore over the primary DATABASE_URL." >&2
      exit 1
    fi
    pg_restore --clean --if-exists --no-owner --no-privileges --dbname="${RESTORE_DB_URL}" "${BACKUP_FILE}"
    psql "${RESTORE_DB_URL}" -c "\dt"
    echo "Restore verification completed on isolated database."
    ;;
  *)
    echo "Unknown mode: ${MODE}" >&2
    exit 1
    ;;
esac
