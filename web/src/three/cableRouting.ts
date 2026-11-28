import {
  BANCADA_TOP_Y,
  MONITOR_GABINETE_ROTATION_Y,
  rotateVec3Y,
  type Vec3Tuple,
} from './sceneLayout.js';

export const DYNAMIC_ROUTED_CABLE_IDS = new Set([
  'cabo-atx-24p',
  'cabo-eps-8p',
  'cabo-pcie-6p',
  'cabo-sata-dados',
  'cabo-painel-frontal',
  'cabo-video-hdmi',
  'cabo-forca-ac',
  'cabo-forca-nema',
]);

export interface CableConnectorSpec {
  position: Vec3Tuple;
  size: Vec3Tuple;
  color: string;
  accentColor?: string;
  rotationY?: number;
}

export interface CableRouteSpec {
  waypoints: Vec3Tuple[];
  radius: number;
  color: string;
  strands: number;
  strandSpread: number;
  startConnector: CableConnectorSpec;
  endConnector: CableConnectorSpec;
}

export function isDynamicRoutedCable(pecaId: string): boolean {
  return DYNAMIC_ROUTED_CABLE_IDS.has(pecaId);
}

/**
 * Calcula a rota 3D exata (em metros 1:1) conectando o ponto de origem e destino reais
 * de cada cabo tanto no modo bancada (M01, M06) quanto no modo gabinete (M02..M05).
 */
