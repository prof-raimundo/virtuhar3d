import type {
  AcaoBancada,
  CodigoPostHexInfo,
  DefeitoSorteavelId,
  DetalhamentoEnergiaItem,
  DicaDiagnosticoGuiado,
  EstadoBancada,
  LedDebugEstado,
  MissaoDefinicao,
  ModoMissao,
  OrientacaoEncaixe,
  PecaCabo,
  PecaCatalogo,
  PecaFonte,
  PecaGabinete,
  PecaGpu,
  PecaPlacaMae,
  RelatorioPontuacao,
  RegrasParametros,
  ResultadoMemTest,
  ResultadoRegra,
  ResultadoSmart,
  ResultadoTesteEstresse,
  ResumoOrcamentoBancada,
} from './types.js';

export interface InfoTomadaEletrica {
  ponto: string;
  padrao: 'NBR14136' | 'NEMA';
  tensaoV: 115 | 230;
  rotulo: string;
}

export const TOMADAS_ELETRICAS: Record<string, InfoTomadaEletrica> = {
  ponto_tomada_nbr_115: {
    ponto: 'ponto_tomada_nbr_115',
    padrao: 'NBR14136',
    tensaoV: 115,
    rotulo: 'Tomada NBR 14136 (115V)',
  },
  ponto_tomada_nbr_230: {
    ponto: 'ponto_tomada_nbr_230',
    padrao: 'NBR14136',
    tensaoV: 230,
    rotulo: 'Tomada NBR 14136 (230V)',
  },
  ponto_tomada_nema_115: {
    ponto: 'ponto_tomada_nema_115',
    padrao: 'NEMA',
    tensaoV: 115,
    rotulo: 'Tomada NEMA 5-15 (115V)',
  },
  ponto_tomada_nema_230: {
    ponto: 'ponto_tomada_nema_230',
    padrao: 'NEMA',
    tensaoV: 230,
    rotulo: 'Tomada NEMA 5-15 (230V)',
  },
};

export function obterInfoTomada(ponto: string): InfoTomadaEletrica | null {
  if (ponto === 'ponto_tomada') {
    return TOMADAS_ELETRICAS['ponto_tomada_nbr_115'] ?? null;
  }
  return TOMADAS_ELETRICAS[ponto] ?? null;
}

function resolverPontoTomadaDestino(cabo: PecaCabo, ponto: string): string {
  if (ponto === 'ponto_energia_ac') {
    return cabo.atributos.padraoTomada === 'NEMA'
      ? 'ponto_tomada_nema_115'
      : 'ponto_tomada_nbr_115';
  }
  if (ponto === 'ponto_tomada') {
    return 'ponto_tomada_nbr_115';
  }
  return ponto;
}

export function criarEstadoInicial(
  missao: MissaoDefinicao,
  modo: ModoMissao = 'guiado',
): EstadoBancada {
  const instaladas: Record<string, string> = {};
  let tomadaInicial: string | null = null;
  for (const item of missao.estadoInicial.pecasInstaladas) {
    const pontoNormalizado = item.ponto === 'ponto_tomada' ? 'ponto_tomada_nbr_115' : item.ponto;
    instaladas[pontoNormalizado] = item.pecaId;
    if (pontoNormalizado.startsWith('ponto_tomada')) {
      tomadaInicial = pontoNormalizado;
    }
  }

  return {
    esdColocada: missao.estadoInicial.esdColocada,
    esdRetiradaDurantePratica: false,
    fonteLigada: missao.estadoInicial.fonteLigada,
    tensaoSeletorFonte: missao.estadoInicial.tensaoSeletorFonte ?? 115,
    tomadaConectadaPonto: tomadaInicial,
    fonteDanificadaSobretensao: false,
    pastaTermicaAplicada: Boolean(missao.estadoInicial.pastaTermicaAplicada),
    espacadoresInstalados: Boolean(missao.estadoInicial.espacadoresInstalados),
    instaladas,
    passosConcluidos: [],
    violacoesEsd: 0,
    errosOrdem: 0,
    pecasRecusadasCompatibilidade: [],
    dicasUsadas: 0,
    modo,
    postExibido: false,
    ordemBootAtual: [],
    backupRealizado: false,
    discoParticionado: false,
    soInstalado: null,
    softwaresInstalados: [],
    softwaresRemovidos: [],
    biosAvancada: {
      modoSata: 'IDE',
      virtualizacaoVtx: false,
      perfilXmp: false,
      secureBoot: false,
    },
    driversInstalados: [],
    segurancaSistema: {
      perfilUsuarioAluno: 'administrador',
      firewallAtivo: false,
      atualizacoesAutomaticas: false,
    },
    testeEstresseAprovado: false,
    biosAtualizada: false,
    bootUefiReparado: false,
    processosEncerrados: [],
    cmosCorrompido: Boolean(missao.estadoInicial.cmosCorrompido),
    cmosResetado: false,
    tensaoCmosV: missao.estadoInicial.tensaoCmosV ?? 3.0,
    bateriaCmosMedida: false,
    memtestAprovado: false,
    smartAprovado: false,
    laudoEmitido: false,
    defeitoSorteado: null,
  };
}

function encontrarPecaInstaladaPorTipo<T extends PecaCatalogo['tipo']>(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
  tipo: T,
): Array<{ ponto: string; peca: Extract<PecaCatalogo, { tipo: T }> }> {
  const encontradas: Array<{ ponto: string; peca: Extract<PecaCatalogo, { tipo: T }> }> = [];
  for (const [ponto, pecaId] of Object.entries(estado.instaladas)) {
    const peca = catalogo[pecaId];
    if (peca && peca.tipo === tipo) {
      encontradas.push({ ponto, peca: peca as Extract<PecaCatalogo, { tipo: T }> });
    }
  }
  return encontradas;
}

function obterPlacaMaeInstalada(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): PecaPlacaMae | undefined {
  return encontrarPecaInstaladaPorTipo(estado, catalogo, 'placa_mae')[0]?.peca;
}

function obterGabineteInstalado(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): PecaGabinete | undefined {
  return encontrarPecaInstaladaPorTipo(estado, catalogo, 'gabinete')[0]?.peca;
}

function obterFonteInstalada(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): PecaFonte | undefined {
  return encontrarPecaInstaladaPorTipo(estado, catalogo, 'fonte')[0]?.peca;
}

function registrarErroCompatibilidade(estado: EstadoBancada, chaveErro: string): EstadoBancada {
  if (estado.pecasRecusadasCompatibilidade.includes(chaveErro)) {
    return estado;
  }
  return {
    ...estado,
    pecasRecusadasCompatibilidade: [...estado.pecasRecusadasCompatibilidade, chaveErro],
  };
}

function registrarErroOrdem(estado: EstadoBancada): EstadoBancada {
  return {
    ...estado,
    errosOrdem: estado.errosOrdem + 1,
  };
}

function registrarViolacaoEsd(estado: EstadoBancada): EstadoBancada {
  return {
    ...estado,
    violacoesEsd: estado.violacoesEsd + 1,
  };
}

function verificarEsdParaPeca(
  peca: PecaCatalogo,
  estado: EstadoBancada,
  regras: RegrasParametros,
): ResultadoRegra | null {
  const sensivel =
    peca.sensivelESD || (regras.esd.tiposSensiveis as ReadonlyArray<string>).includes(peca.tipo);

  if (!sensivel || estado.esdColocada) {
    return null;
  }

  if (estado.esdRetiradaDurantePratica) {
    return {
      permitido: false,
      regraId: 'RN-12',
      subcodigo: 'pulseira_esd_retirada',
      tipoErro: 'esd',
      mensagem:
        'Violação ESD: você retirou a pulseira antiestática antes de manusear um componente sensível.',
      comoCorrigir: 'Conecte novamente a pulseira antiestática ao ponto de aterramento da bancada.',
    };
  }

  return {
    permitido: false,
    regraId: 'RN-11',
    subcodigo: 'sem_pulseira_esd',
    tipoErro: 'esd',
    mensagem:
      'Protocolo ESD obrigatório: coloque a pulseira antiestática antes de tocar em CPU, memória, placa-mãe, armazenamento ou GPU.',
    comoCorrigir:
      'Selecione a pulseira antiestática e conecte-a ao ponto de aterramento da bancada.',
  };
}

function validarCaboNoPonto(cabo: PecaCabo, ponto: string): ResultadoRegra {
  const mapaCategoriaParaPontos: Record<PecaCabo['atributos']['categoria'], string[]> = {
    energia_atx24: ['ponto_24pinos'],
    energia_eps: ['ponto_eps'],
    energia_pcie: ['ponto_pcie_energia'],
    energia_ac: [
      'ponto_energia_ac',
      'ponto_tomada',
      'ponto_tomada_nbr_115',
      'ponto_tomada_nbr_230',
      'ponto_tomada_nema_115',
      'ponto_tomada_nema_230',
    ],
    video: ['ponto_hdmi_placa', 'ponto_hdmi_monitor'],
    sata: ['ponto_sata1', 'ponto_sata2', 'ponto_sata'],
    esd: ['ponto_aterramento'],
    painel_frontal: ['ponto_f_panel_power'],
  };

  const pontosValidos = mapaCategoriaParaPontos[cabo.atributos.categoria] ?? [];
  if (!pontosValidos.includes(ponto)) {
    return {
      permitido: false,
      regraId: 'RN-09',
      subcodigo: 'conector_incompativel',
      tipoErro: 'compatibilidade',
      mensagem: `O cabo "${cabo.nome}" não corresponde ao conector "${ponto}".`,
      comoCorrigir: 'Conecte o cabo no encaixe específico de mesma pinagem e orientação.',
    };
  }

  if (cabo.atributos.categoria === 'energia_ac' && ponto !== 'ponto_energia_ac') {
    const infoTomada = obterInfoTomada(ponto);
    if (
      cabo.atributos.padraoTomada &&
      infoTomada &&
      cabo.atributos.padraoTomada !== infoTomada.padrao
    ) {
      return {
        permitido: false,
        regraId: 'RN-09',
        subcodigo: 'padrao_tomada_incompativel',
        tipoErro: 'compatibilidade',
        mensagem: `Padrão de tomada incompatível: o cabo "${cabo.nome}" (${cabo.atributos.padraoTomada}) não encaixa fisicamente na ${infoTomada.rotulo}.`,
        comoCorrigir: `Conecte o cabo em uma tomada padrão ${cabo.atributos.padraoTomada} ou escolha o cabo de força padrão ${infoTomada.padrao}.`,
      };
    }

    if (infoTomada) {
      return {
        permitido: true,
        mensagem: `Cabo "${cabo.nome}" conectado na ${infoTomada.rotulo}. Confira a tensão da fonte antes de ligar!`,
      };
    }
  }

  return {
    permitido: true,
    mensagem: `Cabo "${cabo.nome}" conectado corretamente.`,
  };
}

function validarTensaoFonteETomada(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): ResultadoRegra | null {
  const fonte = obterFonteInstalada(estado, catalogo);
  if (!fonte) {
    return null;
  }

  const tomadaPonto =
    estado.tomadaConectadaPonto ??
    Object.keys(estado.instaladas).find((chave) => chave.startsWith('ponto_tomada')) ??
    null;

  if (!tomadaPonto) {
    return null;
  }

  const infoTomada = obterInfoTomada(tomadaPonto);
  if (!infoTomada) {
    return null;
  }

  // Fontes com PFC Ativo Full-Range (100-240V) operam com segurança em 115V e 230V
  if (fonte.atributos.tipoTensao !== 'manual') {
    return null;
  }

  const seletorV = estado.tensaoSeletorFonte ?? fonte.atributos.tensaoPadraoV ?? 115;

  if (seletorV === 115 && infoTomada.tensaoV === 230) {
    return {
      permitido: false,
      regraId: 'RN-10',
      subcodigo: 'sobretensao_fonte',
      tipoErro: 'energia',
      mensagem: `SOBRETENSÃO! A fonte "${fonte.nome}" está com a chave seletora em 115V, mas foi conectada à ${infoTomada.rotulo} (230V). O circuito de entrada entrou em curto/fusível aberto — energização bloqueada!`,
      comoCorrigir:
        'Ajuste a chave seletora traseira da fonte para 230V, troque para uma tomada 115V ou utilize a fonte automática Full-Range (100–240V).',
    };
  }

  if (seletorV === 230 && infoTomada.tensaoV === 115) {
    return {
      permitido: false,
      regraId: 'RN-10',
      subcodigo: 'subtensao_fonte',
      tipoErro: 'energia',
      mensagem: `SUBTENSÃO! A fonte "${fonte.nome}" está com a chave seletora em 230V, mas foi conectada à ${infoTomada.rotulo} (115V). A tensão da tomada é insuficiente para a fonte inicializar.`,
      comoCorrigir:
        'Ajuste a chave seletora traseira da fonte para 115V ou conecte o cabo de força a uma tomada 230V compatível.',
    };
  }

  return null;
}

