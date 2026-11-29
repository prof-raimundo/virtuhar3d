export type TipoPeca =
  | 'cpu'
  | 'cooler'
  | 'ram'
  | 'placa_mae'
  | 'fonte'
  | 'gabinete'
  | 'armazenamento'
  | 'gpu'
  | 'cabo'
  | 'ferramenta'
  | 'bancada'
  | 'monitor';

export type TipoRam = 'DDR3' | 'DDR4' | 'DDR5';
export type FormatoPlacaMae = 'ATX' | 'Micro-ATX' | 'Mini-ITX';
export type ConectorFonte = 'ATX_24P' | 'EPS_4P' | 'EPS_8P' | 'PCIE_6P' | 'PCIE_8P' | 'SATA';
export type ModoMissao = 'guiado' | 'livre' | 'avaliacao';

export interface PecaBase {
  id: string;
  tipo: TipoPeca;
  nome: string;
  modelo3d: string;
  pontosDeEncaixe: string[];
  sensivelESD: boolean;
  consumoW: number;
  precoBrl?: number;
  descricao: string;
  textoAlternativo: string;
}

export interface PecaCpu extends PecaBase {
  tipo: 'cpu';
  atributos: {
    soquete: string;
    frequenciaGhz?: number;
    nucleos?: number;
  };
}

export interface PecaCooler extends PecaBase {
  tipo: 'cooler';
  atributos: {
    soquetesCompativeis: string[];
    alturaMm: number;
    potenciaTermicaW: number;
    conector?: string;
  };
}

export interface PecaRam extends PecaBase {
  tipo: 'ram';
  atributos: {
    tipo: TipoRam;
    capacidadeGB: number;
    frequenciaMhz?: number;
  };
}

export interface PecaPlacaMae extends PecaBase {
  tipo: 'placa_mae';
  atributos: {
    soquete: string;
    formato: FormatoPlacaMae;
    tipoRam: TipoRam;
    slotsRam: number;
    slotsPcie: number;
    interfacesArmazenamento: Array<'SATA' | 'M.2'>;
    saidaVideo: boolean;
    conectoresEnergia: Array<'ATX_24P' | 'EPS_4P' | 'EPS_8P'>;
  };
}

export type TipoTensaoFonte = 'manual' | 'automatica';
export type PadraoTomada = 'NBR14136' | 'NEMA';

export interface PecaFonte extends PecaBase {
  tipo: 'fonte';
  atributos: {
    potenciaW: number;
    conectores: ConectorFonte[];
    tipoTensao?: TipoTensaoFonte;
    tensaoPadraoV?: 115 | 230;
  };
}

export interface PecaGabinete extends PecaBase {
  tipo: 'gabinete';
  atributos: {
    formatosAceitos: FormatoPlacaMae[];
    alturaMaxCoolerMm: number;
    comprimentoMaxGpuMm?: number;
  };
}

export interface PecaArmazenamento extends PecaBase {
  tipo: 'armazenamento';
  atributos: {
    interface: 'SATA' | 'M.2' | 'USB';
    capacidadeGB?: number;
  };
}

export interface PecaGpu extends PecaBase {
  tipo: 'gpu';
  atributos: {
    exigeEnergiaPcie: boolean;
    conectorEnergiaPcie?: 'PCIE_6P' | 'PCIE_8P';
    slot: 'PCIe_x16';
    comprimentoMm?: number;
  };
}

export interface PecaCabo extends PecaBase {
  tipo: 'cabo';
  atributos: {
    categoria:
      | 'energia_atx24'
      | 'energia_eps'
      | 'energia_pcie'
      | 'energia_ac'
      | 'video'
      | 'sata'
      | 'esd'
      | 'painel_frontal';
    interface: string;
    padraoTomada?: PadraoTomada;
  };
}

export interface PecaFerramenta extends PecaBase {
  tipo: 'ferramenta';
  atributos: {
    funcao:
      | 'esd_protecao'
      | 'pasta_termica'
      | 'jump_power'
      | 'parafusar'
      | 'espelho_traseiro'
      | 'espacadores'
      | 'bateria_cmos'
      | 'placa_diagnostico_post'
      | 'multimetro';
  };
}

export interface PecaInfra extends PecaBase {
  tipo: 'bancada' | 'monitor';
  atributos: {
    papel: string;
    entradasVideo?: string[];
  };
}

