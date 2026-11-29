import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Gauge,
  HelpCircle,
  Info,
  Laptop,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Power,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Sliders,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  DEFEITOS_SORTEAVEIS,
  MOTOR_REGRAS_VERSAO,
  TOMADAS_ELETRICAS,
  aplicarDefeitoSorteado,
  calcularDetalhamentoEnergia,
  calcularOrcamentoBancada,
  calcularPontuacao,
  criarEstadoInicial,
  criarEventoQuestaoRespondida,
  criarEventoSessaoConcluida,
  criarEventoSessaoIniciada,
  derivarEventos,
  diagnosticarLedDebug,
  executarAcaoBancada,
  gerarDiagnosticoAssistido,
  obterCodigoPostHex,
  serializarEventoParaApi,
  type AcaoBancada,
  type DefeitoSorteavelId,
  type EstadoBancada,
  type ModoMissao,
  type OrientacaoEncaixe,
  type PecaCatalogo,
  type RegrasParametros,
  type ResultadoRegra,
} from '@virtuhar3d/rules';
import {
  ApiError,
  concluirSessao,
  enviarEventosLote,
  type CartaoPedagogicoItem,
  type EventoSessaoPayload,
  type MissaoCompleta,
  type QuestaoItem,
  type RelatorioConcluido,
  type RespostaQuestaoPayload,
} from '../api/client.js';
import { classificarBipeDiagnostico, emitAudioCue } from '../audio/biosAudio.js';
import { BiosSetupModal, montarDispositivosBootPadrao, type BiosTab } from './BiosSetupModal.js';
import { ConfiguracaoSistemaModal } from './ConfiguracaoSistemaModal.js';
import { DiagnosticoSoftwareModal } from './DiagnosticoSoftwareModal.js';
import { LaudoTecnicoModal } from './LaudoTecnicoModal.js';
import { SistemaVirtualModal } from './SistemaVirtualModal.js';
import { registerTestModeBridge } from '../testing/testModeBridge.js';
import {
  BancadaScene,
  SNAP_POINTS_WORLD,
  type BenchmarkMetrics,
  type GlbPrototypeStatus,
} from '../three/BancadaScene.js';
import { embaralharOpcoes } from '../utils/shuffleOptions.js';

const PONTOS_INTERNOS_NAO_SELECIONAVEIS = new Set([
  'ponto_placa_mae',
  'ponto_monitor',
  'ponto_gabinete',
  'ponto_hdmi_monitor',
  'ponto_saida_24pinos',
  'ponto_saida_eps',
  'ponto_saida_pcie',
  'ponto_saida_sata',
  'ponto_sata_ssd',
  'ponto_botao_power',
]);

const PONTOS_SELECIONAVEIS = Object.keys(SNAP_POINTS_WORLD).filter(
  (p) => !PONTOS_INTERNOS_NAO_SELECIONAVEIS.has(p),
);

function formatarRotuloPonto(ponto: string): string {
  const infoTomada = TOMADAS_ELETRICAS[ponto];
  if (infoTomada) {
    return `${infoTomada.rotulo} (${ponto})`;
  }
  return ponto;
}

interface BancadaWorkspaceProps {
  sessaoId: string;
  missao: MissaoCompleta;
  pecas: PecaCatalogo[];
  regras: RegrasParametros;
  questoes?: QuestaoItem[];
  modo: ModoMissao;
  onExitToTrail: () => void;
  onSessionCompleted: (relatorio: RelatorioConcluido) => void;
}

