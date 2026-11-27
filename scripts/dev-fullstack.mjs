import { spawn } from 'node:child_process';
import process from 'node:process';

/**
 * Sobe Back-end Fastify (porta 3001) e Front-end Vite (porta 3000 com proxy /api -> 3001)
 * em um único comando coordenado, encerrando ambos os processos juntos em SIGINT/SIGTERM.
 */
const API_PORT = process.env.API_PORT ?? '3001';
const WEB_PORT = process.env.PORT ?? '3000';
const HEALTH_URL = `http://127.0.0.1:${API_PORT}/api/health`;

async function waitForApiReady(timeoutMs = 30_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const res = await fetch(HEALTH_URL);
      if (res.ok) {
        return;
      }
    } catch {
      // aguardando API subir
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`A API Fastify não respondeu em ${HEALTH_URL} após ${timeoutMs} ms.`);
}

async function main() {
  const apiProc = spawn('npx', ['tsx', 'server/src/devPreview.ts', '--api-only'], {
    env: { ...process.env, API_PORT },
    stdio: 'inherit',
  });

  let webProc = null;
  let shuttingDown = false;

  const shutdown = (code = 0) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    if (webProc && !webProc.killed) {
      webProc.kill('SIGTERM');
    }
    if (!apiProc.killed) {
      apiProc.kill('SIGTERM');
    }
    process.exit(code);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));

  apiProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`API encerrada inesperadamente (código ${code ?? 1}).`);
      shutdown(code ?? 1);
    }
  });

  await waitForApiReady();

  console.log('');
  console.log('==============================================================');
  console.log(' VIRTUHAR3D — Stack Full-Stack (Back-end + Front-end) ativo');
  console.log(`  Front-end (Vite)  : http://localhost:${WEB_PORT}`);
  console.log(`  Back-end (Fastify): http://localhost:${API_PORT}/api/health`);
  console.log('--------------------------------------------------------------');
  console.log(' Contas padrão de desenvolvimento (seed automático):');
  console.log('  Aluno    : aluno.teste    /  Aluno@Virtuhar2026');
  console.log('  Professor: prof.raimundo  /  Prof@Virtuhar2026');
  console.log('  Admin    : admin          /  Admin@Virtuhar2026');
  console.log('==============================================================');
  console.log('');

  webProc = spawn('npx', ['vite', `--port=${WEB_PORT}`, '--host=0.0.0.0'], {
    env: { ...process.env, API_PORT },
    stdio: 'inherit',
  });

  webProc.on('exit', (code) => {
    if (!shuttingDown) {
      shutdown(code ?? 0);
    }
  });
}

main().catch((err) => {
  console.error('Erro ao iniciar stack full-stack VIRTUHAR3D:', err);
  process.exit(1);
});