export type PecaCatalogo =
  | PecaCpu
  | PecaCooler
  | PecaRam
  | PecaPlacaMae
  | PecaFonte
  | PecaGabinete
  | PecaArmazenamento
  | PecaGpu
  | PecaCabo
  | PecaFerramenta
  | PecaInfra;

export interface RegrasParametros {
  fonte: {
    margemSegurancaPercentual: number;
  };
  esd: {
    pontuacaoMaxima: number;
    descontoPorViolacao: number;
    tiposSensiveis: Array<'cpu' | 'ram' | 'placa_mae' | 'gpu' | 'armazenamento'>;
  };
  ordem: {
    pontuacaoMaxima: number;
    descontoPorErro: number;
  };
  compatibilidade: {
    pontuacaoMaxima: number;
    descontoPorErro: number;
  };
  tempo: {
    pontuacaoMaxima: number;
    multiplicadorLimiteZero: number;
  };
  modoGuiado: {
    descontoPorDica: number;
    descontoMaximoDicas: number;
  };
  aprovacao: {
    notaMinima: number;
  };
  niveis: Array<{
    nome: string;
    pontosMinimos: number;
  }>;
}

export interface PassoMissaoDefinicao {
  id: string;
  descricao: string;
  preRequisitos: string[];
  acaoEsperada: {
    tipo:
      | 'vestir_esd'
      | 'encaixar'
      | 'aplicar_pasta'
      | 'instalar_espacadores'
      | 'conectar_cabo'
      | 'desligar_fonte'
      | 'ligar_fonte'
      | 'jump_power'
      | 'inspecionar'
      | 'configurar_bios'
      | 'executar_backup'
      | 'particionar_disco'
      | 'instalar_so'
      | 'instalar_software'
      | 'desinstalar_software'
      | 'configurar_bios_avancada'
      | 'instalar_driver'
      | 'configurar_seguranca_sistema'
      | 'executar_teste_estresse'
      | 'atualizar_bios_usb'
      | 'reparar_boot_uefi'
      | 'diagnosticar_servico_sistema'
      | 'medir_multimetro'
      | 'executar_clear_cmos'
      | 'executar_memtest'
      | 'executar_smart'
      | 'emitir_laudo_tecnico';
    peca: string;
    em: string;
  };
  dica?: string;
}

export interface MissaoDefinicao {
  id: string;
  titulo: string;
  tempoReferenciaSeg: number;
  orcamentoMaxBrl?: number;
  ordemServico?: {
    cliente: string;
    equipamento: string;
    relato: string;
  };
  estadoInicial: {
    esdColocada: boolean;
    fonteLigada: boolean;
    tensaoSeletorFonte?: 115 | 230;
    pastaTermicaAplicada?: boolean;
    espacadoresInstalados?: boolean;
    cmosCorrompido?: boolean;
    tensaoCmosV?: number;
    sorteioDefeitoHabilitado?: boolean;
    pecasInstaladas: Array<{ pecaId: string; ponto: string }>;
  };
  passos: PassoMissaoDefinicao[];
}

export interface EstadoBancada {
  esdColocada: boolean;
  esdRetiradaDurantePratica?: boolean;
  fonteLigada: boolean;
  tensaoSeletorFonte?: 115 | 230;
  tomadaConectadaPonto?: string | null;
  fonteDanificadaSobretensao?: boolean;
  pastaTermicaAplicada: boolean;
  espacadoresInstalados: boolean;
  instaladas: Record<string, string>;
  passosConcluidos: string[];
  violacoesEsd: number;
  errosOrdem: number;
  pecasRecusadasCompatibilidade: string[];
  dicasUsadas: number;
  modo: ModoMissao;
  postExibido: boolean;
  ordemBootAtual?: string[];
  backupRealizado?: boolean;
  discoParticionado?: boolean;
  soInstalado?: string | null;
  softwaresInstalados?: string[];
  softwaresRemovidos?: string[];
  biosAvancada?: {
    modoSata: 'AHCI' | 'IDE';
    virtualizacaoVtx: boolean;
    perfilXmp: boolean;
    secureBoot: boolean;
  };
  driversInstalados?: string[];
  segurancaSistema?: {
    perfilUsuarioAluno: 'padrao' | 'administrador';
    firewallAtivo: boolean;
    atualizacoesAutomaticas: boolean;
  };
  testeEstresseAprovado?: boolean;
  biosAtualizada?: boolean;
  bootUefiReparado?: boolean;
  processosEncerrados?: string[];
  cmosCorrompido?: boolean;
  cmosResetado?: boolean;
  tensaoCmosV?: number;
  bateriaCmosMedida?: boolean;
  memtestAprovado?: boolean;
  smartAprovado?: boolean;
  laudoEmitido?: boolean;
  defeitoSorteado?: DefeitoSorteavelId | null;
}