export function BancadaWorkspace({
  sessaoId,
  missao: missaoProp,
  pecas,
  regras,
  questoes = [],
  modo,
  onExitToTrail,
  onSessionCompleted,
}: BancadaWorkspaceProps) {
  const catalogo = useMemo(() => {
    const mapa: Record<string, PecaCatalogo> = {};
    for (const peca of pecas) {
      mapa[peca.id] = peca;
    }
    return mapa;
  }, [pecas]);

  const [defeitoSorteado, setDefeitoSorteado] = useState<DefeitoSorteavelId | null>(() => {
    if (!missaoProp.estadoInicial.sorteioDefeitoHabilitado) {
      return null;
    }
    const idx =
      sessaoId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
      DEFEITOS_SORTEAVEIS.length;
    return DEFEITOS_SORTEAVEIS[idx]?.id ?? 'cmos_fraca';
  });

  const missao = useMemo(() => {
    if (!defeitoSorteado) {
      return missaoProp;
    }
    const aplicada = aplicarDefeitoSorteado(missaoProp, defeitoSorteado);
    return {
      ...missaoProp,
      ordemServico: aplicada.ordemServico ?? missaoProp.ordemServico,
      estadoInicial: aplicada.estadoInicial,
      passos: aplicada.passos,
    };
  }, [missaoProp, defeitoSorteado]);

  const pecasIniciaisMapa = useMemo(() => {
    const mapa: Record<string, string> = {};
    for (const item of missao.estadoInicial.pecasInstaladas) {
      mapa[item.ponto] = item.pecaId;
    }
    return mapa;
  }, [missao]);

  const [estado, setEstado] = useState<EstadoBancada>(() => criarEstadoInicial(missao, modo));
  const [selectedPecaId, setSelectedPecaId] = useState<string | null>(null);
  const [selectedOrientacao, setSelectedOrientacao] = useState<OrientacaoEncaixe>(0);
  const [selectedInstalledPonto, setSelectedInstalledPonto] = useState<string | null>(null);
  const [activeSnapPoint, setActiveSnapPoint] = useState<string | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [ultimoResultado, setUltimoResultado] = useState<ResultadoRegra | null>(null);
  const [legendaAudio, setLegendaAudio] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const [dicaAtual, setDicaAtual] = useState<string | null>(null);
  const [cartoesDispensados, setCartoesDispensados] = useState<string[]>([]);
  const [benchmark, setBenchmark] = useState<BenchmarkMetrics | null>(null);
  const [glbStatus, setGlbStatus] = useState<GlbPrototypeStatus | null>(null);
  const [elapsedSeg, setElapsedSeg] = useState(0);
  const [painelPecasAberto, setPainelPecasAberto] = useState(true);
  const [painelPassosAberto, setPainelPassosAberto] = useState(true);

  // Modais de BIOS/UEFI, Sistema Virtual V2, Configuração V3, Diagnóstico V4 e Bancada de Reparo V5
  const [biosAberta, setBiosAberta] = useState(false);
  const [biosAbaInicial, setBiosAbaInicial] = useState<BiosTab>('hardware');
  const [sistemaAberto, setSistemaAberto] = useState(false);
  const [configAberta, setConfigAberta] = useState(false);
  const [diagSoftwareAberto, setDiagSoftwareAberto] = useState(false);
  const [laudoAberto, setLaudoAberto] = useState(false);
  const [mostrarFluxoAr, setMostrarFluxoAr] = useState(true);
  const [vistaExplodida, setVistaExplodida] = useState(false);
  const [mostrarPowerBreakdown, setMostrarPowerBreakdown] = useState(false);
  const [sintomaTriagem, setSintomaTriagem] = useState<
    'nao_liga' | 'sem_video' | 'intermitente' | 'sem_boot'
  >('sem_video');
  const [assistenteDiagnosticoAberto, setAssistenteDiagnosticoAberto] = useState(false);
  const [ordemBootSalva, setOrdemBootSalva] = useState<string[] | null>(null);

  const ehMissaoV2Sistema =
    missao.trilha === 'instalacao_software' || missao.trilha === 'instalacao_so';
  const ehMissaoV3Config = missao.versao === 'V3' && missao.trilha === 'configuracao';
  const ehMissaoReparo = missao.trilha === 'reparo_hardware';
  const ehMissaoDiagnostico =
    missao.trilha === 'diagnostico' || ehMissaoReparo || missao.id === 'M03' || missao.id === 'M05';
  const temDiagnosticoSoftware = missao.passos.some(
    (p) => p.acaoEsperada.tipo === 'diagnosticar_servico_sistema',
  );
  const temMultimetroOuCmos =
    ehMissaoReparo &&
    (missao.passos.some(
      (p) =>
        p.acaoEsperada.tipo === 'medir_multimetro' || p.acaoEsperada.tipo === 'executar_clear_cmos',
    ) ||
      Boolean(missaoProp.estadoInicial.sorteioDefeitoHabilitado));

  const trocarDefeitoSorteado = useCallback(
    (novoDefeito: DefeitoSorteavelId) => {
      setDefeitoSorteado(novoDefeito);
      const aplicada = aplicarDefeitoSorteado(missaoProp, novoDefeito);
      setEstado(criarEstadoInicial(aplicada, modo));
      setUltimoResultado({
        permitido: true,
        mensagem: `Novo cenário de Bancada de Reparo carregado: ${DEFEITOS_SORTEAVEIS.find((d) => d.id === novoDefeito)?.titulo ?? novoDefeito}.`,
      });
    },
    [missaoProp, modo],
  );

  const abrirBios = useCallback((aba: BiosTab = 'hardware') => {
    setBiosAbaInicial(aba);
    setBiosAberta(true);
  }, []);

  // Modal de finalização, questões de verificação e autoavaliação (Doc 8, Seção 6)
  const [modalAutoavaliacao, setModalAutoavaliacao] = useState(false);
  const [respostasQuiz, setRespostasQuiz] = useState<Record<string, number>>({});
  const [tentativasQuiz, setTentativasQuiz] = useState<Record<string, number>>({});
  const modalAbertoEmRef = useRef<number>(Date.now());
  const [explica, setExplica] = useState('');
  const [executa, setExecuta] = useState('');
  const [revisar, setRevisar] = useState('');
  const [concluindo, setConcluindo] = useState(false);
  const [erroConclusao, setErroConclusao] = useState<string | null>(null);

  const estadoRef = useRef(estado);
  estadoRef.current = estado;

  const startedAtMsRef = useRef(Date.now());
  const seqRef = useRef(1);
  const eventQueueRef = useRef<EventoSessaoPayload[]>([]);

  const questoesEmbaralhadas = useMemo(() => {
    const mapa: Record<string, ReturnType<typeof embaralharOpcoes>> = {};
    for (const q of questoes) {
      mapa[q.id] = embaralharOpcoes(q.opcoes, `${sessaoId}-${q.id}`);
    }
    return mapa;
  }, [questoes, sessaoId]);

  useEffect(() => {
    const evInicio = criarEventoSessaoIniciada({
      sessaoId,
      seq: seqRef.current++,
      instanteMs: 0,
      missaoId: missao.id,
      modo,
      versaoMotor: MOTOR_REGRAS_VERSAO,
      versaoConteudo: '1.0.0',
    });
    eventQueueRef.current.push(serializarEventoParaApi(evInicio));
  }, [sessaoId, missao.id, modo]);

  const todosPassosConcluidos = estado.passosConcluidos.length >= missao.passos.length;
  const missaoProntaParaConcluir =
    missao.id === 'M00' ? todosPassosConcluidos : estado.postExibido && todosPassosConcluidos;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeg((prev) => (missaoProntaParaConcluir ? prev : prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [missaoProntaParaConcluir]);

  const flushEvents = useCallback(async () => {
    if (eventQueueRef.current.length === 0) {
      return;
    }
    const lote = eventQueueRef.current.splice(0, eventQueueRef.current.length);
    try {
      await enviarEventosLote(sessaoId, lote);
    } catch {
      // Reenfileira em caso de falha momentânea na rede local sem travar o aluno
      eventQueueRef.current.unshift(...lote);
    }
  }, [sessaoId]);

  // Envio periódico em lote a cada 5 segundos (ADR-10)
  useEffect(() => {
    const interval = window.setInterval(() => {
      void flushEvents();
    }, 5000);
    return () => {
      window.clearInterval(interval);
    };
  }, [flushEvents]);

  const aplicarAcao = useCallback(
    (acao: AcaoBancada): ResultadoRegra => {
      const estadoAntes = estadoRef.current;
      const passoAtualId = missao.passos.find(
        (p) => !estadoAntes.passosConcluidos.includes(p.id),
      )?.id;
      const { novoEstado, resultado } = executarAcaoBancada(
        acao,
        estadoAntes,
        catalogo,
        regras,
        missao,
      );
      estadoRef.current = novoEstado;
      setEstado(novoEstado);
      setUltimoResultado(resultado);

      const instanteMs = Math.max(0, Date.now() - startedAtMsRef.current);
      const { eventos, proximoSeq } = derivarEventos({
        sessaoId,
        seqInicial: seqRef.current,
        instanteMs,
        passoAtualId,
        acao,
        estadoAntes,
        resultado,
        estadoDepois: novoEstado,
      });
      seqRef.current = proximoSeq;
      for (const ev of eventos) {
        eventQueueRef.current.push(serializarEventoParaApi(ev));
      }

      if (!resultado.permitido) {
        const cueErro =
          acao.tipo === 'jump_power' || acao.tipo === 'alternar_fonte'
            ? classificarBipeDiagnostico(resultado, novoEstado, catalogo)
            : 'erro';
        setLegendaAudio(emitAudioCue(cueErro, audioMuted));
      } else if (resultado.postExibido) {
        setLegendaAudio(emitAudioCue('post_ok', audioMuted));
      } else if (
        acao.tipo === 'encaixar' ||
        acao.tipo === 'conectar_cabo' ||
        acao.tipo === 'vestir_esd' ||
        acao.tipo === 'aplicar_pasta' ||
        acao.tipo === 'instalar_espacadores' ||
        acao.tipo === 'inspecionar' ||
        acao.tipo === 'executar_backup' ||
        acao.tipo === 'particionar_disco' ||
        acao.tipo === 'instalar_so' ||
        acao.tipo === 'instalar_software' ||
        acao.tipo === 'desinstalar_software' ||
        acao.tipo === 'configurar_bios_avancada' ||
        acao.tipo === 'instalar_driver' ||
        acao.tipo === 'configurar_seguranca_sistema' ||
        acao.tipo === 'executar_teste_estresse' ||
        acao.tipo === 'atualizar_bios_usb' ||
        acao.tipo === 'reparar_boot_uefi' ||
        acao.tipo === 'diagnosticar_servico_sistema'
      ) {
        setLegendaAudio(emitAudioCue('encaixe', audioMuted));
      }

      if (resultado.permitido) {
        setSelectedPecaId(null);
        setSelectedOrientacao(0);
        setActiveSnapPoint(null);
      }

      return resultado;
    },
    [catalogo, regras, missao, sessaoId, audioMuted],
  );

  const reiniciarBancada = useCallback(() => {
    setEstado(criarEstadoInicial(missao, modo));
    setSelectedPecaId(null);
    setSelectedOrientacao(0);
    setSelectedInstalledPonto(null);
    setActiveSnapPoint(null);
    setUltimoResultado(null);
    setLegendaAudio(null);
    setDicaAtual(null);
    setElapsedSeg(0);
    startedAtMsRef.current = Date.now();
  }, [missao, modo]);

  const handleSnapAttempt = useCallback(
    (pecaId: string, ponto: string, orientacaoOverride?: OrientacaoEncaixe): ResultadoRegra => {
      const peca = catalogo[pecaId];
      if (!peca) {
        return { permitido: false, mensagem: `Peça ${pecaId} não encontrada.` };
      }

      if (pecaId === 'pulseira-esd') {
        return aplicarAcao({ tipo: 'vestir_esd' });
      }
      if (pecaId === 'pasta-termica') {
        return aplicarAcao({ tipo: 'aplicar_pasta' });
      }
      if (pecaId === 'espacadores-atx') {
        return aplicarAcao({ tipo: 'instalar_espacadores' });
      }
      if (pecaId === 'chave-fenda') {
        return aplicarAcao({ tipo: 'jump_power', ponto, ferramentaId: 'chave-fenda' });
      }
      if (peca.tipo === 'cabo') {
        return aplicarAcao({ tipo: 'conectar_cabo', pecaId, ponto });
      }
      if (
        peca.tipo === 'placa_mae' &&
        estadoRef.current.instaladas['ponto_placa_mae'] === pecaId &&
        missao.passos.some(
          (p) => p.acaoEsperada.tipo === 'inspecionar' && p.acaoEsperada.peca === pecaId,
        )
      ) {
        return aplicarAcao({ tipo: 'inspecionar', pecaId, ponto: 'ponto_placa_mae' });
      }
      const orientacaoFinal =
        orientacaoOverride ??
        (peca.tipo === 'cpu' || peca.tipo === 'ram' || peca.id === 'fan-120mm'
          ? selectedOrientacao
          : 0);
      return aplicarAcao({ tipo: 'encaixar', pecaId, ponto, orientacao: orientacaoFinal });
    },
    [aplicarAcao, catalogo, missao.passos, selectedOrientacao],
  );

  const handleSelectTrayPart = (pecaId: string) => {
    setSelectedInstalledPonto(null);
    setSelectedOrientacao(0);

    // Em missões V2 (M07/M08) ou V3 (M09/M10), clicar no Monitor na bandeja abre diretamente o painel correspondente
    if (pecaId === 'monitor-virtual' && (ehMissaoV2Sistema || ehMissaoV3Config)) {
      if (estadoRef.current.postExibido) {
        if (ehMissaoV2Sistema) {
          setSistemaAberto(true);
        } else {
          const prox = missao.passos.find(
            (p) => !estadoRef.current.passosConcluidos.includes(p.id),
          );
          if (prox?.acaoEsperada.tipo === 'configurar_bios_avancada') {
            abrirBios('avancado');
          } else {
            setConfigAberta(true);
          }
        }
      } else {
        setUltimoResultado({
          permitido: false,
          mensagem:
            'O monitor ainda está sem sinal. Ligue a chave da fonte (I) e clique em "Ligar PC (Power)" na barra superior.',
          comoCorrigir: ehMissaoV3Config
            ? 'Acione primeiro "Fonte: Desligada (0)" e depois "Ligar PC (Power)" para abrir o Setup BIOS ou Configuração do Sistema.'
            : 'Acione primeiro "Fonte: Desligada (0)" e depois "Ligar PC (Power)" para abrir o Sistema / Instalador.',
        });
      }
      return;
    }

    // Em M00, selecionar a placa-mãe já posicionada sobre a bancada permite inspecionar diretamente
    const precisaInspecionar = missao.passos.some(
      (p) =>
        p.acaoEsperada.tipo === 'inspecionar' &&
        p.acaoEsperada.peca === pecaId &&
        !estadoRef.current.passosConcluidos.includes(p.id),
    );
    if (precisaInspecionar && estadoRef.current.instaladas['ponto_placa_mae'] === pecaId) {
      aplicarAcao({ tipo: 'inspecionar', pecaId, ponto: 'ponto_placa_mae' });
      return;
    }

    setSelectedPecaId(pecaId);
    const peca = catalogo[pecaId];
    const primeiroPonto =
      peca?.tipo === 'placa_mae'
        ? 'ponto_placa_mae'
        : peca?.tipo === 'fonte'
          ? 'ponto_fonte'
          : peca?.tipo === 'gpu'
            ? 'ponto_pcie1'
            : (peca?.pontosDeEncaixe[0] ?? PONTOS_SELECIONAVEIS[0] ?? null);
    setActiveSnapPoint(primeiroPonto);
  };

  const handleSelectInstalled = useCallback(
    (ponto: string, pecaId: string) => {
      setSelectedPecaId(null);

      // Clicar na tela do monitor 3D em V2 (M07/M08) ou V3 (M09/M10) abre o painel correspondente; nas demais abre Setup BIOS
      if (pecaId === 'monitor-virtual') {
        if (ehMissaoV2Sistema || ehMissaoV3Config) {
          if (estadoRef.current.postExibido) {
            if (ehMissaoV2Sistema) {
              setSistemaAberto(true);
            } else {
              const prox = missao.passos.find(
                (p) => !estadoRef.current.passosConcluidos.includes(p.id),
              );
              if (prox?.acaoEsperada.tipo === 'configurar_bios_avancada') {
                abrirBios('avancado');
              } else {
                setConfigAberta(true);
              }
            }
          } else {
            setUltimoResultado({
              permitido: false,
              mensagem:
                'Ligue a fonte (I) e pressione "Ligar PC (Power)" antes de acessar a tela do sistema.',
              comoCorrigir: 'Acione os botões na barra superior para energizar a estação.',
            });
          }
        } else if (estadoRef.current.postExibido && missao.id !== 'M00') {
          const prox = missao.passos.find(
            (p) => !estadoRef.current.passosConcluidos.includes(p.id),
          );
          if (prox?.acaoEsperada.tipo === 'diagnosticar_servico_sistema') {
            setDiagSoftwareAberto(true);
          } else if (
            prox?.acaoEsperada.tipo === 'atualizar_bios_usb' ||
            prox?.acaoEsperada.tipo === 'reparar_boot_uefi'
          ) {
            abrirBios('diagnostico_uefi');
          } else {
            abrirBios(
              prox?.acaoEsperada.tipo === 'executar_teste_estresse' ? 'termica' : 'hardware',
            );
          }
        }
        return;
      }

      // Se a missão tem passo de inspeção pendente para essa peça (ex.: M00 Passo 2), executa inspeção ao clicar em 3D
      const passoInspecaoPendente = missao.passos.find(
        (p) =>
          p.acaoEsperada.tipo === 'inspecionar' &&
          p.acaoEsperada.peca === pecaId &&
          !estadoRef.current.passosConcluidos.includes(p.id),
      );
      if (passoInspecaoPendente) {
        aplicarAcao({ tipo: 'inspecionar', pecaId, ponto });
        return;
      }

      setSelectedInstalledPonto(ponto);
      const peca = catalogo[pecaId];
      if (peca) {
        setUltimoResultado({
          permitido: true,
          mensagem: `Selecionado: ${peca.nome} (${ponto}). Pressione Delete para retirar se necessário.`,
        });
      }
    },
    [
      missao.id,
      missao.passos,
      ehMissaoV2Sistema,
      ehMissaoV3Config,
      abrirBios,
      aplicarAcao,
      catalogo,
    ],
  );

  const handleDeleteSelectedInstalled = useCallback(() => {
    if (!selectedInstalledPonto) {
      return;
    }
    if (selectedInstalledPonto === 'ponto_aterramento') {
      aplicarAcao({ tipo: 'retirar_esd' });
    } else {
      aplicarAcao({ tipo: 'retirar', ponto: selectedInstalledPonto });
    }
    setSelectedInstalledPonto(null);
  }, [selectedInstalledPonto, aplicarAcao]);

  const girarOrientacao = useCallback(() => {
    setSelectedOrientacao((prev) => ((prev + 90) % 360) as OrientacaoEncaixe);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' && selectedInstalledPonto) {
        e.preventDefault();
        handleDeleteSelectedInstalled();
      } else if (
        (e.key === 'r' || e.key === 'R') &&
        selectedPecaId &&
        (catalogo[selectedPecaId]?.tipo === 'cpu' ||
          catalogo[selectedPecaId]?.tipo === 'ram' ||
          selectedPecaId === 'fan-120mm')
      ) {
        e.preventDefault();
        girarOrientacao();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedInstalledPonto,
    handleDeleteSelectedInstalled,
    selectedPecaId,
    catalogo,
    girarOrientacao,
  ]);

  const pontuacao = useMemo(
    () => calcularPontuacao(estado, elapsedSeg, missao.tempoReferenciaSeg, regras),
    [estado, elapsedSeg, missao.tempoReferenciaSeg, regras],
  );

  useEffect(() => {
    registerTestModeBridge({
      enabled: true,
      getState: () => ({
        missaoId: missao.id,
        sessaoId,
        estado: estadoRef.current,
        pontuacao,
        ultimoResultado,
        benchmark,
        glbStatus,
      }),
      equipEsd: () => aplicarAcao({ tipo: 'vestir_esd' }),
      removeEsd: () => aplicarAcao({ tipo: 'retirar_esd' }),
      snapPart: (pecaId, pontoId, orientacao) => handleSnapAttempt(pecaId, pontoId, orientacao),
      inspectPart: (pecaId, pontoId) =>
        aplicarAcao({ tipo: 'inspecionar', pecaId, ponto: pontoId }),
      removePart: (pontoId) => aplicarAcao({ tipo: 'retirar', ponto: pontoId }),
      applyThermalPaste: () => aplicarAcao({ tipo: 'aplicar_pasta' }),
      installSpacers: () => aplicarAcao({ tipo: 'instalar_espacadores' }),
      toggleFonte: (ligada) => aplicarAcao({ tipo: 'alternar_fonte', ligada }),
      setFonteTensao: (tensao) => aplicarAcao({ tipo: 'selecionar_tensao_fonte', tensao }),
      runAction: (acao) => aplicarAcao(acao),
      triggerJumpPower: (pontoId) =>
        aplicarAcao({
          tipo: 'jump_power',
          ...(pontoId ? { ponto: pontoId } : {}),
          ...(missao.pecasDisponiveis.includes('chave-fenda')
            ? { ferramentaId: 'chave-fenda' }
            : {}),
        }),
      resetMission: () => reiniciarBancada(),
    });

    return () => registerTestModeBridge(null);
  }, [
    missao.id,
    missao.pecasDisponiveis,
    sessaoId,
    pontuacao,
    ultimoResultado,
    benchmark,
    glbStatus,
    aplicarAcao,
    handleSnapAttempt,
    reiniciarBancada,
  ]);

  const pecasDisponiveis = useMemo(
    () =>
      missao.pecasDisponiveis
        .map((id) => catalogo[id])
        .filter((p): p is PecaCatalogo => Boolean(p)),
    [missao.pecasDisponiveis, catalogo],
  );

  const pecaSelecionada = selectedPecaId ? catalogo[selectedPecaId] : undefined;

  const proximoPasso = useMemo(
    () => missao.passos.find((p) => !estado.passosConcluidos.includes(p.id)) ?? null,
    [missao.passos, estado.passosConcluidos],
  );

  const cartaoAtivo: CartaoPedagogicoItem | null = useMemo(() => {
    const passoAlvoId = proximoPasso?.id;
    return (
      missao.cartoes.find(
        (c) =>
          c.gatilhoPassoId &&
          (c.gatilhoPassoId === passoAlvoId ||
            estado.passosConcluidos.includes(c.gatilhoPassoId)) &&
          !cartoesDispensados.includes(`${c.tipo}-${c.titulo}`),
      ) ?? null
    );
  }, [missao.cartoes, proximoPasso, estado.passosConcluidos, cartoesDispensados]);

  const pedirDica = () => {
    if (modo !== 'guiado' || !proximoPasso) {
      return;
    }
    aplicarAcao({ tipo: 'usar_dica', passoId: proximoPasso.id });
    setDicaAtual(proximoPasso.dica ?? `Próxima etapa recomendada: ${proximoPasso.descricao}`);
  };

  const pontosParaPecaSelecionada = useMemo(() => {
    if (!pecaSelecionada) {
      return [];
    }
    if (pecaSelecionada.tipo === 'placa_mae') {
      return ['ponto_placa_mae'];
    }
    const extrasTomadas =
      pecaSelecionada.tipo === 'cabo' && pecaSelecionada.atributos.categoria === 'energia_ac'
        ? Object.keys(TOMADAS_ELETRICAS)
        : [];
    const base = new Set([
      ...pecaSelecionada.pontosDeEncaixe,
      ...extrasTomadas,
      ...PONTOS_SELECIONAVEIS,
    ]);
    return Array.from(base).filter((p) => !PONTOS_INTERNOS_NAO_SELECIONAVEIS.has(p));
  }, [pecaSelecionada]);

  const fonteInstalada = useMemo(() => {
    const id = estado.instaladas['ponto_fonte'];
    const peca = id ? catalogo[id] : undefined;
    return peca?.tipo === 'fonte' ? peca : undefined;
  }, [estado.instaladas, catalogo]);

  const temAlgumaFonte = useMemo(
    () =>
      Boolean(fonteInstalada) ||
      missao.pecasDisponiveis.some((id) => catalogo[id]?.tipo === 'fonte'),
    [fonteInstalada, missao.pecasDisponiveis, catalogo],
  );

  const ordemBootPadrao = useMemo(
    () => montarDispositivosBootPadrao(estado, catalogo),
    [estado, catalogo],
  );
  const ordemBootModal = ordemBootSalva ?? ordemBootPadrao;

  const ledDebugAtivo = useMemo(
    () => diagnosticarLedDebug(estado, ultimoResultado, catalogo, missao),
    [estado, ultimoResultado, catalogo, missao],
  );
  const resumoOrcamento = useMemo(
    () => calcularOrcamentoBancada(estado, catalogo, regras),
    [estado, catalogo, regras],
  );
  const guiaDiagnostico = useMemo(
    () => gerarDiagnosticoAssistido(estado, ultimoResultado, catalogo, missao),
    [estado, ultimoResultado, catalogo, missao],
  );
  const codigoPostHex = useMemo(
    () => obterCodigoPostHex(estado, ultimoResultado, catalogo, missao),
    [estado, ultimoResultado, catalogo, missao],
  );
  const detalhamentoEnergia = useMemo(
    () => calcularDetalhamentoEnergia(estado, catalogo),
    [estado, catalogo],
  );

  const statusMonitorTexto = estado.soInstalado
    ? `SO INSTALADO: ${estado.soInstalado}`
    : estado.laudoEmitido
      ? `LAUDO EMITIDO: ${missao.id} APROVADO`
      : estado.memtestAprovado && estado.smartAprovado
        ? 'BANCADA OK: MEMTEST & S.M.A.R.T.'
        : estado.testeEstresseAprovado
          ? 'ESTRESSE OK: CPU ESTÁVEL (< 85 °C)'
          : estado.biosAtualizada
            ? 'BIOS FLASH OK: VH3D-LGA1151 v2.4'
            : estado.bootUefiReparado
              ? 'UEFI REPARADO: GRUB + KUBUNTU OK'
              : estado.segurancaSistema?.perfilUsuarioAluno === 'padrao' &&
                  estado.segurancaSistema.firewallAtivo &&
                  estado.segurancaSistema.atualizacoesAutomaticas
                ? 'SISTEMA PROTEGIDO: UFW + MENOR PRIVILÉGIO'
                : (estado.driversInstalados?.length ?? 0) > 0
                  ? `DRIVERS OFICIAIS: ${(estado.driversInstalados ?? []).length} OK`
                  : estado.biosAvancada?.modoSata === 'AHCI' &&
                      estado.biosAvancada.virtualizacaoVtx &&
                      estado.biosAvancada.perfilXmp &&
                      estado.biosAvancada.secureBoot
                    ? 'BIOS AVANÇADA: AHCI · VT-x · XMP · SECURE BOOT'
                    : (estado.softwaresInstalados?.length ?? 0) > 0
                      ? `APPS OFICIAIS: ${(estado.softwaresInstalados ?? []).length} OK`
                      : estado.postExibido
                        ? 'POST OK'
                        : estado.fonteDanificadaSobretensao
                          ? 'SOBRETENSÃO! Fonte 115V ligada em 230V'
                          : !estado.instaladas['ponto_fonte']
                            ? 'Sem energia (fonte ausente)'
                            : !estado.fonteLigada
                              ? 'Fonte desligada (chave em 0)'
                              : 'Aguardando jump PWR_SW';

  const handleResponderQuestao = (questao: QuestaoItem, indiceOriginal: number) => {
    const tentativa = (tentativasQuiz[questao.id] ?? 0) + 1;
    setTentativasQuiz((prev) => ({ ...prev, [questao.id]: tentativa }));
    setRespostasQuiz((prev) => ({ ...prev, [questao.id]: indiceOriginal }));

    const evQuestao = criarEventoQuestaoRespondida({
      sessaoId,
      seq: seqRef.current++,
      instanteMs: Math.max(0, Date.now() - startedAtMsRef.current),
      questaoId: questao.id,
      escolhida: indiceOriginal,
      correta: indiceOriginal === questao.correta,
      tentativa,
      duracaoMs: Math.max(0, Date.now() - modalAbertoEmRef.current),
    });
    eventQueueRef.current.push(serializarEventoParaApi(evQuestao));
  };

  const abrirModalConclusao = () => {
    modalAbertoEmRef.current = Date.now();
    setModalAutoavaliacao(true);
  };

  const handleConcluirSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setConcluindo(true);
    setErroConclusao(null);

    try {
      const evFim = criarEventoSessaoConcluida({
        sessaoId,
        seq: seqRef.current++,
        instanteMs: Math.max(0, Date.now() - startedAtMsRef.current),
        notaTotal: pontuacao.notaTotal,
        aprovado: pontuacao.aprovado,
      });
      eventQueueRef.current.push(serializarEventoParaApi(evFim));

      await flushEvents();

      const respostasPayload: RespostaQuestaoPayload[] = questoes
        .filter((q) => respostasQuiz[q.id] !== undefined)
        .map((q) => {
          const resp = respostasQuiz[q.id] ?? 0;
          return {
            questaoId: q.id,
            resposta: resp,
            correta: resp === q.correta,
          };
        });

      const relatorio = await concluirSessao(sessaoId, {
        tempoSeg: elapsedSeg,
        dicasUsadas: estado.dicasUsadas,
        violacoesEsd: estado.violacoesEsd,
        errosOrdem: estado.errosOrdem,
        pecasRecusadasCompatibilidade: estado.pecasRecusadasCompatibilidade,
        postExibido: estado.postExibido || missao.id === 'M00',
        ...(respostasPayload.length > 0 ? { respostas: respostasPayload } : {}),
        autoavaliacao: {
          explica:
            explica.trim() ||
            'Consigo explicar a sequência de segurança e compatibilidade desta bancada.',
          executa: executa.trim() || 'Executei os procedimentos da ordem de serviço no simulador.',
          revisar: revisar.trim() || 'Revisar pontos de maior atenção para a próxima prática.',
        },
      });
      onSessionCompleted(relatorio);
    } catch (err) {
      setErroConclusao(
        err instanceof ApiError
          ? err.message
          : 'Erro ao finalizar sessão e gravar o relatório. Tente novamente.',
      );
    } finally {
      setConcluindo(false);
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Barra superior (Documento 9, Seção 4) */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-1.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExitToTrail}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Trilha</span>
          </button>

          <div className="flex items-center gap-1.5">
            <Cpu className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <span className="text-sm font-bold tracking-tight text-white">VIRTUHAR3D</span>
          </div>

          <div className="hidden items-center gap-1.5 text-xs text-slate-300 xl:flex">
            <span className="font-semibold text-slate-100">{missao.id}</span>
            <span aria-hidden="true">·</span>
            <span className="max-w-[200px] truncate text-slate-200">{missao.titulo}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">
              {modo === 'guiado'
                ? 'Guiado'
                : modo === 'avaliacao'
                  ? 'Avaliação (Oficial)'
                  : 'Prática Livre'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPainelPecasAberto((v) => !v)}
            aria-expanded={painelPecasAberto}
            aria-label={painelPecasAberto ? 'Recolher painel de peças' : 'Abrir painel de peças'}
            title={painelPecasAberto ? 'Recolher painel de peças' : 'Abrir painel de peças'}
            className="hidden min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 lg:inline-flex"
          >
            {painelPecasAberto ? (
              <PanelLeftClose className="h-4 w-4 text-sky-400" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
            <span>Peças</span>
          </button>

          <button
            type="button"
            onClick={() => setPainelPassosAberto((v) => !v)}
            aria-expanded={painelPassosAberto}
            aria-label={painelPassosAberto ? 'Recolher painel de passos' : 'Abrir painel de passos'}
            title={painelPassosAberto ? 'Recolher painel de passos' : 'Abrir painel de passos'}
            className="hidden min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 lg:inline-flex"
          >
            {painelPassosAberto ? (
              <PanelRightClose className="h-4 w-4 text-sky-400" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
            <span>Passos</span>
          </button>
          {/* Estado ESD (nunca só cor: ícone + texto explícito) */}
          <button
            type="button"
            onClick={() => aplicarAcao({ tipo: estado.esdColocada ? 'retirar_esd' : 'vestir_esd' })}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              estado.esdColocada
                ? 'border-emerald-600 bg-emerald-950 text-emerald-100 hover:bg-emerald-900'
                : 'border-amber-500 bg-amber-950 text-amber-100 hover:bg-amber-900'
            }`}
          >
            {estado.esdColocada ? (
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-400" aria-hidden="true" />
            )}
            <span>{estado.esdColocada ? 'ESD: Conectada' : 'ESD: Desconectada'}</span>
          </button>

          {/* Chave da fonte ATX e seletor de tensão (manual 115V/230V ou automática Full-Range) */}
          {temAlgumaFonte && (
            <>
              <button
                type="button"
                disabled={!estado.instaladas['ponto_fonte']}
                onClick={() => aplicarAcao({ tipo: 'alternar_fonte', ligada: !estado.fonteLigada })}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-45 ${
                  estado.fonteDanificadaSobretensao
                    ? 'border-red-600 bg-red-950 text-red-100 hover:bg-red-900'
                    : estado.fonteLigada
                      ? 'border-emerald-600 bg-emerald-950 text-emerald-100 hover:bg-emerald-900'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Power className="h-4 w-4" aria-hidden="true" />
                <span>Fonte: {estado.fonteLigada ? 'Ligada (I)' : 'Desligada (0)'}</span>
              </button>

              {fonteInstalada?.atributos.tipoTensao === 'manual' && (
                <button
                  type="button"
                  disabled={estado.fonteLigada}
                  onClick={() =>
                    aplicarAcao({
                      tipo: 'selecionar_tensao_fonte',
                      tensao: (estado.tensaoSeletorFonte ?? 115) === 115 ? 230 : 115,
                    })
                  }
                  title="Alterar chave seletora manual da fonte entre 115V e 230V (desligue a fonte primeiro)"
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-45 ${
                    (estado.tensaoSeletorFonte ?? 115) === 230
                      ? 'border-rose-600 bg-rose-950 text-rose-100 hover:bg-rose-900'
                      : 'border-sky-600 bg-sky-950 text-sky-100 hover:bg-sky-900'
                  }`}
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>Chave: {estado.tensaoSeletorFonte ?? 115}V</span>
                </button>
              )}

              {fonteInstalada?.atributos.tipoTensao === 'automatica' && (
                <span
                  role="status"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-950/60 px-2.5 text-xs font-semibold text-emerald-200"
                >
                  <Zap className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Auto 100–240V</span>
                </span>
              )}
            </>
          )}

          {/* Botão Power do gabinete (M02..M05 quando cabo do painel frontal faz parte da montagem) */}
          {(missao.pecasDisponiveis.includes('cabo-painel-frontal') ||
            estado.instaladas['ponto_f_panel_power'] === 'cabo-painel-frontal') && (
            <button
              type="button"
              disabled={
                !estado.fonteLigada ||
                estado.instaladas['ponto_f_panel_power'] !== 'cabo-painel-frontal'
              }
              onClick={() => aplicarAcao({ tipo: 'jump_power', ponto: 'ponto_f_panel_power' })}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-sky-600 bg-sky-950 px-3 text-sm font-semibold text-sky-100 transition-colors hover:bg-sky-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Power className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Ligar PC (Power)</span>
            </button>
          )}

          {/* Cronômetro explícito no Modo Avaliação (US-14 / RF-22) */}
          {modo === 'avaliacao' && (
            <div
              role="status"
              aria-label="Cronômetro do Modo Avaliação"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-700 bg-amber-950/70 px-3 font-mono text-xs font-semibold tabular-nums text-amber-100"
            >
              <span>
                Avaliação · {elapsedSeg}s / {missao.tempoReferenciaSeg}s
              </span>
            </div>
          )}

          {/* Setup da BIOS / Guia de Bipes POST (US-18 / RF-26 / V3 Avançado) */}
          {missao.id !== 'M00' && (
            <button
              type="button"
              disabled={!estado.postExibido}
              onClick={() =>
                abrirBios(
                  proximoPasso?.acaoEsperada.tipo === 'configurar_bios_avancada'
                    ? 'avancado'
                    : proximoPasso?.acaoEsperada.tipo === 'executar_teste_estresse'
                      ? 'termica'
                      : proximoPasso?.acaoEsperada.tipo === 'atualizar_bios_usb' ||
                          proximoPasso?.acaoEsperada.tipo === 'reparar_boot_uefi'
                        ? 'diagnostico_uefi'
                        : proximoPasso?.acaoEsperada.tipo === 'executar_memtest' ||
                            proximoPasso?.acaoEsperada.tipo === 'executar_smart'
                          ? 'bancada_testes'
                          : 'hardware',
                )
              }
              title={
                estado.postExibido
                  ? 'Abrir Setup da BIOS (hardware detectado, ordem de boot, bipes POST e avançado)'
                  : 'Disponível após o POST ser exibido no monitor'
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-sky-700 bg-slate-900 px-3 text-sm font-semibold text-sky-100 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Settings className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Setup BIOS</span>
            </button>
          )}

          {/* Assistente Virtual de Software e Sistema Operacional (V2: M07 e M08) */}
          {ehMissaoV2Sistema && (
            <button
              type="button"
              disabled={!estado.postExibido}
              onClick={() => setSistemaAberto(true)}
              title={
                estado.postExibido
                  ? 'Abrir assistente virtual de instalação de software / sistema operacional'
                  : 'Ligue o computador e conclua o POST primeiro'
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-950 px-3 text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Laptop className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Sistema / Instalador</span>
            </button>
          )}

          {/* Painel de Drivers, Contas e Segurança do Sistema (V3: M09 e M10) */}
          {ehMissaoV3Config && (
            <button
              type="button"
              disabled={!estado.postExibido}
              onClick={() => setConfigAberta(true)}
              title={
                estado.postExibido
                  ? 'Abrir gerenciador de drivers, permissões de usuário e firewall UFW'
                  : 'Ligue o computador e conclua o POST primeiro'
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-indigo-600 bg-indigo-950 px-3 text-sm font-semibold text-indigo-100 transition-colors hover:bg-indigo-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sliders className="h-4 w-4 text-indigo-300" aria-hidden="true" />
              <span>Configuração do Sistema</span>
            </button>
          )}

          {/* Monitor de Processos e Diagnóstico de Software (V4: M13) */}
          {temDiagnosticoSoftware && (
            <button
              type="button"
              disabled={!estado.postExibido}
              onClick={() => setDiagSoftwareAberto(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-600 bg-amber-950 px-3 text-sm font-semibold text-amber-100 transition-colors hover:bg-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Terminal className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>Diagnóstico de Software</span>
            </button>
          )}

          {/* Toggle 3D de Fluxo de Ar (Airflow V4 quando ventoinha 120 mm está instalada) */}
          {estado.instaladas['ponto_fan_traseiro'] === 'fan-120mm' && (
            <button
              type="button"
              onClick={() => setMostrarFluxoAr((v) => !v)}
              aria-pressed={mostrarFluxoAr}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                mostrarFluxoAr
                  ? 'border-sky-500 bg-sky-950 text-sky-100'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Wind className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Fluxo de Ar</span>
            </button>
          )}

          {/* Toggle 3D de Vista Explodida (V5 — inspeção sem oclusão) */}
          {missao.id !== 'M00' && (
            <button
              type="button"
              onClick={() => setVistaExplodida((v) => !v)}
              aria-pressed={vistaExplodida}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                vistaExplodida
                  ? 'border-sky-500 bg-sky-950 text-sky-100'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Layers className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Vista Explodida</span>
            </button>
          )}

          {/* Instrumentos da Bancada de Reparo (V5: Multímetro, Clear CMOS, Laudo e Sorteio) */}
          {temMultimetroOuCmos && (
            <>
              <button
                type="button"
                onClick={() => aplicarAcao({ tipo: 'medir_multimetro', alvo: 'bateria_cmos' })}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-700 bg-slate-900 px-3 text-sm font-semibold text-amber-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Gauge className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>Medir CR2032 (Multímetro)</span>
              </button>
              <button
                type="button"
                onClick={() => aplicarAcao({ tipo: 'executar_clear_cmos' })}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-700 bg-slate-900 px-3 text-sm font-semibold text-amber-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <RotateCcw className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>Clear CMOS (Jumper)</span>
              </button>
            </>
          )}

          {ehMissaoReparo && (
            <button
              type="button"
              onClick={() => setLaudoAberto(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-950 px-3 text-sm font-semibold text-emerald-100 hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <ClipboardCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Emitir Laudo Técnico</span>
            </button>
          )}

          {missaoProp.estadoInicial.sorteioDefeitoHabilitado && defeitoSorteado && (
            <button
              type="button"
              onClick={() => {
                const idx = DEFEITOS_SORTEAVEIS.findIndex((d) => d.id === defeitoSorteado);
                const prox = DEFEITOS_SORTEAVEIS[(idx + 1) % DEFEITOS_SORTEAVEIS.length];
                if (prox) {
                  trocarDefeitoSorteado(prox.id);
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-violet-600 bg-violet-950 px-3 text-sm font-semibold text-violet-100 hover:bg-violet-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              <Shuffle className="h-4 w-4 text-violet-300" aria-hidden="true" />
              <span>Sortear Defeito</span>
            </button>
          )}

          {/* Assistente de Diagnóstico Guiado (Oficina de Reparos: M03, M05 e M11) */}
          {ehMissaoDiagnostico && (
            <button
              type="button"
              onClick={() => setAssistenteDiagnosticoAberto((v) => !v)}
              aria-pressed={assistenteDiagnosticoAberto}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                assistenteDiagnosticoAberto
                  ? 'border-amber-500 bg-amber-950 text-amber-100'
                  : 'border-amber-700 bg-slate-900 text-amber-200 hover:bg-slate-800'
              }`}
            >
              <Search className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Diagnosticar Sintoma</span>
            </button>
          )}

          {/* Dica (Modo Guiado) */}
          {modo === 'guiado' && (
            <button
              type="button"
              onClick={pedirDica}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm font-semibold text-slate-100 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <HelpCircle className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Dica (-2 pts)</span>
            </button>
          )}

          {/* Alternar som mantendo legendas visuais sempre ativas */}
          <button
            type="button"
            onClick={() => setAudioMuted((m) => !m)}
            aria-label={audioMuted ? 'Mudo: ativar bipes sonoros' : 'Som: silenciar bipes sonoros'}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm font-medium text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {audioMuted ? (
              <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{audioMuted ? 'Mudo' : 'Som'}</span>
          </button>

          {/* Monitor leve FPS / Triângulos */}
          <div
            role="status"
            aria-label="Desempenho da cena 3D"
            className="hidden items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm tabular-nums text-slate-200 lg:flex"
          >
            <Gauge
              className={`h-4 w-4 ${
                benchmark && !benchmark.meetsFpsTarget ? 'text-amber-400' : 'text-emerald-400'
              }`}
              aria-hidden="true"
            />
            <span>{benchmark ? `${benchmark.fps} FPS` : '-- FPS'}</span>
          </div>

          <button
            type="button"
            onClick={reiniciarBancada}
            aria-label="Reiniciar bancada"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm font-medium text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">Reiniciar</span>
          </button>

          {missaoProntaParaConcluir && (
            <button
              type="button"
              onClick={abrirModalConclusao}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Concluir Missão</span>
            </button>
          )}
        </div>
      </header>

      {/* Área principal em 3 colunas responsivas e recolhíveis (otimizada para 1600x900) */}
      <div
        className={`grid min-h-0 flex-1 grid-cols-1 ${
          painelPecasAberto && painelPassosAberto
            ? 'lg:grid-cols-[224px_minmax(0,1fr)_256px]'
            : painelPecasAberto
              ? 'lg:grid-cols-[224px_minmax(0,1fr)]'
              : painelPassosAberto
                ? 'lg:grid-cols-[minmax(0,1fr)_256px]'
                : 'lg:grid-cols-[minmax(0,1fr)]'
        }`}
      >
        {/* Coluna esquerda: Bandeja de peças e ferramentas */}
        {painelPecasAberto && (
          <aside
            aria-label="Peças e ferramentas disponíveis"
            className="flex min-h-0 flex-col overflow-hidden border-r border-slate-800 bg-slate-900"
          >
            <div className="border-b border-slate-800 px-3 py-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-white">
                Peças e Ferramentas
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">Clique ou Tab + Enter.</p>
            </div>
            <ul className="flex-1 space-y-1.5 overflow-y-auto p-2">
              {pecasDisponiveis.map((peca) => {
                const isSelected = selectedPecaId === peca.id;
                const isInstalled =
                  Object.values(estado.instaladas).includes(peca.id) ||
                  (peca.id === 'pulseira-esd' && estado.esdColocada) ||
                  (peca.id === 'pasta-termica' && estado.pastaTermicaAplicada) ||
                  (peca.id === 'espacadores-atx' && estado.espacadoresInstalados);

                return (
                  <li key={peca.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectTrayPart(peca.id)}
                      aria-pressed={isSelected}
                      className={`min-h-[40px] w-full rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                        isSelected
                          ? 'border-sky-400 bg-sky-950 text-white'
                          : 'border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="text-xs font-semibold leading-snug text-white">
                          {peca.nome}
                        </span>
                        {isInstalled && (
                          <CheckCircle2
                            role="img"
                            className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                            aria-label="Instalada"
                          />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                        <span className="capitalize">{peca.tipo.replace('_', ' ')}</span>
                        {peca.tipo === 'fonte' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sky-300">
                              {peca.atributos.potenciaW}W ·{' '}
                              {peca.atributos.tipoTensao === 'automatica'
                                ? 'Auto 100-240V'
                                : 'Chave 115/230V'}
                            </span>
                          </>
                        )}
                        {peca.tipo === 'cabo' && peca.atributos.padraoTomada && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sky-300">{peca.atributos.padraoTomada}</span>
                          </>
                        )}
                        {peca.sensivelESD && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300">ESD</span>
                          </>
                        )}
                        {missao.orcamentoMaxBrl !== undefined && (peca.precoBrl ?? 0) > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-emerald-300">R$ {peca.precoBrl}</span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        )}

        {/* Centro: Cena 3D + Controles HTML acessíveis sobre o canvas */}
        <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-slate-950">
          <BancadaScene
            estado={estado}
            catalogo={catalogo}
            selectedPecaId={selectedPecaId}
            selectedOrientacao={selectedOrientacao}
            activeSnapPoint={activeSnapPoint}
            hoveredLabel={hoveredLabel}
            statusMonitor={statusMonitorTexto}
            ledDebugAtivo={ledDebugAtivo}
            mostrarFluxoAr={mostrarFluxoAr}
            vistaExplodida={vistaExplodida}
            onHoverChange={setHoveredLabel}
            onSelectInstalled={handleSelectInstalled}
            onSnapAttempt={handleSnapAttempt}
            onCancelSelection={() => {
              setSelectedPecaId(null);
              setSelectedOrientacao(0);
              setActiveSnapPoint(null);
            }}
            onMetrics={setBenchmark}
            onGlbStatus={setGlbStatus}
          />

          {/* Rótulo da peça sob o cursor (US-03) */}
          {hoveredLabel && (
            <div
              role="status"
              className="pointer-events-none absolute left-4 top-4 z-10 rounded-lg border border-slate-700 bg-slate-900/95 px-3.5 py-2 text-sm font-medium text-white"
            >
              {hoveredLabel}
            </div>
          )}

          {/* Banner contextual V2 após POST para abrir rapidamente Sistema / Instalador ou Setup BIOS */}
          {ehMissaoV2Sistema &&
            estado.postExibido &&
            !missaoProntaParaConcluir &&
            !sistemaAberto &&
            !biosAberta && (
              <div className="absolute right-4 top-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-700 bg-slate-900/95 px-4 py-3 text-sm text-emerald-100 shadow-lg">
                <Laptop className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>
                  {proximoPasso?.acaoEsperada.tipo === 'configurar_bios'
                    ? 'Próxima etapa no Setup da BIOS:'
                    : 'Sistema inicializado! Execute as etapas no monitor virtual:'}
                </span>
                {proximoPasso?.acaoEsperada.tipo === 'configurar_bios' ? (
                  <button
                    type="button"
                    onClick={() => abrirBios('boot')}
                    className="min-h-[40px] rounded-lg bg-sky-700 px-3.5 text-sm font-semibold text-white hover:bg-sky-800"
                  >
                    Abrir Setup BIOS
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSistemaAberto(true)}
                    className="min-h-[40px] rounded-lg bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    Abrir Sistema / Instalador
                  </button>
                )}
              </div>
            )}

          {/* Banner contextual V3 após POST para abrir rapidamente Setup BIOS Avançado ou Configuração do Sistema */}
          {ehMissaoV3Config &&
            estado.postExibido &&
            !missaoProntaParaConcluir &&
            !configAberta &&
            !biosAberta && (
              <div className="absolute right-4 top-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-700 bg-slate-900/95 px-4 py-3 text-sm text-indigo-100 shadow-lg">
                <Sliders className="h-5 w-5 shrink-0 text-indigo-300" aria-hidden="true" />
                <span>
                  {proximoPasso?.acaoEsperada.tipo === 'configurar_bios_avancada'
                    ? 'Próxima etapa no Setup Avançado da BIOS:'
                    : 'Sistema pronto! Configure drivers, permissões e segurança:'}
                </span>
                {proximoPasso?.acaoEsperada.tipo === 'configurar_bios_avancada' ? (
                  <button
                    type="button"
                    onClick={() => abrirBios('avancado')}
                    className="min-h-[40px] rounded-lg bg-sky-700 px-3.5 text-sm font-semibold text-white hover:bg-sky-800"
                  >
                    Abrir Setup BIOS (Avançado)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfigAberta(true)}
                    className="min-h-[40px] rounded-lg bg-indigo-700 px-3.5 text-sm font-semibold text-white hover:bg-indigo-800"
                  >
                    Abrir Configuração do Sistema
                  </button>
                )}
              </div>
            )}

          {/* Banner contextual Oficina de Reparos / Diagnóstico V4 após POST */}
          {missao.trilha === 'diagnostico' &&
            estado.postExibido &&
            !missaoProntaParaConcluir &&
            !biosAberta &&
            !diagSoftwareAberto && (
              <div className="absolute right-4 top-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-amber-700 bg-slate-900/95 px-4 py-3 text-sm text-amber-100 shadow-lg">
                <Activity className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                {proximoPasso?.acaoEsperada.tipo === 'atualizar_bios_usb' ||
                proximoPasso?.acaoEsperada.tipo === 'reparar_boot_uefi' ? (
                  <>
                    <span>Próxima etapa no utilitário UEFI (BIOS Flash / Reparo Boot):</span>
                    <button
                      type="button"
                      onClick={() => abrirBios('diagnostico_uefi')}
                      className="min-h-[40px] rounded-lg bg-sky-700 px-3.5 text-sm font-semibold text-white hover:bg-sky-800"
                    >
                      Abrir BIOS Flash &amp; Reparo UEFI
                    </button>
                  </>
                ) : proximoPasso?.acaoEsperada.tipo === 'diagnosticar_servico_sistema' ? (
                  <>
                    <span>Sistema inicializado! Investigue o uso de 99% de CPU:</span>
                    <button
                      type="button"
                      onClick={() => setDiagSoftwareAberto(true)}
                      className="min-h-[40px] rounded-lg bg-amber-700 px-3.5 text-sm font-semibold text-white hover:bg-amber-800"
                    >
                      Abrir Diagnóstico de Software
                    </button>
                  </>
                ) : (
                  <>
                    <span>POST confirmado! Valide a temperatura sob carga de 100%:</span>
                    <button
                      type="button"
                      onClick={() => abrirBios('termica')}
                      className="min-h-[40px] rounded-lg bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
                    >
                      Abrir Teste Térmico &amp; Benchmark
                    </button>
                  </>
                )}
              </div>
            )}

          {/* Banner contextual Bancada de Reparo V5 após POST */}
          {ehMissaoReparo &&
            estado.postExibido &&
            !missaoProntaParaConcluir &&
            !biosAberta &&
            !laudoAberto && (
              <div className="absolute right-4 top-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-700 bg-slate-900/95 px-4 py-3 text-sm text-emerald-100 shadow-lg">
                <ClipboardCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                {proximoPasso?.acaoEsperada.tipo === 'executar_memtest' ||
                proximoPasso?.acaoEsperada.tipo === 'executar_smart' ? (
                  <>
                    <span>
                      POST confirmado! Execute os testes de bancada (MemTest &amp; S.M.A.R.T.):
                    </span>
                    <button
                      type="button"
                      onClick={() => abrirBios('bancada_testes')}
                      className="min-h-[40px] rounded-lg bg-sky-700 px-3.5 text-sm font-semibold text-white hover:bg-sky-800"
                    >
                      Abrir MemTest &amp; S.M.A.R.T.
                    </button>
                  </>
                ) : (
                  <>
                    <span>POST AA confirmado! Preencha e assine o Laudo Técnico oficial:</span>
                    <button
                      type="button"
                      onClick={() => setLaudoAberto(true)}
                      className="min-h-[40px] rounded-lg bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
                    >
                      Abrir Laudo Técnico
                    </button>
                  </>
                )}
              </div>
            )}

          {/* Banner de conclusão disponível */}
          {missaoProntaParaConcluir && !modalAutoavaliacao && (
            <div className="absolute right-4 top-4 z-10 flex items-center gap-3 rounded-xl border border-emerald-700 bg-slate-900/95 px-4 py-3 text-sm text-emerald-100">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>Todas as etapas concluídas!</span>
              <button
                type="button"
                onClick={abrirModalConclusao}
                className="min-h-[40px] rounded-lg bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Gerar Relatório
              </button>
            </div>
          )}

          {/* Barra flutuante inferior do canvas para encaixe por teclado ou retirada */}
          {(pecaSelecionada || selectedInstalledPonto) && (
            <div className="absolute bottom-4 left-1/2 z-10 flex w-[min(700px,94%)] -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3">
              {pecaSelecionada ? (
                <>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      Selecionada: {pecaSelecionada.nome}
                    </p>
                    <p className="text-sm text-slate-300">
                      Clique no anel 3D destacado ou confirme o ponto abaixo com Espaço:
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(pecaSelecionada.tipo === 'cpu' ||
                      pecaSelecionada.tipo === 'ram' ||
                      pecaSelecionada.id === 'fan-120mm') && (
                      <button
                        type="button"
                        onClick={girarOrientacao}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm font-medium text-slate-100 hover:bg-slate-700"
                      >
                        <RotateCw className="h-4 w-4 text-sky-400" aria-hidden="true" />
                        <span>
                          {pecaSelecionada.id === 'fan-120mm'
                            ? `Sentido (${selectedOrientacao === 0 ? '0° Exaustão' : `${selectedOrientacao}°`})`
                            : `Girar (${selectedOrientacao}°)`}
                        </span>
                      </button>
                    )}
                    <select
                      aria-label="Selecionar ponto de encaixe"
                      value={activeSnapPoint ?? ''}
                      onChange={(e) => setActiveSnapPoint(e.target.value)}
                      className="min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    >
                      {pontosParaPecaSelecionada.map((ponto) => (
                        <option key={ponto} value={ponto}>
                          {formatarRotuloPonto(ponto)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeSnapPoint) {
                          handleSnapAttempt(pecaSelecionada.id, activeSnapPoint);
                        }
                      }}
                      className="min-h-[44px] rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800"
                    >
                      Encaixar (Espaço)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPecaId(null);
                        setSelectedOrientacao(0);
                        setActiveSnapPoint(null);
                      }}
                      className="min-h-[44px] rounded-lg border border-slate-700 bg-slate-800 px-3.5 text-sm text-slate-200 hover:bg-slate-700"
                    >
                      Cancelar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-slate-200">
                    Ponto selecionado:{' '}
                    <span className="font-mono text-sky-300">{selectedInstalledPonto}</span>
                  </p>
                  <button
                    type="button"
                    onClick={handleDeleteSelectedInstalled}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-red-700 bg-red-950 px-4 text-sm font-semibold text-red-100 hover:bg-red-900"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Retirar peça (Delete)</span>
                  </button>
                </>
              )}
            </div>
          )}
        </main>

        {/* Coluna direita: Ordem de Serviço, Cartões e Lista de Passos */}
        {painelPassosAberto && (
          <aside
            aria-label="Ordem de serviço, passos e pontuação"
            className="flex min-h-0 flex-col overflow-hidden border-l border-slate-800 bg-slate-900"
          >
            <div className="border-b border-slate-800 p-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="font-semibold uppercase tracking-wide text-white">
                  Ordem de Serviço
                </span>
                <span className="font-mono tabular-nums">
                  {estado.passosConcluidos.length}/{missao.passos.length} passos
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {missao.ordemServico?.relato ?? ''}
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-slate-800 pt-2 font-mono text-xs tabular-nums text-slate-200">
                <span>Prévia: {pontuacao.notaTotal}/100</span>
                <span>Tempo: {elapsedSeg}s</span>
              </div>
              {missao.orcamentoMaxBrl !== undefined && (
                <div
                  role="status"
                  aria-label="Resumo de orçamento e memória"
                  className={`mt-2 rounded-lg border px-2.5 py-2 text-xs ${
                    resumoOrcamento.totalBrl > missao.orcamentoMaxBrl
                      ? 'border-red-700 bg-red-950/60 text-red-100'
                      : 'border-emerald-800 bg-emerald-950/40 text-emerald-100'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono font-semibold tabular-nums">
                    <span>Orçamento: R$ {resumoOrcamento.totalBrl}</span>
                    <span>Teto: R$ {missao.orcamentoMaxBrl}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Consumo: {resumoOrcamento.consumoTotalW}W ·{' '}
                    {resumoOrcamento.dualChannelAtivo ? 'Dual-Channel ✓' : 'Single-Channel'}
                  </p>
                </div>
              )}
              {missao.id !== 'M00' && detalhamentoEnergia.length > 0 && (
                <div className="mt-2 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-xs text-slate-200">
                  <button
                    type="button"
                    onClick={() => setMostrarPowerBreakdown((v) => !v)}
                    aria-expanded={mostrarPowerBreakdown}
                    className="flex w-full items-center justify-between font-mono text-[11px] font-semibold text-sky-300 hover:text-sky-200"
                  >
                    <span>
                      Energia: {resumoOrcamento.consumoTotalW}W / {resumoOrcamento.fontePotenciaW}W
                      (+20%: {resumoOrcamento.margemFonteRecomendadaW}W)
                    </span>
                    <span>{mostrarPowerBreakdown ? 'Ocultar' : 'Detalhes'}</span>
                  </button>
                  {mostrarPowerBreakdown && (
                    <ul className="mt-1.5 space-y-1 border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
                      {detalhamentoEnergia.map((item) => (
                        <li key={item.ponto} className="flex justify-between gap-2">
                          <span className="truncate">{item.nome}</span>
                          <span className="shrink-0 font-mono text-sky-200">
                            {item.consumoW}W ({item.percentualFonte}%)
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {assistenteDiagnosticoAberto && (
              <section
                aria-label="Assistente de Diagnóstico Guiado"
                className="mx-2 mt-2 rounded-lg border border-amber-700 bg-amber-950/35 p-2.5 text-xs text-amber-100"
              >
                <div className="flex items-center justify-between gap-2 font-semibold text-amber-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Árvore de Triagem Clínica</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAssistenteDiagnosticoAberto(false)}
                    className="text-xs text-slate-300 hover:text-white"
                  >
                    Fechar
                  </button>
                </div>
                <div
                  role="group"
                  aria-label="Selecionar sintoma observado na bancada"
                  className="mt-2 grid grid-cols-2 gap-1"
                >
                  {(
                    [
                      ['nao_liga', 'Não liga'],
                      ['sem_video', 'Sem vídeo / POST'],
                      ['intermitente', 'Trava / Lento'],
                      ['sem_boot', 'Erro de Boot'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSintomaTriagem(id)}
                      className={`rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                        sintomaTriagem === id
                          ? 'border-amber-400 bg-amber-900/70 text-white'
                          : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 rounded bg-slate-950/70 px-2 py-1 text-[11px] text-sky-200">
                  {sintomaTriagem === 'nao_liga'
                    ? 'Triagem: confira tomada NBR/NEMA, chave 115V/230V, ATX 24p, EPS 8p e trilha +12V no Multímetro.'
                    : sintomaTriagem === 'sem_video'
                      ? 'Triagem: observe EZ Debug LED, Placa POST Hex (00/C1/2E/D0), bipes (AMI/Award/Phoenix) e bateria CR2032.'
                      : sintomaTriagem === 'intermitente'
                        ? 'Triagem: rode MemTest (RAM por slot), S.M.A.R.T. (SSD), Teste Térmico (pasta/fan) e Monitor de Processos.'
                        : 'Triagem: confira EZ Debug LED BOOT, cabo SATA, ordem de boot UEFI e reparo GRUB (/dev/sda1).'}
                </p>
                <p className="mt-1.5 font-medium text-white">{guiaDiagnostico.sintoma}</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-200">
                  {guiaDiagnostico.perguntasTecnicas.map((pergunta) => (
                    <li key={pergunta}>{pergunta}</li>
                  ))}
                </ul>
                <p className="mt-1.5 border-t border-amber-800/60 pt-1.5 text-amber-200">
                  <strong>Próximo teste:</strong> {guiaDiagnostico.proximoTesteSugerido}
                </p>
                {guiaDiagnostico.causaRaizResumo && (
                  <p className="mt-1 text-emerald-200">
                    <strong>Causa-raiz provável:</strong> {guiaDiagnostico.causaRaizResumo}
                  </p>
                )}
              </section>
            )}

            {dicaAtual && (
              <div
                role="note"
                className="mx-2 mt-2 rounded-lg border border-sky-700 bg-sky-950/70 p-2.5 text-xs text-sky-100"
              >
                <div className="flex items-center gap-1.5 font-semibold text-sky-300">
                  <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Dica do Modo Guiado</span>
                </div>
                <p className="mt-1">{dicaAtual}</p>
              </div>
            )}

            {cartaoAtivo && (
              <div
                role="region"
                aria-label={`Cartão pedagógico: ${cartaoAtivo.titulo}`}
                className="mx-2 mt-2 rounded-lg border border-amber-700 bg-slate-950 p-2.5 text-xs text-slate-200"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-amber-300">{cartaoAtivo.titulo}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setCartoesDispensados((prev) => [
                        ...prev,
                        `${cartaoAtivo.tipo}-${cartaoAtivo.titulo}`,
                      ])
                    }
                    className="text-xs text-slate-400 hover:text-slate-100"
                  >
                    Fechar
                  </button>
                </div>
                <p className="mt-1 text-slate-300">{cartaoAtivo.conteudo}</p>
              </div>
            )}

            <ol
              tabIndex={0}
              aria-label="Passos da ordem de serviço"
              className="flex-1 space-y-1.5 overflow-y-auto p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400"
            >
              {missao.passos.map((passo, idx) => {
                const concluido = estado.passosConcluidos.includes(passo.id);
                const ehAtual = proximoPasso?.id === passo.id;
                return (
                  <li
                    key={passo.id}
                    className={`rounded-lg border px-2.5 py-2 text-xs leading-snug ${
                      concluido
                        ? 'border-emerald-800 bg-emerald-950/40 text-emerald-100'
                        : ehAtual
                          ? 'border-sky-500 bg-slate-950 text-white'
                          : 'border-slate-800 bg-slate-950/50 text-slate-400'
                    }`}
                  >
                    <div className="flex items-start gap-1.5">
                      {concluido ? (
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Wrench
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        <strong className="font-mono tabular-nums">{idx + 1}.</strong>{' '}
                        {passo.descricao}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </aside>
        )}
      </div>

      {/* Barra inferior: Feedback imediato (< 1s) + Legenda visual obrigatória para bipes */}
      <footer
        role="status"
        aria-live="polite"
        className={`z-20 flex min-h-[56px] flex-wrap items-center justify-between gap-4 border-t px-5 py-2.5 text-sm ${
          ultimoResultado === null
            ? 'border-slate-800 bg-slate-900 text-slate-200'
            : ultimoResultado.permitido
              ? 'border-emerald-800 bg-emerald-950 text-emerald-100'
              : 'border-red-800 bg-red-950 text-red-100'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {ultimoResultado === null ? (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          ) : ultimoResultado.permitido ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          )}
          <div>
            <p className="font-medium">
              {ultimoResultado
                ? ultimoResultado.mensagem
                : 'Bancada pronta. Conecte a pulseira ESD antes de tocar nos componentes sensíveis.'}
            </p>
            {(ultimoResultado?.comoCorrigir || legendaAudio) && (
              <p className="mt-0.5 text-sm opacity-90">
                {ultimoResultado?.comoCorrigir
                  ? `Como corrigir: ${ultimoResultado.comoCorrigir}`
                  : ''}
                {ultimoResultado?.comoCorrigir && legendaAudio ? ' · ' : ''}
                {legendaAudio ?? ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(ehMissaoReparo || estado.instaladas['ponto_pcie1'] === 'placa-diagnostico-post') && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-bold uppercase ${
                codigoPostHex.codigo === 'AA'
                  ? 'border-emerald-700 bg-emerald-950 text-emerald-200'
                  : codigoPostHex.critico
                    ? 'border-red-700 bg-red-950 text-red-100'
                    : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              <span>
                POST HEX: {codigoPostHex.codigo} ({codigoPostHex.titulo})
              </span>
            </span>
          )}
          {estado.fonteLigada && ledDebugAtivo !== 'off' && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-bold uppercase ${
                ledDebugAtivo === 'ok'
                  ? 'border-emerald-700 bg-emerald-950 text-emerald-200'
                  : 'border-amber-600 bg-amber-950 text-amber-100'
              }`}
            >
              <span>
                {ledDebugAtivo === 'ok'
                  ? 'EZ Debug LED: POST OK'
                  : `EZ Debug LED: ${ledDebugAtivo.toUpperCase()}`}
              </span>
            </span>
          )}
          <span className="font-mono text-sm tabular-nums text-slate-300">
            ESD: {estado.violacoesEsd} · Ordem: {estado.errosOrdem} · Compat:{' '}
            {estado.pecasRecusadasCompatibilidade.length}
          </span>
        </div>
      </footer>

      {/* Modal de Setup da BIOS / UEFI (US-18 / RF-26 / V3 Avançado) */}
      <BiosSetupModal
        open={biosAberta}
        abaInicial={biosAbaInicial}
        estado={estado}
        catalogo={catalogo}
        audioMuted={audioMuted}
        ordemBootAtual={ordemBootModal}
        onSaveBootOrder={(novaOrdem) => {
          setOrdemBootSalva(novaOrdem);
          aplicarAcao({ tipo: 'configurar_bios', ordemBoot: novaOrdem });
          eventQueueRef.current.push({
            seq: seqRef.current++,
            instanteMs: Math.max(0, Date.now() - startedAtMsRef.current),
            tipo: 'bios_configurada',
            detalhe: { ordemBoot: novaOrdem },
          });
        }}
        onSaveAdvancedBios={(config) =>
          aplicarAcao({
            tipo: 'configurar_bios_avancada',
            ...config,
          })
        }
        onRunStressTest={() => aplicarAcao({ tipo: 'executar_teste_estresse' })}
        onFlashBiosUsb={(cfg) => aplicarAcao({ tipo: 'atualizar_bios_usb', ...cfg })}
        onRepairBootUefi={(cfg) => aplicarAcao({ tipo: 'reparar_boot_uefi', ...cfg })}
        onRunMemTest={() => aplicarAcao({ tipo: 'executar_memtest' })}
        onRunSmart={() => aplicarAcao({ tipo: 'executar_smart' })}
        onEmitCaption={setLegendaAudio}
        onClose={() => setBiosAberta(false)}
      />

      {/* Modal de Laudo Técnico Oficial (V5: M14, M15 e M16) */}
      {ehMissaoReparo && (
        <LaudoTecnicoModal
          open={laudoAberto}
          sessaoId={sessaoId}
          missaoId={missao.id}
          equipamento={missao.ordemServico?.equipamento ?? 'Estação Desktop ATX'}
          defeitoRelatado={missao.ordemServico?.relato ?? missao.titulo}
          estado={estado}
          catalogo={catalogo}
          pecasIniciais={pecasIniciaisMapa}
          ultimoResultado={ultimoResultado}
          onExecutarAcao={aplicarAcao}
          onClose={() => setLaudoAberto(false)}
        />
      )}

      {/* Modal de Diagnóstico de Software / Monitor de Processos (V4: M13) */}
      {temDiagnosticoSoftware && (
        <DiagnosticoSoftwareModal
          open={diagSoftwareAberto}
          estado={estado}
          ultimoResultado={ultimoResultado}
          onExecutarAcao={aplicarAcao}
          onClose={() => setDiagSoftwareAberto(false)}
        />
      )}

      {/* Modal do Sistema Virtual / Instalador V2 (M07 e M08) */}
      {ehMissaoV2Sistema && (
        <SistemaVirtualModal
          open={sistemaAberto}
          trilha={missao.trilha}
          estado={estado}
          ultimoResultado={ultimoResultado}
          onExecutarAcao={aplicarAcao}
          onClose={() => setSistemaAberto(false)}
        />
      )}

      {/* Modal de Configuração do Sistema V3 (M09 e M10) */}
      {ehMissaoV3Config && (
        <ConfiguracaoSistemaModal
          open={configAberta}
          missaoId={missao.id}
          estado={estado}
          ultimoResultado={ultimoResultado}
          onExecutarAcao={aplicarAcao}
          onClose={() => setConfigAberta(false)}
        />
      )}

      {/* Modal de Autoavaliação e Conclusão da Missão (Doc 8, Seção 6) */}
      {modalAutoavaliacao && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-autoavaliacao"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-6"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100">
            <h2 id="titulo-autoavaliacao" className="text-xl font-bold text-slate-50">
              Concluir Ordem de Serviço e Autoavaliação
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Responda às questões de verificação e registre sua autoavaliação antes de gerar o
              relatório oficial da sessão.
            </p>

            <form onSubmit={handleConcluirSubmit} className="mt-5 space-y-5">
              {questoes.length > 0 && (
                <section
                  aria-label="Questões de verificação da missão"
                  className="space-y-4 rounded-lg border border-slate-800 bg-slate-950/70 p-4"
                >
                  <h3 className="text-sm font-semibold text-sky-300">
                    Verificação Conceitual ({questoes.length}{' '}
                    {questoes.length === 1 ? 'questão' : 'questões'})
                  </h3>
                  {questoes.map((q, qIdx) => {
                    const escolhida = respostasQuiz[q.id];
                    const acertou = escolhida === q.correta;
                    return (
                      <fieldset
                        key={q.id}
                        className="space-y-2 border-t border-slate-800 pt-3 first:border-t-0 first:pt-0"
                      >
                        <legend className="text-sm font-medium text-slate-100">
                          {qIdx + 1}. {q.enunciado}{' '}
                          <span className="ml-1 font-mono text-xs text-slate-400">
                            [{q.nivel}
                            {q.regras && q.regras.length > 0 ? ` · ${q.regras.join(', ')}` : ''}]
                          </span>
                        </legend>
                        <div className="space-y-1.5">
                          {(questoesEmbaralhadas[q.id] ?? []).map((opt) => {
                            const marcada = escolhida === opt.indiceOriginal;
                            return (
                              <label
                                key={opt.indiceOriginal}
                                className={`flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                                  marcada
                                    ? 'border-sky-500 bg-sky-950/60 text-white'
                                    : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`quiz-${q.id}`}
                                  checked={marcada}
                                  onChange={() => handleResponderQuestao(q, opt.indiceOriginal)}
                                  className="h-4 w-4 accent-sky-500"
                                />
                                <span>{opt.texto}</span>
                              </label>
                            );
                          })}
                        </div>
                        {escolhida !== undefined && (
                          <p
                            role="status"
                            className={`text-xs ${acertou ? 'text-emerald-300' : 'text-amber-300'}`}
                          >
                            {acertou ? 'Correto! ' : 'Revisão: '}
                            {q.explicacao}
                          </p>
                        )}
                      </fieldset>
                    );
                  })}
                </section>
              )}
              <div>
                <label htmlFor="auto-explica" className="block text-sm font-medium text-slate-200">
                  O que eu consigo explicar após esta prática?
                </label>
                <textarea
                  id="auto-explica"
                  rows={2}
                  value={explica}
                  onChange={(e) => setExplica(e.target.value)}
                  placeholder="Ex.: Por que precisamos da pulseira ESD e da pasta térmica..."
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>

              <div>
                <label htmlFor="auto-executa" className="block text-sm font-medium text-slate-200">
                  O que eu consigo executar com segurança?
                </label>
                <textarea
                  id="auto-executa"
                  rows={2}
                  value={executa}
                  onChange={(e) => setExecuta(e.target.value)}
                  placeholder="Ex.: Montar CPU, cooler, memórias e fazer o jump nos pinos PWR_SW..."
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>

              <div>
                <label htmlFor="auto-revisar" className="block text-sm font-medium text-slate-200">
                  O que preciso revisar na próxima aula?
                </label>
                <textarea
                  id="auto-revisar"
                  rows={2}
                  value={revisar}
                  onChange={(e) => setRevisar(e.target.value)}
                  placeholder="Ex.: Conferir conectores da fonte antes de ligar..."
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>

              {erroConclusao && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-red-800 bg-red-950 p-3 text-sm text-red-100"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                  <span>{erroConclusao}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={concluindo}
                  onClick={() => setModalAutoavaliacao(false)}
                  className="min-h-[44px] rounded-lg border border-slate-700 bg-slate-800 px-4 text-sm font-medium text-slate-200 hover:bg-slate-700"
                >
                  Voltar à bancada
                </button>
                <button
                  type="submit"
                  disabled={concluindo}
                  className="min-h-[44px] rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {concluindo ? 'Salvando relatório...' : 'Finalizar e ver relatório'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