export function validarCompatibilidadePeca(
  peca: PecaCatalogo,
  ponto: string,
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
  orientacao: OrientacaoEncaixe = 0,
): ResultadoRegra {
  if (peca.tipo === 'cabo') {
    return validarCaboNoPonto(peca, ponto);
  }

  // Verificar se o ponto já está ocupado (exceto quando cooler é instalado sobre CPU no ponto_soquete)
  const pecaAtualNoPonto = estado.instaladas[ponto];
  if (pecaAtualNoPonto && !(peca.tipo === 'cooler' && ponto === 'ponto_soquete')) {
    const atual = catalogo[pecaAtualNoPonto];
    // Permite substituir fonte se o aluno estiver trocando a fonte da bancada
    if (!(peca.tipo === 'fonte' && atual?.tipo === 'fonte')) {
      const regraOcupado = peca.tipo === 'ram' ? 'RN-02' : peca.tipo === 'gpu' ? 'RN-08' : 'RN-09';
      return {
        permitido: false,
        regraId: regraOcupado,
        subcodigo: 'ponto_ocupado',
        tipoErro: 'compatibilidade',
        mensagem: `O ponto "${ponto}" já está ocupado por "${atual?.nome ?? pecaAtualNoPonto}".`,
        comoCorrigir: 'Retire a peça instalada ou escolha um slot livre compatível.',
      };
    }
  }

  const ehFanGabinete = peca.tipo === 'cooler' && peca.atributos.conector === 'SYS_FAN';
  const pontoValidoParaPeca =
    peca.tipo === 'placa_mae'
      ? ponto === 'ponto_placa_mae'
      : peca.tipo === 'fonte'
        ? ponto === 'ponto_fonte'
        : peca.tipo === 'gpu'
          ? ponto.startsWith('ponto_pcie') && ponto !== 'ponto_pcie_energia'
          : peca.tipo === 'cooler'
            ? ehFanGabinete
              ? ponto === 'ponto_fan_traseiro'
              : true
            : peca.pontosDeEncaixe.includes(ponto);
  if (!pontoValidoParaPeca) {
    return {
      permitido: false,
      regraId: 'RN-09',
      subcodigo: 'ponto_invalido',
      tipoErro: 'compatibilidade',
      mensagem: `A peça "${peca.nome}" não pode ser encaixada em "${ponto}".`,
      comoCorrigir:
        peca.tipo === 'placa_mae'
          ? 'Posicione a placa-mãe no encaixe principal da bandeja (ponto_placa_mae).'
          : 'Posicione a peça no encaixe correspondente ao seu formato.',
    };
  }

  const placaMae = obterPlacaMaeInstalada(estado, catalogo);
  const gabinete = obterGabineteInstalado(estado, catalogo);

  switch (peca.tipo) {
    case 'cpu': {
      if (placaMae && peca.atributos.soquete !== placaMae.atributos.soquete) {
        return {
          permitido: false,
          regraId: 'RN-01',
          subcodigo: 'soquete_incompativel',
          tipoErro: 'compatibilidade',
          mensagem: `CPU incompatível: o processador usa soquete ${peca.atributos.soquete}, mas a placa-mãe exige ${placaMae.atributos.soquete}.`,
          comoCorrigir: `Escolha um processador com soquete ${placaMae.atributos.soquete}.`,
        };
      }
      if (orientacao !== 0) {
        return {
          permitido: false,
          regraId: 'RN-09',
          subcodigo: 'orientacao_incorreta',
          tipoErro: 'compatibilidade',
          mensagem: `Orientação incorreta (${orientacao}°): o triângulo dourado da CPU não está alinhado à marcação do soquete.`,
          comoCorrigir:
            'Gire o processador (tecla R) até alinhar o triângulo dourado (0°) ao canto indicado no soquete.',
        };
      }
      return { permitido: true, mensagem: `CPU "${peca.nome}" encaixada no soquete.` };
    }

    case 'ram': {
      if (placaMae) {
        if (peca.atributos.tipo !== placaMae.atributos.tipoRam) {
          return {
            permitido: false,
            regraId: 'RN-02',
            subcodigo: 'tipo_incompativel',
            tipoErro: 'compatibilidade',
            mensagem: `Memória incompatível: o módulo é ${peca.atributos.tipo}, mas a placa-mãe suporta apenas ${placaMae.atributos.tipoRam}.`,
            comoCorrigir: `Selecione um módulo de memória do padrão ${placaMae.atributos.tipoRam}.`,
          };
        }
        const ramsInstaladas = encontrarPecaInstaladaPorTipo(estado, catalogo, 'ram');
        if (ramsInstaladas.length >= placaMae.atributos.slotsRam) {
          return {
            permitido: false,
            regraId: 'RN-02',
            subcodigo: 'slots_esgotados',
            tipoErro: 'compatibilidade',
            mensagem: 'Todos os slots de memória RAM da placa-mãe já estão ocupados.',
            comoCorrigir: 'Retire um módulo existente antes de instalar outro.',
          };
        }
      }
      if (orientacao !== 0) {
        return {
          permitido: false,
          regraId: 'RN-09',
          subcodigo: 'orientacao_incorreta',
          tipoErro: 'compatibilidade',
          mensagem: `Orientação incorreta (${orientacao}°): o chanfro do módulo ${peca.atributos.tipo} não coincide com a trava do slot.`,
          comoCorrigir:
            'Gire o módulo de memória (tecla R) até alinhar o chanfro físico (0°) ao slot.',
        };
      }
      return { permitido: true, mensagem: `Memória "${peca.nome}" instalada em ${ponto}.` };
    }

    case 'placa_mae': {
      if (gabinete && !gabinete.atributos.formatosAceitos.includes(peca.atributos.formato)) {
        return {
          permitido: false,
          regraId: 'RN-03',
          subcodigo: 'formato_incompativel',
          tipoErro: 'compatibilidade',
          mensagem: `Formato incompatível: a placa-mãe é ${peca.atributos.formato}, e o gabinete aceita apenas ${gabinete.atributos.formatosAceitos.join(', ')}.`,
          comoCorrigir: 'Selecione uma placa-mãe menor ou um gabinete compatível com o formato.',
        };
      }
      return { permitido: true, mensagem: `Placa-mãe "${peca.nome}" posicionada.` };
    }

    case 'cooler': {
      if (peca.atributos.conector === 'SYS_FAN') {
        if (!gabinete) {
          return {
            permitido: false,
            regraId: 'RN-03',
            subcodigo: 'ponto_invalido',
            tipoErro: 'compatibilidade',
            mensagem: 'A ventoinha de gabinete 120 mm requer um gabinete instalado.',
            comoCorrigir:
              'Instale a ventoinha na parede traseira do gabinete (ponto_fan_traseiro).',
          };
        }
        if (orientacao !== 0) {
          return {
            permitido: false,
            regraId: 'RN-AIR-01',
            subcodigo: 'fluxo_ar_invertido',
            tipoErro: 'compatibilidade',
            mensagem: `Fluxo de ar invertido (${orientacao}°): a ventoinha traseira deve operar em exaustão (0°), expulsando o ar quente para fora do gabinete.`,
            comoCorrigir:
              'Gire a ventoinha 120 mm (tecla R ou botão Girar) até 0° (Exaustão) antes de fixar em ponto_fan_traseiro.',
          };
        }
        return {
          permitido: true,
          mensagem: `Ventoinha "${peca.nome}" fixada em exaustão (0°) e conectada ao SYS_FAN.`,
        };
      }
      const cpu = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cpu')[0]?.peca;
      const soqueteAlvo = cpu?.atributos.soquete ?? placaMae?.atributos.soquete;
      if (soqueteAlvo && !peca.atributos.soquetesCompativeis.includes(soqueteAlvo)) {
        return {
          permitido: false,
          regraId: 'RN-04',
          subcodigo: 'soquete_incompativel',
          tipoErro: 'compatibilidade',
          mensagem: `Cooler incompatível com o soquete ${soqueteAlvo}. Suportados: ${peca.atributos.soquetesCompativeis.join(', ')}.`,
          comoCorrigir: `Utilize um cooler compatível com o soquete ${soqueteAlvo}.`,
        };
      }
      if (gabinete && peca.atributos.alturaMm > gabinete.atributos.alturaMaxCoolerMm) {
        return {
          permitido: false,
          regraId: 'RN-04',
          subcodigo: 'altura_excedida',
          tipoErro: 'compatibilidade',
          mensagem: `O cooler possui ${peca.atributos.alturaMm} mm de altura, ultrapassando o limite de ${gabinete.atributos.alturaMaxCoolerMm} mm do gabinete.`,
          comoCorrigir: 'Escolha um cooler mais baixo para caber na tampa lateral do gabinete.',
        };
      }
      return {
        permitido: true,
        mensagem: `Cooler "${peca.nome}" fixado e conectado ao CPU_FAN.`,
      };
    }

    case 'armazenamento': {
      if (peca.atributos.interface === 'USB') {
        return {
          permitido: true,
          mensagem: `Unidade USB "${peca.nome}" conectada à porta traseira da placa-mãe.`,
        };
      }
      if (
        placaMae &&
        !placaMae.atributos.interfacesArmazenamento.includes(peca.atributos.interface)
      ) {
        return {
          permitido: false,
          regraId: 'RN-07',
          subcodigo: 'interface_incompativel',
          tipoErro: 'compatibilidade',
          mensagem: `Interface incompatível: o armazenamento exige ${peca.atributos.interface}, ausente nesta placa-mãe.`,
          comoCorrigir: `Use uma unidade com interface ${placaMae.atributos.interfacesArmazenamento.join(' ou ')}.`,
        };
      }
      return { permitido: true, mensagem: `Armazenamento "${peca.nome}" instalado.` };
    }

    case 'gpu': {
      if (placaMae) {
        const gpusInstaladas = encontrarPecaInstaladaPorTipo(estado, catalogo, 'gpu');
        if (gpusInstaladas.length >= placaMae.atributos.slotsPcie) {
          return {
            permitido: false,
            regraId: 'RN-08',
            subcodigo: 'slots_pcie_esgotados',
            tipoErro: 'compatibilidade',
            mensagem: 'Não há slot PCIe x16 livre disponível na placa-mãe.',
            comoCorrigir: 'Remova a placa de vídeo instalada ou use uma placa-mãe com mais slots.',
          };
        }
      }
      if (
        gabinete?.atributos.comprimentoMaxGpuMm !== undefined &&
        peca.atributos.comprimentoMm !== undefined &&
        peca.atributos.comprimentoMm > gabinete.atributos.comprimentoMaxGpuMm
      ) {
        return {
          permitido: false,
          regraId: 'RN-04',
          subcodigo: 'comprimento_gpu_excedido',
          tipoErro: 'compatibilidade',
          mensagem: `A placa de vídeo mede ${peca.atributos.comprimentoMm} mm e excede a folga máxima de ${gabinete.atributos.comprimentoMaxGpuMm} mm do gabinete.`,
          comoCorrigir:
            'Escolha uma placa de vídeo mais curta ou utilize um gabinete com maior comprimento interno.',
        };
      }
      return { permitido: true, mensagem: `Placa de vídeo "${peca.nome}" encaixada no slot PCIe.` };
    }

    default:
      return { permitido: true, mensagem: `Peça "${peca.nome}" encaixada em ${ponto}.` };
  }
}

export function validarEnergiaEPost(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
  regras: RegrasParametros,
): ResultadoRegra {
  const placaMae = obterPlacaMaeInstalada(estado, catalogo);
  const cpu = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cpu')[0]?.peca;
  const cooler = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cooler').find(
    (c) => c.peca.atributos.conector !== 'SYS_FAN',
  )?.peca;
  const rams = encontrarPecaInstaladaPorTipo(estado, catalogo, 'ram');
  const gpus = encontrarPecaInstaladaPorTipo(estado, catalogo, 'gpu');
  const fonte = obterFonteInstalada(estado, catalogo);
  const cabos = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cabo');

  if (!fonte) {
    return {
      permitido: false,
      regraId: 'RN-10',
      subcodigo: 'fonte_ausente',
      tipoErro: 'energia',
      mensagem: 'Nenhuma fonte de alimentação conectada à bancada.',
      comoCorrigir: 'Posicione a fonte ATX e conecte os cabos 24 pinos e EPS.',
    };
  }

  if (!estado.fonteLigada) {
    return {
      permitido: false,
      regraId: 'RN-10',
      subcodigo: 'chave_desligada',
      tipoErro: 'ordem',
      mensagem: 'A chave traseira da fonte de alimentação está desligada (0).',
      comoCorrigir:
        'Ligue a chave da fonte para a posição (I) antes de fazer o jump nos pinos de Power.',
    };
  }

  const erroTensao = validarTensaoFonteETomada(estado, catalogo);
  if (erroTensao) {
    return erroTensao;
  }

  const tem24P = cabos.some((c) => c.peca.atributos.categoria === 'energia_atx24');
  const temEps = cabos.some((c) => c.peca.atributos.categoria === 'energia_eps');
  const temVideoCabo = cabos.some((c) => c.peca.atributos.categoria === 'video');
  const catalogoTemCaboAc = Object.values(catalogo).some(
    (p) => p.tipo === 'cabo' && p.atributos.categoria === 'energia_ac',
  );
  const temCaboAc = cabos.some((c) => c.peca.atributos.categoria === 'energia_ac');

  if (catalogoTemCaboAc && !temCaboAc) {
    return {
      permitido: false,
      regraId: 'RN-06',
      subcodigo: 'cabos_obrigatorios_ausentes',
      tipoErro: 'energia',
      mensagem: 'Cabo de força AC desconectado entre a fonte de alimentação e a tomada da bancada.',
      comoCorrigir:
        'Desligue a chave da fonte (0) e conecte o cabo de força AC na entrada traseira da fonte e na tomada da bancada.',
    };
  }

  if (!tem24P || !temEps) {
    return {
      permitido: false,
      regraId: 'RN-06',
      subcodigo: 'cabos_obrigatorios_ausentes',
      tipoErro: 'energia',
      mensagem: 'Cabos de energia obrigatórios desconectados (ATX 24 pinos e/ou EPS da CPU).',
      comoCorrigir:
        'Desligue a fonte e conecte tanto o cabo ATX 24 pinos quanto o cabo EPS 8 pinos.',
    };
  }

  // RN-05: Margem de segurança de +20% sobre a soma dos consumos
  let consumoTotalW = 0;
  for (const pecaId of Object.values(estado.instaladas)) {
    const peca = catalogo[pecaId];
    if (peca) {
      consumoTotalW += peca.consumoW;
    }
  }
  const fatorMargem = 1 + regras.fonte.margemSegurancaPercentual / 100;
  const potenciaMinimaRecomendadaW = Math.ceil(consumoTotalW * fatorMargem);

  if (fonte.atributos.potenciaW < potenciaMinimaRecomendadaW) {
    return {
      permitido: false,
      regraId: 'RN-05',
      subcodigo: 'potencia_insuficiente',
      tipoErro: 'energia',
      mensagem: `Potência insuficiente: consumo estimado de ${consumoTotalW} W exige fonte de pelo menos ${potenciaMinimaRecomendadaW} W (margem de +${regras.fonte.margemSegurancaPercentual}%), mas a fonte fornece ${fonte.atributos.potenciaW} W.`,
      comoCorrigir: `Instale uma fonte com pelo menos ${potenciaMinimaRecomendadaW} W reais.`,
    };
  }

  // RN-06: Conectores físicos disponíveis na fonte
  if (placaMae) {
    for (const conectorExigido of placaMae.atributos.conectoresEnergia) {
      if (!fonte.atributos.conectores.includes(conectorExigido)) {
        return {
          permitido: false,
          regraId: 'RN-06',
          subcodigo: 'conector_ausente',
          tipoErro: 'energia',
          mensagem: `A fonte "${fonte.nome}" não possui o conector ${conectorExigido} exigido pela placa-mãe.`,
          comoCorrigir: `Substitua por uma fonte equipada com conector ${conectorExigido}.`,
        };
      }
    }
  }

  for (const { peca: gpu } of gpus) {
    const gpuTipada = gpu as PecaGpu;
    if (gpuTipada.atributos.exigeEnergiaPcie) {
      const conectorPcie = gpuTipada.atributos.conectorEnergiaPcie ?? 'PCIE_6P';
      if (!fonte.atributos.conectores.includes(conectorPcie)) {
        return {
          permitido: false,
          regraId: 'RN-08',
          subcodigo: 'energia_pcie_ausente',
          tipoErro: 'energia',
          mensagem: `A placa de vídeo "${gpuTipada.nome}" exige conector auxiliar ${conectorPcie} ausente na fonte.`,
          comoCorrigir: `Escolha uma fonte que forneça conector ${conectorPcie}.`,
        };
      }
      const temCaboPcie = cabos.some((c) => c.peca.atributos.categoria === 'energia_pcie');
      if (!temCaboPcie) {
        return {
          permitido: false,
          regraId: 'RN-08',
          subcodigo: 'energia_pcie_ausente',
          tipoErro: 'energia',
          mensagem: `A placa de vídeo "${gpuTipada.nome}" exige alimentação auxiliar ${conectorPcie} conectada antes de ligar.`,
          comoCorrigir: `Desligue a fonte e conecte o cabo ${conectorPcie} no conector auxiliar da placa de vídeo.`,
        };
      }
    }
  }

  // RN-10: Conjunto mínimo para exibir POST
  if (!placaMae || !cpu || rams.length === 0) {
    return {
      permitido: false,
      regraId: 'RN-10',
      subcodigo: 'conjunto_minimo',
      tipoErro: 'montagem',
      mensagem:
        'Monitor sem imagem: faltam componentes essenciais para o POST (placa-mãe, CPU ou memória RAM).',
      comoCorrigir:
        'Verifique se CPU e ao menos um pente de memória estão encaixados corretamente.',
    };
  }

  if (!cooler) {
    return {
      permitido: false,
      regraId: 'ORDEM',
      subcodigo: 'cooler_ausente',
      tipoErro: 'ordem',
      mensagem: 'Operação bloqueada por segurança térmica: o cooler sobre a CPU não foi instalado.',
      comoCorrigir: 'Aplique a pasta térmica e instale o cooler antes de energizar o equipamento.',
    };
  }

  const temSaidaVideo = placaMae.atributos.saidaVideo || gpus.length > 0;
  if (!temSaidaVideo || !temVideoCabo) {
    return {
      permitido: false,
      regraId: 'RN-10',
      subcodigo: 'sem_video',
      tipoErro: 'montagem',
      mensagem: 'Equipamento ligou, mas o monitor permaneceu sem sinal de vídeo.',
      comoCorrigir: 'Conecte o cabo HDMI da saída de vídeo até o monitor virtual de bancada.',
    };
  }

  if (estado.cmosCorrompido && !estado.cmosResetado) {
    return {
      permitido: false,
      regraId: 'RN-REP-01',
      subcodigo: 'cmos_corrompido',
      tipoErro: 'energia',
      mensagem:
        'POST interrompido (Código Hex D0): parâmetros da memória CMOS corrompidos impedem a inicialização do firmware.',
      comoCorrigir:
        'Desligue a fonte (0), vista a pulseira ESD e execute o Clear CMOS (jumper CLR_CMOS) antes de religar.',
    };
  }

  if ((estado.tensaoCmosV ?? 3.0) < 2.5) {
    return {
      permitido: false,
      regraId: 'RN-REP-01',
      subcodigo: 'bateria_cmos_fraca',
      tipoErro: 'energia',
      mensagem: `POST interrompido (Código Hex D0 — CMOS Checksum Error): bateria CR2032 descarregada (${(estado.tensaoCmosV ?? 1.8).toFixed(1)} V < 2,5 V).`,
      comoCorrigir:
        'Comprove a tensão com o Multímetro Digital, desligue a fonte (0) e instale uma Bateria CR2032 3,0 V nova em ponto_bateria_cmos.',
    };
  }

  return {
    permitido: true,
    postExibido: true,
    mensagem:
      'POST concluído com sucesso! BIOS inicializada e hardware detectado no monitor virtual.',
  };
}