export type DefeitoSorteavelId = 'sem_eps' | 'ram_defeituosa' | 'cmos_fraca' | 'ssd_smart';

export interface CodigoPostHexInfo {
  codigo: string;
  titulo: string;
  descricao: string;
  critico: boolean;
}

export interface ResultadoMemTest {
  aprovado: boolean;
  slots: Array<{
    ponto: string;
    pecaId: string;
    nome: string;
    erros: number;
    status: 'ok' | 'falha';
  }>;
  resumo: string;
}

export interface ResultadoSmart {
  aprovado: boolean;
  discoNome: string;
  saudePct: number;
  setoresRealocados: number;
  temperaturaC: number;
  status: 'saudavel' | 'critico';
  resumo: string;
}

export interface DetalhamentoEnergiaItem {
  ponto: string;
  pecaId: string;
  nome: string;
  tipo: TipoPeca;
  consumoW: number;
  percentualFonte: number;
}

export type LedDebugEstado = 'off' | 'cpu' | 'dram' | 'vga' | 'boot' | 'ok';

export interface ResumoOrcamentoBancada {
  totalBrl: number;
  consumoTotalW: number;
  fontePotenciaW: number;
  margemFonteRecomendadaW: number;
  margemFonteOk: boolean;
  dualChannelAtivo: boolean;
  ramTotalGb: number;
  itens: Array<{ ponto: string; pecaId: string; nome: string; precoBrl: number; consumoW: number }>;
}

export interface ResultadoTesteEstresse {
  aprovado: boolean;
  temperaturaIdleC: number;
  temperaturaLoadC: number;
  rpmCooler: number;
  throttling: boolean;
  fatorDesempenhoPct: number;
  scoreBenchmark: number;
  status: 'otimo' | 'alerta' | 'throttling';
  diagnostico: string;
  comoCorrigir?: string;
}

export interface DicaDiagnosticoGuiado {
  sintoma: string;
  ledDebug: LedDebugEstado;
  perguntasTecnicas: string[];
  proximoTesteSugerido: string;
  causaRaizResumo?: string;
}

export type TipoErroRegra = 'compatibilidade' | 'ordem' | 'esd' | 'energia' | 'montagem';

export type OrientacaoEncaixe = 0 | 90 | 180 | 270;

export type SubcodigoRegra =
  | 'sem_pulseira_esd'
  | 'pulseira_esd_retirada'
  | 'soquete_incompativel'
  | 'tipo_incompativel'
  | 'slots_esgotados'
  | 'ponto_ocupado'
  | 'formato_incompativel'
  | 'altura_excedida'
  | 'potencia_insuficiente'
  | 'cabos_obrigatorios_ausentes'
  | 'conector_ausente'
  | 'interface_incompativel'
  | 'slots_pcie_esgotados'
  | 'energia_pcie_ausente'
  | 'conector_incompativel'
  | 'ponto_invalido'
  | 'orientacao_incorreta'
  | 'pino_painel_incorreto'
  | 'ferramenta_invalida'
  | 'fonte_ausente'
  | 'chave_desligada'
  | 'conjunto_minimo'
  | 'sem_video'
  | 'pre_requisito'
  | 'pasta_sem_cpu'
  | 'cooler_sem_cpu'
  | 'cooler_sem_pasta'
  | 'espacadores_ausentes'
  | 'fonte_ligada_ao_cabear'
  | 'cooler_ausente'
  | 'fonte_nao_posicionada'
  | 'padrao_tomada_incompativel'
  | 'sobretensao_fonte'
  | 'subtensao_fonte'
  | 'backup_ausente'
  | 'boot_usb_ausente'
  | 'tabela_particao_invalida'
  | 'particoes_obrigatorias_ausentes'
  | 'origem_software_nao_confiavel'
  | 'software_nao_instalado'
  | 'so_nao_instalado'
  | 'bios_sata_modo_legado'
  | 'bios_recursos_desativados'
  | 'driver_incompativel'
  | 'driver_origem_insegura'
  | 'privilegio_excessivo'
  | 'firewall_desativado'
  | 'superaquecimento_throttling'
  | 'orcamento_excedido'
  | 'fluxo_ar_invertido'
  | 'usb_ausente'
  | 'bios_arquivo_invalido'
  | 'servico_critico_sistema'
  | 'comprimento_gpu_excedido'
  | 'cmos_corrompido'
  | 'bateria_cmos_fraca'
  | 'clear_cmos_fonte_ligada'
  | 'ram_defeituosa_memtest'
  | 'ssd_falha_smart'
  | 'laudo_incompleto'
  | 'reparo_pendente_laudo';

