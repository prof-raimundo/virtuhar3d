#!/usr/bin/env bash
set -euo pipefail

# Teste automatizado de restauração de backup em banco temporário (Doc 14 §§1 e 6)
DUMP_FILE="${1:-}"
POSTGRES_USER="${POSTGRES_USER:-virtuhar3d_app}"
TEST_DB="virtuhar3d_restore_check"

if [[ -z "${DUMP_FILE}" || ! -f "${DUMP_FILE}" ]]; then
  echo "Uso: $0 /var/backups/virtuhar3d/virtuhar3d-YYYY-MM-DD-HHMMSS.dump" >&2
  exit 1
fi

cleanup() {
  docker compose exec -T db psql -U "${POSTGRES_USER}" -d postgres -c "DROP DATABASE IF EXISTS ${TEST_DB};" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[restore-test] Criando banco temporário ${TEST_DB}..."
docker compose exec -T db psql -U "${POSTGRES_USER}" -d postgres -c "DROP DATABASE IF EXISTS ${TEST_DB};"
docker compose exec -T db psql -U "${POSTGRES_USER}" -d postgres -c "CREATE DATABASE ${TEST_DB};"

echo "[restore-test] Restaurando ${DUMP_FILE} em ${TEST_DB}..."
docker compose exec -T db pg_restore -U "${POSTGRES_USER}" -d "${TEST_DB}" --no-owner --no-privileges < "${DUMP_FILE}"

echo "[restore-test] Validando tabelas essenciais e schema_migrations..."
TABLE_COUNT="$(docker compose exec -T db psql -U "${POSTGRES_USER}" -d "${TEST_DB}" -tAc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';")"
MIGRATIONS_COUNT="$(docker compose exec -T db psql -U "${POSTGRES_USER}" -d "${TEST_DB}" -tAc "SELECT COUNT(*) FROM schema_migrations;")"
USERS_COUNT="$(docker compose exec -T db psql -U "${POSTGRES_USER}" -d "${TEST_DB}" -tAc "SELECT COUNT(*) FROM usuarios;")"

echo "[restore-test] Tabelas públicas: ${TABLE_COUNT} | Migrações: ${MIGRATIONS_COUNT} | Usuários: ${USERS_COUNT}"

if [[ "${TABLE_COUNT}" -lt 13 || "${MIGRATIONS_COUNT}" -lt 1 ]]; then
  echo "[restore-test] ERRO: integridade do banco restaurado abaixo do esperado." >&2
  exit 1
fi

echo "[restore-test] Teste de restauração concluído com sucesso."
