#!/usr/bin/env bash
set -euo pipefail

# Backup diário compactado do banco PostgreSQL VIRTUHAR3D (RNF-13 / Doc 10 §6)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/virtuhar3d}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
POSTGRES_USER="${POSTGRES_USER:-virtuhar3d_app}"
POSTGRES_DB="${POSTGRES_DB:-virtuhar3d}"
TIMESTAMP="$(date +%F-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/virtuhar3d-${TIMESTAMP}.dump"

mkdir -p "${BACKUP_DIR}"

echo "[backup] Gerando dump PostgreSQL em ${OUT_FILE}..."
docker compose exec -T db pg_dump -U "${POSTGRES_USER}" -Fc "${POSTGRES_DB}" > "${OUT_FILE}"

if [[ ! -s "${OUT_FILE}" ]]; then
  echo "[backup] ERRO: arquivo de backup vazio (${OUT_FILE})." >&2
  rm -f "${OUT_FILE}"
  exit 1
fi

echo "[backup] Backup concluído ($(du -h "${OUT_FILE}" | cut -f1))."

# Rotação de backups antigos
find "${BACKUP_DIR}" -maxdepth 1 -type f -name 'virtuhar3d-*.dump' -mtime +"${RETENTION_DAYS}" -delete
echo "[backup] Rotação concluída (retenção: ${RETENTION_DAYS} dias)."
