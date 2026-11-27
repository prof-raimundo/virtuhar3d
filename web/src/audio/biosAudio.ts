import type { EstadoBancada, PecaCatalogo, ResultadoRegra } from '@virtuhar3d/rules';

export type AudioCueType =
  | 'post_ok'
  | 'erro'
  | 'encaixe'
  | 'bipe_sem_ram'
  | 'bipe_sem_video'
  | 'bipe_energia'
  | 'bipe_sobretensao'
  | 'bipe_subtensao';

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!sharedAudioContext) {
    try {
      sharedAudioContext = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume().catch(() => undefined);
  }
  return sharedAudioContext;
}

function playTone(
  ctx: AudioContext,
  freqHz: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  gainValue: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqHz, ctx.currentTime + startOffsetSec);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffsetSec);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + startOffsetSec + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffsetSec + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffsetSec);
  osc.stop(ctx.currentTime + startOffsetSec + durationSec + 0.02);
}

const CAPTIONS: Record<AudioCueType, string> = {
  post_ok: 'Legenda de áudio: 1 bipe curto (1000 Hz) — POST concluído sem erros.',
  erro: 'Legenda de áudio: 2 bipes graves (440 Hz) — Ação recusada pela verificação.',
  encaixe: 'Legenda de áudio: clique de confirmação — Componente posicionado.',
  bipe_sem_ram:
    'Legenda de áudio: 3 bipes curtos (900 Hz) — Falha de memória RAM (módulo ausente ou mal encaixado).',
  bipe_sem_video:
    'Legenda de áudio: 1 bipe longo + 2 curtos (880 Hz) — Falha de vídeo/GPU (cabo de vídeo ou energia PCIe ausente).',
  bipe_energia:
    'Legenda de áudio: 3 bipes graves contínuos (520 Hz) — Falha de alimentação elétrica (cabos ATX/EPS/AC ou potência).',
  bipe_sobretensao:
    'Legenda de áudio: estalo elétrico forte e zumbido grave (160 Hz) — SOBRETENSÃO! Fonte em 115V ligada em tomada 230V (fusível aberto).',
  bipe_subtensao:
    'Legenda de áudio: clique fraco de relé (260 Hz) — SUBTENSÃO! Fonte em 230V ligada em tomada 115V (tensão insuficiente para partir).',
};

/**
 * Mapeia falhas de energização/POST para o código sonoro de diagnóstico da BIOS (US-18 / RF-26).
 */
export function classificarBipeDiagnostico(
  resultado: ResultadoRegra,
  estado?: Pick<EstadoBancada, 'instaladas'>,
  catalogo?: Record<string, PecaCatalogo>,
): AudioCueType {
  if (resultado.postExibido) {
    return 'post_ok';
  }
  if (resultado.permitido) {
    return 'encaixe';
  }

  if (resultado.subcodigo === 'sobretensao_fonte') {
    return 'bipe_sobretensao';
  }

  if (resultado.subcodigo === 'subtensao_fonte') {
    return 'bipe_subtensao';
  }

  if (resultado.subcodigo === 'sem_video' || resultado.subcodigo === 'energia_pcie_ausente') {
    return 'bipe_sem_video';
  }

  if (
    resultado.subcodigo === 'cabos_obrigatorios_ausentes' ||
    resultado.subcodigo === 'potencia_insuficiente' ||
    resultado.subcodigo === 'fonte_ausente'
  ) {
    return 'bipe_energia';
  }

  if (resultado.subcodigo === 'conjunto_minimo' && estado && catalogo) {
    const temRam = Object.values(estado.instaladas).some((id) => catalogo[id]?.tipo === 'ram');
    if (!temRam) {
      return 'bipe_sem_ram';
    }
  }

  return 'erro';
}

export function emitAudioCue(cue: AudioCueType, muted: boolean): string {
  const caption = CAPTIONS[cue];
  if (muted) {
    return caption;
  }

  const ctx = getAudioContext();
  if (!ctx) {
    return caption;
  }

  try {
    if (cue === 'post_ok') {
      playTone(ctx, 1000, 0, 0.14, 'square', 0.06);
    } else if (cue === 'bipe_sem_ram') {
      playTone(ctx, 900, 0, 0.12, 'square', 0.055);
      playTone(ctx, 900, 0.18, 0.12, 'square', 0.055);
      playTone(ctx, 900, 0.36, 0.12, 'square', 0.055);
    } else if (cue === 'bipe_sem_video') {
      playTone(ctx, 880, 0, 0.32, 'square', 0.055);
      playTone(ctx, 880, 0.4, 0.11, 'square', 0.055);
      playTone(ctx, 880, 0.56, 0.11, 'square', 0.055);
    } else if (cue === 'bipe_energia') {
      playTone(ctx, 520, 0, 0.22, 'sawtooth', 0.055);
      playTone(ctx, 520, 0.28, 0.22, 'sawtooth', 0.055);
      playTone(ctx, 520, 0.56, 0.22, 'sawtooth', 0.055);
    } else if (cue === 'bipe_sobretensao') {
      playTone(ctx, 180, 0, 0.08, 'sawtooth', 0.09);
      playTone(ctx, 110, 0.09, 0.34, 'sawtooth', 0.08);
    } else if (cue === 'bipe_subtensao') {
      playTone(ctx, 260, 0, 0.09, 'triangle', 0.045);
    } else if (cue === 'erro') {
      playTone(ctx, 440, 0, 0.09, 'sawtooth', 0.05);
      playTone(ctx, 370, 0.13, 0.11, 'sawtooth', 0.05);
    } else {
      playTone(ctx, 720, 0, 0.04, 'triangle', 0.04);
    }
  } catch {
    // Silencia falhas de autoplay em ambientes headless sem suporte a áudio
  }

  return caption;
}