function passoCorrespondeAcao(
  passo: MissaoDefinicao['passos'][number],
  tipoAcao: string,
  pecaId?: string,
  ponto?: string,
): boolean {
  if (passo.acaoEsperada.tipo !== tipoAcao) {
    return false;
  }
  // Cabos de força AC (NBR ou NEMA) conectados em qualquer tomada válida (115V ou 230V) concluem o passo de força AC
  if (
    tipoAcao === 'conectar_cabo' &&
    ponto?.startsWith('ponto_tomada') &&
    passo.acaoEsperada.em.startsWith('ponto_tomada')
  ) {
    return true;
  }
  // Qualquer modelo de fonte ATX encaixado em ponto_fonte satisfaz o passo de posicionamento da fonte
  if (
    tipoAcao === 'encaixar' &&
    ponto === 'ponto_fonte' &&
    passo.acaoEsperada.em === 'ponto_fonte'
  ) {
    return true;
  }
  if (pecaId && passo.acaoEsperada.peca !== pecaId) {
    return false;
  }
  if (ponto && passo.acaoEsperada.em !== ponto) {
    return false;
  }
  return true;
}

function registrarPassoSeAplicavel(
  estado: EstadoBancada,
  missao: MissaoDefinicao | undefined,
  tipoAcao: string,
  pecaId?: string,
  ponto?: string,
): EstadoBancada {
  if (!missao) {
    return estado;
  }
  const passoCorrespondente = missao.passos.find(
    (p) =>
      passoCorrespondeAcao(p, tipoAcao, pecaId, ponto) && !estado.passosConcluidos.includes(p.id),
  );
  if (!passoCorrespondente) {
    return estado;
  }
  return {
    ...estado,
    passosConcluidos: [...estado.passosConcluidos, passoCorrespondente.id],
  };
}

function revogarPassosDependentes(
  passosConcluidos: string[],
  missao: MissaoDefinicao | undefined,
  passosInvalidadosIniciais: string[],
): string[] {
  if (!missao || passosInvalidadosIniciais.length === 0) {
    return passosConcluidos;
  }

  const invalidados = new Set<string>(passosInvalidadosIniciais);
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (const passo of missao.passos) {
      if (!invalidados.has(passo.id) && passo.preRequisitos.some((req) => invalidados.has(req))) {
        invalidados.add(passo.id);
        mudou = true;
      }
    }
  }

  return passosConcluidos.filter((id) => !invalidados.has(id));
}

function validarPreRequisitosMissao(
  estado: EstadoBancada,
  missao: MissaoDefinicao | undefined,
  tipoAcao: string,
  pecaId?: string,
  ponto?: string,
): ResultadoRegra | null {
  if (!missao) {
    return null;
  }
  const passo = missao.passos.find((p) => passoCorrespondeAcao(p, tipoAcao, pecaId, ponto));
  if (!passo) {
    return null;
  }
  const faltando = passo.preRequisitos.filter((req) => !estado.passosConcluidos.includes(req));
  if (faltando.length === 0) {
    return null;
  }
  const descricoesFaltando = faltando
    .map((id) => missao.passos.find((p) => p.id === id)?.descricao ?? id)
    .join('; ');
  return {
    permitido: false,
    regraId: 'ORDEM',
    subcodigo: 'pre_requisito',
    tipoErro: 'ordem',
    mensagem: `Etapa fora de ordem antes de "${passo.descricao}".`,
    comoCorrigir: `Conclua primeiro: ${descricoesFaltando}.`,
  };
}