export interface ResultadoRegra {
  permitido: boolean;
  regraId?: string;
  subcodigo?: SubcodigoRegra;
  tipoErro?: TipoErroRegra;
  mensagem: string;
  comoCorrigir?: string;
  postExibido?: boolean;
}

export type OrigemSoftware =
  'oficial_livre' | 'oficial_proprietario' | 'nao_oficial_adware' | 'pirata_crack';

export type AcaoBancada =
  | { tipo: 'vestir_esd' }
  | { tipo: 'retirar_esd' }
  | { tipo: 'encaixar'; pecaId: string; ponto: string; orientacao?: OrientacaoEncaixe }
  | { tipo: 'retirar'; ponto: string }
  | { tipo: 'aplicar_pasta' }
  | { tipo: 'instalar_espacadores' }
  | { tipo: 'conectar_cabo'; pecaId: string; ponto: string }
  | { tipo: 'alternar_fonte'; ligada: boolean }
  | { tipo: 'selecionar_tensao_fonte'; tensao: 115 | 230 }
  | { tipo: 'jump_power'; ponto?: string; ferramentaId?: string }
  | { tipo: 'inspecionar'; pecaId: string; ponto: string }
  | { tipo: 'configurar_bios'; ordemBoot: string[] }
  | { tipo: 'executar_backup'; destino: string }
  | {
      tipo: 'particionar_disco';
      tabela: 'GPT' | 'MBR';
      efiMb: number;
      raizGb: number;
      formatoRaiz: 'ext4' | 'ntfs' | 'fat32';
    }
  | { tipo: 'instalar_so'; sistema: string; usuario: string; fuso: string }
  | { tipo: 'instalar_software'; pacoteId: string; nome: string; origem: OrigemSoftware }
  | { tipo: 'desinstalar_software'; pacoteId: string; nome: string }
  | {
      tipo: 'configurar_bios_avancada';
      modoSata: 'AHCI' | 'IDE';
      virtualizacaoVtx: boolean;
      perfilXmp: boolean;
      secureBoot: boolean;
    }
  | {
      tipo: 'instalar_driver';
      driverId: string;
      nome: string;
      dispositivo: 'chipset' | 'gpu' | 'audio';
      arquitetura: '64-bit' | '32-bit';
      oficial: boolean;
      compativelHardware: boolean;
    }
  | {
      tipo: 'configurar_seguranca_sistema';
      perfilUsuarioAluno: 'padrao' | 'administrador';
      firewallAtivo: boolean;
      atualizacoesAutomaticas: boolean;
    }
  | { tipo: 'executar_teste_estresse' }
  | {
      tipo: 'atualizar_bios_usb';
      arquivoBios: string;
      imagemOficial: boolean;
      compativelPlaca: boolean;
    }
  | {
      tipo: 'reparar_boot_uefi';
      particaoEfiSelecionada: string;
      reinstalarGrub: boolean;
    }
  | {
      tipo: 'diagnosticar_servico_sistema';
      processoId: string;
      nome: string;
      criticoSistema: boolean;
      anomalo: boolean;
    }
  | { tipo: 'medir_multimetro'; alvo: 'bateria_cmos' | 'fonte_12v' }
  | { tipo: 'executar_clear_cmos' }
  | { tipo: 'executar_memtest' }
  | { tipo: 'executar_smart' }
  | {
      tipo: 'emitir_laudo_tecnico';
      causaRaiz: string;
      solucaoAplicada: string;
      parecerFinal: 'aprovado_entrega' | 'aguardando_peca';
    }
  | { tipo: 'usar_dica'; passoId?: string };

export interface RelatorioPontuacao {
  notaTotal: number;
  notaEsd: number;
  notaOrdem: number;
  notaCompatibilidade: number;
  notaTempo: number;
  descontoDicas: number;
  aprovado: boolean;
  entraNoRanking: boolean;
}
