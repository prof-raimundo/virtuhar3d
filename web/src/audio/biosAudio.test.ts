import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PecaCatalogo } from '@virtuhar3d/rules';
import { classificarBipeDiagnostico, emitAudioCue } from './biosAudio.js';

describe('biosAudio — legendas visuais acessíveis e códigos de bipe POST (ADR-14 / US-18)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retorna legenda visual explícita para POST, erro e encaixe (e diagnósticos US-18) mesmo em ambiente mudo', () => {
    expect(emitAudioCue('post_ok', false)).toContain('1 bipe curto');
    expect(emitAudioCue('post_ok', true)).toContain('POST concluído');
    expect(emitAudioCue('bipe_sem_ram', true)).toContain('3 bipes curtos');
    expect(emitAudioCue('bipe_sem_video', true)).toContain('1 bipe longo + 2 curtos');
    expect(emitAudioCue('bipe_energia', true)).toContain('3 bipes graves contínuos');
    expect(emitAudioCue('bipe_sobretensao', true)).toContain('SOBRETENSÃO');
    expect(emitAudioCue('bipe_subtensao', true)).toContain('SUBTENSÃO');
    expect(emitAudioCue('erro', false)).toContain('2 bipes graves');
    expect(emitAudioCue('encaixe', true)).toContain('Componente posicionado');
  });

  it('classifica falhas de POST em códigos de bipe corretos (US-18 / RF-26)', () => {
    const catalogo: Record<string, PecaCatalogo> = {
      'cpu-lga1151-i3': {
        id: 'cpu-lga1151-i3',
        nome: 'CPU',
        tipo: 'cpu',
        modelo3d: 'modelos/cpu/cpu-lga1151-i3.glb',
        pontosDeEncaixe: ['ponto_soquete'],
        sensivelESD: true,
        consumoW: 65,
        descricao: 'CPU',
        textoAlternativo: 'CPU LGA1151',
        atributos: { soquete: 'LGA1151' },
      },
    };

    expect(classificarBipeDiagnostico({ permitido: true, postExibido: true, mensagem: 'OK' })).toBe(
      'post_ok',
    );
    expect(classificarBipeDiagnostico({ permitido: true, mensagem: 'Encaixado' })).toBe('encaixe');
    expect(
      classificarBipeDiagnostico({
        permitido: false,
        subcodigo: 'sem_video',
        mensagem: 'Sem vídeo',
      }),
    ).toBe('bipe_sem_video');
    expect(
      classificarBipeDiagnostico({
        permitido: false,
        subcodigo: 'cabos_obrigatorios_ausentes',
        mensagem: 'Sem cabos',
      }),
    ).toBe('bipe_energia');
    expect(
      classificarBipeDiagnostico(
        { permitido: false, subcodigo: 'conjunto_minimo', mensagem: 'Sem RAM' },
        { instaladas: { ponto_soquete: 'cpu-lga1151-i3' } },
        catalogo,
      ),
    ).toBe('bipe_sem_ram');
    expect(
      classificarBipeDiagnostico({
        permitido: false,
        subcodigo: 'sobretensao_fonte',
        mensagem: 'Sobretensão',
      }),
    ).toBe('bipe_sobretensao');
    expect(
      classificarBipeDiagnostico({
        permitido: false,
        subcodigo: 'subtensao_fonte',
        mensagem: 'Subtensão',
      }),
    ).toBe('bipe_subtensao');
    expect(classificarBipeDiagnostico({ permitido: false, mensagem: 'Erro genérico' })).toBe(
      'erro',
    );
  });

  it('aciona AudioContext com osciladores para todos os padrões de bipe quando não está mudo', () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const connectOscMock = vi.fn();
    const connectGainMock = vi.fn();
    const resumeMock = vi.fn().mockResolvedValue(undefined);

    class FakeAudioContext {
      state = 'suspended';
      currentTime = 1.0;
      destination = {};
      resume = resumeMock;
      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime: vi.fn() },
          connect: connectOscMock,
          start: startMock,
          stop: stopMock,
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: connectGainMock,
        };
      }
    }

    vi.stubGlobal('window', { AudioContext: FakeAudioContext });

    expect(emitAudioCue('post_ok', false)).toContain('1 bipe curto');
    expect(emitAudioCue('bipe_sem_ram', false)).toContain('3 bipes curtos');
    expect(emitAudioCue('bipe_sem_video', false)).toContain('1 bipe longo + 2 curtos');
    expect(emitAudioCue('bipe_energia', false)).toContain('3 bipes graves contínuos');
    expect(emitAudioCue('erro', false)).toContain('2 bipes graves');
    expect(emitAudioCue('encaixe', false)).toContain('Componente posicionado');

    expect(resumeMock).toHaveBeenCalled();
    // 1 + 3 + 3 + 3 + 2 + 1 = 13 tons
    expect(startMock).toHaveBeenCalledTimes(13);
    expect(stopMock).toHaveBeenCalledTimes(13);
  });
});
