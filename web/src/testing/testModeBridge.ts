import type {
  AcaoBancada,
  EstadoBancada,
  OrientacaoEncaixe,
  RelatorioPontuacao,
  ResultadoRegra,
} from '@virtuhar3d/rules';
import type { BenchmarkMetrics, GlbPrototypeStatus } from '../three/BancadaScene.js';

export interface VirtuharTestBridge {
  enabled: boolean;
  getState: () => {
    missaoId: string;
    sessaoId?: string;
    estado: EstadoBancada;
    pontuacao: RelatorioPontuacao;
    ultimoResultado: ResultadoRegra | null;
    benchmark: BenchmarkMetrics | null;
    glbStatus: GlbPrototypeStatus | null;
  };
  equipEsd: () => ResultadoRegra;
  removeEsd: () => ResultadoRegra;
  snapPart: (pecaId: string, pontoId: string, orientacao?: OrientacaoEncaixe) => ResultadoRegra;
  inspectPart: (pecaId: string, pontoId: string) => ResultadoRegra;
  removePart: (pontoId: string) => ResultadoRegra;
  applyThermalPaste: () => ResultadoRegra;
  installSpacers: () => ResultadoRegra;
  toggleFonte: (ligada: boolean) => ResultadoRegra;
  setFonteTensao: (tensao: 115 | 230) => ResultadoRegra;
  runAction?: (acao: AcaoBancada) => ResultadoRegra;
  triggerJumpPower: (pontoId?: string) => ResultadoRegra;
  resetMission: () => void;
}

declare global {
  interface Window {
    __VIRTUHAR3D_TEST__?: VirtuharTestBridge;
  }
}

export function isTestModeEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_TEST_MODE !== 'false';
}

export function registerTestModeBridge(bridge: VirtuharTestBridge | null): void {
  if (!isTestModeEnabled() || !bridge) {
    delete window.__VIRTUHAR3D_TEST__;
    return;
  }
  window.__VIRTUHAR3D_TEST__ = bridge;
}
