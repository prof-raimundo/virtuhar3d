import { describe, expect, it } from 'vitest';
import type { PecaCatalogo } from '@virtuhar3d/rules';
import {
  BANCADA_TOP_Y,
  CPU_ALTURA_INSTALADA_M,
  PASTA_GOTA_URL,
  SNAP_POINTS_WORLD,
  computeWorldSnapPoints,
  resolveAssetUrl,
  resolvePartWorldTransform,
} from './sceneLayout.js';

describe('sceneLayout — composição 1:1 dos 25 GLBs do mak3d', () => {
  it('compõe pontos da placa-mãe sobre a bancada ESD em M01 (sem gabinete)', () => {
    const world = computeWorldSnapPoints({
      instaladas: {
        bancada: 'bancada-esd',
        ponto_placa_mae: 'placa-mae-lga1151',
      },
    });

    expect(world['ponto_placa_mae']).toEqual([-0.12, BANCADA_TOP_Y, 0.06]);
    expect(world['ponto_soquete']?.[0]).toBeCloseTo(-0.152, 5);
    expect(world['ponto_soquete']?.[1]).toBeCloseTo(0.8056, 5);
    expect(world['ponto_soquete']?.[2]).toBeCloseTo(0.035, 5);
    expect(world['ponto_f_panel_reset']?.[0]).toBeCloseTo(-0.00708, 5);
    expect(world['ponto_monitor']).toEqual([-0.08, BANCADA_TOP_Y, -0.22]);
    expect(world['ponto_tomada']).toEqual([0.52, 0.821, -0.032]);
    expect(world['ponto_energia_ac']?.[0]).toBeCloseTo(0.312, 5);
    expect(world['ponto_energia_ac']?.[1]).toBeCloseTo(0.844, 5);
    expect(world['ponto_energia_ac']?.[2]).toBeCloseTo(-0.032, 5);

    const caboAcTomada = resolvePartWorldTransform(
      'ponto_tomada',
      'cabo-forca-ac',
      world,
      {},
      false,
    );
    const caboAcFonte = resolvePartWorldTransform(
      'ponto_energia_ac',
      'cabo-forca-ac',
      world,
      {},
      false,
    );
    expect(caboAcTomada.position[0]).toBeCloseTo(caboAcFonte.position[0], 5);
    expect(caboAcTomada.position[1]).toBeCloseTo(caboAcFonte.position[1], 5);
    expect(caboAcTomada.position[2]).toBeCloseTo(caboAcFonte.position[2], 5);
  });

  it('compõe hierarquia bancada -> gabinete-atx -> placa-mae -> gpu em M02', () => {
    const world = computeWorldSnapPoints({
      instaladas: {
        bancada: 'bancada-esd',
        ponto_gabinete: 'gabinete-atx',
        ponto_placa_mae: 'placa-mae-lga1151',
        ponto_pcie1: 'gpu-gtx-pcie',
      },
    });

    // placa-mae sobre os espaçadores (6,5 mm acima da bandeja)
    expect(world['ponto_placa_mae']?.[0]).toBeCloseTo(-0.18, 5);
    expect(world['ponto_placa_mae']?.[1]).toBeCloseTo(0.8125, 5);
    expect(world['ponto_placa_mae']?.[2]).toBeCloseTo(0.04, 5);

    // ponto_pcie_energia derivado de ponto_pcie1 + offset da GPU
    expect(world['ponto_pcie_energia']?.[1]).toBeCloseTo(0.8125 + 0.0056 + 0.112, 5);

    // Monitor deslocado para a direita-fundo da bancada para não colidir com o gabinete
    expect(world['ponto_monitor']?.[0]).toBeGreaterThan(0.2);
  });

  it('aplica folga D-04 (+4 mm) ao cooler e posiciona pasta-gota sobre a CPU', () => {
    const world = computeWorldSnapPoints({
      instaladas: { bancada: 'bancada-esd', ponto_placa_mae: 'placa-mae-lga1151' },
    });

    const coolerTransform = resolvePartWorldTransform(
      'ponto_cooler',
      'cooler-lga1151',
      world,
      {},
      false,
    );
    const pastaTransform = resolvePartWorldTransform(
      'ponto_pasta_visual',
      'pasta-gota',
      world,
      {},
      false,
    );

    const soqueteY = world['ponto_soquete']?.[1] ?? 0;
    expect(coolerTransform.position[1]).toBeCloseTo(soqueteY + CPU_ALTURA_INSTALADA_M, 5);
    expect(pastaTransform.position[1]).toBeCloseTo(soqueteY + CPU_ALTURA_INSTALADA_M, 5);
    expect(Object.keys(SNAP_POINTS_WORLD)).toContain('ponto_f_panel_reset');
    expect(Object.keys(SNAP_POINTS_WORLD)).toContain('ponto_gabinete');
  });

  it('resolve URLs de peças do catálogo e do auxiliar pasta-gota', () => {
    const catalogo: Record<string, PecaCatalogo> = {
      'cpu-lga1151-i3': {
        id: 'cpu-lga1151-i3',
        nome: 'CPU',
        tipo: 'cpu',
        modelo3d: 'modelos/cpu/cpu-lga1151-i3.glb',
        pontosDeEncaixe: ['ponto_soquete'],
        sensivelESD: true,
        consumoW: 65,
        atributos: { soquete: 'LGA1151' },
        textoAlternativo: 'CPU',
        descricao: 'Processador Core i3-8100 LGA1151',
      },
    };

    expect(resolveAssetUrl('cpu-lga1151-i3', catalogo)).toBe('/modelos/cpu/cpu-lga1151-i3.glb');
    expect(resolveAssetUrl('pasta-gota', catalogo)).toBe(PASTA_GOTA_URL);
    expect(resolveAssetUrl('inexistente', catalogo)).toBeNull();
  });
});
