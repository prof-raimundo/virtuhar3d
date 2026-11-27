# Roteiros de Operação — VIRTUHAR3D

Guia operacional para o servidor local (**Ubuntu Server 26.04 LTS**) e estações do laboratório (**Kubuntu 26.04**) em rede Gigabit sem acesso à internet.

## 1. Autoridade Certificadora Interna (`virtuhar3d-ca.crt`)

No servidor, gere a CA e o certificado local do `nginx`:

```bash
chmod +x infra/nginx/generate-local-ca.sh
./infra/nginx/generate-local-ca.sh virtuhar3d.local
```

Em cada estação **Kubuntu 26.04** (ou via script de provisionamento do laboratório):

```bash
sudo cp virtuhar3d-ca.crt /usr/local/share/ca-certificates/virtuhar3d-ca.crt
sudo update-ca-certificates
# Registro no banco NSS usado por Chromium 157.x e Firefox 160.x
certutil -d sql:$HOME/.pki/nssdb -A -t "C,," -n "VIRTUHAR3D CA" -i virtuhar3d-ca.crt
```

## 2. Implantação e Atualização com Docker Compose

```bash
cp .env.example .env
# Ajustar POSTGRES_PASSWORD, SESSION_SECRET e CORS_ORIGIN
npm ci
npm run build
docker compose up -d --build
# Executar seed idempotente na primeira subida
docker compose exec api npx tsx server/src/seed.ts
```

Verificações automatizadas pós-subida (smoke test de homologação/produção):

```bash
chmod +x scripts/ops/smoke-test.sh
./scripts/ops/smoke-test.sh https://virtuhar3d.local
```

- `curl -k https://virtuhar3d.local/api/health` deve retornar HTTP `200`.
- Conferir logs da API: `docker compose logs -f api`.

## 3. Backup Diário (`pg_dump`) e Teste Automatizado de Restauração

Backup compactado em `/var/backups/virtuhar3d` com rotação de 30 dias (agendar via cron às 23:00):

```bash
chmod +x scripts/ops/backup-db.sh scripts/ops/restore-db-test.sh
./scripts/ops/backup-db.sh
```

Teste automatizado mensal de restauração em banco temporário isolado (sem derrubar a produção):

```bash
./scripts/ops/restore-db-test.sh /var/backups/virtuhar3d/virtuhar3d-YYYY-MM-DD-HHMMSS.dump
```

Restauração emergencial sobre o banco principal em caso de falha:

```bash
docker compose stop api
docker compose exec -T db pg_restore -U virtuhar3d_app -d virtuhar3d --clean --if-exists < /var/backups/virtuhar3d/virtuhar3d-YYYY-MM-DD-HHMMSS.dump
docker compose start api
```

## 4. Testes de Carga (45 Alunos) e Benchmark 3D no Laboratório

- Simulação de 45 alunos simultâneos (local/CI): `npm run test:load`
- Carga real com `k6` em homologação: `k6 run -e BASE_URL=https://virtuhar3d.local scripts/load-test-45-alunos.k6.js`
- Benchmark de FPS e triângulos na estação Kubuntu 26.04: `BASE_URL=https://virtuhar3d.local HEADLESS=false npm run test:benchmark`

## 5. Procedimento de Rollback

1. Voltar para a tag Git estável anterior: `git checkout v0.3.0`.
2. Recompilar e reiniciar os contêineres: `npm ci && npm run build && docker compose up -d --build`.
3. Se a versão anterior exigir schema de banco anterior, restaurar o último `.dump` compatível antes de religar o serviço `api`.
