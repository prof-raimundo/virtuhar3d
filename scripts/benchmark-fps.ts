import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

async function waitForHealth(baseUrl: string, timeoutMs = 30_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) {
        return;
      }
    } catch {
      // aguardando servidor iniciar
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Servidor não respondeu em ${baseUrl}/api/health após ${timeoutMs} ms.`);
}

/**
 * Script de benchmark da cena 3D (RNF-01, Documento 14 §§1 e 6).
 * Abre a bancada 3D da missão M01, coleta amostras de FPS, triângulos e draw calls
 * via BenchmarkProbe (`window.__VIRTUHAR3D_TEST__`) e registra o resultado.
 *
 * Uso:
 *   npm run test:benchmark                                      # sobe servidor local automaticamente
 *   BASE_URL=https://virtuhar3d.local HEADLESS=false npm run test:benchmark  # estação real
 */
async function main(): Promise<void> {
  const customBaseUrl = process.env.BASE_URL;
  const baseUrl = customBaseUrl ?? 'http://127.0.0.1:3101';
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const outputPath = process.env.BENCHMARK_OUT ?? 'benchmark-fps-report.json';
  const isHeadless = process.env.HEADLESS !== 'false';

  let devProc: ChildProcess | null = null;
  if (!customBaseUrl) {
    devProc = spawn('npx', ['tsx', 'server/src/devPreview.ts'], {
      env: { ...process.env, PORT: '3101' },
      stdio: 'ignore',
    });
    await waitForHealth(baseUrl);
  }

  const browser = await chromium.launch({
    headless: isHeadless,
    ...(executablePath ? { executablePath } : {}),
    args: isHeadless
      ? [
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--enable-webgl',
          '--ignore-gpu-blocklist',
          '--no-sandbox',
        ]
      : ['--enable-webgl', '--ignore-gpu-blocklist'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();

    const navStart = Date.now();
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.locator('#login-usuario').fill(process.env.ALUNO_USER ?? 'aluno.teste');
    await page.locator('#login-senha').fill(process.env.ALUNO_PASS ?? 'Aluno@Virtuhar2026');
    await page.getByRole('button', { name: 'Entrar no laboratório' }).click();

    await page.locator('article', { hasText: 'M01' }).getByRole('button').click();
    const benchOpenStart = Date.now();
    await page.getByRole('button', { name: 'Abrir Bancada 3D' }).click();
    await page.waitForFunction(() => Boolean(window.__VIRTUHAR3D_TEST__?.enabled));

    // Aguardar estabilização e coletar 5 amostras (aprox. 2,5 s)
    const amostras: Array<{
      fps: number;
      triangles: number;
      calls: number;
      isSoftwareGl: boolean;
    }> = [];

    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(500);
      const snap = await page.evaluate(() => window.__VIRTUHAR3D_TEST__?.getState().benchmark);
      if (snap && snap.fps > 0) {
        amostras.push({
          fps: snap.fps,
          triangles: snap.triangles,
          calls: snap.calls,
          isSoftwareGl: snap.isSoftwareGl,
        });
      }
    }

    const loadTotalMs = Date.now() - navStart;
    const bancadaOpenMs = Date.now() - benchOpenStart;

    const fpsMedio =
      amostras.length > 0
        ? Math.round(amostras.reduce((acc, a) => acc + a.fps, 0) / amostras.length)
        : 0;
    const maxTriangulos = amostras.reduce((acc, a) => Math.max(acc, a.triangles), 0);
    const maxCalls = amostras.reduce((acc, a) => Math.max(acc, a.calls), 0);
    const isSoftwareGl = amostras.some((a) => a.isSoftwareGl);

    const report = {
      timestamp: new Date().toISOString(),
      baseUrl,
      viewport: '1366x768',
      loadTotalMs,
      bancadaOpenMs,
      amostrasCount: amostras.length,
      fpsMedio,
      maxTriangulos,
      maxCalls,
      isSoftwareGl,
      atendeMetaTriangulos: maxTriangulos <= 100_000,
      atendeMetaFpsHardware: fpsMedio >= 30,
    };

    const absOut = path.resolve(process.cwd(), outputPath);
    fs.writeFileSync(absOut, JSON.stringify(report, null, 2), 'utf-8');
    console.log('Relatório de Benchmark 3D VIRTUHAR3D:');
    console.log(JSON.stringify(report, null, 2));
    console.log(`Salvo em ${absOut}`);

    if (!report.atendeMetaTriangulos) {
      console.error(`ERRO: triângulos (${maxTriangulos}) excedem 100.000.`);
      process.exit(1);
    }
    if (!isSoftwareGl && !report.atendeMetaFpsHardware) {
      console.error(`ERRO: FPS médio (${fpsMedio}) abaixo da meta de 30 FPS em GPU real.`);
      process.exit(1);
    }
  } finally {
    await browser.close();
    if (devProc) {
      devProc.kill('SIGTERM');
    }
  }
}

main().catch((err: unknown) => {
  console.error('Falha ao executar benchmark 3D:', err);
  process.exit(1);
});
