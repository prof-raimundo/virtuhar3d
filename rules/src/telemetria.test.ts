import { describe, expect, it } from 'vitest';
import {
  criarEventoQuestaoRespondida,
  criarEventoSessaoConcluida,
  criarEventoSessaoIniciada,
  derivarEventos,
  serializarEventoParaApi,
} from './telemetria.js';
import type { EstadoBancada, ResultadoRegra } from './types.js';

const estadoBase: EstadoBancada = {
  esdColocada: false,
  fonteLigada: false,
  pastaTermicaAplicada: false,
  espacadoresInstalados: false,
  instaladas: { ponto_placa_mae: 'placa-mae-lga1151' },
  passosConcluidos: [],
  violacoesEsd: 0,
  errosOrdem: 0,
  pecasRecusadasCompatibilidade: [],
  dicasUsadas: 0,
  modo: 'guiado',
  postExibido: false,
};

describe('Telemetria pura (@virtuhar3d/rules)', () => {
  it('deriva acao_tentada + regra_violada com subcodigo e seq monotônico em ação bloqueada', () => {
    const resultado: ResultadoRegra = {
      permitido: false,
      regraId: 'RN-11',
      subcodigo: 'sem_pulseira_esd',
      tipoErro: 'esd',
      mensagem: 'Sem pulseira',
    };

    const { eventos, proximoSeq } = derivarEventos({
      sessaoId: 'sessao-1',
      seqInicial: 2,
      instanteMs: 1450.4,
      passoAtualId: 'vestir-esd',
      acao: { tipo: 'encaixar', pecaId: 'cpu-lga1151-i3', ponto: 'ponto_soquete' },
      estadoAntes: estadoBase,
      resultado,
      estadoDepois: { ...estadoBase, violacoesEsd: 1 },
    });

    expect(proximoSeq).toBe(4);
    expect(eventos).toEqual([
      {
        sessaoId: 'sessao-1',
        seq: 2,
        instanteMs: 1450,
        passoAtualId: 'vestir-esd',
        tipo: 'acao_tentada',
        acao: 'encaixar',
        pecaId: 'cpu-lga1151-i3',
        ponto: 'ponto_soquete',
        permitido: false,
      },
      {
        sessaoId: 'sessao-1',
        seq: 3,
        instanteMs: 1450,
        passoAtualId: 'vestir-esd',
        tipo: 'regra_violada',
        regra: 'RN-11',
        subcodigo: 'sem_pulseira_esd',
        tipoErro: 'esd',
        pecaId: 'cpu-lga1151-i3',
        ponto: 'ponto_soquete',
      },
    ]);

    const evViolacao = eventos[1];
    expect(evViolacao).toBeDefined();
    if (!evViolacao) {
      throw new Error('Evento regra_violada esperado');
    }
    const registro = serializarEventoParaApi(evViolacao);
    expect(registro).toEqual({
      seq: 3,
      instanteMs: 1450,
      tipo: 'regra_violada',
      regra: 'RN-11',
      detalhe: {
        passoAtualId: 'vestir-esd',
        subcodigo: 'sem_pulseira_esd',
        tipoErro: 'esd',
        pecaId: 'cpu-lga1151-i3',
        ponto: 'ponto_soquete',
      },
    });
  });

  it('deriva passo_concluido e post_exibido quando a ação conclui etapa e exibe POST', () => {
    const estadoDepois: EstadoBancada = {
      ...estadoBase,
      esdColocada: true,
      fonteLigada: true,
      passosConcluidos: ['jump-power'],
      postExibido: true,
    };

    const { eventos, proximoSeq } = derivarEventos({
      sessaoId: 'sessao-1',
      seqInicial: 10,
      instanteMs: 25_000,
      passoAtualId: 'jump-power',
      acao: { tipo: 'jump_power', ponto: 'ponto_f_panel_power', ferramentaId: 'chave-fenda' },
      estadoAntes: { ...estadoBase, esdColocada: true, fonteLigada: true },
      resultado: { permitido: true, postExibido: true, mensagem: 'POST OK' },
      estadoDepois,
    });

    expect(proximoSeq).toBe(13);
    expect(eventos.map((e) => e.tipo)).toEqual(['acao_tentada', 'passo_concluido', 'post_exibido']);
    expect(eventos[1]).toMatchObject({ tipo: 'passo_concluido', passoId: 'jump-power' });
  });

  it('deriva dica_usada com passoId explícito ou herdado de passoAtualId', () => {
    const res1 = derivarEventos({
      sessaoId: 'sessao-1',
      seqInicial: 5,
      instanteMs: 3200,
      passoAtualId: 'instalar-cpu',
      acao: { tipo: 'usar_dica', passoId: 'instalar-cpu' },
      estadoAntes: estadoBase,
      resultado: { permitido: true, mensagem: 'Dica' },
      estadoDepois: { ...estadoBase, dicasUsadas: 1 },
    });

    expect(res1.eventos).toEqual([
      {
        sessaoId: 'sessao-1',
        seq: 5,
        instanteMs: 3200,
        passoAtualId: 'instalar-cpu',
        tipo: 'dica_usada',
        passoId: 'instalar-cpu',
      },
    ]);

    const res2 = derivarEventos({
      sessaoId: 'sessao-1',
      seqInicial: 6,
      instanteMs: 4200,
      acao: { tipo: 'usar_dica' },
      estadoAntes: estadoBase,
      resultado: { permitido: true, mensagem: 'Dica' },
      estadoDepois: { ...estadoBase, dicasUsadas: 2 },
    });
    expect(res2.eventos[0]).toMatchObject({ tipo: 'dica_usada', passoId: 'geral' });
  });

  it('cria e serializa eventos de ciclo de vida e questões corretamente', () => {
    const evInicio = criarEventoSessaoIniciada({
      sessaoId: 's1',
      seq: 1,
      missaoId: 'M01',
      modo: 'guiado',
      versaoMotor: '0.3.0',
      versaoConteudo: '1.0.0',
    });
    const evQuestao = criarEventoQuestaoRespondida({
      sessaoId: 's1',
      seq: 2,
      instanteMs: 8000,
      questaoId: 'q-m01-03',
      escolhida: 2,
      correta: true,
      tentativa: 1,
      duracaoMs: 4200,
    });
    const evFim = criarEventoSessaoConcluida({
      sessaoId: 's1',
      seq: 3,
      instanteMs: 120_000,
      notaTotal: 95,
      aprovado: true,
    });

    expect(serializarEventoParaApi(evInicio)).toEqual({
      seq: 1,
      instanteMs: 0,
      tipo: 'sessao_iniciada',
      detalhe: {
        missaoId: 'M01',
        modo: 'guiado',
        versaoMotor: '0.3.0',
        versaoConteudo: '1.0.0',
      },
    });
    expect(serializarEventoParaApi(evQuestao).tipo).toBe('questao_respondida');
    expect(serializarEventoParaApi(evFim)).toMatchObject({
      seq: 3,
      tipo: 'sessao_concluida',
      detalhe: { notaTotal: 95, aprovado: true },
    });
  });
});
