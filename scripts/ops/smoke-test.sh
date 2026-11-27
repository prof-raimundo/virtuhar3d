#!/usr/bin/env bash
set -euo pipefail

# Smoke test pós-implantação em homologação ou produção (Doc 15 §§4 e 7)
BASE_URL="${1:-https://virtuhar3d.local}"

echo "[smoke] Verificando saúde da API em ${BASE_URL}/api/health..."
HEALTH_BODY="$(curl -ksS -w '\n%{http_code}' "${BASE_URL}/api/health")"
HEALTH_CODE="$(echo "${HEALTH_BODY}" | tail -n1)"
HEALTH_JSON="$(echo "${HEALTH_BODY}" | sed '$d')"

if [[ "${HEALTH_CODE}" != "200" ]]; then
  echo "[smoke] ERRO: /api/health retornou HTTP ${HEALTH_CODE} (${HEALTH_JSON})." >&2
  exit 1
fi
echo "[smoke] /api/health OK: ${HEALTH_JSON}"

echo "[smoke] Verificando cabeçalhos de segurança HTTPS na página inicial..."
HEADERS="$(curl -ksSI "${BASE_URL}/")"
for REQUIRED_HEADER in "strict-transport-security" "x-content-type-options" "content-security-policy"; do
  if ! echo "${HEADERS}" | grep -iq "^${REQUIRED_HEADER}:"; then
    echo "[smoke] ERRO: cabeçalho de segurança ausente: ${REQUIRED_HEADER}" >&2
    exit 1
  fi
done
echo "[smoke] Cabeçalhos de segurança OK."

echo "[smoke] Verificando entrega e cache longo (RNF-03) de modelo GLB..."
GLB_HEADERS="$(curl -ksSI "${BASE_URL}/modelos/cpu/cpu-lga1151-i3.glb")"
if ! echo "${GLB_HEADERS}" | grep -iq "200"; then
  echo "[smoke] ERRO: modelo GLB não encontrado em ${BASE_URL}/modelos/cpu/cpu-lga1151-i3.glb" >&2
  exit 1
fi
if ! echo "${GLB_HEADERS}" | grep -iq "immutable"; then
  echo "[smoke] AVISO: cabeçalho Cache-Control immutable não detectado para GLB."
fi

echo "[smoke] Smoke test aprovado em ${BASE_URL}."
