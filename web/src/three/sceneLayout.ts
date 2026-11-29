import type { EstadoBancada, PecaCatalogo } from '@virtuhar3d/rules';

export type Vec3Tuple = [number, number, number];
export type AnchorOffsetsMap = Record<string, Record<string, Vec3Tuple>>;

/** Altura real 1:1 (em metros) do tampo da bancada-esd.glb produzida pelo mak3d. */
export const BANCADA_TOP_Y = 0.8;

/** Espessura instalada padronizada da CPU LGA1151 (D-04 / mak3d virtuhar3d_v1.yaml). */
export const CPU_ALTURA_INSTALADA_M = 0.004;

/** Asset auxiliar de gota de pasta térmica aplicada sobre o IHS da CPU (D-09). */
export const PASTA_GOTA_URL = '/modelos/ferramentas/pasta-gota.glb';

/** Rotação Y (rad) aplicada ao monitor no modo gabinete (M02..M05). */
export const MONITOR_GABINETE_ROTATION_Y = -0.22;

/** Rotação Y (rad) aplicada à fonte ATX dentro do gabinete para alinhar C14 à traseira (-X) e saídas modulares ao interior (+X). */
export const FONTE_GABINETE_ROTATION_Y = Math.PI / 2;

const FONTE_DEFAULT_ANCHORS: Record<string, Vec3Tuple> = {
  ponto_fonte: [0, 0, 0],
  ponto_energia_ac: [0.032, 0.044, -0.072],
  ponto_saida_24pinos: [-0.042, 0.042, 0.07],
  ponto_saida_eps: [-0.015, 0.042, 0.07],
  ponto_saida_pcie: [0.015, 0.042, 0.07],
  ponto_saida_sata: [0.042, 0.042, 0.07],
};

/**
 * Offsets locais normativos (em metros, 1:1) extraídos do manifesto mak3d virtuhar3d_v1.yaml.
 * Servem como fallback determinístico antes do GLB terminar de decodificar; após o carregamento,
 * os nós `ponto_*` reais lidos do GLB prevalecem automaticamente.
 */
export const DEFAULT_LOCAL_ANCHORS: AnchorOffsetsMap = {
  'bancada-esd': {
    ponto_placa_mae: [-0.12, 0.8, 0.06],
    ponto_gabinete: [-0.12, 0.8, 0.06],
    ponto_fonte: [0.28, 0.8, 0.04],
    ponto_monitor: [-0.08, 0.8, -0.22],
    ponto_aterramento: [0.42, 0.801, 0.2],
    ponto_tomada_nbr_115: [0.52, 0.821, -0.105],
    ponto_tomada_nbr_230: [0.52, 0.821, -0.035],
    ponto_tomada_nema_115: [0.52, 0.821, 0.035],
    ponto_tomada_nema_230: [0.52, 0.821, 0.105],
  },
  'monitor-virtual': {
    ponto_hdmi_monitor: [0.08, 0.18, -0.015],
  },
  'fonte-500w': FONTE_DEFAULT_ANCHORS,
  'fonte-250w-chave': FONTE_DEFAULT_ANCHORS,
  'fonte-750w-bivolt': FONTE_DEFAULT_ANCHORS,
  'cabo-forca-ac': {
    ponto_tomada: [0, 0, 0],
    ponto_energia_ac: [-0.208, 0.023, 0],
  },
  'cabo-forca-nema': {
    ponto_tomada: [0, 0, 0],
    ponto_energia_ac: [-0.208, 0.023, 0],
  },
  'gabinete-atx': {
    ponto_gabinete: [0, 0, 0],
    ponto_espelho_traseiro: [-0.215, 0.0125, -0.045],
    ponto_espacadores: [-0.06, 0.006, -0.02],
    ponto_placa_mae: [-0.06, 0.0125, -0.02],
    ponto_fonte: [-0.14, 0.006, 0.135],
    ponto_armazenamento: [0.165, 0.016, 0.105],
    ponto_fan_traseiro: [-0.206, 0.072, -0.025],
    ponto_botao_power: [0.205, 0.165, 0.13],
  },
  'placa-mae-lga1151': {
    ponto_soquete: [-0.032, 0.0056, -0.025],
    ponto_ram1: [0.068, 0.0056, -0.015],
    ponto_ram2: [0.088, 0.0056, -0.015],
    ponto_pcie1: [-0.035, 0.0056, 0.062],
    ponto_24pinos: [0.136, 0.0056, -0.01],
    ponto_eps: [-0.115, 0.0056, -0.098],
    ponto_cpu_fan: [0.015, 0.0056, -0.098],
    ponto_f_panel_power: [0.118, 0.0056, 0.104],
    ponto_f_panel_reset: [0.11292, 0.0056, 0.104],
    ponto_hdmi_placa: [-0.1525, 0.01, -0.065],
    ponto_sata1: [0.145, 0.0056, 0.056],
    ponto_sata2: [0.145, 0.0056, 0.076],
    ponto_m2: [0.035, 0.0046, 0.038],
    ponto_usb_traseiro: [-0.1525, 0.024, -0.022],
    ponto_bateria_cmos: [0.045, 0.0056, 0.088],
    ponto_clear_cmos: [0.072, 0.0056, 0.095],
  },
  'gpu-gtx-pcie': {
    ponto_pcie1: [0, 0, 0],
    ponto_pcie_energia: [0.088, 0.112, 0],
  },
  'ssd-sata-480gb': {
    ponto_armazenamento: [0, 0, 0],
    ponto_sata_ssd: [0.006, 0.0035, -0.05],
  },
  'cooler-lga1151': {
    ponto_soquete: [0, -CPU_ALTURA_INSTALADA_M, 0],
    ponto_cpu_fan: [0.047, 0, -0.073],
  },
  'cooler-torre-170mm': {
    ponto_soquete: [0, -CPU_ALTURA_INSTALADA_M, 0],
    ponto_cpu_fan: [0.047, 0, -0.073],
  },
};