export function executarAcaoBancada(
  acao: AcaoBancada,
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
  regras: RegrasParametros,
  missao?: MissaoDefinicao,
): { novoEstado: EstadoBancada; resultado: ResultadoRegra } {
  switch (acao.tipo) {
    case 'vestir_esd': {
      const novoEstado = registrarPassoSeAplicavel(
        {
          ...estado,
          esdColocada: true,
          esdRetiradaDurantePratica: false,
        },
        missao,
        'vestir_esd',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: 'Pulseira antiestática conectada ao aterramento. Bancada segura para manuseio.',
        },
      };
    }

    case 'retirar_esd': {
      return {
        novoEstado: {
          ...estado,
          esdColocada: false,
          esdRetiradaDurantePratica: true,
        },
        resultado: {
          permitido: true,
          mensagem:
            'Atenção: pulseira antiestática removida. Não toque em componentes sensíveis sem aterramento.',
        },
      };
    }

    case 'instalar_espacadores': {
      const preReq = validarPreRequisitosMissao(estado, missao, 'instalar_espacadores');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      const comEspacadores: EstadoBancada = {
        ...estado,
        espacadoresInstalados: true,
        instaladas: {
          ...estado.instaladas,
          ponto_espacadores: 'espacadores-atx',
        },
      };
      const novoEstado = registrarPassoSeAplicavel(comEspacadores, missao, 'instalar_espacadores');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: 'Espaçadores metálicos fixados no chassi do gabinete.',
        },
      };
    }

    case 'aplicar_pasta': {
      const cpuInstalada = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cpu').length > 0;
      if (!cpuInstalada) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pasta_sem_cpu',
            tipoErro: 'ordem',
            mensagem:
              'Não é possível aplicar pasta térmica sem o processador instalado no soquete.',
            comoCorrigir: 'Instale primeiro a CPU compatível no soquete da placa-mãe.',
          },
        };
      }
      if (estado.instaladas['ponto_cooler']) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'ponto_ocupado',
            tipoErro: 'ordem',
            mensagem:
              'O cooler está montado sobre o processador: retire o cooler antes de reaplicar a pasta térmica.',
            comoCorrigir:
              'Desligue a fonte (0), clique no cooler em 3D e acione "Retirar peça (Delete)" antes de aplicar a pasta térmica.',
          },
        };
      }
      const novoEstado = registrarPassoSeAplicavel(
        { ...estado, pastaTermicaAplicada: true },
        missao,
        'aplicar_pasta',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: 'Gota central de pasta térmica aplicada sobre a CPU.',
        },
      };
    }

    case 'alternar_fonte': {
      if (acao.ligada) {
        const fonteInstalada = obterFonteInstalada(estado, catalogo);
        if (!fonteInstalada) {
          return {
            novoEstado: registrarErroOrdem(estado),
            resultado: {
              permitido: false,
              regraId: 'ORDEM',
              subcodigo: 'fonte_nao_posicionada',
              tipoErro: 'ordem',
              mensagem: 'Não é possível ligar a chave da fonte antes de posicioná-la na bancada.',
              comoCorrigir: 'Posicione a fonte ATX na bancada e conecte os cabos de energia.',
            },
          };
        }

        const preReq = validarPreRequisitosMissao(estado, missao, 'ligar_fonte');
        if (preReq) {
          return {
            novoEstado: registrarErroOrdem(estado),
            resultado: preReq,
          };
        }

        const erroTensao = validarTensaoFonteETomada(estado, catalogo);
        if (erroTensao) {
          const chaveErro = `${fonteInstalada.id}:${erroTensao.subcodigo ?? 'tensao'}`;
          return {
            novoEstado: registrarErroCompatibilidade(
              {
                ...estado,
                fonteLigada: false,
                fonteDanificadaSobretensao: erroTensao.subcodigo === 'sobretensao_fonte',
              },
              chaveErro,
            ),
            resultado: erroTensao,
          };
        }

        const novoEstado = registrarPassoSeAplicavel(
          { ...estado, fonteLigada: true, fonteDanificadaSobretensao: false },
          missao,
          'ligar_fonte',
        );
        return {
          novoEstado,
          resultado: {
            permitido: true,
            mensagem: 'Chave da fonte ligada (posição I).',
          },
        };
      }

      const passosLigacao = missao
        ? missao.passos
            .filter(
              (p) => p.acaoEsperada.tipo === 'ligar_fonte' || p.acaoEsperada.tipo === 'jump_power',
            )
            .map((p) => p.id)
        : [];
      const passosAtualizados = revogarPassosDependentes(
        estado.passosConcluidos,
        missao,
        passosLigacao,
      );
      const novoEstado = registrarPassoSeAplicavel(
        {
          ...estado,
          fonteLigada: false,
          postExibido: false,
          testeEstresseAprovado: false,
          passosConcluidos: passosAtualizados,
        },
        missao,
        'desligar_fonte',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: 'Chave da fonte desligada (posição 0).',
        },
      };
    }

    case 'selecionar_tensao_fonte': {
      const fonteInstalada = obterFonteInstalada(estado, catalogo);
      if (!fonteInstalada) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'fonte_nao_posicionada',
            tipoErro: 'ordem',
            mensagem: 'Posicione uma fonte de alimentação antes de ajustar a tensão.',
            comoCorrigir: 'Instale primeiro uma fonte ATX na bancada ou gabinete.',
          },
        };
      }

      if (estado.fonteLigada) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'fonte_ligada_ao_cabear',
            tipoErro: 'ordem',
            mensagem:
              'Risco elétrico: não altere a chave seletora de tensão com a fonte ligada (I).',
            comoCorrigir:
              'Desligue a chave traseira da fonte (0) antes de selecionar 115V ou 230V.',
          },
        };
      }

      if (fonteInstalada.atributos.tipoTensao === 'automatica') {
        return {
          novoEstado: estado,
          resultado: {
            permitido: true,
            mensagem:
              'Esta fonte possui PFC Ativo Full-Range (100–240V) com seleção automática — não utiliza chave manual.',
          },
        };
      }

      return {
        novoEstado: {
          ...estado,
          tensaoSeletorFonte: acao.tensao,
          fonteDanificadaSobretensao: false,
        },
        resultado: {
          permitido: true,
          mensagem: `Chave seletora de tensão da fonte ajustada para ${acao.tensao}V.`,
        },
      };
    }

    case 'usar_dica': {
      return {
        novoEstado: {
          ...estado,
          dicasUsadas: estado.dicasUsadas + 1,
        },
        resultado: {
          permitido: true,
          mensagem: 'Dica exibida no Modo Guiado.',
        },
      };
    }

    case 'retirar': {
      const pecaId = estado.instaladas[acao.ponto];
      if (!pecaId) {
        return {
          novoEstado: estado,
          resultado: {
            permitido: false,
            tipoErro: 'montagem',
            mensagem: `Não há peça instalada em "${acao.ponto}".`,
          },
        };
      }

      const peca = catalogo[pecaId];
      if (peca) {
        const falhaEsd = verificarEsdParaPeca(peca, estado, regras);
        if (falhaEsd) {
          return {
            novoEstado: registrarViolacaoEsd(estado),
            resultado: falhaEsd,
          };
        }
      }

      const novasInstaladas = Object.fromEntries(
        Object.entries(estado.instaladas).filter(([chave]) => chave !== acao.ponto),
      );
      const pontoPasso = acao.ponto === 'ponto_cooler' ? 'ponto_soquete' : acao.ponto;
      const passosDiretos = missao
        ? missao.passos
            .filter(
              (p) =>
                (p.acaoEsperada.peca === pecaId && p.acaoEsperada.em === pontoPasso) ||
                p.acaoEsperada.tipo === 'jump_power',
            )
            .map((p) => p.id)
        : [];
      const passosAtualizados = revogarPassosDependentes(
        estado.passosConcluidos,
        missao,
        passosDiretos,
      );

      const retirouCpu = peca?.tipo === 'cpu';
      const retirouFonte = peca?.tipo === 'fonte';
      const retirouEspacadores = acao.ponto === 'ponto_espacadores';
      const retirouTomada = acao.ponto.startsWith('ponto_tomada');

      const passosDiretosExtras =
        missao && (retirouTomada || retirouFonte)
          ? missao.passos
              .filter(
                (p) =>
                  (retirouTomada && p.acaoEsperada.em.startsWith('ponto_tomada')) ||
                  (retirouFonte && p.acaoEsperada.em === 'ponto_fonte'),
              )
              .map((p) => p.id)
          : [];
      const passosFinais =
        passosDiretosExtras.length > 0
          ? revogarPassosDependentes(passosAtualizados, missao, passosDiretosExtras)
          : passosAtualizados;

      return {
        novoEstado: {
          ...estado,
          instaladas: novasInstaladas,
          pastaTermicaAplicada: retirouCpu ? false : estado.pastaTermicaAplicada,
          fonteLigada: retirouFonte ? false : estado.fonteLigada,
          tomadaConectadaPonto: retirouTomada ? null : estado.tomadaConectadaPonto,
          fonteDanificadaSobretensao:
            retirouFonte || retirouTomada ? false : estado.fonteDanificadaSobretensao,
          espacadoresInstalados: retirouEspacadores ? false : estado.espacadoresInstalados,
          passosConcluidos: passosFinais,
          postExibido: false,
          testeEstresseAprovado: false,
        },
        resultado: {
          permitido: true,
          mensagem: `Peça removida de ${acao.ponto}.`,
        },
      };
    }

    case 'inspecionar': {
      const peca = catalogo[acao.pecaId];
      if (!peca) {
        return {
          novoEstado: estado,
          resultado: {
            permitido: false,
            tipoErro: 'montagem',
            mensagem: `Peça "${acao.pecaId}" não encontrada no catálogo.`,
          },
        };
      }
      const falhaEsd = verificarEsdParaPeca(peca, estado, regras);
      if (falhaEsd) {
        return {
          novoEstado: registrarViolacaoEsd(estado),
          resultado: falhaEsd,
        };
      }
      const novoEstado = registrarPassoSeAplicavel(
        estado,
        missao,
        'inspecionar',
        acao.pecaId,
        acao.ponto,
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Inspeção concluída: ${peca.nome}.`,
        },
      };
    }

    case 'conectar_cabo': {
      const cabo = catalogo[acao.pecaId];
      if (!cabo || cabo.tipo !== 'cabo') {
        return {
          novoEstado: estado,
          resultado: {
            permitido: false,
            tipoErro: 'montagem',
            mensagem: `Item "${acao.pecaId}" não é um cabo válido.`,
          },
        };
      }

      const ehCaboEnergia =
        cabo.atributos.categoria === 'energia_atx24' ||
        cabo.atributos.categoria === 'energia_eps' ||
        cabo.atributos.categoria === 'energia_pcie' ||
        cabo.atributos.categoria === 'energia_ac';

      if (ehCaboEnergia && estado.fonteLigada) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'fonte_ligada_ao_cabear',
            tipoErro: 'ordem',
            mensagem: 'Risco elétrico: não conecte cabos de energia com a fonte ligada.',
            comoCorrigir: 'Desligue a chave traseira da fonte (0) antes de plugar o cabo.',
          },
        };
      }

      const compat = validarCompatibilidadePeca(cabo, acao.ponto, estado, catalogo);
      if (!compat.permitido) {
        return {
          novoEstado: registrarErroCompatibilidade(estado, cabo.id),
          resultado: compat,
        };
      }

      const pontoCanonico =
        cabo.atributos.categoria === 'energia_ac'
          ? resolverPontoTomadaDestino(cabo, acao.ponto)
          : acao.ponto;

      const preReq = validarPreRequisitosMissao(
        estado,
        missao,
        'conectar_cabo',
        cabo.id,
        pontoCanonico,
      );
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const instaladasBase =
        cabo.atributos.categoria === 'energia_ac'
          ? Object.fromEntries(
              Object.entries(estado.instaladas).filter(
                ([chave]) => !chave.startsWith('ponto_tomada'),
              ),
            )
          : estado.instaladas;

      const comCabo: EstadoBancada = {
        ...estado,
        ...(cabo.atributos.categoria === 'energia_ac'
          ? {
              tomadaConectadaPonto: pontoCanonico,
              fonteDanificadaSobretensao: false,
            }
          : {}),
        instaladas: {
          ...instaladasBase,
          [pontoCanonico]: cabo.id,
        },
      };

      const novoEstado = registrarPassoSeAplicavel(
        comCabo,
        missao,
        'conectar_cabo',
        cabo.id,
        pontoCanonico,
      );
      return {
        novoEstado,
        resultado: compat,
      };
    }

    case 'encaixar': {
      const peca = catalogo[acao.pecaId];
      if (!peca) {
        return {
          novoEstado: estado,
          resultado: {
            permitido: false,
            tipoErro: 'montagem',
            mensagem: `Peça "${acao.pecaId}" não encontrada no catálogo.`,
          },
        };
      }

      // 1. Verificar ESD para peças sensíveis (RN-11 / RN-12)
      const falhaEsd = verificarEsdParaPeca(peca, estado, regras);
      if (falhaEsd) {
        return {
          novoEstado: registrarViolacaoEsd(estado),
          resultado: falhaEsd,
        };
      }

      // 2. Verificar regras estruturais de ordem (espaçadores / pasta térmica)
      if (peca.tipo === 'placa_mae') {
        const gabinete = obterGabineteInstalado(estado, catalogo);
        if (gabinete && !estado.espacadoresInstalados) {
          return {
            novoEstado: registrarErroOrdem(estado),
            resultado: {
              permitido: false,
              regraId: 'ORDEM',
              subcodigo: 'espacadores_ausentes',
              tipoErro: 'ordem',
              mensagem:
                'Não é possível fixar a placa-mãe no gabinete antes de instalar os espaçadores metálicos.',
              comoCorrigir:
                'Instale os espaçadores no chassi do gabinete para evitar curto-circuito.',
            },
          };
        }
      }

      if (peca.tipo === 'cooler' && peca.atributos.conector !== 'SYS_FAN') {
        const cpuInstalada = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cpu').length > 0;
        if (!cpuInstalada) {
          return {
            novoEstado: registrarErroOrdem(estado),
            resultado: {
              permitido: false,
              regraId: 'ORDEM',
              subcodigo: 'cooler_sem_cpu',
              tipoErro: 'ordem',
              mensagem: 'O cooler não pode ser instalado antes do processador.',
              comoCorrigir: 'Encaixe a CPU e aplique a pasta térmica antes do cooler.',
            },
          };
        }
        if (!estado.pastaTermicaAplicada) {
          return {
            novoEstado: registrarErroOrdem(estado),
            resultado: {
              permitido: false,
              regraId: 'ORDEM',
              subcodigo: 'cooler_sem_pasta',
              tipoErro: 'ordem',
              mensagem:
                'Etapa ausente: aplique a pasta térmica sobre a CPU antes de instalar o cooler.',
              comoCorrigir: 'Selecione a seringa de pasta térmica e aplique sobre o processador.',
            },
          };
        }
      }

      // 3. Verificar compatibilidade física/elétrica e orientação (RN-01..RN-09)
      const compat = validarCompatibilidadePeca(
        peca,
        acao.ponto,
        estado,
        catalogo,
        acao.orientacao ?? 0,
      );
      if (!compat.permitido) {
        const chaveErro =
          compat.subcodigo === 'orientacao_incorreta' ? `${peca.id}:orientacao` : peca.id;
        return {
          novoEstado: registrarErroCompatibilidade(estado, chaveErro),
          resultado: compat,
        };
      }

      // 4. Verificar pré-requisitos definidos na missão (se houver)
      const preReq = validarPreRequisitosMissao(estado, missao, 'encaixar', peca.id, acao.ponto);
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const pontoFinal =
        peca.tipo === 'cooler' && acao.ponto === 'ponto_soquete' ? 'ponto_cooler' : acao.ponto;

      const comPeca: EstadoBancada = {
        ...estado,
        ...(peca.tipo === 'fonte'
          ? {
              tensaoSeletorFonte: peca.atributos.tensaoPadraoV ?? 115,
              fonteDanificadaSobretensao: false,
            }
          : {}),
        ...(peca.id === 'bateria-cr2032'
          ? {
              tensaoCmosV: 3.0,
            }
          : {}),
        ...(peca.tipo === 'ram' ? { memtestAprovado: false } : {}),
        ...(peca.tipo === 'armazenamento' && peca.atributos.interface !== 'USB'
          ? { smartAprovado: false }
          : {}),
        instaladas: {
          ...estado.instaladas,
          [pontoFinal]: peca.id,
        },
      };

      const novoEstado = registrarPassoSeAplicavel(
        comPeca,
        missao,
        'encaixar',
        peca.id,
        acao.ponto,
      );

      return {
        novoEstado,
        resultado: compat,
      };
    }

    case 'jump_power': {
      if (acao.ferramentaId !== undefined) {
        const ferramenta = catalogo[acao.ferramentaId];
        if (
          !ferramenta ||
          ferramenta.tipo !== 'ferramenta' ||
          ferramenta.atributos.funcao !== 'jump_power'
        ) {
          return {
            novoEstado: registrarErroOrdem(estado),
            resultado: {
              permitido: false,
              regraId: 'RN-09',
              subcodigo: 'ferramenta_invalida',
              tipoErro: 'ordem',
              mensagem: 'Ferramenta inadequada para fechar o contato nos pinos do painel frontal.',
              comoCorrigir: 'Selecione a chave de fenda isolada para realizar o jump em PWR_SW.',
            },
          };
        }
      }

      if (acao.ponto !== undefined && acao.ponto !== 'ponto_f_panel_power') {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-09',
            subcodigo: 'pino_painel_incorreto',
            tipoErro: 'ordem',
            mensagem: `Pino incorreto (${acao.ponto}): o jump de energização deve ser feito exclusivamente nos pinos PWR_SW.`,
            comoCorrigir:
              'Leia a serigrafia do painel frontal na placa-mãe e feche contato apenas no par PWR_SW (não em RESET_SW).',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'jump_power');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const post = validarEnergiaEPost(estado, catalogo, regras);
      if (!post.permitido) {
        const novoEstadoErro = post.tipoErro === 'ordem' ? registrarErroOrdem(estado) : estado;
        return {
          novoEstado: novoEstadoErro,
          resultado: post,
        };
      }

      if (missao?.orcamentoMaxBrl !== undefined) {
        const resumoOrcamento = calcularOrcamentoBancada(estado, catalogo, regras);
        if (resumoOrcamento.totalBrl > missao.orcamentoMaxBrl) {
          return {
            novoEstado: registrarErroCompatibilidade(estado, 'orcamento:teto'),
            resultado: {
              permitido: false,
              regraId: 'RN-ORC-01',
              subcodigo: 'orcamento_excedido',
              tipoErro: 'compatibilidade',
              mensagem: `Orçamento excedido: o conjunto montado soma R$ ${resumoOrcamento.totalBrl}, ultrapassando o teto de R$ ${missao.orcamentoMaxBrl} desta Ordem de Serviço.`,
              comoCorrigir:
                'Substitua componentes superdimensionados (por exemplo, troque a fonte 750W pela fonte 500W) para atender ao teto orçamentário sem perder a margem de +20%.',
            },
          };
        }
      }

      const comPost = registrarPassoSeAplicavel(
        {
          ...estado,
          postExibido: true,
        },
        missao,
        'jump_power',
      );
      return {
        novoEstado: comPost,
        resultado: post,
      };
    }

    case 'configurar_bios': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'O Setup da BIOS só pode ser configurado após o POST ser exibido.',
            comoCorrigir: 'Energize o computador e conclua o POST antes de abrir o Setup da BIOS.',
          },
        };
      }

      const passoBiosPendente = missao?.passos.find(
        (p) =>
          p.acaoEsperada.tipo === 'configurar_bios' &&
          !estado.passosConcluidos.includes(p.id) &&
          p.preRequisitos.every((req) => estado.passosConcluidos.includes(req)),
      );
      const primeiroBoot = (acao.ordemBoot[0] ?? '').toLowerCase();

      if (
        passoBiosPendente?.acaoEsperada.em === 'ponto_boot_usb' &&
        !primeiroBoot.includes('usb')
      ) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-SO-02',
            subcodigo: 'boot_usb_ausente',
            tipoErro: 'ordem',
            mensagem:
              'A ordem de boot não inicia pela mídia de instalação: coloque o USB Flash Drive em 1º lugar.',
            comoCorrigir:
              'Na aba 2 (Ordem de Boot), clique em "Subir" no USB Flash Drive até a posição #1 e salve (F10).',
          },
        };
      }

      if (
        passoBiosPendente?.acaoEsperada.em === 'ponto_boot_ssd' &&
        !primeiroBoot.includes('ssd')
      ) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem:
              'Após instalar o sistema operacional, defina o SSD SATA interno como 1º dispositivo de boot.',
            comoCorrigir:
              'Na aba 2 (Ordem de Boot), suba "UEFI: SSD 2,5\\" SATA III 480 GB" para a posição #1 e salve (F10).',
          },
        };
      }

      const comBios: EstadoBancada = {
        ...estado,
        ordemBootAtual: [...acao.ordemBoot],
      };
      const novoEstado = registrarPassoSeAplicavel(
        comBios,
        missao,
        'configurar_bios',
        undefined,
        passoBiosPendente?.acaoEsperada.em,
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Setup da BIOS salvo com sucesso (1º Boot: ${acao.ordemBoot[0] ?? 'Padrão'}).`,
        },
      };
    }

    case 'executar_backup': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem:
              'Ligue o computador e conclua o POST antes de realizar o backup dos arquivos.',
            comoCorrigir: 'Acione a fonte e pressione Ligar PC (Power) primeiro.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'executar_backup');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const comBackup: EstadoBancada = {
        ...estado,
        backupRealizado: true,
      };
      const novoEstado = registrarPassoSeAplicavel(comBackup, missao, 'executar_backup');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Backup concluído com segurança em "${acao.destino}". Disco liberado para particionamento.`,
        },
      };
    }

    case 'particionar_disco': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de abrir o particionador do instalador.',
            comoCorrigir: 'Ligue a estação de trabalho primeiro.',
          },
        };
      }

      if (!estado.backupRealizado) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-SO-01',
            subcodigo: 'backup_ausente',
            tipoErro: 'ordem',
            mensagem:
              'Formatação bloqueada por segurança de dados: você ainda não realizou o backup da pasta Documentos_Escola!',
            comoCorrigir:
              'Abra a etapa 1 (Backup Prévio) e copie os arquivos da escola antes de apagar ou particionar o SSD.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'particionar_disco');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      if (acao.tabela !== 'GPT') {
        return {
          novoEstado: registrarErroCompatibilidade(estado, 'particao:mbr'),
          resultado: {
            permitido: false,
            regraId: 'RN-SO-03',
            subcodigo: 'tabela_particao_invalida',
            tipoErro: 'compatibilidade',
            mensagem:
              'Tabela MBR incompatível com firmware UEFI moderno: selecione a tabela de partições GPT.',
            comoCorrigir:
              'Altere o esquema de particionamento para GPT (GUID Partition Table) compatível com UEFI.',
          },
        };
      }

      if (acao.efiMb < 256 || acao.raizGb < 30 || acao.formatoRaiz !== 'ext4') {
        return {
          novoEstado: registrarErroCompatibilidade(estado, 'particao:layout'),
          resultado: {
            permitido: false,
            regraId: 'RN-SO-03',
            subcodigo: 'particoes_obrigatorias_ausentes',
            tipoErro: 'compatibilidade',
            mensagem:
              'Esquema de partições inválido para o Kubuntu UEFI: exige partição EFI (≥ 256 MB FAT32) e raiz / em ext4 (≥ 30 GB).',
            comoCorrigir:
              'Configure EFI System com pelo menos 512 MB e partição raiz (/) em ext4 com no mínimo 30 GB.',
          },
        };
      }

      const comParticao: EstadoBancada = {
        ...estado,
        discoParticionado: true,
      };
      const novoEstado = registrarPassoSeAplicavel(comParticao, missao, 'particionar_disco');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `SSD particionado em GPT (EFI ${acao.efiMb} MB FAT32 + Raiz / ${acao.raizGb} GB ${acao.formatoRaiz}).`,
        },
      };
    }

    case 'instalar_so': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de instalar o sistema operacional.',
            comoCorrigir: 'Energize a estação de trabalho primeiro.',
          },
        };
      }

      if (!estado.backupRealizado) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-SO-01',
            subcodigo: 'backup_ausente',
            tipoErro: 'ordem',
            mensagem:
              'Instalação bloqueada: realize o backup dos dados antes de gravar o SO no SSD.',
            comoCorrigir: 'Conclua a etapa 1 (Backup Prévio) antes de prosseguir.',
          },
        };
      }

      if (!estado.discoParticionado) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-SO-03',
            subcodigo: 'particoes_obrigatorias_ausentes',
            tipoErro: 'ordem',
            mensagem:
              'Particione o SSD em GPT (EFI + /) antes de iniciar a gravação do sistema operacional.',
            comoCorrigir: 'Aplique o esquema de partições GPT na etapa 2.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'instalar_so');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const comSo: EstadoBancada = {
        ...estado,
        soInstalado: acao.sistema,
      };
      const novoEstado = registrarPassoSeAplicavel(comSo, missao, 'instalar_so');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `${acao.sistema} instalado com sucesso (usuário "${acao.usuario}", fuso ${acao.fuso}).`,
        },
      };
    }

    case 'instalar_software': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Ligue o computador e aguarde o POST antes de instalar aplicativos.',
            comoCorrigir: 'Ligue a fonte e acione Ligar PC (Power) primeiro.',
          },
        };
      }

      if (acao.origem === 'nao_oficial_adware' || acao.origem === 'pirata_crack') {
        return {
          novoEstado: registrarErroCompatibilidade(estado, acao.pacoteId),
          resultado: {
            permitido: false,
            regraId: 'RN-SW-01',
            subcodigo: 'origem_software_nao_confiavel',
            tipoErro: 'compatibilidade',
            mensagem:
              acao.origem === 'pirata_crack'
                ? `Bloqueado por ética e segurança: "${acao.nome}" é um instalador pirata/crackeado com alto risco de malware e violação de direitos autorais.`
                : `Bloqueado por segurança: "${acao.nome}" provém de fonte não oficial com adware embutido.`,
            comoCorrigir:
              'Utilize somente pacotes oficiais do repositório confiável ou software livre com licença regular (ex.: LibreOffice, Firefox ESR).',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'instalar_software', acao.pacoteId);
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const atuais = estado.softwaresInstalados ?? [];
      const atualizados = atuais.includes(acao.pacoteId) ? atuais : [...atuais, acao.pacoteId];
      const comSw: EstadoBancada = {
        ...estado,
        softwaresInstalados: atualizados,
      };
      const novoEstado = registrarPassoSeAplicavel(
        comSw,
        missao,
        'instalar_software',
        acao.pacoteId,
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Aplicativo "${acao.nome}" instalado com licença verificada.`,
        },
      };
    }

    case 'desinstalar_software': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Ligue o computador antes de gerenciar programas instalados.',
            comoCorrigir: 'Ligue a fonte e acione Ligar PC (Power) primeiro.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(
        estado,
        missao,
        'desinstalar_software',
        acao.pacoteId,
      );
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const removidosAtuais = estado.softwaresRemovidos ?? [];
      const removidosAtualizados = removidosAtuais.includes(acao.pacoteId)
        ? removidosAtuais
        : [...removidosAtuais, acao.pacoteId];
      const comRemocao: EstadoBancada = {
        ...estado,
        softwaresRemovidos: removidosAtualizados,
      };
      const novoEstado = registrarPassoSeAplicavel(
        comRemocao,
        missao,
        'desinstalar_software',
        acao.pacoteId,
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Programa indesejado "${acao.nome}" desinstalado de forma limpa.`,
        },
      };
    }

    case 'configurar_bios_avancada': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de ajustar a configuração avançada da BIOS.',
            comoCorrigir: 'Ligue a fonte (I) e pressione Ligar PC (Power) primeiro.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'configurar_bios_avancada');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      if (acao.modoSata !== 'AHCI') {
        return {
          novoEstado: registrarErroCompatibilidade(estado, 'bios:sata_ide'),
          resultado: {
            permitido: false,
            regraId: 'RN-CFG-01',
            subcodigo: 'bios_sata_modo_legado',
            tipoErro: 'compatibilidade',
            mensagem:
              'Modo SATA IDE (Legado) reduz o desempenho e desabilita o comando TRIM no SSD SATA III.',
            comoCorrigir:
              'Altere o modo do controlador SATA para AHCI na aba 4 (Configuração Avançada) da BIOS.',
          },
        };
      }

      const faltantes: string[] = [];
      if (!acao.virtualizacaoVtx) {
        faltantes.push('Virtualização de Hardware (Intel VT-x)');
      }
      if (!acao.perfilXmp) {
        faltantes.push('Perfil XMP (DDR4 2666 MHz)');
      }
      if (!acao.secureBoot) {
        faltantes.push('Secure Boot UEFI');
      }
      if (faltantes.length > 0) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-CFG-01',
            subcodigo: 'bios_recursos_desativados',
            tipoErro: 'ordem',
            mensagem: `Configuração avançada da BIOS incompleta — faltou ativar: ${faltantes.join(', ')}.`,
            comoCorrigir:
              'Ative AHCI, Intel VT-x, XMP 2666 MHz e Secure Boot na aba 4 da BIOS e salve (F10).',
          },
        };
      }

      const comBiosAvancada: EstadoBancada = {
        ...estado,
        biosAvancada: {
          modoSata: acao.modoSata,
          virtualizacaoVtx: acao.virtualizacaoVtx,
          perfilXmp: acao.perfilXmp,
          secureBoot: acao.secureBoot,
        },
      };
      const novoEstado = registrarPassoSeAplicavel(
        comBiosAvancada,
        missao,
        'configurar_bios_avancada',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem:
            'Configuração avançada da BIOS aplicada: SATA AHCI, Intel VT-x, XMP 2666 MHz e Secure Boot ativos.',
        },
      };
    }

    case 'instalar_driver': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Ligue o computador e conclua o POST antes de instalar drivers.',
            comoCorrigir: 'Acione a fonte (I) e Ligar PC (Power) primeiro.',
          },
        };
      }

      if (!acao.oficial) {
        return {
          novoEstado: registrarErroCompatibilidade(estado, acao.driverId),
          resultado: {
            permitido: false,
            regraId: 'RN-CFG-02',
            subcodigo: 'driver_origem_insegura',
            tipoErro: 'compatibilidade',
            mensagem: `Driver recusado: "${acao.nome}" vem de pacote não oficial ("driver booster" de terceiros) com risco de instabilidade e adware.`,
            comoCorrigir:
              'Instale apenas o driver oficial assinado do fabricante ou repositório homologado da placa-mãe/GPU.',
          },
        };
      }

      if (acao.arquitetura !== '64-bit' || !acao.compativelHardware) {
        return {
          novoEstado: registrarErroCompatibilidade(estado, acao.driverId),
          resultado: {
            permitido: false,
            regraId: 'RN-CFG-02',
            subcodigo: 'driver_incompativel',
            tipoErro: 'compatibilidade',
            mensagem: `Driver incompatível: "${acao.nome}" (${acao.arquitetura}) não corresponde ao sistema 64-bit e ao hardware instalado.`,
            comoCorrigir:
              'Verifique o modelo exato do componente e selecione o driver oficial 64-bit compatível.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'instalar_driver', acao.driverId);
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const atuais = estado.driversInstalados ?? [];
      const atualizados = atuais.includes(acao.driverId) ? atuais : [...atuais, acao.driverId];
      const comDriver: EstadoBancada = {
        ...estado,
        driversInstalados: atualizados,
      };
      const novoEstado = registrarPassoSeAplicavel(
        comDriver,
        missao,
        'instalar_driver',
        acao.driverId,
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Driver oficial "${acao.nome}" (${acao.arquitetura}) instalado e dispositivo operacional.`,
        },
      };
    }

    case 'configurar_seguranca_sistema': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de aplicar políticas de segurança do sistema.',
            comoCorrigir: 'Ligue a fonte (I) e pressione Ligar PC (Power) primeiro.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'configurar_seguranca_sistema');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      if (acao.perfilUsuarioAluno !== 'padrao') {
        return {
          novoEstado: registrarErroCompatibilidade(estado, 'seguranca:privilegio'),
          resultado: {
            permitido: false,
            regraId: 'RN-CFG-03',
            subcodigo: 'privilegio_excessivo',
            tipoErro: 'compatibilidade',
            mensagem:
              'Princípio do Menor Privilégio violado: a conta "aluno.lab" não pode permanecer como Administrador (sudo/root).',
            comoCorrigir:
              'Altere o perfil da conta "aluno.lab" para "Usuário Padrão" mantendo privilégios administrativos apenas para o técnico.',
          },
        };
      }

      if (!acao.firewallAtivo || !acao.atualizacoesAutomaticas) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-CFG-03',
            subcodigo: 'firewall_desativado',
            tipoErro: 'ordem',
            mensagem:
              'Política de segurança incompleta: ative o Firewall UFW e as Atualizações Automáticas de Segurança.',
            comoCorrigir:
              'Marque Firewall UFW ativo e Atualizações Automáticas antes de aplicar as configurações.',
          },
        };
      }

      const comSeguranca: EstadoBancada = {
        ...estado,
        segurancaSistema: {
          perfilUsuarioAluno: acao.perfilUsuarioAluno,
          firewallAtivo: acao.firewallAtivo,
          atualizacoesAutomaticas: acao.atualizacoesAutomaticas,
        },
      };
      const novoEstado = registrarPassoSeAplicavel(
        comSeguranca,
        missao,
        'configurar_seguranca_sistema',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem:
            'Segurança aplicada: conta aluno.lab definida como Usuário Padrão, Firewall UFW e atualizações automáticas ativos.',
        },
      };
    }

    case 'executar_teste_estresse': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de executar o teste de estresse térmico e benchmark.',
            comoCorrigir: 'Ligue a fonte (I) e acione o botão Power para inicializar a estação.',
          },
        };
      }

      const preReq = validarPreRequisitosMissao(estado, missao, 'executar_teste_estresse');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }

      const sim = simularTesteEstresseTermico(estado, catalogo);
      if (!sim.aprovado) {
        return {
          novoEstado: registrarErroOrdem({ ...estado, testeEstresseAprovado: false }),
          resultado: {
            permitido: false,
            regraId: 'RN-TERM-01',
            subcodigo: 'superaquecimento_throttling',
            tipoErro: 'ordem',
            mensagem: sim.diagnostico,
            ...(sim.comoCorrigir ? { comoCorrigir: sim.comoCorrigir } : {}),
          },
        };
      }

      const comEstresse: EstadoBancada = {
        ...estado,
        testeEstresseAprovado: true,
      };
      const novoEstado = registrarPassoSeAplicavel(comEstresse, missao, 'executar_teste_estresse');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Teste de estresse aprovado: CPU estabilizada em ${sim.temperaturaLoadC} °C (sem throttling) · Benchmark ${sim.scoreBenchmark} pts.`,
        },
      };
    }

    case 'atualizar_bios_usb': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem:
              'Conclua o POST antes de iniciar o utilitário de atualização de BIOS (Flash).',
            comoCorrigir: 'Ligue a fonte (I) e pressione Ligar PC (Power) primeiro.',
          },
        };
      }
      if (estado.instaladas['ponto_usb_traseiro'] !== 'pendrive-usb') {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-DIAG-01',
            subcodigo: 'usb_ausente',
            tipoErro: 'ordem',
            mensagem:
              'Pendrive técnico USB não detectado na porta traseira para leitura da imagem UEFI.',
            comoCorrigir:
              'Conecte o Pendrive USB 3.0 Técnico 32 GB em ponto_usb_traseiro antes de executar o BIOS Flash.',
          },
        };
      }
      if (!acao.imagemOficial || !acao.compativelPlaca) {
        return {
          novoEstado: registrarErroCompatibilidade(estado, `bios:${acao.arquivoBios}`),
          resultado: {
            permitido: false,
            regraId: 'RN-DIAG-01',
            subcodigo: 'bios_arquivo_invalido',
            tipoErro: 'compatibilidade',
            mensagem: `Atualização abortada: "${acao.arquivoBios}" não corresponde à assinatura oficial da placa-mãe VH3D-LGA1151 e poderia corromper o firmware.`,
            comoCorrigir:
              'Selecione exclusivamente a imagem oficial assinada VH3D-LGA1151-v2.4-OFICIAL.bin.',
          },
        };
      }
      const preReq = validarPreRequisitosMissao(estado, missao, 'atualizar_bios_usb');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      const comBios: EstadoBancada = {
        ...estado,
        biosAtualizada: true,
      };
      const novoEstado = registrarPassoSeAplicavel(comBios, missao, 'atualizar_bios_usb');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Firmware UEFI atualizado com sucesso via USB (${acao.arquivoBios}).`,
        },
      };
    }

    case 'reparar_boot_uefi': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de reparar o carregador de inicialização UEFI.',
            comoCorrigir: 'Ligue a fonte (I) e pressione Ligar PC (Power) primeiro.',
          },
        };
      }
      if (acao.particaoEfiSelecionada !== '/dev/sda1' || !acao.reinstalarGrub) {
        return {
          novoEstado: registrarErroCompatibilidade(estado, 'uefi:boot_reparo'),
          resultado: {
            permitido: false,
            regraId: 'RN-DIAG-02',
            subcodigo: 'particoes_obrigatorias_ausentes',
            tipoErro: 'compatibilidade',
            mensagem:
              'Parâmetros inválidos para reparo UEFI: selecione a partição EFI System (/dev/sda1 · FAT32) e habilite a reinstalação do GRUB UEFI.',
            comoCorrigir:
              'Escolha /dev/sda1 (EFI FAT32) e marque "Reinstalar carregador GRUB UEFI".',
          },
        };
      }
      const preReq = validarPreRequisitosMissao(estado, missao, 'reparar_boot_uefi');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      const comBoot: EstadoBancada = {
        ...estado,
        bootUefiReparado: true,
      };
      const novoEstado = registrarPassoSeAplicavel(comBoot, missao, 'reparar_boot_uefi');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem:
            'Bootloader UEFI (GRUB) restaurado em /dev/sda1 — EZ Debug LED BOOT normalizado e Kubuntu inicializado.',
        },
      };
    }

    case 'diagnosticar_servico_sistema': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Inicialize a estação antes de inspecionar processos do sistema operacional.',
            comoCorrigir: 'Ligue a fonte (I) e acione Ligar PC (Power).',
          },
        };
      }
      const preReq = validarPreRequisitosMissao(
        estado,
        missao,
        'diagnosticar_servico_sistema',
        acao.processoId,
      );
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      if (acao.criticoSistema) {
        return {
          novoEstado: registrarErroCompatibilidade(estado, `proc:${acao.processoId}`),
          resultado: {
            permitido: false,
            regraId: 'RN-DIAG-03',
            subcodigo: 'servico_critico_sistema',
            tipoErro: 'compatibilidade',
            mensagem: `Ação bloqueada: "${acao.nome}" é um serviço essencial do sistema operacional e não deve ser encerrado.`,
            comoCorrigir:
              'Analise o consumo de CPU (%) e encerre apenas o processo anômalo não assinado que está saturando o processador.',
          },
        };
      }
      if (!acao.anomalo) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-DIAG-03',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: `"${acao.nome}" está operando dentro do consumo normal e não é o causador do gargalo de 96% de CPU.`,
            comoCorrigir:
              'Identifique na lista o processo suspeito com alto uso de CPU e origem não verificada.',
          },
        };
      }
      const atuais = estado.processosEncerrados ?? [];
      const atualizados = atuais.includes(acao.processoId) ? atuais : [...atuais, acao.processoId];
      const comProc: EstadoBancada = {
        ...estado,
        processosEncerrados: atualizados,
      };
      const novoEstado = registrarPassoSeAplicavel(
        comProc,
        missao,
        'diagnosticar_servico_sistema',
        acao.processoId,
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: `Processo anômalo "${acao.nome}" encerrado e bloqueado — uso de CPU normalizado para 4%.`,
        },
      };
    }

    case 'medir_multimetro': {
      const preReq = validarPreRequisitosMissao(estado, missao, 'medir_multimetro');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      if (acao.alvo === 'bateria_cmos') {
        const tensao = estado.tensaoCmosV ?? 3.0;
        const critica = tensao < 2.5;
        const comMedicao: EstadoBancada = {
          ...estado,
          bateriaCmosMedida: true,
        };
        const novoEstado = registrarPassoSeAplicavel(comMedicao, missao, 'medir_multimetro');
        return {
          novoEstado,
          resultado: {
            permitido: true,
            mensagem: critica
              ? `Multímetro DCV (20V): Bateria CR2032 mediu ${tensao.toFixed(2)} V (CRÍTICA < 2,50 V) — substituição necessária (RN-REP-01).`
              : `Multímetro DCV (20V): Bateria CR2032 mediu ${tensao.toFixed(2)} V (NOMINAL >= 2,80 V).`,
          },
        };
      }
      const fonte = obterFonteInstalada(estado, catalogo);
      const tensao12 = fonte && estado.fonteLigada ? 12.04 : 0.0;
      const novoEstado = registrarPassoSeAplicavel(estado, missao, 'medir_multimetro');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem:
            tensao12 > 0
              ? `Multímetro DCV (20V): Trilha +12V da fonte mediu ${tensao12.toFixed(2)} V (dentro da tolerância ATX ±5%).`
              : 'Multímetro DCV (20V): Trilha +12V mediu 0,00 V (fonte desligada ou ausente).',
        },
      };
    }

    case 'executar_clear_cmos': {
      if (estado.fonteLigada) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-REP-01',
            subcodigo: 'clear_cmos_fonte_ligada',
            tipoErro: 'energia',
            mensagem:
              'Operação bloqueada: não é permitido fechar o jumper CLR_CMOS com a fonte ligada (I).',
            comoCorrigir:
              'Desligue a chave traseira da fonte para a posição (0) antes de executar o Clear CMOS.',
          },
        };
      }
      if (!estado.esdColocada) {
        return {
          novoEstado: registrarViolacaoEsd(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-11',
            subcodigo: 'sem_pulseira_esd',
            tipoErro: 'esd',
            mensagem:
              'Protocolo ESD obrigatório: conecte a pulseira antiestática antes de manipular o jumper CLR_CMOS na placa-mãe.',
            comoCorrigir: 'Clique no botão "Pulseira ESD" antes de executar o Clear CMOS.',
          },
        };
      }
      const preReq = validarPreRequisitosMissao(estado, missao, 'executar_clear_cmos');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      const comReset: EstadoBancada = {
        ...estado,
        cmosCorrompido: false,
        cmosResetado: true,
      };
      const novoEstado = registrarPassoSeAplicavel(comReset, missao, 'executar_clear_cmos');
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem:
            'Clear CMOS executado no jumper CLR_CMOS — parâmetros de fábrica do firmware UEFI restaurados.',
        },
      };
    }

    case 'executar_memtest': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de executar o diagnóstico de memória (MemTest).',
            comoCorrigir: 'Ligue a fonte (I) e pressione Ligar PC (Power) primeiro.',
          },
        };
      }
      const preReq = validarPreRequisitosMissao(estado, missao, 'executar_memtest');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      const rel = simularMemTest(estado, catalogo);
      if (!rel.aprovado) {
        return {
          novoEstado: {
            ...estado,
            memtestAprovado: false,
          },
          resultado: {
            permitido: false,
            regraId: 'RN-REP-03',
            subcodigo: 'ram_defeituosa_memtest',
            tipoErro: 'compatibilidade',
            mensagem: rel.resumo,
            comoCorrigir:
              'Desligue a fonte (0), vista a pulseira ESD, clique no pente reprovado no slot indicado para retirá-lo, encaixe uma Memória DDR4 8 GB saudável e repita o MemTest.',
          },
        };
      }
      const novoEstado = registrarPassoSeAplicavel(
        {
          ...estado,
          memtestAprovado: true,
        },
        missao,
        'executar_memtest',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: rel.resumo,
        },
      };
    }

    case 'executar_smart': {
      if (!estado.postExibido) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'ORDEM',
            subcodigo: 'pre_requisito',
            tipoErro: 'ordem',
            mensagem: 'Conclua o POST antes de executar a inspeção S.M.A.R.T. do disco.',
            comoCorrigir: 'Ligue a fonte (I) e pressione Ligar PC (Power) primeiro.',
          },
        };
      }
      const preReq = validarPreRequisitosMissao(estado, missao, 'executar_smart');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      const rel = simularSmartDisco(estado, catalogo);
      if (!rel.aprovado) {
        return {
          novoEstado: {
            ...estado,
            smartAprovado: false,
          },
          resultado: {
            permitido: false,
            regraId: 'RN-REP-03',
            subcodigo: 'ssd_falha_smart',
            tipoErro: 'compatibilidade',
            mensagem: rel.resumo,
            comoCorrigir:
              'Desligue a fonte (0), vista ESD, remova o SSD com alerta crítico S.M.A.R.T. em ponto_armazenamento, instale o SSD SATA 480 GB saudável e repita o teste S.M.A.R.T.',
          },
        };
      }
      const novoEstado = registrarPassoSeAplicavel(
        {
          ...estado,
          smartAprovado: true,
        },
        missao,
        'executar_smart',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem: rel.resumo,
        },
      };
    }

    case 'emitir_laudo_tecnico': {
      const causa = acao.causaRaiz.trim();
      const solucao = acao.solucaoAplicada.trim();
      if (causa.length < 10 || solucao.length < 10) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-REP-04',
            subcodigo: 'laudo_incompleto',
            tipoErro: 'ordem',
            mensagem:
              'Laudo Técnico incompleto: descreva a Causa Raiz e a Solução Aplicada com pelo menos 10 caracteres cada.',
            comoCorrigir:
              'Preencha objetivamente o diagnóstico técnico e a ação corretiva executada na bancada antes de assinar o laudo.',
          },
        };
      }
      if (
        !estado.postExibido ||
        Object.values(estado.instaladas).includes('ram-ddr4-defeituosa') ||
        Object.values(estado.instaladas).includes('ssd-sata-defeituoso')
      ) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: {
            permitido: false,
            regraId: 'RN-REP-04',
            subcodigo: 'reparo_pendente_laudo',
            tipoErro: 'ordem',
            mensagem:
              'Reparo pendente: o equipamento ainda apresenta falha de POST ou componente defeituoso instalado.',
            comoCorrigir:
              'Conclua os reparos na bancada e confirme POST OK / testes aprovados antes de emitir o Laudo Técnico de entrega.',
          },
        };
      }
      const preReq = validarPreRequisitosMissao(estado, missao, 'emitir_laudo_tecnico');
      if (preReq) {
        return {
          novoEstado: registrarErroOrdem(estado),
          resultado: preReq,
        };
      }
      const novoEstado = registrarPassoSeAplicavel(
        {
          ...estado,
          laudoEmitido: true,
        },
        missao,
        'emitir_laudo_tecnico',
      );
      return {
        novoEstado,
        resultado: {
          permitido: true,
          mensagem:
            'Laudo Técnico oficial emitido e vinculado à Ordem de Serviço — equipamento liberado para entrega ao cliente.',
        },
      };
    }
  }
}

