import type {
  AcaoBancada,
  EstadoBancada,
  ModoMissao,
  ResultadoRegra,
  SubcodigoRegra,
  TipoErroRegra,
} from './types.js';

export interface EventoBase {
  sessaoId: string;
  seq: number;
  instanteMs: number;
  passoAtualId?: string;
}

export type EventoSessao = EventoBase &
  (
    | {
        tipo: 'sessao_iniciada';
        missaoId: string;
        modo: ModoMissao;
        versaoMotor: string;
        versaoConteudo: string;
      }
    | {
        tipo: 'acao_tentada';
        acao: AcaoBancada['tipo'];
        pecaId?: string;
        ponto?: string;
        permitido: boolean;
      }
    | {
        tipo: 'regra_violada';
        regra: string;
        subcodigo?: SubcodigoRegra;
        tipoErro: TipoErroRegra;
        pecaId?: string;
        ponto?: string;
      }
    | {
        tipo: 'passo_concluido';
        passoId: string;
      }
    | {
        tipo: 'dica_usada';
        passoId: string;
      }
    | {
        tipo: 'post_exibido';
      }
    | {
        tipo: 'questao_respondida';
        questaoId: string;
        escolhida: number;
        correta: boolean;
        tentativa: number;
        duracaoMs: number;
      }
    | {
        tipo: 'sessao_concluida';
        notaTotal: number;
        aprovado: boolean;
      }
  );

export interface EventoSessaoRegistro {
  seq: number;
  instanteMs: number;
  tipo: EventoSessao['tipo'];
  regra?: string;
  detalhe: Record<string, unknown>;
}

export interface DerivarEventosInput {
  sessaoId: string;
  seqInicial: number;
  instanteMs: number;
  passoAtualId?: string;
  acao: AcaoBancada;
  estadoAntes: EstadoBancada;
  resultado: ResultadoRegra;
  estadoDepois: EstadoBancada;
}

export interface DerivarEventosOutput {
  eventos: EventoSessao[];
  proximoSeq: number;
}

function extrairAlvoAcao(acao: AcaoBancada): { pecaId?: string; ponto?: string } {
  switch (acao.tipo) {
    case 'encaixar':
    case 'conectar_cabo':
    case 'inspecionar':
      return { pecaId: acao.pecaId, ponto: acao.ponto };
    case 'retirar':
      return { ponto: acao.ponto };
    case 'jump_power':
      return {
        ...(acao.ferramentaId ? { pecaId: acao.ferramentaId } : {}),
        ...(acao.ponto ? { ponto: acao.ponto } : {}),
      };
    default:
      return {};
  }
}

export function derivarEventos(input: DerivarEventosInput): DerivarEventosOutput {
  const eventos: EventoSessao[] = [];
  let seq = input.seqInicial;
  const instanteMs = Math.max(0, Math.round(input.instanteMs));
  const base = (): EventoBase => ({
    sessaoId: input.sessaoId,
    seq: seq++,
    instanteMs,
    ...(input.passoAtualId ? { passoAtualId: input.passoAtualId } : {}),
  });

  const alvo = extrairAlvoAcao(input.acao);

  if (input.acao.tipo === 'usar_dica') {
    const passoId = input.acao.passoId ?? input.passoAtualId ?? 'geral';
    eventos.push({
      ...base(),
      tipo: 'dica_usada',
      passoId,
    });
    return { eventos, proximoSeq: seq };
  }

  eventos.push({
    ...base(),
    tipo: 'acao_tentada',
    acao: input.acao.tipo,
    ...(alvo.pecaId ? { pecaId: alvo.pecaId } : {}),
    ...(alvo.ponto ? { ponto: alvo.ponto } : {}),
    permitido: input.resultado.permitido,
  });

  if (!input.resultado.permitido) {
    eventos.push({
      ...base(),
      tipo: 'regra_violada',
      regra: input.resultado.regraId ?? 'MONTAGEM',
      ...(input.resultado.subcodigo ? { subcodigo: input.resultado.subcodigo } : {}),
      tipoErro: input.resultado.tipoErro ?? 'montagem',
      ...(alvo.pecaId ? { pecaId: alvo.pecaId } : {}),
      ...(alvo.ponto ? { ponto: alvo.ponto } : {}),
    });
    return { eventos, proximoSeq: seq };
  }

  const concluidosAntes = new Set(input.estadoAntes.passosConcluidos);
  for (const passoId of input.estadoDepois.passosConcluidos) {
    if (!concluidosAntes.has(passoId)) {
      eventos.push({
        ...base(),
        tipo: 'passo_concluido',
        passoId,
      });
    }
  }

  if (!input.estadoAntes.postExibido && input.estadoDepois.postExibido) {
    eventos.push({
      ...base(),
      tipo: 'post_exibido',
    });
  }

  return { eventos, proximoSeq: seq };
}

export function criarEventoSessaoIniciada(input: {
  sessaoId: string;
  seq: number;
  instanteMs?: number;
  missaoId: string;
  modo: ModoMissao;
  versaoMotor: string;
  versaoConteudo: string;
}): EventoSessao {
  return {
    sessaoId: input.sessaoId,
    seq: input.seq,
    instanteMs: Math.max(0, Math.round(input.instanteMs ?? 0)),
    tipo: 'sessao_iniciada',
    missaoId: input.missaoId,
    modo: input.modo,
    versaoMotor: input.versaoMotor,
    versaoConteudo: input.versaoConteudo,
  };
}

export function criarEventoQuestaoRespondida(input: {
  sessaoId: string;
  seq: number;
  instanteMs: number;
  passoAtualId?: string;
  questaoId: string;
  escolhida: number;
  correta: boolean;
  tentativa: number;
  duracaoMs: number;
}): EventoSessao {
  return {
    sessaoId: input.sessaoId,
    seq: input.seq,
    instanteMs: Math.max(0, Math.round(input.instanteMs)),
    ...(input.passoAtualId ? { passoAtualId: input.passoAtualId } : {}),
    tipo: 'questao_respondida',
    questaoId: input.questaoId,
    escolhida: input.escolhida,
    correta: input.correta,
    tentativa: input.tentativa,
    duracaoMs: Math.max(0, Math.round(input.duracaoMs)),
  };
}

export function criarEventoSessaoConcluida(input: {
  sessaoId: string;
  seq: number;
  instanteMs: number;
  notaTotal: number;
  aprovado: boolean;
}): EventoSessao {
  return {
    sessaoId: input.sessaoId,
    seq: input.seq,
    instanteMs: Math.max(0, Math.round(input.instanteMs)),
    tipo: 'sessao_concluida',
    notaTotal: input.notaTotal,
    aprovado: input.aprovado,
  };
}

export function serializarEventoParaApi(evento: EventoSessao): EventoSessaoRegistro {
  const { sessaoId: _sessaoId, seq, instanteMs, tipo, ...resto } = evento;
  const regra = evento.tipo === 'regra_violada' ? evento.regra : undefined;
  const detalhe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(resto)) {
    if (k !== 'regra' && v !== undefined) {
      detalhe[k] = v;
    }
  }
  return {
    seq,
    instanteMs,
    tipo,
    ...(regra ? { regra } : {}),
    detalhe,
  };
}