function addVec3(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function subVec3(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/** Rotaciona um vetor local em torno do eixo Y (sistema right-handed do Three.js). */
export function rotateVec3Y(v: Vec3Tuple, angleRad: number): Vec3Tuple {
  if (angleRad === 0) {
    return v;
  }
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

function getLocalAnchor(
  pecaId: string,
  ponto: string,
  dynamicAnchors: AnchorOffsetsMap,
): Vec3Tuple | undefined {
  return dynamicAnchors[pecaId]?.[ponto] ?? DEFAULT_LOCAL_ANCHORS[pecaId]?.[ponto];
}

/**
 * Pontos de encaixe padrão em coordenadas de mundo 1:1 sobre a bancada ESD (Y = 0,800 m).
 * Exportado para manter a lista canônica de pontos selecionáveis por teclado e acessibilidade.
 */
export const SNAP_POINTS_WORLD: Record<string, Vec3Tuple> = {
  ponto_gabinete: [-0.12, 0.8, 0.06],
  ponto_espelho_traseiro: [-0.335, 0.8125, 0.015],
  ponto_espacadores: [-0.18, 0.806, 0.04],
  ponto_placa_mae: [-0.12, 0.8, 0.06],
  ponto_fonte: [0.28, 0.8, 0.04],
  ponto_energia_ac: [0.312, 0.844, -0.032],
  ponto_saida_24pinos: [0.238, 0.842, 0.11],
  ponto_saida_eps: [0.265, 0.842, 0.11],
  ponto_saida_pcie: [0.295, 0.842, 0.11],
  ponto_saida_sata: [0.322, 0.842, 0.11],
  ponto_tomada_nbr_115: [0.52, 0.821, -0.105],
  ponto_tomada_nbr_230: [0.52, 0.821, -0.035],
  ponto_tomada_nema_115: [0.52, 0.821, 0.035],
  ponto_tomada_nema_230: [0.52, 0.821, 0.105],
  ponto_monitor: [-0.08, 0.8, -0.22],
  ponto_hdmi_monitor: [0.0, 0.98, -0.235],
  ponto_aterramento: [0.42, 0.801, 0.2],
  ponto_soquete: [-0.152, 0.8056, 0.035],
  ponto_ram1: [-0.052, 0.8056, 0.045],
  ponto_ram2: [-0.032, 0.8056, 0.045],
  ponto_pcie1: [-0.155, 0.8056, 0.122],
  ponto_pcie_energia: [-0.067, 0.9176, 0.122],
  ponto_armazenamento: [0.045, 0.816, 0.165],
  ponto_sata_ssd: [0.051, 0.8195, 0.115],
  ponto_sata1: [0.025, 0.8056, 0.116],
  ponto_24pinos: [0.016, 0.8056, 0.05],
  ponto_eps: [-0.235, 0.8056, -0.038],
  ponto_cpu_fan: [-0.105, 0.8056, -0.038],
  ponto_f_panel_power: [-0.002, 0.8056, 0.164],
  ponto_f_panel_reset: [-0.00708, 0.8056, 0.164],
  ponto_hdmi_placa: [-0.2725, 0.81, -0.005],
  ponto_usb_traseiro: [-0.3325, 0.8365, 0.018],
  ponto_fan_traseiro: [-0.326, 0.872, 0.035],
  ponto_bateria_cmos: [-0.135, 0.8181, 0.128],
  ponto_clear_cmos: [-0.108, 0.8181, 0.135],
  ponto_multimetro: [0.34, 0.8, 0.18],
  ponto_botao_power: [0.085, 0.965, 0.19],
};

/**
 * Calcula dinamicamente as coordenadas de mundo 1:1 de cada `ponto_*` compondo a hierarquia real:
 * bancada-esd -> (gabinete-atx quando instalado em M02..M05) -> placa-mae-lga1151 -> gpu-gtx-pcie,
 * incluindo rotação da fonte ATX dentro do gabinete e rotação do monitor deslocado.
 */
export function computeWorldSnapPoints(
  estado: Pick<EstadoBancada, 'instaladas'>,
  dynamicAnchors: AnchorOffsetsMap = {},
): Record<string, Vec3Tuple> {
  const temGabinete = Boolean(estado.instaladas['ponto_gabinete']);
  const bancadaAnchors = {
    ...DEFAULT_LOCAL_ANCHORS['bancada-esd'],
    ...dynamicAnchors['bancada-esd'],
  };

  const world: Record<string, Vec3Tuple> = {
    ...SNAP_POINTS_WORLD,
    ponto_gabinete: bancadaAnchors['ponto_gabinete'] ?? [-0.12, 0.8, 0.06],
    ponto_placa_mae: bancadaAnchors['ponto_placa_mae'] ?? [-0.12, 0.8, 0.06],
    ponto_fonte: bancadaAnchors['ponto_fonte'] ?? [0.28, 0.8, 0.04],
    ponto_monitor: bancadaAnchors['ponto_monitor'] ?? [-0.08, 0.8, -0.22],
    ponto_aterramento: bancadaAnchors['ponto_aterramento'] ?? [0.42, 0.801, 0.2],
    ponto_tomada_nbr_115: bancadaAnchors['ponto_tomada_nbr_115'] ?? [0.52, 0.821, -0.105],
    ponto_tomada_nbr_230: bancadaAnchors['ponto_tomada_nbr_230'] ?? [0.52, 0.821, -0.035],
    ponto_tomada_nema_115: bancadaAnchors['ponto_tomada_nema_115'] ?? [0.52, 0.821, 0.035],
    ponto_tomada_nema_230: bancadaAnchors['ponto_tomada_nema_230'] ?? [0.52, 0.821, 0.105],
  };

  if (temGabinete) {
    const gabPos = world['ponto_gabinete'] ?? [-0.12, 0.8, 0.06];
    const gabAnchors = {
      ...DEFAULT_LOCAL_ANCHORS['gabinete-atx'],
      ...dynamicAnchors['gabinete-atx'],
    };

    for (const chave of [
      'ponto_espelho_traseiro',
      'ponto_espacadores',
      'ponto_placa_mae',
      'ponto_fonte',
      'ponto_armazenamento',
      'ponto_botao_power',
    ]) {
      const local = gabAnchors[chave];
      if (local) {
        world[chave] = addVec3(gabPos, local);
      }
    }

    // No modo gabinete (M02..M05), desloca o monitor para a direita-fundo da bancada
    // para evitar sobreposição com o chassi Mid-Tower de 460 x 420 mm.
    world['ponto_monitor'] = [0.32, BANCADA_TOP_Y, -0.24];
  }

  // Porta HDMI traseira do monitor (respeitando rotação no modo gabinete)
  const monitorPos = world['ponto_monitor'] ?? [-0.08, 0.8, -0.22];
  const monitorRotY = temGabinete ? MONITOR_GABINETE_ROTATION_Y : 0;
  const monitorHdmiLocal = getLocalAnchor('monitor-virtual', 'ponto_hdmi_monitor', dynamicAnchors);
  if (monitorHdmiLocal) {
    world['ponto_hdmi_monitor'] = addVec3(monitorPos, rotateVec3Y(monitorHdmiLocal, monitorRotY));
  }

  const moboPos = world['ponto_placa_mae'] ?? [-0.12, 0.8, 0.06];
  const moboAnchors = {
    ...DEFAULT_LOCAL_ANCHORS['placa-mae-lga1151'],
    ...dynamicAnchors['placa-mae-lga1151'],
  };

  for (const [ponto, local] of Object.entries(moboAnchors)) {
    world[ponto] = addVec3(moboPos, local);
  }

  // Pontos da fonte ATX (respeitando rotação +90° dentro do gabinete)
  const fonteIdInstalada = estado.instaladas['ponto_fonte'] ?? 'fonte-500w';
  const fontePos = world['ponto_fonte'] ?? [0.28, 0.8, 0.04];
  const fonteRotY = temGabinete ? FONTE_GABINETE_ROTATION_Y : 0;
  const fonteAnchors = {
    ...FONTE_DEFAULT_ANCHORS,
    ...DEFAULT_LOCAL_ANCHORS[fonteIdInstalada],
    ...dynamicAnchors[fonteIdInstalada],
  };
  for (const chave of [
    'ponto_energia_ac',
    'ponto_saida_24pinos',
    'ponto_saida_eps',
    'ponto_saida_pcie',
    'ponto_saida_sata',
  ]) {
    const local = fonteAnchors[chave];
    if (local) {
      world[chave] = addVec3(fontePos, rotateVec3Y(local, fonteRotY));
    }
  }

  const pciePos = world['ponto_pcie1'] ?? [-0.155, 0.8056, 0.122];
  const gpuEnergiaLocal = getLocalAnchor('gpu-gtx-pcie', 'ponto_pcie_energia', dynamicAnchors);
  if (gpuEnergiaLocal) {
    world['ponto_pcie_energia'] = addVec3(pciePos, gpuEnergiaLocal);
  }

  const ssdPos = world['ponto_armazenamento'] ?? [0.045, 0.816, 0.165];
  const ssdSataLocal = getLocalAnchor('ssd-sata-480gb', 'ponto_sata_ssd', dynamicAnchors);
  if (ssdSataLocal) {
    world['ponto_sata_ssd'] = addVec3(ssdPos, ssdSataLocal);
  }

  return world;
}

export interface ResolvedPartTransform {
  position: Vec3Tuple;
  rotationY: number;
}

/**
 * Calcula a posição e rotação exatas em mundo (1:1 m) de uma peça instalada,
 * descontando automaticamente o offset local do nó `ponto_*` na própria peça (ex.: D-04 do cooler).
 */
export function resolvePartWorldTransform(
  ponto: string,
  pecaId: string,
  worldPoints: Record<string, Vec3Tuple>,
  dynamicAnchors: AnchorOffsetsMap,
  temGabinete: boolean,
): ResolvedPartTransform {
  if (ponto === 'bancada' || pecaId === 'bancada-esd') {
    return { position: [0, 0, 0], rotationY: 0 };
  }

  if (ponto === 'ponto_pasta_visual') {
    const soquete = worldPoints['ponto_soquete'] ?? [-0.152, 0.8056, 0.035];
    return {
      position: addVec3(soquete, [0, CPU_ALTURA_INSTALADA_M, 0]),
      rotationY: 0,
    };
  }

  const targetPonto = ponto === 'ponto_cooler' ? 'ponto_soquete' : ponto;
  const targetWorld = worldPoints[targetPonto] ?? [0, BANCADA_TOP_Y, 0];
  const rotationY =
    pecaId === 'monitor-virtual' && temGabinete
      ? MONITOR_GABINETE_ROTATION_Y
      : pecaId.startsWith('fonte-') && temGabinete
        ? FONTE_GABINETE_ROTATION_Y
        : 0;
  const localOffset = getLocalAnchor(pecaId, targetPonto, dynamicAnchors);
  const rotatedOffset = localOffset ? rotateVec3Y(localOffset, rotationY) : undefined;
  const position = rotatedOffset ? subVec3(targetWorld, rotatedOffset) : targetWorld;

  return { position, rotationY };
}

/**
 * Resolve o caminho HTTP público do arquivo `.glb` para uma peça ou auxiliar visual.
 */
export function resolveAssetUrl(
  pecaId: string,
  catalogo: Record<string, PecaCatalogo>,
): string | null {
  if (pecaId === 'pasta-gota') {
    return PASTA_GOTA_URL;
  }
  const modelo = catalogo[pecaId]?.modelo3d;
  if (!modelo) {
    return null;
  }
  return modelo.startsWith('/') ? modelo : `/${modelo}`;
}