export function calcularOrcamentoBancada(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
  regras?: RegrasParametros,
): ResumoOrcamentoBancada {
  let totalBrl = 0;
  let consumoTotalW = 0;
  const itens: ResumoOrcamentoBancada['itens'] = [];

  for (const [ponto, pecaId] of Object.entries(estado.instaladas)) {
    const peca = catalogo[pecaId];
    if (!peca) {
      continue;
    }
    const preco = peca.precoBrl ?? 0;
    totalBrl += preco;
    consumoTotalW += peca.consumoW;
    if (preco > 0 || peca.consumoW > 0) {
      itens.push({
        ponto,
        pecaId: peca.id,
        nome: peca.nome,
        precoBrl: preco,
        consumoW: peca.consumoW,
      });
    }
  }

  const fonte = obterFonteInstalada(estado, catalogo);
  const fontePotenciaW = fonte?.atributos.potenciaW ?? 0;
  const margemPct = regras?.fonte.margemSegurancaPercentual ?? 20;
  const margemFonteRecomendadaW = Math.ceil(consumoTotalW * (1 + margemPct / 100));
  const margemFonteOk = fontePotenciaW > 0 && fontePotenciaW >= margemFonteRecomendadaW;

  const rams = encontrarPecaInstaladaPorTipo(estado, catalogo, 'ram');
  const ramTotalGb = rams.reduce((acc, r) => acc + r.peca.atributos.capacidadeGB, 0);
  const temSlot1 = Boolean(estado.instaladas['ponto_ram1']);
  const temSlot2 = Boolean(estado.instaladas['ponto_ram2']);
  const ram1 = estado.instaladas['ponto_ram1'] ? catalogo[estado.instaladas['ponto_ram1']] : null;
  const ram2 = estado.instaladas['ponto_ram2'] ? catalogo[estado.instaladas['ponto_ram2']] : null;
  const dualChannelAtivo =
    temSlot1 &&
    temSlot2 &&
    ram1?.tipo === 'ram' &&
    ram2?.tipo === 'ram' &&
    ram1.atributos.tipo === ram2.atributos.tipo &&
    ram1.atributos.capacidadeGB === ram2.atributos.capacidadeGB;

  return {
    totalBrl,
    consumoTotalW,
    fontePotenciaW,
    margemFonteRecomendadaW,
    margemFonteOk,
    dualChannelAtivo,
    ramTotalGb,
    itens,
  };
}

