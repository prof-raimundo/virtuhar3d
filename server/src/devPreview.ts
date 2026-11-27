import http from 'node:http';
import 'dotenv/config';
import { newDb } from 'pg-mem';
import { createServer as createViteServer } from 'vite';
import { buildApp } from './app.js';
import { loadValidatedContent } from './contentLoader.js';
import { createPgPool, runMigrations, type DbPool, type QueryResultRow } from './db.js';
import { seedInitialData } from './seed.js';

const UNREACHABLE_DB_CODES = new Set(['ENOTFOUND', 'ECONNREFUSED', 'EAI_AGAIN', 'ETIMEDOUT']);

function getUnreachableDbErrorCode(err: unknown): string | null {
  if (typeof err !== 'object' || err === null) {
    return null;
  }
  const code = 'code' in err && typeof err.code === 'string' ? err.code : null;
  if (code && UNREACHABLE_DB_CODES.has(code)) {
    return code;
  }
  if (err instanceof AggregateError) {
    for (const inner of err.errors) {
      const innerCode = getUnreachableDbErrorCode(inner);
      if (innerCode) {
        return innerCode;
      }
    }
  }
  return null;
}

async function createDevDatabase(): Promise<{ db: DbPool; mode: 'postgres' | 'pg-mem' }> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const db = createPgPool(url);
    try {
      await runMigrations(db);
      await seedInitialData(db);
      return { db, mode: 'postgres' };
    } catch (err: unknown) {
      await db.end().catch(() => undefined);
      const unreachableCode = getUnreachableDbErrorCode(err);
      if (!unreachableCode) {
        throw err;
      }
      console.warn(
        `PostgreSQL indisponível em DATABASE_URL (${unreachableCode}); iniciando com banco em memória (pg-mem).`,
      );
    }
  }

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
  return { db, mode: 'pg-mem' };
}

function printDevBanner(options: {
  port: number;
  mode: 'postgres' | 'pg-mem';
  apiOnly: boolean;
}): void {
  const adminUser = (process.env.SEED_ADMIN_USER ?? 'admin').toLowerCase();
  const adminPass = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@Virtuhar2026';
  const profUser = (process.env.SEED_PROF_USER ?? 'prof.raimundo').toLowerCase();
  const profPass = process.env.SEED_PROF_PASSWORD ?? 'Prof@Virtuhar2026';
  const alunoUser = (process.env.SEED_ALUNO_USER ?? 'aluno.teste').toLowerCase();
  const alunoPass = process.env.SEED_ALUNO_PASSWORD ?? 'Aluno@Virtuhar2026';

  if (options.apiOnly) {
    console.log(
      `VIRTUHAR3D API Dev ativa em http://localhost:${options.port} (Fastify, banco: ${options.mode})`,
    );
    return;
  }

  console.log('');
  console.log('==============================================================');
  console.log(' VIRTUHAR3D — Front-end (Vite) + Back-end (Fastify) ativos');
  console.log(`  App Web  : http://localhost:${options.port}`);
  console.log(`  API Saúde: http://localhost:${options.port}/api/health`);
  console.log(`  Banco    : ${options.mode === 'postgres' ? 'PostgreSQL' : 'pg-mem (em memória)'}`);
  console.log('--------------------------------------------------------------');
  console.log(' Contas padrão de desenvolvimento (seed automático):');
  console.log(`  Aluno    : ${alunoUser}  /  ${alunoPass}`);
  console.log(`  Professor: ${profUser}  /  ${profPass}`);
  console.log(`  Admin    : ${adminUser}  /  ${adminPass}`);
  console.log('==============================================================');
  console.log('');
}

async function main(): Promise<void> {
  const apiOnly = process.argv.includes('--api-only');
  const { db, mode } = await createDevDatabase();
  const content = loadValidatedContent();
  const fastify = await buildApp({
    db,
    content,
    sessionTtlMinutes: Number(process.env.SESSION_TTL_MINUTES ?? '30'),
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    corsOrigin: true,
    logger: false,
  });

  if (apiOnly) {
    const apiPort = Number(process.env.API_PORT ?? '3001');
    await fastify.listen({ port: apiPort, host: '0.0.0.0' });
    printDevBanner({ port: apiPort, mode, apiOnly: true });

    const shutdownApi = async () => {
      await fastify.close();
      await db.end();
      process.exit(0);
    };
    process.on('SIGINT', () => {
      void shutdownApi();
    });
    process.on('SIGTERM', () => {
      void shutdownApi();
    });
    return;
  }

  await fastify.ready();

  const enableHmr = process.env.ENABLE_HMR === 'true';
  if (!enableHmr) {
    process.env.DISABLE_HMR = 'true';
  }
  const server = http.createServer((req, res) => {
    const url = req.url ?? '/';
    if (url.startsWith('/api')) {
      fastify.routing(req, res);
      return;
    }
    vite.middlewares(req, res);
  });

  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: enableHmr,
      ws: { server },
      watch: enableHmr ? {} : null,
    },
  });

  const port = Number(process.env.PORT ?? '3000');
  server.listen(port, '0.0.0.0', () => {
    printDevBanner({ port, mode, apiOnly: false });
  });

  const shutdown = async () => {
    await vite.close();
    await fastify.close();
    await db.end();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

main().catch((err: unknown) => {
  console.error('Erro ao iniciar servidor de desenvolvimento VIRTUHAR3D:', err);
  process.exit(1);
});
