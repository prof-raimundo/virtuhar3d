/* global __ENV */
/**
 * Teste de carga k6 — VIRTUHAR3D (Documento 14, Seções 1, 2 e 6)
 * Simula 45 alunos simultâneos em rede Gigabit escolar carregando a missão M01,
 * enviando lotes de eventos a cada 5 segundos e concluindo a prática.
 *
 * Uso em homologação/produção:
 *   k6 run -e BASE_URL=https://virtuhar3d.local -e ALUNO_USER=aluno.teste -e ALUNO_PASS='Aluno@Virtuhar2026' scripts/load-test-45-alunos.k6.js
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'https://virtuhar3d.local';
const ALUNO_USER = __ENV.ALUNO_USER || 'aluno.teste';
const ALUNO_PASS = __ENV.ALUNO_PASS || 'Aluno@Virtuhar2026';

export const options = {
  insecureSkipTLSVerify: true,
  scenarios: {
    turma_45_alunos: {
      executor: 'per-vu-iterations',
      vus: 45,
      iterations: 1,
      maxDuration: '2m',
    },
  },
  thresholds: {
    http_req_failed: ['rate==0'],
    'http_req_duration{endpoint:missao}': ['p(95)<500'],
    'http_req_duration{endpoint:sessao}': ['p(95)<500'],
    'http_req_duration{endpoint:eventos}': ['p(95)<500'],
    'http_req_duration{endpoint:concluir}': ['p(95)<500'],
    'http_req_duration{endpoint:glb}': ['p(95)<30000'],
  },
};

export default function () {
  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ usuario: ALUNO_USER, senha: ALUNO_PASS }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'login' },
    },
  );
  check(loginRes, { 'login HTTP 200': (r) => r.status === 200 });

  const missaoRes = http.get(`${BASE_URL}/api/missoes/M01`, {
    tags: { endpoint: 'missao' },
  });
  check(missaoRes, { 'GET /api/missoes/M01 HTTP 200': (r) => r.status === 200 });

  // Download simultâneo de GLBs representativos da missão (RNF-02)
  const glbRes = http.get(`${BASE_URL}/modelos/placa_mae/placa-mae-lga1151.glb`, {
    tags: { endpoint: 'glb' },
  });
  check(glbRes, { 'GLB placa-mãe carregado': (r) => r.status === 200 });

  const sessaoRes = http.post(
    `${BASE_URL}/api/sessoes`,
    JSON.stringify({ missaoId: 'M01', modo: 'guiado' }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'sessao' },
    },
  );
  check(sessaoRes, { 'POST /api/sessoes HTTP 201': (r) => r.status === 201 });

  const sessaoId = sessaoRes.json('sessao.id');

  const eventosRes = http.post(
    `${BASE_URL}/api/sessoes/${sessaoId}/eventos`,
    JSON.stringify({
      eventos: [
        { instanteMs: 1200, tipo: 'esd_pulseira_colocada' },
        { instanteMs: 4200, tipo: 'peca_encaixada', detalhe: { pecaId: 'cpu-lga1151-i3' } },
      ],
    }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'eventos' },
    },
  );
  check(eventosRes, { 'POST eventos HTTP 202': (r) => r.status === 202 });

  sleep(1);

  const concluirRes = http.post(
    `${BASE_URL}/api/sessoes/${sessaoId}/concluir`,
    JSON.stringify({
      tempoSeg: 320,
      dicasUsadas: 0,
      violacoesEsd: 0,
      errosOrdem: 0,
      pecasRecusadasCompatibilidade: [],
      postExibido: true,
    }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'concluir' },
    },
  );
  check(concluirRes, { 'POST concluir HTTP 200': (r) => r.status === 200 });
}