export function diagnosticarLedDebug(
  estado: EstadoBancada,
  ultimoResultado: ResultadoRegra | null,
  catalogo: Record<string, PecaCatalogo>,
  missao?: MissaoDefinicao,
): LedDebugEstado {
  if (!estado.fonteLigada || estado.fonteDanificadaSobretensao) {
    return 'off';
  }
  const precisaRepararBoot = Boolean(
    missao?.passos.some((p) => p.acaoEsperada.tipo === 'reparar_boot_uefi') &&
    !estado.bootUefiReparado,
  );
  if (estado.postExibido) {
    return precisaRepararBoot ? 'boot' : 'ok';
  }
  if (!ultimoResultado || ultimoResultado.permitido) {
    return 'off';
  }

  const temCpu = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cpu').length > 0;
  const temCooler = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cooler').length > 0;
  const temRam = encontrarPecaInstaladaPorTipo(estado, catalogo, 'ram').length > 0;
  const cabos = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cabo');
  const temEps = cabos.some((c) => c.peca.atributos.categoria === 'energia_eps');
  const temVideo = cabos.some((c) => c.peca.atributos.categoria === 'video');

  if (
    !temCpu ||
    !temCooler ||
    !temEps ||
    ultimoResultado.subcodigo === 'cooler_ausente' ||
    ultimoResultado.subcodigo === 'soquete_incompativel'
  ) {
    return 'cpu';
  }
  if (
    !temRam ||
    ultimoResultado.subcodigo === 'tipo_incompativel' ||
    ultimoResultado.regraId === 'RN-02'
  ) {
    return 'dram';
  }
  if (
    !temVideo ||
    ultimoResultado.subcodigo === 'sem_video' ||
    ultimoResultado.subcodigo === 'energia_pcie_ausente' ||
    ultimoResultado.regraId === 'RN-08'
  ) {
    return 'vga';
  }
  if (
    ultimoResultado.subcodigo === 'boot_usb_ausente' ||
    ultimoResultado.subcodigo === 'so_nao_instalado'
  ) {
    return 'boot';
  }
  return 'cpu';
}

export function simularTesteEstresseTermico(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): ResultadoTesteEstresse {
  const cpu = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cpu')[0]?.peca;
  const cooler = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cooler').find(
    (c) => c.peca.atributos.conector !== 'SYS_FAN',
  )?.peca;
  const temFanExaustor = estado.instaladas['ponto_fan_traseiro'] === 'fan-120mm';
  const gpu = encontrarPecaInstaladaPorTipo(estado, catalogo, 'gpu')[0]?.peca;
  const orc = calcularOrcamentoBancada(estado, catalogo);

  const semPasta = !estado.pastaTermicaAplicada;
  const tdpCpu = cpu?.consumoW ?? 65;
  const capacidadeCooler = cooler?.atributos.potenciaTermicaW ?? 95;
  const margemTermica = Math.max(0, capacidadeCooler - tdpCpu);
  const bonusAirflowC = temFanExaustor ? 6 : 0;

  const temperaturaIdleC = semPasta
    ? 68
    : Math.max(30, 41 - Math.round(margemTermica / 15) - Math.round(bonusAirflowC / 2));
  const temperaturaLoadC = semPasta
    ? 96
    : Math.max(52, 72 - Math.round(margemTermica / 10) - bonusAirflowC);
  const rpmCooler = semPasta ? 2950 : temFanExaustor ? 1620 : 1850;
  const throttling = semPasta || temperaturaLoadC >= 90;
  const fatorDesempenhoPct = throttling ? 54 : orc.dualChannelAtivo ? 100 : 88;

  const baseCpuScore = (cpu?.atributos.nucleos ?? 4) * 450;
  const bonusGpu = gpu ? 1650 : 350;
  const bonusRam = orc.dualChannelAtivo ? 420 : 210;
  const bonusXmp = estado.biosAvancada?.perfilXmp ? 180 : 0;
  const bonusAirflowScore = temFanExaustor ? 140 : 0;
  const scoreBruto = baseCpuScore + bonusGpu + bonusRam + bonusXmp + bonusAirflowScore;
  const scoreBenchmark = Math.round((scoreBruto * fatorDesempenhoPct) / 100);

  if (throttling) {
    return {
      aprovado: false,
      temperaturaIdleC,
      temperaturaLoadC,
      rpmCooler,
      throttling: true,
      fatorDesempenhoPct,
      scoreBenchmark,
      status: 'throttling',
      diagnostico: `Thermal Throttling crítico (${temperaturaLoadC} °C sob carga · desempenho reduzido a ${fatorDesempenhoPct}%): pasta térmica ausente ou ressecada entre CPU e dissipador.`,
      comoCorrigir:
        'Desligue a fonte (0), retire o cooler da CPU, aplique a pasta térmica sobre o processador, reinstale o cooler e repita o teste de estresse.',
    };
  }

  return {
    aprovado: true,
    temperaturaIdleC,
    temperaturaLoadC,
    rpmCooler,
    throttling: false,
    fatorDesempenhoPct,
    scoreBenchmark,
    status: orc.dualChannelAtivo ? 'otimo' : 'alerta',
    diagnostico: orc.dualChannelAtivo
      ? `Estabilidade térmica validada (${temperaturaLoadC} °C em carga máxima, Dual-Channel ativo, 100% do clock nominal).`
      : `Estabilidade térmica validada (${temperaturaLoadC} °C em carga máxima), operando em Single-Channel (${fatorDesempenhoPct}% de largura de banda de memória).`,
  };
}

