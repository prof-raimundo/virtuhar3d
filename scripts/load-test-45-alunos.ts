import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import type { InjectOptions } from 'fastify';
import { newDb } from 'pg-mem';
import { buildApp } from '../server/src/app.js';
import { loadValidatedContent } from '../server/src/contentLoader.js';
import { runMigrations, type DbPool, type QueryResultRow } from '../server/src/db.js';
import { seedInitialData } from '../server/src/seed.js';

export const TARGET_CONCURRENT_STUDENTS = 45;
export const API_P95_BUDGET_MS = 500; // Documento 14 §2
export const PANEL_MAX_BUDGET_MS = 5000; // RNF-12 / US-15

export interface LoadTestMetrics {
  ok: boolean;
  alunosSimultaneos: number;
  totalRequisicoesOperacionais: number;
  falhas: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
  painelProfessorMs: number;
  duracaoTotalMs: number;
  errors: string[];
}

function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1),
  );
  return sortedValues[index] ?? 0;
}

function extractCookieValue(setCookieHeader: string | string[] | undefined, name: string): string {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  for (const raw of list) {
    const firstPart = raw.split(';')[0] ?? '';
    const eqIndex = firstPart.indexOf('=');
    if (eqIndex > 0) {
      const k = firstPart.slice(0, eqIndex).trim();
      const v = firstPart.slice(eqIndex + 1).trim();
      if (k === name) {
        return v;
      }
    }
  }
  return '';
}

async function createMemoryPool(): Promise<DbPool> {
  const mem = newDb({ autoCreateForeignKeyIndices: true, noAstCoverageCheck: true });
  const pgAdapter = mem.adapters.createPg();
  const pool = new pgAdapter.Pool();

  const db: DbPool = {
    query: async <T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) => {
      const result = await pool.query(text, params);
      return {
        rows: result.rows as T[],
        rowCount: result.rowCount,
      };
    },
    end: async () => {
      await pool.end();
    },
  };

  await runMigrations(db);
  await seedInitialData(db);
  return db;
}

/**
 * Executa simulação determinística de 45 alunos simultâneos (RNF-06, Doc 14 §2):
 * 1. Professor cria turma e importa 45 contas em lote.
 * 2. Alunos autenticam e realizam troca obrigatória de senha (preparação pré-aula).
 * 3. Todos os 45 alunos executam concorrentemente: GET /api/missoes/M01, POST /api/sessoes,
 *    2 lotes de POST /api/sessoes/:id/eventos e POST /api/sessoes/:id/concluir.
 * 4. Professor consulta GET /api/professor/turmas/:id/painel e mede o tempo de resposta (RNF-12 <= 5s).
 */
