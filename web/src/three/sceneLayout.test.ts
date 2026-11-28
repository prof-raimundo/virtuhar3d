import { describe, expect, it } from 'vitest';
import type { PecaCatalogo } from '@virtuhar3d/rules';
import { buildCableRoute, isDynamicRoutedCable } from './cableRouting.js';
import {
  BANCADA_TOP_Y,
  CPU_ALTURA_INSTALADA_M,
  FONTE_GABINETE_ROTATION_Y,
  MONITOR_GABINETE_ROTATION_Y,
  PASTA_GOTA_URL,
  SNAP_POINTS_WORLD,
  computeWorldSnapPoints,
  resolveAssetUrl,
  resolvePartWorldTransform,
} from './sceneLayout.js';

describe('sceneLayout e cableRouting — composição 1:1 dos 29 GLBs do mak3d e roteamento dinâmico', () => {
  it('compõe pontos da placa-mãe e das 4 tomadas NBR/NEMA sobre a bancada ESD em M01 (sem gabinete)', () => {
    const world = computeWorldSnapPoints({
      instaladas: {
        bancada: 'bancada-esd',
        ponto_placa_mae: 'placa-mae-lga1151',
        ponto_fonte: 'fonte-500w',
      },
    });

    expect(world['ponto_placa_mae']).toEqual([-0.12, BANCADA_TOP_Y, 0.06]);
    expect(world['ponto_soquete']?.[0]).toBeCloseTo(-0.152, 5);
    expect(world['ponto_soquete']?.[1]).toBeCloseTo(0.8056, 5);
    expect(world['ponto_soquete']?.[2]).toBeCloseTo(0.035, 5);
    expect(world['ponto_f_panel_reset']?.[0]).toBeCloseTo(-0.00708, 5);
    expect(world['ponto_monitor']).toEqual([-0.08, BANCADA_TOP_Y, -0.22]);
    expect(world['ponto_tomada_nbr_115']).toEqual([0.52, 0.821, -0.105]);
    expect(world['ponto_tomada_nbr_230']).toEqual([0.52, 0.821, -0.035]);
    expect(world['ponto_tomada_nema_115']).toEqual([0.52, 0.821, 0.035]);
    expect(world['ponto_tomada_nema_230']).toEqual([0.52, 0.821, 0.105]);
    expect(world['ponto_energia_ac']?.[0]).toBeCloseTo(0.312, 5);
    expect(world['ponto_energia_ac']?.[1]).toBeCloseTo(0.844, 5);
    expect(world['ponto_energia_ac']?.[2]).toBeCloseTo(-0.032, 5);

    // Roteamento dinâmico em M01 conecta exatamente placa-mãe, fonte, monitor e tomadas
    const rotaHdmiM01 = buildCableRoute('cabo-video-hdmi', 'ponto_hdmi_placa', world, false);
    expect(rotaHdmiM01).not.toBeNull();
    expect(rotaHdmiM01?.waypoints[0]).toEqual(world['ponto_hdmi_placa']);
    expect(rotaHdmiM01?.waypoints.at(-1)).toEqual(world['ponto_hdmi_monitor']);
    // Trecho intermediário do HDMI passa atrás do painel do monitor (Z < -0.235)
    expect(rotaHdmiM01?.waypoints[3]?.[2]).toBeLessThan(-0.3);

    const rotaAcNbrM01 = buildCableRoute('cabo-forca-ac', 'ponto_tomada_nbr_115', world, false);
    expect(rotaAcNbrM01?.waypoints[0]).toEqual(world['ponto_energia_ac']);
    expect(rotaAcNbrM01?.waypoints.at(-1)?.[0]).toBeCloseTo(0.52, 5);
    expect(rotaAcNbrM01?.waypoints.at(-1)?.[2]).toBeCloseTo(-0.105, 5);
  });

  it('compõe hierarquia bancada -> gabinete-atx -> placa-mae -> gpu -> fonte rotacionada em M02..M05', () => {
    const world = computeWorldSnapPoints({
      instaladas: {
        bancada: 'bancada-esd',
        ponto_gabinete: 'gabinete-atx',
        ponto_placa_mae: 'placa-mae-lga1151',
        ponto_fonte: 'fonte-500w',
        ponto_pcie1: 'gpu-gtx-pcie',
      },
    });

    // placa-mae sobre os espaçadores (6,5 mm acima da bandeja)
    expect(world['ponto_placa_mae']?.[0]).toBeCloseTo(-0.18, 5);
    expect(world['ponto_placa_mae']?.[1]).toBeCloseTo(0.8125, 5);
    expect(world['ponto_placa_mae']?.[2]).toBeCloseTo(0.04, 5);

    // Fonte rotacionada +90° dentro do gabinete: C14 aponta para traseira (-X) e saídas modulares para interior (+X)
    const fonteTransform = resolvePartWorldTransform('ponto_fonte', 'fonte-500w', world, {}, true);
    expect(fonteTransform.rotationY).toBeCloseTo(FONTE_GABINETE_ROTATION_Y, 5);
    expect(world['ponto_energia_ac']?.[0]).toBeLessThan(-0.32);
    expect(world['ponto_saida_24pinos']?.[0]).toBeCloseTo(-0.19, 4);

    // ponto_pcie_energia derivado de ponto_pcie1 + offset da GPU
    expect(world['ponto_pcie_energia']?.[1]).toBeCloseTo(0.8125 + 0.0056 + 0.112, 5);

    // Monitor deslocado para a direita-fundo da bancada com rotação -0.22 rad
    expect(world['ponto_monitor']?.[0]).toBeGreaterThan(0.2);
    const monitorTransform = resolvePartWorldTransform(
      'ponto_monitor',
      'monitor-virtual',
      world,
      {},
      true,
    );
    expect(monitorTransform.rotationY).toBeCloseTo(MONITOR_GABINETE_ROTATION_Y, 5);

    // Todos os 7 cabos de gabinete (M02..M05) ligam extremidades exatas sem pontas soltas
    for (const [pecaId, ponto, origemKey, destinoKey] of [
      ['cabo-atx-24p', 'ponto_24pinos', 'ponto_24pinos', 'ponto_saida_24pinos'],
      ['cabo-eps-8p', 'ponto_eps', 'ponto_eps', 'ponto_saida_eps'],
      ['cabo-pcie-6p', 'ponto_pcie_energia', 'ponto_pcie_energia', 'ponto_saida_pcie'],
      ['cabo-sata-dados', 'ponto_sata1', 'ponto_sata1', 'ponto_sata_ssd'],
      ['cabo-painel-frontal', 'ponto_f_panel_power', 'ponto_f_panel_power', 'ponto_botao_power'],
      ['cabo-video-hdmi', 'ponto_hdmi_placa', 'ponto_hdmi_placa', 'ponto_hdmi_monitor'],
    ] as const) {
      expect(isDynamicRoutedCable(pecaId)).toBe(true);
      const rota = buildCableRoute(pecaId, ponto, world, true);
      expect(rota).not.toBeNull();
      expect(rota?.waypoints[0]).toEqual(world[origemKey]);
      expect(rota?.waypoints.at(-1)).toEqual(world[destinoKey]);
    }

    // Cabo SATA III conecta horizontalmente pela traseira (-Z) do SSD e não pela face superior
    const rotaSata = buildCableRoute('cabo-sata-dados', 'ponto_sata1', world, true);
    expect(rotaSata).not.toBeNull();
    const ssdCenter = world['ponto_armazenamento'];
    const ssdRear = world['ponto_sata_ssd'];
    expect(ssdCenter).toBeDefined();
    expect(ssdRear).toBeDefined();
    if (ssdCenter && ssdRear) {
      expect(ssdRear[2]).toBeCloseTo(ssdCenter[2] - 0.05, 5);
      expect(rotaSata?.waypoints.at(-2)?.[2]).toBeLessThan(ssdRear[2]);
      expect(rotaSata?.waypoints.at(-2)?.[1]).toBeCloseTo(ssdRear[1], 5);
    }

    // Cabo de força NEMA na tomada NEMA 230V conecta entrada traseira da fonte (-0.332) à tomada (+0.52, +0.105)
    const rotaNemaGab = buildCableRoute('cabo-forca-nema', 'ponto_tomada_nema_230', world, true);
    expect(rotaNemaGab).not.toBeNull();
    expect(rotaNemaGab?.waypoints[0]).toEqual(world['ponto_energia_ac']);
    expect(rotaNemaGab?.waypoints.at(-1)?.[0]).toBeCloseTo(0.52, 5);
    expect(rotaNemaGab?.waypoints.at(-1)?.[2]).toBeCloseTo(0.105, 5);
    expect(buildCableRoute('cpu-lga1151-i3', 'ponto_soquete', world, true)).toBeNull();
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
    expect(Object.keys(SNAP_POINTS_WORLD)).toContain('ponto_tomada_nbr_115');
    expect(Object.keys(SNAP_POINTS_WORLD)).toContain('ponto_tomada_nema_230');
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