export function gerarDiagnosticoAssistido(
  estado: EstadoBancada,
  ultimoResultado: ResultadoRegra | null,
  catalogo: Record<string, PecaCatalogo>,
  missao?: MissaoDefinicao,
): DicaDiagnosticoGuiado {
  const ledDebug = diagnosticarLedDebug(estado, ultimoResultado, catalogo, missao);
  const rams = encontrarPecaInstaladaPorTipo(estado, catalogo, 'ram');
  const gpus = encontrarPecaInstaladaPorTipo(estado, catalogo, 'gpu');
  const cabos = encontrarPecaInstaladaPorTipo(estado, catalogo, 'cabo');
  const catalogoTemCaboAc = Object.values(catalogo).some(
    (p) => p.tipo === 'cabo' && p.atributos.categoria === 'energia_ac',
  );
  const temCaboAc = cabos.some((c) => c.peca.atributos.categoria === 'energia_ac');
  const temEps = cabos.some((c) => c.peca.atributos.categoria === 'energia_eps');
  const temPcie = cabos.some((c) => c.peca.atributos.categoria === 'energia_pcie');
  const temVideo = cabos.some((c) => c.peca.atributos.categoria === 'video');

  if (estado.fonteDanificadaSobretensao) {
    return {
      sintoma: 'Fonte em proteção / dano por sobretensão (115V ligada em tomada 230V)',
      ledDebug: 'off',
      perguntasTecnicas: [
        'Qual a tensão indicada na etiqueta da tomada utilizada?',
        'A fonte possui chave seletora manual (115V/230V) ou é Full-Range automática?',
      ],
      proximoTesteSugerido:
        'Reinicie ou substitua a fonte e ajuste a chave seletora para coincidir exatamente com a tomada antes de ligar (I).',
      causaRaizResumo: 'Sobretensão de entrada AC na fonte chaveada (RN-10).',
    };
  }

  if ((catalogoTemCaboAc && !temCaboAc) || !temEps) {
    return {
      sintoma: 'Estação não energiza ou não completa alimentação primária',
      ledDebug: 'cpu',
      perguntasTecnicas: [
        'O cabo de força AC está conectado entre a fonte ATX e uma tomada compatível (NBR/NEMA)?',
        'Os cabos internos ATX 24 pinos e EPS 8 pinos da CPU estão firmemente conectados?',
      ],
      proximoTesteSugerido:
        'Com a chave da fonte em (0), inspecione os conectores de alimentação da placa-mãe (ATX 24p e EPS 8p) e o cabo AC.',
    };
  }

  if (rams.length === 0) {
    return {
      sintoma:
        'Ventoinhas acionam, tela permanece preta e EZ Debug LED DRAM acende (3 bipes curtos)',
      ledDebug: 'dram',
      perguntasTecnicas: [
        'Qual padrão de bipe foi emitido ao pressionar Power?',
        'Há módulos de memória DDR4 compatíveis encaixados nos slots DIMM da placa-mãe?',
      ],
      proximoTesteSugerido:
        'Desligue a fonte (0), conecte a pulseira ESD e instale módulos DDR4 compatíveis nos slots DIMM.',
      causaRaizResumo: 'Ausência de memória RAM impede a inicialização do POST (RN-02 / RN-10).',
    };
  }

  if ((gpus.length > 0 && !temPcie) || !temVideo) {
    return {
      sintoma:
        'POST interrompido na etapa de vídeo — EZ Debug LED VGA aceso (1 bipe longo + 2 curtos)',
      ledDebug: 'vga',
      perguntasTecnicas: [
        'A placa de vídeo dedicada exige conector auxiliar PCIe 6 pinos vindo da fonte?',
        'O cabo de vídeo HDMI está ligado entre o computador e o monitor virtual?',
      ],
      proximoTesteSugerido:
        'Desligue a fonte (0) e verifique a conexão do cabo PCIe 6 pinos no topo da GPU e o cabo HDMI.',
      causaRaizResumo:
        'Falha de alimentação auxiliar PCIe na GPU dedicada ou ausência de cabo de vídeo (RN-08).',
    };
  }

  if (estado.postExibido && !estado.pastaTermicaAplicada) {
    return {
      sintoma:
        'Computador liga e exibe POST, mas apresenta superaquecimento (96 °C) e thermal throttling sob carga',
      ledDebug: 'ok',
      perguntasTecnicas: [
        'Qual temperatura da CPU aparece no Setup BIOS ou no Teste de Estresse Térmico?',
        'O contato térmico entre o IHS da CPU e a base de cobre do cooler está preenchido por pasta térmica?',
      ],
      proximoTesteSugerido:
        'Desligue a fonte (0), clique no cooler para retirá-lo, aplique a pasta térmica sobre a CPU, recoloque o cooler e rode o Teste de Estresse.',
      causaRaizResumo: 'Pasta térmica ausente/ressecada causando thermal throttling (RN-TERM-01).',
    };
  }

  if (estado.cmosCorrompido && !estado.cmosResetado) {
    return {
      sintoma:
        'POST travado no Código Hex D0 — parâmetros CMOS corrompidos ou bateria CR2032 fraca',
      ledDebug: 'cpu',
      perguntasTecnicas: [
        'Qual código hexadecimal aparece na Placa de Diagnóstico POST (D0 = falha CMOS/NVRAM)?',
        'Qual a tensão aferida na bateria CR2032 com o Multímetro Digital (< 2,5 V indica pilha descarregada)?',
      ],
      proximoTesteSugerido:
        'Meça a bateria CR2032 com o Multímetro, desligue a fonte (0), vista ESD, execute o Clear CMOS e troque a bateria se estiver abaixo de 2,5 V.',
      causaRaizResumo: 'Memória CMOS corrompida / bateria CR2032 descarregada (RN-REP-01).',
    };
  }

  if ((estado.tensaoCmosV ?? 3.0) < 2.5) {
    return {
      sintoma: `CMOS Checksum Error (Código Hex D0) — bateria CR2032 descarregada (${(estado.tensaoCmosV ?? 1.8).toFixed(1)} V)`,
      ledDebug: 'cpu',
      perguntasTecnicas: [
        'A medição em DCV (20V) da bateria CR2032 ficou abaixo de 2,5 V?',
        'Uma bateria CR2032 nova de 3,0 V já foi encaixada em ponto_bateria_cmos?',
      ],
      proximoTesteSugerido:
        'Desligue a fonte (0), vista ESD e instale uma Bateria CR2032 3,0 V nova em ponto_bateria_cmos.',
      causaRaizResumo: 'Bateria CMOS CR2032 abaixo da tensão nominal de 3,0 V (RN-REP-01).',
    };
  }

  if (Object.values(estado.instaladas).includes('ram-ddr4-defeituosa')) {
    return {
      sintoma: 'Travamentos intermitentes / erros de escrita de memória (Código Hex C1 no MemTest)',
      ledDebug: 'dram',
      perguntasTecnicas: [
        'O teste de memória (MemTest) acusou erros de endereço em qual slot DIMM?',
        'O pente defeituoso já foi isolado e substituído por um módulo DDR4 8 GB saudável?',
      ],
      proximoTesteSugerido:
        'Execute o MemTest (Setup BIOS → aba 7), identifique o slot com falha, desligue a fonte (0), retire o pente defeituoso e encaixe a RAM DDR4 saudável.',
      causaRaizResumo:
        'Módulo de memória RAM com células defeituosas detectado no MemTest (RN-REP-03).',
    };
  }

  if (Object.values(estado.instaladas).includes('ssd-sata-defeituoso')) {
    return {
      sintoma: 'Lentidão severa de leitura e alerta crítico S.M.A.R.T. no armazenamento SATA',
      ledDebug: 'boot',
      perguntasTecnicas: [
        'Qual a porcentagem de saúde e a contagem de setores realocados no relatório S.M.A.R.T.?',
        'O disco degradado já foi substituído pelo SSD SATA 480 GB novo?',
      ],
      proximoTesteSugerido:
        'Execute o diagnóstico S.M.A.R.T. (Setup BIOS → aba 7), desligue a fonte (0), remova o SSD defeituoso em ponto_armazenamento e instale o SSD SATA 480 GB saudável.',
      causaRaizResumo:
        'SSD SATA com degradação severa de blocos (alerta S.M.A.R.T. crítico — RN-REP-03).',
    };
  }

  if (!estado.fonteLigada) {
    return {
      sintoma: 'Equipamento desligado na chave traseira da fonte ATX',
      ledDebug: 'off',
      perguntasTecnicas: [
        'A chave I/O traseira da fonte está na posição (I)?',
        'A tensão da chave seletora coincide com a etiqueta da tomada?',
      ],
      proximoTesteSugerido:
        'Ligue a chave da fonte para (I) e pressione "Ligar PC (Power)" para observar os EZ Debug LEDs e os bipes POST.',
    };
  }

  return {
    sintoma: estado.postExibido
      ? 'POST concluído com sucesso e todos os EZ Debug LEDs apagados (sistema estável)'
      : 'Aguardando acionamento do botão Power para leitura dos indicadores de POST',
    ledDebug,
    perguntasTecnicas: [
      estado.postExibido
        ? 'O sistema mantém temperatura segura (< 85 °C) durante o Teste de Estresse Térmico?'
        : 'Ao pressionar Power, qual LED de diagnóstico (CPU, DRAM, VGA ou BOOT) permanece aceso?',
      missao?.orcamentoMaxBrl
        ? `O orçamento atual está dentro do teto de R$ ${missao.orcamentoMaxBrl}?`
        : 'Todos os passos obrigatórios da Ordem de Serviço foram verificados?',
    ],
    proximoTesteSugerido: estado.postExibido
      ? 'Execute o Teste de Estresse Térmico (no Setup BIOS / Monitor) ou conclua as etapas restantes da Ordem de Serviço.'
      : 'Acione "Ligar PC (Power)" para iniciar a sequência de autoteste POST.',
  };
}

export function calcularPontuacao(
  estado: EstadoBancada,
  tempoSeg: number,
  tempoReferenciaSeg: number,
  regras: RegrasParametros,
): RelatorioPontuacao {
  const notaEsd = Math.max(
    0,
    regras.esd.pontuacaoMaxima - estado.violacoesEsd * regras.esd.descontoPorViolacao,
  );

  const notaOrdem = Math.max(
    0,
    regras.ordem.pontuacaoMaxima - estado.errosOrdem * regras.ordem.descontoPorErro,
  );

  const notaCompatibilidade = Math.max(
    0,
    regras.compatibilidade.pontuacaoMaxima -
      estado.pecasRecusadasCompatibilidade.length * regras.compatibilidade.descontoPorErro,
  );

  let notaTempo = 0;
  if (tempoSeg <= tempoReferenciaSeg) {
    notaTempo = regras.tempo.pontuacaoMaxima;
  } else {
    const limiteZero = tempoReferenciaSeg * regras.tempo.multiplicadorLimiteZero;
    if (tempoSeg < limiteZero) {
      const fracao = (limiteZero - tempoSeg) / (limiteZero - tempoReferenciaSeg);
      notaTempo = Math.round(regras.tempo.pontuacaoMaxima * fracao);
    }
  }

  const descontoDicas =
    estado.modo === 'guiado'
      ? Math.min(
          regras.modoGuiado.descontoMaximoDicas,
          estado.dicasUsadas * regras.modoGuiado.descontoPorDica,
        )
      : 0;

  const somaBruta = notaEsd + notaOrdem + notaCompatibilidade + notaTempo;
  const notaTotal = Math.max(0, Math.min(100, somaBruta - descontoDicas));

  return {
    notaTotal,
    notaEsd,
    notaOrdem,
    notaCompatibilidade,
    notaTempo,
    descontoDicas,
    aprovado: notaTotal >= regras.aprovacao.notaMinima,
    entraNoRanking: estado.modo === 'avaliacao',
  };
}

export function calcularNivel(pontosTotais: number, regras: RegrasParametros): string {
  const ordenados = [...regras.niveis].sort((a, b) => a.pontosMinimos - b.pontosMinimos);
  let nivelAtual = ordenados[0]?.nome ?? 'Aprendiz';
  for (const faixa of ordenados) {
    if (pontosTotais >= faixa.pontosMinimos) {
      nivelAtual = faixa.nome;
    }
  }
  return nivelAtual;
}

export function simularMemTest(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): ResultadoMemTest {
  const rams = encontrarPecaInstaladaPorTipo(estado, catalogo, 'ram');
  if (rams.length === 0) {
    return {
      aprovado: false,
      slots: [],
      resumo: 'MemTest abortado: nenhum módulo de memória RAM instalado na placa-mãe.',
    };
  }
  const slots = rams.map(({ ponto, peca }) => {
    const defeituoso = peca.id === 'ram-ddr4-defeituosa';
    return {
      ponto,
      pecaId: peca.id,
      nome: peca.nome,
      erros: defeituoso ? 148 : 0,
      status: defeituoso ? ('falha' as const) : ('ok' as const),
    };
  });
  const comFalha = slots.find((s) => s.status === 'falha');
  if (comFalha) {
    return {
      aprovado: false,
      slots,
      resumo: `MemTest REPROVADO: ${comFalha.erros} erros de paridade/bit-flip detectados em ${comFalha.ponto} (${comFalha.nome}).`,
    };
  }
  return {
    aprovado: true,
    slots,
    resumo: `MemTest APROVADO: 0 erros em ${slots.length} módulo(s) DDR4 após 4 passagens completas.`,
  };
}

