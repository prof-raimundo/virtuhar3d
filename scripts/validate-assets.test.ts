import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  validarCompatibilidadePeca,
  type EstadoBancada,
  type PecaCatalogo,
} from '../rules/src/index.js';
import { MAX_GLB_BYTES, parseGlbBuffer, validateProjectAssets } from './validate-assets.js';

describe('Validador de Assets 3D (Documento 12 e RNF-02/09/14)', () => {
  it('valida catálogo pecas.json, missões M00/M01 e cpu-teste.glb dentro do orçamento', () => {
    const report = validateProjectAssets(process.cwd());
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.pecasChecked).toBe(35);
    expect(report.glbFilesChecked).toBeGreaterThanOrEqual(34);
    expect(report.missionBudgets.length).toBe(17);
    for (const budget of report.missionBudgets) {
      expect(budget.estimatedTriangles).toBeLessThanOrEqual(100_000);
    }
  });

  it('extrai triângulos e ponto_soquete do cpu-teste.glb real', () => {
    const glbPath = path.resolve(process.cwd(), 'public/modelos/teste/cpu-teste.glb');
    const summary = parseGlbBuffer(fs.readFileSync(glbPath));
    expect(summary.bytes).toBeLessThanOrEqual(MAX_GLB_BYTES);
    expect(summary.triangles).toBe(12);
    expect(summary.snapPoints).toContain('ponto_soquete');
  });

  it('rejeita arquivo GLB corrompido ou truncado', () => {
    expect(() => parseGlbBuffer(Buffer.from('NOT_A_GLB_FILE_HEADER_1234'))).toThrow();
  });

  it('valida Fatia Vertical (AC-22): placa-mae-lga1151 + DDR4 aceita e DDR3 rejeitada com RN-02', () => {
    const moboPath = path.resolve(process.cwd(), 'public/modelos/placa_mae/placa-mae-lga1151.glb');
    const ddr4Path = path.resolve(process.cwd(), 'public/modelos/ram/ram-ddr4-8gb.glb');
    const ddr3Path = path.resolve(process.cwd(), 'public/modelos/ram/ram-ddr3-4gb.glb');

    const moboGlb = parseGlbBuffer(fs.readFileSync(moboPath));
    const ddr4Glb = parseGlbBuffer(fs.readFileSync(ddr4Path));
    const ddr3Glb = parseGlbBuffer(fs.readFileSync(ddr3Path));

    expect(moboGlb.snapPoints).toContain('ponto_ram1');
    expect(moboGlb.snapPoints).toContain('ponto_ram2');
    expect(moboGlb.snapPoints).toContain('ponto_soquete');
    expect(ddr4Glb.snapPoints).toContain('ponto_ram');
    expect(ddr3Glb.snapPoints).toContain('ponto_ram');

    const pecasJson = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'content/data/pecas.json'), 'utf-8'),
    ) as { pecas: PecaCatalogo[] };
    const catalogo = Object.fromEntries(pecasJson.pecas.map((p) => [p.id, p]));

    const estadoBase: EstadoBancada = {
      esdColocada: true,
      fonteLigada: false,
      pastaTermicaAplicada: false,
      espacadoresInstalados: true,
      instaladas: { ponto_placa_mae: 'placa-mae-lga1151' },
      passosConcluidos: [],
      violacoesEsd: 0,
      errosOrdem: 0,
      pecasRecusadasCompatibilidade: [],
      dicasUsadas: 0,
      modo: 'livre',
      postExibido: false,
    };

    const ddr4 = catalogo['ram-ddr4-8gb'];
    const ddr3 = catalogo['ram-ddr3-4gb'];
    expect(ddr4).toBeDefined();
    expect(ddr3).toBeDefined();
    if (!ddr4 || !ddr3) {
      throw new Error('Peças DDR4/DDR3 ausentes no catálogo.');
    }

    const resDdr4 = validarCompatibilidadePeca(ddr4, 'ponto_ram1', estadoBase, catalogo);
    expect(resDdr4.permitido).toBe(true);

    const resDdr3 = validarCompatibilidadePeca(ddr3, 'ponto_ram1', estadoBase, catalogo);
    expect(resDdr3.permitido).toBe(false);
    expect(resDdr3.regraId).toBe('RN-02');
  });

  it('valida pacote completo MVP (Lotes A–D): 15 peças do catálogo + auxiliar pasta-gota + nós AC-16/D-07', () => {
    const report = validateProjectAssets(process.cwd());
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    // 15 peças do catálogo + pasta-gota + cpu-teste = 17 GLBs válidos
    expect(report.glbFilesChecked).toBeGreaterThanOrEqual(16);

    const cooler = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/cooler/cooler-lga1151.glb')),
    );
    expect(cooler.nodes).toContain('ventoinha');
    expect(cooler.nodes).toContain('dissipador');
    expect(cooler.snapPoints).toContain('ponto_soquete');

    const fonte = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/fonte/fonte-500w.glb')),
    );
    expect(fonte.nodes).toContain('ventoinha');
    expect(fonte.nodes).toContain('interruptor');

    const monitor = parseGlbBuffer(
      fs.readFileSync(
        path.resolve(process.cwd(), 'public/modelos/perifericos/monitor-virtual.glb'),
      ),
    );
    expect(monitor.nodes).toContain('tela');
    expect(monitor.snapPoints).toContain('ponto_hdmi_monitor');

    const gota = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/ferramentas/pasta-gota.glb')),
    );
    expect(gota.triangles).toBeLessThanOrEqual(200);
  });

  it('valida pacote V1 M02 gerado pelo mak3d (25 GLBs Meshopt+WebP, D-21..D-25 e nós animáveis AC-16)', () => {
    const mobo = parseGlbBuffer(
      fs.readFileSync(
        path.resolve(process.cwd(), 'public/modelos/placa_mae/placa-mae-lga1151.glb'),
      ),
    );
    expect(mobo.snapPoints).toContain('ponto_f_panel_reset');
    expect(mobo.snapPoints).toContain('ponto_sata1');
    expect(mobo.snapPoints).toContain('ponto_m2');
    expect(mobo.nodes).toContain('led_cpu');
    expect(mobo.nodes).toContain('led_dram');
    expect(mobo.nodes).toContain('led_vga');
    expect(mobo.nodes).toContain('led_boot');
    expect(mobo.extensionsUsed).toContain('EXT_meshopt_compression');
    expect(mobo.extensionsUsed).toContain('EXT_texture_webp');

    const bancada = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/bancada/bancada-esd.glb')),
    );
    expect(bancada.snapPoints).toContain('ponto_gabinete');
    expect(bancada.snapPoints).toContain('ponto_tomada_nbr_115');
    expect(bancada.snapPoints).toContain('ponto_tomada_nbr_230');
    expect(bancada.snapPoints).toContain('ponto_tomada_nema_115');
    expect(bancada.snapPoints).toContain('ponto_tomada_nema_230');

    const caboAc = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/cabos/cabo-forca-ac.glb')),
    );
    expect(caboAc.snapPoints).toContain('ponto_tomada_nbr_230');
    expect(caboAc.snapPoints).toContain('ponto_energia_ac');
    expect(caboAc.extensionsUsed).toContain('EXT_meshopt_compression');
    expect(caboAc.extensionsUsed).toContain('EXT_texture_webp');

    const caboNema = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/cabos/cabo-forca-nema.glb')),
    );
    expect(caboNema.snapPoints).toContain('ponto_tomada_nema_115');
    expect(caboNema.snapPoints).toContain('ponto_energia_ac');

    const fonte250 = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/fonte/fonte-250w-chave.glb')),
    );
    expect(fonte250.nodes).toContain('seletor_tensao');

    const fonte750 = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/fonte/fonte-750w-bivolt.glb')),
    );
    expect(fonte750.nodes).toContain('interruptor');

    const gabinete = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/gabinete/gabinete-atx.glb')),
    );
    expect(gabinete.nodes).toContain('botao_power');
    expect(gabinete.extensionsUsed).toContain('EXT_meshopt_compression');
    expect(gabinete.extensionsUsed).toContain('EXT_texture_webp');

    const coolerTorre = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/cooler/cooler-torre-170mm.glb')),
    );
    expect(coolerTorre.nodes).toContain('ventoinha');
    expect(coolerTorre.snapPoints).toContain('ponto_soquete');

    const gpu = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/gpu/gpu-gtx-pcie.glb')),
    );
    expect(gpu.nodes).toContain('ventoinha_1');
    expect(gpu.nodes).toContain('ventoinha_2');
    expect(gpu.snapPoints).toContain('ponto_pcie1');
    expect(gpu.snapPoints).toContain('ponto_pcie_energia');

    // Ativos V4: fan-120mm.glb, pendrive-usb.glb e novos snap points em gabinete e placa-mãe
    expect(mobo.snapPoints).toContain('ponto_usb_traseiro');
    expect(gabinete.snapPoints).toContain('ponto_fan_traseiro');

    const fan120 = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/cooler/fan-120mm.glb')),
    );
    expect(fan120.nodes).toContain('ventoinha');
    expect(fan120.snapPoints).toContain('ponto_fan_traseiro');
    expect(fan120.extensionsUsed).toContain('EXT_meshopt_compression');
    expect(fan120.extensionsUsed).toContain('EXT_texture_webp');

    const pendrive = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/armazenamento/pendrive-usb.glb')),
    );
    expect(pendrive.snapPoints).toContain('ponto_usb_traseiro');
    expect(pendrive.extensionsUsed).toContain('EXT_meshopt_compression');
    expect(pendrive.extensionsUsed).toContain('EXT_texture_webp');

    // Ativos V5: placa-diagnostico-post.glb, bateria-cr2032.glb, multimetro-digital.glb e pontos CMOS
    expect(mobo.snapPoints).toContain('ponto_bateria_cmos');
    expect(mobo.snapPoints).toContain('ponto_clear_cmos');

    const placaPost = parseGlbBuffer(
      fs.readFileSync(
        path.resolve(process.cwd(), 'public/modelos/ferramentas/placa-diagnostico-post.glb'),
      ),
    );
    expect(placaPost.nodes).toContain('display_hex');
    expect(placaPost.snapPoints).toContain('ponto_pcie1');
    expect(placaPost.extensionsUsed).toContain('EXT_meshopt_compression');
    expect(placaPost.extensionsUsed).toContain('EXT_texture_webp');

    const bateria = parseGlbBuffer(
      fs.readFileSync(path.resolve(process.cwd(), 'public/modelos/placa_mae/bateria-cr2032.glb')),
    );
    expect(bateria.snapPoints).toContain('ponto_bateria_cmos');
    expect(bateria.extensionsUsed).toContain('EXT_meshopt_compression');

    const multimetro = parseGlbBuffer(
      fs.readFileSync(
        path.resolve(process.cwd(), 'public/modelos/ferramentas/multimetro-digital.glb'),
      ),
    );
    expect(multimetro.snapPoints).toContain('ponto_multimetro');
    expect(multimetro.extensionsUsed).toContain('EXT_meshopt_compression');
  });
});