export function buildCableRoute(
  pecaId: string,
  ponto: string,
  worldPoints: Record<string, Vec3Tuple>,
  temGabinete: boolean,
): CableRouteSpec | null {
  switch (pecaId) {
    case 'cabo-video-hdmi': {
      const start = worldPoints['ponto_hdmi_placa'];
      const end = worldPoints['ponto_hdmi_monitor'];
      if (!start || !end) {
        return null;
      }
      const monitorRotY = temGabinete ? MONITOR_GABINETE_ROTATION_Y : 0;
      const backDir = rotateVec3Y([0, 0, -1], monitorRotY);
      const corridorZ = -0.328;

      const waypoints: Vec3Tuple[] = [
        start,
        [start[0] - 0.045, start[1], start[2]],
        [start[0] - 0.068, BANCADA_TOP_Y + 0.012, corridorZ],
        [end[0] + backDir[0] * 0.095, BANCADA_TOP_Y + 0.012, corridorZ],
        [end[0] + backDir[0] * 0.075, end[1] - 0.045, end[2] + backDir[2] * 0.075],
        [end[0] + backDir[0] * 0.026, end[1], end[2] + backDir[2] * 0.026],
        end,
      ];

      return {
        waypoints,
        radius: 0.0042,
        color: '#1e293b',
        strands: 1,
        strandSpread: 0,
        startConnector: {
          position: [start[0] - 0.014, start[1], start[2]],
          size: [0.028, 0.009, 0.016],
          color: '#0f172a',
          accentColor: '#eab308',
        },
        endConnector: {
          position: [end[0] + backDir[0] * 0.013, end[1], end[2] + backDir[2] * 0.013],
          size: [0.016, 0.009, 0.026],
          color: '#0f172a',
          accentColor: '#eab308',
          rotationY: monitorRotY,
        },
      };
    }

    case 'cabo-forca-ac':
    case 'cabo-forca-nema': {
      const start = worldPoints['ponto_energia_ac'];
      const end =
        worldPoints[ponto] ??
        worldPoints[
          pecaId === 'cabo-forca-nema' ? 'ponto_tomada_nema_115' : 'ponto_tomada_nbr_115'
        ];
      if (!start || !end) {
        return null;
      }

      const isNema = pecaId === 'cabo-forca-nema';
      const waypoints: Vec3Tuple[] = temGabinete
        ? [
            start,
            [start[0] - 0.052, start[1], start[2]],
            [-0.435, BANCADA_TOP_Y + 0.015, 0.06],
            [-0.435, BANCADA_TOP_Y + 0.015, -0.338],
            [0.12, BANCADA_TOP_Y + 0.015, -0.338],
            [0.468, BANCADA_TOP_Y + 0.018, -0.255],
            [end[0] - 0.045, end[1] + 0.04, end[2]],
            [end[0], end[1] + 0.036, end[2]],
            [end[0], end[1] + 0.012, end[2]],
          ]
        : [
            start,
            [start[0], start[1], start[2] - 0.046],
            [
              (start[0] + end[0]) * 0.5,
              BANCADA_TOP_Y + 0.018,
              Math.min(start[2] - 0.068, end[2] - 0.04),
            ],
            [end[0] - 0.052, end[1] + 0.042, end[2]],
            [end[0], end[1] + 0.036, end[2]],
            [end[0], end[1] + 0.012, end[2]],
          ];

      return {
        waypoints,
        radius: 0.0052,
        color: '#111827',
        strands: 1,
        strandSpread: 0,
        startConnector: {
          position: temGabinete
            ? [start[0] - 0.018, start[1], start[2]]
            : [start[0], start[1], start[2] - 0.018],
          size: temGabinete ? [0.036, 0.022, 0.028] : [0.028, 0.022, 0.036],
          color: '#1f2937',
          accentColor: '#475569',
        },
        endConnector: {
          position: [end[0], end[1] + 0.018, end[2]],
          size: isNema ? [0.028, 0.034, 0.026] : [0.03, 0.034, 0.022],
          color: isNema ? '#27272a' : '#18181b',
          accentColor: isNema ? '#f59e0b' : '#38bdf8',
        },
      };
    }

    case 'cabo-atx-24p': {
      const start = worldPoints['ponto_24pinos'];
      const end = worldPoints['ponto_saida_24pinos'];
      if (!start || !end) {
        return null;
      }

      const waypoints: Vec3Tuple[] = temGabinete
        ? [
            start,
            [start[0], start[1] + 0.034, start[2]],
            [start[0] + 0.028, start[1] + 0.046, (start[2] + end[2]) * 0.5],
            [end[0] + 0.052, end[1] + 0.01, end[2]],
            end,
          ]
        : [
            start,
            [start[0], start[1] + 0.036, start[2]],
            [
              (start[0] + end[0]) * 0.5,
              Math.max(start[1], end[1]) + 0.038,
              (start[2] + end[2]) * 0.5 + 0.025,
            ],
            [end[0], end[1], end[2] + 0.032],
            end,
          ];

      return {
        waypoints,
        radius: 0.0036,
        color: '#1f2937',
        strands: 3,
        strandSpread: 0.007,
        startConnector: {
          position: [start[0], start[1] + 0.011, start[2]],
          size: [0.014, 0.022, 0.052],
          color: '#0f172a',
          accentColor: '#eab308',
        },
        endConnector: {
          position: temGabinete
            ? [end[0] + 0.011, end[1], end[2]]
            : [end[0], end[1], end[2] + 0.011],
          size: temGabinete ? [0.022, 0.016, 0.024] : [0.024, 0.016, 0.022],
          color: '#0f172a',
        },
      };
    }

    case 'cabo-eps-8p': {
      const start = worldPoints['ponto_eps'];
      const end = worldPoints['ponto_saida_eps'];
      if (!start || !end) {
        return null;
      }

      const waypoints: Vec3Tuple[] = temGabinete
        ? [
            start,
            [start[0], start[1] + 0.03, start[2]],
            [start[0] - 0.01, start[1] + 0.042, -0.105],
            [0.022, start[1] + 0.04, -0.105],
            [0.022, end[1] + 0.022, 0.125],
            [end[0] + 0.048, end[1], end[2]],
            end,
          ]
        : [
            start,
            [start[0], start[1] + 0.034, start[2]],
            [start[0], start[1] + 0.044, -0.098],
            [end[0] - 0.04, end[1] + 0.044, -0.098],
            [end[0] + 0.01, end[1] + 0.028, end[2] + 0.046],
            [end[0], end[1], end[2] + 0.03],
            end,
          ];

      return {
        waypoints,
        radius: 0.0034,
        color: '#1f2937',
        strands: 2,
        strandSpread: 0.0055,
        startConnector: {
          position: [start[0], start[1] + 0.01, start[2]],
          size: [0.02, 0.02, 0.014],
          color: '#0f172a',
          accentColor: '#facc15',
        },
        endConnector: {
          position: temGabinete ? [end[0] + 0.01, end[1], end[2]] : [end[0], end[1], end[2] + 0.01],
          size: [0.018, 0.015, 0.018],
          color: '#0f172a',
        },
      };
    }

    case 'cabo-pcie-6p': {
      const start = worldPoints['ponto_pcie_energia'];
      const end = worldPoints['ponto_saida_pcie'];
      if (!start || !end) {
        return null;
      }

      const waypoints: Vec3Tuple[] = [
        start,
        [start[0], start[1] + 0.024, start[2]],
        [start[0] + 0.038, start[1] + 0.012, (start[2] + end[2]) * 0.5],
        [end[0] + (temGabinete ? 0.046 : 0), end[1] + 0.008, end[2] + (temGabinete ? 0 : 0.036)],
        end,
      ];

      return {
        waypoints,
        radius: 0.0033,
        color: '#1e293b',
        strands: 2,
        strandSpread: 0.005,
        startConnector: {
          position: [start[0], start[1] + 0.009, start[2]],
          size: [0.018, 0.018, 0.013],
          color: '#0f172a',
          accentColor: '#38bdf8',
        },
        endConnector: {
          position: temGabinete
            ? [end[0] + 0.009, end[1], end[2]]
            : [end[0], end[1], end[2] + 0.009],
          size: [0.016, 0.014, 0.016],
          color: '#0f172a',
        },
      };
    }

    case 'cabo-sata-dados': {
      const start = worldPoints['ponto_sata1'];
      const end = worldPoints['ponto_sata_ssd'] ?? worldPoints['ponto_armazenamento'];
      if (!start || !end) {
        return null;
      }

      // Conector traseiro (-Z) do SSD 2,5": cabo sai de SATA1 na placa-mãe e entra horizontalmente
      // pela traseira (-Z) da unidade, sem atravessar ou encostar na face superior do SSD.
      const waypoints: Vec3Tuple[] = [
        start,
        [start[0], start[1] + 0.018, start[2]],
        [
          (start[0] + end[0]) * 0.5,
          Math.max(start[1], end[1]) + 0.012,
          Math.min(start[2], end[2]) - 0.022,
        ],
        [end[0], end[1], end[2] - 0.028],
        [end[0], end[1], end[2] - 0.012],
        end,
      ];

      return {
        waypoints,
        radius: 0.0026,
        color: '#b91c1c',
        strands: 1,
        strandSpread: 0,
        startConnector: {
          position: [start[0], start[1] + 0.008, start[2]],
          size: [0.014, 0.016, 0.009],
          color: '#111827',
        },
        endConnector: {
          position: [end[0], end[1], end[2] - 0.009],
          size: [0.014, 0.007, 0.018],
          color: '#111827',
        },
      };
    }

    case 'cabo-painel-frontal': {
      const start = worldPoints['ponto_f_panel_power'];
      const end = worldPoints['ponto_botao_power'];
      if (!start || !end) {
        return null;
      }

      const waypoints: Vec3Tuple[] = [
        start,
        [start[0], start[1] + 0.022, start[2]],
        [end[0] - 0.026, start[1] + 0.055, (start[2] + end[2]) * 0.5],
        [end[0] - 0.014, end[1] - 0.024, end[2]],
        end,
      ];

      return {
        waypoints,
        radius: 0.0022,
        color: '#334155',
        strands: 2,
        strandSpread: 0.0035,
        startConnector: {
          position: [start[0], start[1] + 0.007, start[2]],
          size: [0.008, 0.014, 0.006],
          color: '#0f172a',
          accentColor: '#22d3ee',
        },
        endConnector: {
          position: end,
          size: [0.01, 0.012, 0.01],
          color: '#0f172a',
        },
      };
    }

    default:
      return null;
  }
}