export function simularSmartDisco(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): ResultadoSmart {
  const discos = encontrarPecaInstaladaPorTipo(estado, catalogo, 'armazenamento').filter(
    (d) => d.peca.atributos.interface !== 'USB',
  );
  const disco = discos[0]?.peca;
  if (!disco) {
    return {
      aprovado: false,
      discoNome: 'Nenhum disco interno detectado',
      saudePct: 0,
      setoresRealocados: 0,
      temperaturaC: 0,
      status: 'critico',
      resumo: 'S.M.A.R.T. indisponível: nenhum SSD ou HD interno instalado em ponto_armazenamento.',
    };
  }
  const defeituoso = disco.id === 'ssd-sata-defeituoso';
  if (defeituoso) {
    return {
      aprovado: false,
      discoNome: disco.nome,
      saudePct: 14,
      setoresRealocados: 128,
      temperaturaC: 57,
      status: 'critico',
      resumo: `S.M.A.R.T. CRÍTICO (${disco.nome}): saúde em 14% com 128 setores realocados — risco iminente de perda de dados (substituição obrigatória).`,
    };
  }
  return {
    aprovado: true,
    discoNome: disco.nome,
    saudePct: 99,
    setoresRealocados: 0,
    temperaturaC: 34,
    status: 'saudavel',
    resumo: `S.M.A.R.T. APROVADO (${disco.nome}): saúde 99%, 0 setores realocados, 34 °C.`,
  };
}

export function obterCodigoPostHex(
  estado: EstadoBancada,
  ultimoResultado: ResultadoRegra | null,
  catalogo: Record<string, PecaCatalogo>,
  missao?: MissaoDefinicao,
): CodigoPostHexInfo {
  if (!estado.fonteLigada || estado.fonteDanificadaSobretensao) {
    return {
      codigo: '--',
      titulo: 'Desenergizada',
      descricao: 'Placa POST desligada ou fonte sem alimentação 12V/5V.',
      critico: false,
    };
  }
  if ((estado.cmosCorrompido && !estado.cmosResetado) || (estado.tensaoCmosV ?? 3.0) < 2.5) {
    return {
      codigo: 'D0',
      titulo: 'Erro CMOS / CR2032',
      descricao: 'Falha na validação NVRAM/CMOS ou tensão da bateria CR2032 abaixo de 2,5 V.',
      critico: true,
    };
  }
  const led = diagnosticarLedDebug(estado, ultimoResultado, catalogo, missao);
  if (led === 'cpu') {
    return {
      codigo: '00',
      titulo: 'Falha CPU / EPS',
      descricao: 'Processador sem resposta ou cabo auxiliar EPS 8 pinos ausente.',
      critico: true,
    };
  }
  if (led === 'dram' || Object.values(estado.instaladas).includes('ram-ddr4-defeituosa')) {
    return {
      codigo: 'C1',
      titulo: 'Falha Memória DRAM',
      descricao: 'Módulo DDR4 ausente, incompatível ou com falhas detectadas no MemTest.',
      critico: true,
    };
  }
  if (led === 'vga') {
    return {
      codigo: '2E',
      titulo: 'Falha Vídeo / PCIe',
      descricao: 'Controladora de vídeo sem alimentação PCIe auxiliar ou cabo HDMI ausente.',
      critico: true,
    };
  }
  if (led === 'boot' || Object.values(estado.instaladas).includes('ssd-sata-defeituoso')) {
    return {
      codigo: 'B4',
      titulo: 'Alerta Boot / Disco',
      descricao: 'Falha no carregador UEFI (GRUB) ou alerta S.M.A.R.T. no disco SATA.',
      critico: true,
    };
  }
  if (estado.postExibido) {
    return {
      codigo: 'AA',
      titulo: 'POST Aprovado',
      descricao: 'Autoteste concluído com sucesso; controle transferido ao sistema operacional.',
      critico: false,
    };
  }
  return {
    codigo: '00',
    titulo: 'Standby (+5VSB)',
    descricao: 'Fonte ligada aguardando sinal PWR_SW para iniciar sequência de POST.',
    critico: false,
  };
}

export function calcularDetalhamentoEnergia(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): DetalhamentoEnergiaItem[] {
  const fonte = obterFonteInstalada(estado, catalogo);
  const potenciaFonte = fonte?.atributos.potenciaW ?? 0;
  const itens: DetalhamentoEnergiaItem[] = [];
  for (const [ponto, pecaId] of Object.entries(estado.instaladas)) {
    const peca = catalogo[pecaId];
    if (!peca || peca.consumoW <= 0) {
      continue;
    }
    itens.push({
      ponto,
      pecaId: peca.id,
      nome: peca.nome,
      tipo: peca.tipo,
      consumoW: peca.consumoW,
      percentualFonte:
        potenciaFonte > 0 ? Math.round((peca.consumoW / potenciaFonte) * 1000) / 10 : 0,
    });
  }
  return itens.sort((a, b) => b.consumoW - a.consumoW);
}

export const DEFEITOS_SORTEAVEIS: ReadonlyArray<{
  id: DefeitoSorteavelId;
  titulo: string;
  relatoCliente: string;
}> = [
  {
    id: 'sem_eps',
    titulo: 'Falha de alimentação da CPU (Cabo EPS 8p desconectado)',
    relatoCliente:
      'Cliente relata que o PC parou de dar vídeo após transporte; EZ Debug LED CPU acende vermelho e a Placa POST trava em 00.',
  },
  {
    id: 'cmos_fraca',
    titulo: 'CMOS corrompida e Bateria CR2032 descarregada (1,8 V)',
    relatoCliente:
      'Estação perde data/hora toda manhã e hoje travou no código POST D0 sem iniciar a BIOS.',
  },
  {
    id: 'ram_defeituosa',
    titulo: 'Módulo de Memória DDR4 defeituoso no slot 2 (MemTest)',
    relatoCliente:
      'Computador liga, mas apresenta telas azuis e travamentos aleatórios durante aulas práticas.',
  },
  {
    id: 'ssd_smart',
    titulo: 'SSD SATA degradado com alerta S.M.A.R.T. crítico',
    relatoCliente:
      'Sistema demora mais de 5 minutos para abrir e exibe alertas de erro de leitura no disco.',
  },
];

export function aplicarDefeitoSorteado(
  missaoBase: MissaoDefinicao,
  defeito: DefeitoSorteavelId,
): MissaoDefinicao {
  const pecas = missaoBase.estadoInicial.pecasInstaladas.map((p) => ({ ...p }));
  const infoDefeito = DEFEITOS_SORTEAVEIS.find((d) => d.id === defeito) ?? {
    id: defeito,
    titulo: 'Defeito na Bancada de Reparo',
    relatoCliente: 'Falha identificada para triagem na bancada.',
  };

  const passos: MissaoDefinicao['passos'] = [
    {
      id: 'vestir-esd',
      descricao: 'Conectar a pulseira antiestática (ESD) antes de intervir no hardware',
      preRequisitos: [],
      acaoEsperada: { tipo: 'vestir_esd', peca: 'pulseira-esd', em: 'ponto_aterramento' },
    },
  ];

  if (defeito === 'sem_eps') {
    const semEps = pecas.filter((p) => p.pecaId !== 'cabo-eps-8p');
    passos.push(
      {
        id: 'corrigir-eps',
        descricao: 'Conectar o cabo EPS 8 pinos em ponto_eps (corrigindo código POST 00 / LED CPU)',
        preRequisitos: ['vestir-esd'],
        acaoEsperada: { tipo: 'conectar_cabo', peca: 'cabo-eps-8p', em: 'ponto_eps' },
      },
      {
        id: 'ligar-fonte',
        descricao: 'Ligar a chave traseira da fonte para (I)',
        preRequisitos: [],
        acaoEsperada: { tipo: 'ligar_fonte', peca: 'fonte-500w', em: 'ponto_fonte' },
      },
      {
        id: 'acionar-power',
        descricao: 'Acionar Ligar PC (Power) e confirmar POST AA (OK)',
        preRequisitos: ['ligar-fonte'],
        acaoEsperada: {
          tipo: 'jump_power',
          peca: 'cabo-painel-frontal',
          em: 'ponto_f_panel_power',
        },
      },
      {
        id: 'emitir-laudo',
        descricao: 'Emitir o Laudo Técnico oficial com causa raiz, solução e orçamento',
        preRequisitos: ['corrigir-eps', 'acionar-power'],
        acaoEsperada: {
          tipo: 'emitir_laudo_tecnico',
          peca: 'monitor-virtual',
          em: 'ponto_monitor',
        },
      },
    );
    return {
      ...missaoBase,
      ordemServico: {
        cliente: missaoBase.ordemServico?.cliente ?? 'Assistência Técnica EEEP',
        equipamento: missaoBase.ordemServico?.equipamento ?? 'Estação Desktop ATX',
        relato: `[Defeito Sorteado: ${infoDefeito.titulo}] ${infoDefeito.relatoCliente}`,
      },
      estadoInicial: { ...missaoBase.estadoInicial, pecasInstaladas: semEps },
      passos,
    };
  }

  if (defeito === 'cmos_fraca') {
    passos.push(
      {
        id: 'medir-cmos',
        descricao: 'Medir a tensão da bateria CMOS CR2032 com o Multímetro Digital',
        preRequisitos: [],
        acaoEsperada: {
          tipo: 'medir_multimetro',
          peca: 'multimetro-digital',
          em: 'ponto_bateria_cmos',
        },
      },
      {
        id: 'executar-clear-cmos',
        descricao: 'Com a fonte desligada (0) e ESD, executar o Clear CMOS (jumper CLR_CMOS)',
        preRequisitos: ['vestir-esd'],
        acaoEsperada: { tipo: 'executar_clear_cmos', peca: 'chave-fenda', em: 'ponto_clear_cmos' },
      },
      {
        id: 'trocar-bateria-cmos',
        descricao: 'Instalar a Bateria CR2032 3,0 V nova em ponto_bateria_cmos',
        preRequisitos: ['vestir-esd'],
        acaoEsperada: { tipo: 'encaixar', peca: 'bateria-cr2032', em: 'ponto_bateria_cmos' },
      },
      {
        id: 'ligar-fonte',
        descricao: 'Ligar a chave traseira da fonte para (I)',
        preRequisitos: [],
        acaoEsperada: { tipo: 'ligar_fonte', peca: 'fonte-500w', em: 'ponto_fonte' },
      },
      {
        id: 'acionar-power',
        descricao: 'Acionar Ligar PC (Power) e confirmar POST AA (OK)',
        preRequisitos: ['ligar-fonte'],
        acaoEsperada: {
          tipo: 'jump_power',
          peca: 'cabo-painel-frontal',
          em: 'ponto_f_panel_power',
        },
      },
      {
        id: 'emitir-laudo',
        descricao: 'Emitir o Laudo Técnico oficial com causa raiz, solução e orçamento',
        preRequisitos: ['executar-clear-cmos', 'trocar-bateria-cmos', 'acionar-power'],
        acaoEsperada: {
          tipo: 'emitir_laudo_tecnico',
          peca: 'monitor-virtual',
          em: 'ponto_monitor',
        },
      },
    );
    return {
      ...missaoBase,
      ordemServico: {
        cliente: missaoBase.ordemServico?.cliente ?? 'Assistência Técnica EEEP',
        equipamento: missaoBase.ordemServico?.equipamento ?? 'Estação Desktop ATX',
        relato: `[Defeito Sorteado: ${infoDefeito.titulo}] ${infoDefeito.relatoCliente}`,
      },
      estadoInicial: {
        ...missaoBase.estadoInicial,
        cmosCorrompido: true,
        tensaoCmosV: 1.8,
        pecasInstaladas: pecas,
      },
      passos,
    };
  }

  if (defeito === 'ram_defeituosa') {
    const comRamRuim = pecas.map((p) =>
      p.ponto === 'ponto_ram2' ? { ...p, pecaId: 'ram-ddr4-defeituosa' } : p,
    );
    passos.push(
      {
        id: 'ligar-fonte',
        descricao: 'Ligar a chave traseira da fonte para (I)',
        preRequisitos: [],
        acaoEsperada: { tipo: 'ligar_fonte', peca: 'fonte-500w', em: 'ponto_fonte' },
      },
      {
        id: 'acionar-power',
        descricao: 'Acionar Ligar PC (Power) para iniciar o diagnóstico na bancada',
        preRequisitos: ['ligar-fonte'],
        acaoEsperada: {
          tipo: 'jump_power',
          peca: 'cabo-painel-frontal',
          em: 'ponto_f_panel_power',
        },
      },
      {
        id: 'aprovar-memtest',
        descricao: 'Identificar o pente defeituoso no MemTest, substituir em ponto_ram2 e aprovar',
        preRequisitos: ['acionar-power'],
        acaoEsperada: { tipo: 'executar_memtest', peca: 'monitor-virtual', em: 'ponto_monitor' },
      },
      {
        id: 'emitir-laudo',
        descricao: 'Emitir o Laudo Técnico oficial com causa raiz, solução e orçamento',
        preRequisitos: ['aprovar-memtest'],
        acaoEsperada: {
          tipo: 'emitir_laudo_tecnico',
          peca: 'monitor-virtual',
          em: 'ponto_monitor',
        },
      },
    );
    return {
      ...missaoBase,
      ordemServico: {
        cliente: missaoBase.ordemServico?.cliente ?? 'Assistência Técnica EEEP',
        equipamento: missaoBase.ordemServico?.equipamento ?? 'Estação Desktop ATX',
        relato: `[Defeito Sorteado: ${infoDefeito.titulo}] ${infoDefeito.relatoCliente}`,
      },
      estadoInicial: { ...missaoBase.estadoInicial, pecasInstaladas: comRamRuim },
      passos,
    };
  }

  // ssd_smart
  const comSsdRuim = pecas.map((p) =>
    p.ponto === 'ponto_armazenamento' ? { ...p, pecaId: 'ssd-sata-defeituoso' } : p,
  );
  passos.push(
    {
      id: 'ligar-fonte',
      descricao: 'Ligar a chave traseira da fonte para (I)',
      preRequisitos: [],
      acaoEsperada: { tipo: 'ligar_fonte', peca: 'fonte-500w', em: 'ponto_fonte' },
    },
    {
      id: 'acionar-power',
      descricao: 'Acionar Ligar PC (Power) para iniciar o diagnóstico S.M.A.R.T.',
      preRequisitos: ['ligar-fonte'],
      acaoEsperada: {
        tipo: 'jump_power',
        peca: 'cabo-painel-frontal',
        em: 'ponto_f_panel_power',
      },
    },
    {
      id: 'aprovar-smart',
      descricao: 'Diagnosticar alerta S.M.A.R.T., substituir SSD em ponto_armazenamento e aprovar',
      preRequisitos: ['acionar-power'],
      acaoEsperada: { tipo: 'executar_smart', peca: 'monitor-virtual', em: 'ponto_monitor' },
    },
    {
      id: 'emitir-laudo',
      descricao: 'Emitir o Laudo Técnico oficial com causa raiz, solução e orçamento',
      preRequisitos: ['aprovar-smart'],
      acaoEsperada: {
        tipo: 'emitir_laudo_tecnico',
        peca: 'monitor-virtual',
        em: 'ponto_monitor',
      },
    },
  );
  return {
    ...missaoBase,
    ordemServico: {
      cliente: missaoBase.ordemServico?.cliente ?? 'Assistência Técnica EEEP',
      equipamento: missaoBase.ordemServico?.equipamento ?? 'Estação Desktop ATX',
      relato: `[Defeito Sorteado: ${infoDefeito.titulo}] ${infoDefeito.relatoCliente}`,
    },
    estadoInicial: { ...missaoBase.estadoInicial, pecasInstaladas: comSsdRuim },
    passos,
  };
}