export async function runLoadTest45Alunos(
  numStudents: number = TARGET_CONCURRENT_STUDENTS,
): Promise<LoadTestMetrics> {
  const errors: string[] = [];
  const db = await createMemoryPool();
  const content = loadValidatedContent();
  const app = await buildApp({
    db,
    content,
    sessionTtlMinutes: 30,
    cookieSecure: false,
    logger: false,
  });

  try {
    // 1. Setup do professor e importação de 45 alunos
    const profLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { usuario: 'prof.raimundo', senha: 'Prof@Virtuhar2026' },
    });
    const profCookie = extractCookieValue(profLogin.headers['set-cookie'], 'vh3d_sessao');
    if (profLogin.statusCode !== 200 || !profCookie) {
      throw new Error(`Falha ao autenticar professor (HTTP ${profLogin.statusCode}).`);
    }

    const turmaRes = await app.inject({
      method: 'POST',
      url: '/api/professor/turmas',
      cookies: { vh3d_sessao: profCookie },
      payload: { nome: 'Turma Carga 45 Alunos', anoLetivo: 2026 },
    });
    const turmaId = turmaRes.json<{ turma: { id: string } }>().turma.id;

    const linhas = Array.from({ length: numStudents }, (_, idx) => `Aluno Carga ${idx + 1}`).join(
      '\n',
    );
    const loteRes = await app.inject({
      method: 'POST',
      url: '/api/professor/alunos/lote',
      cookies: { vh3d_sessao: profCookie },
      payload: { turmaId, textoLista: linhas },
    });
    const criados = loteRes.json<{
      criados: Array<{ usuario: string; senhaProvisoriaTexto: string }>;
    }>().criados;

    // 2. Autenticação e ativação de sessão das 45 contas
    const cookiesAlunos: string[] = [];
    for (const aluno of criados) {
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { usuario: aluno.usuario, senha: aluno.senhaProvisoriaTexto },
      });
      const cookie = extractCookieValue(loginRes.headers['set-cookie'], 'vh3d_sessao');
      await app.inject({
        method: 'POST',
        url: '/api/auth/trocar-senha',
        cookies: { vh3d_sessao: cookie },
        payload: {
          senhaAtual: aluno.senhaProvisoriaTexto,
          novaSenha: 'SenhaCarga@2026',
        },
      });
      cookiesAlunos.push(cookie);
    }

    // 3. Rajada simultânea dos 45 alunos na missão M01
    const latenciesMs: number[] = [];
    let falhas = 0;

    async function timedInject(opts: InjectOptions, expectedStatus: number, label: string) {
      const t0 = performance.now();
      const res = await app.inject(opts);
      const dt = performance.now() - t0;
      latenciesMs.push(dt);
      if (res.statusCode !== expectedStatus) {
        falhas += 1;
        errors.push(`${label}: esperado HTTP ${expectedStatus}, obtido ${res.statusCode}`);
      }
      return res;
    }

    const burstStart = performance.now();
    const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    // Simula 45 alunos ativos distribuídos na janela de 5 s do envio em lote (Doc 10 §3: ~9 req/s por etapa)
    await Promise.all(
      cookiesAlunos.map(async (cookie, idx) => {
        await delay(idx * 110);

        await timedInject(
          {
            method: 'GET',
            url: '/api/missoes/M01',
            cookies: { vh3d_sessao: cookie },
          },
          200,
          `aluno-${idx + 1} GET /api/missoes/M01`,
        );

        const sessaoRes = await timedInject(
          {
            method: 'POST',
            url: '/api/sessoes',
            cookies: { vh3d_sessao: cookie },
            payload: { missaoId: 'M01', modo: 'guiado' },
          },
          201,
          `aluno-${idx + 1} POST /api/sessoes`,
        );

        const sessaoId = sessaoRes.json<{ sessao?: { id: string } }>().sessao?.id;
        if (!sessaoId) {
          return;
        }

        await delay(120);

        await timedInject(
          {
            method: 'POST',
            url: `/api/sessoes/${sessaoId}/eventos`,
            cookies: { vh3d_sessao: cookie },
            payload: {
              eventos: [
                { instanteMs: 1000, tipo: 'esd_pulseira_colocada' },
                { instanteMs: 3200, tipo: 'peca_encaixada', detalhe: { pecaId: 'cpu-lga1151-i3' } },
                { instanteMs: 5000, tipo: 'pasta_aplicada' },
              ],
            },
          },
          202,
          `aluno-${idx + 1} POST eventos lote 1`,
        );

        await delay(120);

        await timedInject(
          {
            method: 'POST',
            url: `/api/sessoes/${sessaoId}/eventos`,
            cookies: { vh3d_sessao: cookie },
            payload: {
              eventos: [
                { instanteMs: 7500, tipo: 'peca_encaixada', detalhe: { pecaId: 'cooler-lga1151' } },
                { instanteMs: 12000, tipo: 'jump_power_post' },
              ],
            },
          },
          202,
          `aluno-${idx + 1} POST eventos lote 2`,
        );

        await delay(120);

        await timedInject(
          {
            method: 'POST',
            url: `/api/sessoes/${sessaoId}/concluir`,
            cookies: { vh3d_sessao: cookie },
            payload: {
              tempoSeg: 280 + idx,
              dicasUsadas: 0,
              violacoesEsd: 0,
              errosOrdem: 0,
              pecasRecusadasCompatibilidade: [],
              postExibido: true,
              autoavaliacao: {
                explica: 'Sequência ESD, CPU, pasta, cooler, RAM, fonte e jump.',
                executa: 'Montagem mínima em bancada validada no POST.',
                revisar: 'Revisar conectores EPS.',
              },
            },
          },
          200,
          `aluno-${idx + 1} POST concluir`,
        );
      }),
    );

    // 4. Consulta do painel do professor com os 45 alunos ativos (RNF-12 <= 5000 ms)
    const painelStart = performance.now();
    const painelRes = await app.inject({
      method: 'GET',
      url: `/api/professor/turmas/${turmaId}/painel`,
      cookies: { vh3d_sessao: profCookie },
    });
    const painelProfessorMs = performance.now() - painelStart;
    if (painelRes.statusCode !== 200) {
      falhas += 1;
      errors.push(`Painel do professor falhou com HTTP ${painelRes.statusCode}`);
    } else {
      const painelBody = painelRes.json<{ alunos: unknown[] }>();
      if (painelBody.alunos.length !== numStudents) {
        falhas += 1;
        errors.push(
          `Painel retornou ${painelBody.alunos.length} alunos (esperado ${numStudents}).`,
        );
      }
    }

    const duracaoTotalMs = performance.now() - burstStart;
    const sorted = [...latenciesMs].sort((a, b) => a - b);
    const p50Ms = percentile(sorted, 50);
    const p95Ms = percentile(sorted, 95);
    const maxMs = sorted[sorted.length - 1] ?? 0;

    if (p95Ms > API_P95_BUDGET_MS) {
      errors.push(
        `Latência p95 (${p95Ms.toFixed(1)} ms) excedeu a meta de ${API_P95_BUDGET_MS} ms (Doc 14 §2).`,
      );
    }
    if (painelProfessorMs > PANEL_MAX_BUDGET_MS) {
      errors.push(
        `Painel do professor (${painelProfessorMs.toFixed(1)} ms) excedeu a meta de ${PANEL_MAX_BUDGET_MS} ms (RNF-12).`,
      );
    }

    return {
      ok: falhas === 0 && errors.length === 0,
      alunosSimultaneos: numStudents,
      totalRequisicoesOperacionais: latenciesMs.length,
      falhas,
      p50Ms: Number(p50Ms.toFixed(2)),
      p95Ms: Number(p95Ms.toFixed(2)),
      maxMs: Number(maxMs.toFixed(2)),
      painelProfessorMs: Number(painelProfessorMs.toFixed(2)),
      duracaoTotalMs: Number(duracaoTotalMs.toFixed(2)),
      errors,
    };
  } finally {
    await app.close();
    await db.end();
  }
}

async function runCli(): Promise<void> {
  const result = await runLoadTest45Alunos();
  console.log(
    `Teste de Carga VIRTUHAR3D (${result.alunosSimultaneos} alunos simultâneos, ${result.totalRequisicoesOperacionais} requisições operacionais):`,
  );
  console.log(
    `  - p50: ${result.p50Ms} ms | p95: ${result.p95Ms} ms (meta <= ${API_P95_BUDGET_MS} ms) | máx: ${result.maxMs} ms`,
  );
  console.log(
    `  - Painel do professor (45 alunos): ${result.painelProfessorMs} ms (meta <= ${PANEL_MAX_BUDGET_MS} ms)`,
  );
  console.log(
    `  - Duração total da rajada: ${result.duracaoTotalMs} ms | falhas: ${result.falhas}`,
  );

  if (!result.ok) {
    for (const err of result.errors) {
      console.error(`ERRO CARGA: ${err}`);
    }
    process.exit(1);
  }
  console.log(
    'Teste de carga com 45 alunos simultâneos aprovado dentro das metas do Documento 14.',
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void runCli();
}
