import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  HardDrive,
  Save,
  Sliders,
  Usb,
  Volume2,
  X,
} from 'lucide-react';
import {
  calcularOrcamentoBancada,
  simularMemTest,
  simularSmartDisco,
  simularTesteEstresseTermico,
  type EstadoBancada,
  type PecaCatalogo,
  type ResultadoRegra,
} from '@virtuhar3d/rules';
import { emitAudioCue, type AudioCueType } from '../audio/biosAudio.js';

export type BiosTab =
  'hardware' | 'boot' | 'bipes' | 'avancado' | 'termica' | 'diagnostico_uefi' | 'bancada_testes';

interface BiosSetupModalProps {
  open: boolean;
  abaInicial?: BiosTab;
  estado: EstadoBancada;
  catalogo: Record<string, PecaCatalogo>;
  audioMuted: boolean;
  ordemBootAtual: string[];
  onSaveBootOrder: (novaOrdem: string[]) => void;
  onSaveAdvancedBios?: (config: {
    modoSata: 'AHCI' | 'IDE';
    virtualizacaoVtx: boolean;
    perfilXmp: boolean;
    secureBoot: boolean;
  }) => ResultadoRegra;
  onRunStressTest?: () => ResultadoRegra;
  onFlashBiosUsb?: (config: {
    arquivoBios: string;
    imagemOficial: boolean;
    compativelPlaca: boolean;
  }) => ResultadoRegra;
  onRepairBootUefi?: (config: {
    particaoEfiSelecionada: string;
    reinstalarGrub: boolean;
  }) => ResultadoRegra;
  onRunMemTest?: () => ResultadoRegra;
  onRunSmart?: () => ResultadoRegra;
  onEmitCaption: (caption: string) => void;
  onClose: () => void;
}

const GUIA_BIPES: Array<{
  cue: AudioCueType;
  padrao: string;
  diagnostico: string;
  causa: string;
}> = [
  {
    cue: 'post_ok',
    padrao: '1 bipe curto',
    diagnostico: 'POST OK — Inicialização normal',
    causa: 'CPU, memória, vídeo e alimentação validados sem falhas.',
  },
  {
    cue: 'bipe_sem_ram',
    padrao: '3 bipes curtos',
    diagnostico: 'Falha de memória RAM',
    causa: 'Módulo ausente, incompatível ou mal encaixado nos slots DIMM.',
  },
  {
    cue: 'bipe_sem_video',
    padrao: '1 bipe longo + 2 curtos',
    diagnostico: 'Falha de vídeo / GPU',
    causa: 'Cabo de vídeo desconectado ou GPU sem alimentação auxiliar PCIe.',
  },
  {
    cue: 'bipe_energia',
    padrao: '3 bipes graves contínuos',
    diagnostico: 'Falha de alimentação elétrica',
    causa: 'Cabo ATX 24p, EPS 8p ou AC desconectado, ou fonte sem margem.',
  },
];

export function montarDispositivosBootPadrao(
  estado: EstadoBancada,
  catalogo: Record<string, PecaCatalogo>,
): string[] {
  const dispositivos: string[] = [];
  for (const pecaId of Object.values(estado.instaladas)) {
    const peca = catalogo[pecaId];
    if (peca?.tipo === 'armazenamento') {
      dispositivos.push(`UEFI: ${peca.nome}`);
    }
  }
  dispositivos.push('USB Flash Drive (Instalador SO)', 'Network PXE Boot (LAN)');
  return dispositivos;
}

export function BiosSetupModal({
  open,
  abaInicial = 'hardware',
  estado,
  catalogo,
  audioMuted,
  ordemBootAtual,
  onSaveBootOrder,
  onSaveAdvancedBios,
  onRunStressTest,
  onFlashBiosUsb,
  onRepairBootUefi,
  onRunMemTest,
  onRunSmart,
  onEmitCaption,
  onClose,
}: BiosSetupModalProps) {
  const [aba, setAba] = useState<BiosTab>(abaInicial);
  const [ordemLocal, setOrdemLocal] = useState<string[]>(ordemBootAtual);
  const [legendaBipeLocal, setLegendaBipeLocal] = useState<string | null>(null);
  const [modoSata, setModoSata] = useState<'AHCI' | 'IDE'>(estado.biosAvancada?.modoSata ?? 'IDE');
  const [virtualizacaoVtx, setVirtualizacaoVtx] = useState<boolean>(
    estado.biosAvancada?.virtualizacaoVtx ?? false,
  );
  const [perfilXmp, setPerfilXmp] = useState<boolean>(estado.biosAvancada?.perfilXmp ?? false);
  const [secureBoot, setSecureBoot] = useState<boolean>(estado.biosAvancada?.secureBoot ?? false);
  const [feedbackAvancado, setFeedbackAvancado] = useState<ResultadoRegra | null>(null);
  const [feedbackEstresse, setFeedbackEstresse] = useState<ResultadoRegra | null>(null);
  const [arquivoBios, setArquivoBios] = useState<string>('VH3D-LGA1151-v2.4-OFICIAL.bin');
  const [particaoEfi, setParticaoEfi] = useState<string>('/dev/sda1');
  const [reinstalarGrub, setReinstalarGrub] = useState<boolean>(true);
  const [feedbackUefiDiag, setFeedbackUefiDiag] = useState<ResultadoRegra | null>(null);
  const [feedbackBancada, setFeedbackBancada] = useState<ResultadoRegra | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setAba(abaInicial);
      setOrdemLocal(ordemBootAtual);
      setLegendaBipeLocal(null);
      setModoSata(estado.biosAvancada?.modoSata ?? 'IDE');
      setVirtualizacaoVtx(estado.biosAvancada?.virtualizacaoVtx ?? false);
      setPerfilXmp(estado.biosAvancada?.perfilXmp ?? false);
      setSecureBoot(estado.biosAvancada?.secureBoot ?? false);
      setFeedbackAvancado(null);
      setFeedbackEstresse(null);
      setFeedbackUefiDiag(null);
      setFeedbackBancada(null);
    }
    wasOpenRef.current = open;
  }, [open, abaInicial, ordemBootAtual, estado.biosAvancada]);

  const simulacaoTermica = useMemo(
    () => simularTesteEstresseTermico(estado, catalogo),
    [estado, catalogo],
  );
  const resumoMemTest = useMemo(() => simularMemTest(estado, catalogo), [estado, catalogo]);
  const resumoSmart = useMemo(() => simularSmartDisco(estado, catalogo), [estado, catalogo]);
  const resumoHardwareOrcamento = useMemo(
    () => calcularOrcamentoBancada(estado, catalogo),
    [estado, catalogo],
  );

  const hardwareDetectado = useMemo(() => {
    const instaladas = Object.values(estado.instaladas)
      .map((id) => catalogo[id])
      .filter((p): p is PecaCatalogo => Boolean(p));

    const placaMae = instaladas.find((p) => p.tipo === 'placa_mae');
    const cpu = instaladas.find((p) => p.tipo === 'cpu');
    const rams = instaladas.filter((p) => p.tipo === 'ram');
    const ramTotalGb = rams.reduce(
      (acc, r) => acc + (r.tipo === 'ram' ? r.atributos.capacidadeGB : 0),
      0,
    );
    const gpu = instaladas.find((p) => p.tipo === 'gpu');
    const armazenamento = instaladas.filter((p) => p.tipo === 'armazenamento');
    const fonte = instaladas.find((p) => p.tipo === 'fonte');

    return {
      placaMae: placaMae?.nome ?? 'Não detectada',
      cpu: cpu?.nome ?? 'Não detectada',
      ramResumo:
        rams.length > 0
          ? `${ramTotalGb * 1024} MB (${rams.length}x ${rams[0]?.tipo === 'ram' ? rams[0].atributos.tipo : 'DDR4'})`
          : '0 MB (Ausente)',
      video: gpu ? `${gpu.nome} (PCIe x16)` : 'Vídeo Integrado (HDMI Onboard)',
      armazenamento:
        armazenamento.length > 0
          ? armazenamento.map((a) => a.nome).join(', ')
          : 'Nenhum dispositivo SATA/M.2 instalado',
      fonte: fonte?.nome ?? 'Não detectada',
      cpuFanRpm: Object.keys(estado.instaladas).includes('ponto_cooler')
        ? '1480 RPM [OK]'
        : '0 RPM',
      temperaturaCpu: estado.pastaTermicaAplicada ? '38 °C [Normal]' : '86 °C [Alerta Térmico]',
    };
  }, [estado, catalogo]);

  if (!open) {
    return null;
  }

  const moverDispositivo = (index: number, direcao: -1 | 1) => {
    const destino = index + direcao;
    if (destino < 0 || destino >= ordemLocal.length) {
      return;
    }
    setOrdemLocal((prev) => {
      const copia = [...prev];
      const atual = copia[index];
      const alvo = copia[destino];
      if (atual !== undefined && alvo !== undefined) {
        copia[index] = alvo;
        copia[destino] = atual;
      }
      return copia;
    });
  };

  const testarBipe = (cue: AudioCueType) => {
    const legenda = emitAudioCue(cue, audioMuted);
    setLegendaBipeLocal(legenda);
    onEmitCaption(legenda);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-bios-setup"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-2 border-sky-700 bg-slate-950 text-slate-100 shadow-2xl">
        {/* Cabeçalho estilo UEFI/BIOS Setup de alto contraste WCAG AA */}
        <header className="flex items-center justify-between gap-4 border-b border-sky-800 bg-sky-950 px-5 py-3.5">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-sky-300">
              VIRTUHAR3D UEFI / BIOS Setup Utility v1.0
            </p>
            <h2 id="titulo-bios-setup" className="text-lg font-bold text-white">
              Diagnóstico de Hardware, Bipes POST e Ordem de Boot
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Setup da BIOS"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-sky-700 bg-slate-900 px-3 text-sm font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Fechar (ESC)</span>
          </button>
        </header>

        {/* Abas da BIOS */}
        <div
          role="tablist"
          aria-label="Seções do Setup da BIOS"
          className="flex flex-wrap gap-2 border-b border-slate-800 bg-slate-900 px-5 py-2.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'hardware'}
            onClick={() => setAba('hardware')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              aba === 'hardware'
                ? 'bg-sky-700 text-white'
                : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Cpu className="h-4 w-4" aria-hidden="true" />
            <span>1. Hardware Detectado</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'boot'}
            onClick={() => setAba('boot')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              aba === 'boot'
                ? 'bg-sky-700 text-white'
                : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <HardDrive className="h-4 w-4" aria-hidden="true" />
            <span>2. Ordem de Boot</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'bipes'}
            onClick={() => setAba('bipes')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              aba === 'bipes'
                ? 'bg-sky-700 text-white'
                : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>3. Guia de Bipes POST</span>
          </button>
          {onSaveAdvancedBios && (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'avancado'}
              onClick={() => setAba('avancado')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                aba === 'avancado'
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Sliders className="h-4 w-4" aria-hidden="true" />
              <span>4. Configuração Avançada</span>
            </button>
          )}
          {onRunStressTest && (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'termica'}
              onClick={() => setAba('termica')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                aba === 'termica'
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Activity className="h-4 w-4" aria-hidden="true" />
              <span>5. Teste Térmico &amp; Benchmark</span>
            </button>
          )}
          {(onFlashBiosUsb || onRepairBootUefi) && (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'diagnostico_uefi'}
              onClick={() => setAba('diagnostico_uefi')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                aba === 'diagnostico_uefi'
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Usb className="h-4 w-4" aria-hidden="true" />
              <span>6. BIOS Flash &amp; Reparo UEFI</span>
            </button>
          )}
          {(onRunMemTest || onRunSmart) && (
            <button
              type="button"
              role="tab"
              aria-selected={aba === 'bancada_testes'}
              onClick={() => setAba('bancada_testes')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                aba === 'bancada_testes'
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Cpu className="h-4 w-4" aria-hidden="true" />
              <span>7. MemTest &amp; S.M.A.R.T.</span>
            </button>
          )}
        </div>

        {/* Conteúdo da aba ativa */}
        <div
          tabIndex={0}
          className="flex-1 overflow-y-auto p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400"
        >
          {aba === 'hardware' && (
            <section aria-label="Resumo do hardware detectado no POST">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ['Placa-mãe', hardwareDetectado.placaMae],
                  ['Processador (CPU)', hardwareDetectado.cpu],
                  ['Memória Instalada', hardwareDetectado.ramResumo],
                  ['Controladora de Vídeo', hardwareDetectado.video],
                  ['Armazenamento SATA/M.2', hardwareDetectado.armazenamento],
                  ['Alimentação', hardwareDetectado.fonte],
                  ['Rotação CPU_FAN', hardwareDetectado.cpuFanRpm],
                  ['Temperatura CPU', hardwareDetectado.temperaturaCpu],
                ].map(([label, valor]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-slate-800 bg-slate-900 p-3.5"
                  >
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                      {label}
                    </dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-slate-50">{valor}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {aba === 'boot' && (
            <section aria-label="Prioridade de inicialização (Boot Order)" className="space-y-4">
              <p className="text-sm text-slate-300">
                Reordene os dispositivos abaixo para definir qual unidade será iniciada primeiro
                após o POST. Clique em <strong>Salvar e Sair (F10)</strong> para aplicar.
              </p>
              <ol className="space-y-2.5">
                {ordemLocal.map((disp, idx) => (
                  <li
                    key={disp}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-sky-900 font-mono text-xs font-bold text-sky-200">
                        #{idx + 1}
                      </span>
                      <span className="font-mono text-sm font-semibold text-white">{disp}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moverDispositivo(idx, -1)}
                        aria-label={`Subir ${disp} na ordem de boot`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Subir</span>
                      </button>
                      <button
                        type="button"
                        disabled={idx === ordemLocal.length - 1}
                        onClick={() => moverDispositivo(idx, 1)}
                        aria-label={`Descer ${disp} na ordem de boot`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Descer</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {aba === 'bipes' && (
            <section aria-label="Referência sonora e visual de bipes do POST" className="space-y-4">
              <p className="text-sm text-slate-300">
                Quando ocorre falha crítica antes do vídeo inicializar, o alto-falante da placa-mãe
                emite sequências de bipes. Teste cada código com legenda visual acessível:
              </p>
              <div className="space-y-2.5">
                {GUIA_BIPES.map((item) => (
                  <div
                    key={item.cue}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900 p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-bold text-sky-300">{item.padrao}</p>
                      <p className="text-sm font-semibold text-white">{item.diagnostico}</p>
                      <p className="mt-0.5 text-xs text-slate-300">{item.causa}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => testarBipe(item.cue)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-sky-700 bg-sky-950 px-3 text-xs font-semibold text-sky-100 hover:bg-sky-900"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ouvir bipe</span>
                    </button>
                  </div>
                ))}
              </div>
              {legendaBipeLocal && (
                <p
                  role="status"
                  className="rounded-lg border border-sky-800 bg-sky-950/70 px-4 py-2.5 text-sm font-medium text-sky-100"
                >
                  {legendaBipeLocal}
                </p>
              )}

              {/* Tabela comparativa AMI / Award / Phoenix / Intel (Aula 62 — V5) */}
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                <h3 className="text-sm font-bold text-sky-300">
                  Tabela Comparativa por Fabricante de Firmware (AMI · Award · Phoenix · Intel)
                </h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-700 text-slate-300">
                        <th className="py-2 pr-3">Fabricante</th>
                        <th className="py-2 pr-3">Falha de Memória RAM</th>
                        <th className="py-2 pr-3">Falha de Vídeo / GPU</th>
                        <th className="py-2">Falha de CPU / Placa-mãe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-200">
                      <tr>
                        <td className="py-2 pr-3 font-semibold text-white">AMI BIOS</td>
                        <td className="py-2 pr-3 font-mono">3 curtos (Base 64K)</td>
                        <td className="py-2 pr-3 font-mono">1 longo + 3 curtos / 8 curtos</td>
                        <td className="py-2 font-mono">5 curtos (Erro CPU)</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-semibold text-white">Award BIOS</td>
                        <td className="py-2 pr-3 font-mono">Bipes longos contínuos</td>
                        <td className="py-2 pr-3 font-mono">1 longo + 2 curtos</td>
                        <td className="py-2 font-mono">Bipe contínuo agudo (Superaquecimento)</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-semibold text-white">Phoenix BIOS</td>
                        <td className="py-2 pr-3 font-mono">1-3-1 / 1-3-3 (Sequência 3 grupos)</td>
                        <td className="py-2 pr-3 font-mono">1-2-2-3 / 3-3-4</td>
                        <td className="py-2 font-mono">1-1-4 (Erro BIOS ROM / CMOS)</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-semibold text-white">Intel UEFI</td>
                        <td className="py-2 pr-3 font-mono">3 bipes (pausa 1,5 s)</td>
                        <td className="py-2 pr-3 font-mono">2 bipes curtos</td>
                        <td className="py-2 font-mono">Alternância grave/agudo (Térmico CPU)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {aba === 'avancado' && onSaveAdvancedBios && (
            <section
              aria-label="Configuração avançada de firmware UEFI (AHCI, VT-x, XMP e Secure Boot)"
              className="space-y-4"
            >
              <p className="text-sm text-slate-300">
                Ajuste os parâmetros avançados do firmware UEFI para otimizar o SSD SATA III,
                habilitar virtualização de hardware e proteger a inicialização do sistema:
              </p>

              {feedbackAvancado && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
                    feedbackAvancado.permitido
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-100'
                      : 'border-red-700 bg-red-950/80 text-red-100'
                  }`}
                >
                  {feedbackAvancado.permitido ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-semibold">{feedbackAvancado.mensagem}</p>
                    {feedbackAvancado.comoCorrigir && (
                      <p className="mt-0.5 text-xs opacity-90">
                        Como corrigir: {feedbackAvancado.comoCorrigir}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
                <label
                  htmlFor="bios-modo-sata"
                  className="block text-sm font-semibold text-slate-100"
                >
                  Modo do Controlador SATA
                </label>
                <select
                  id="bios-modo-sata"
                  value={modoSata}
                  onChange={(e) => setModoSata(e.target.value as 'AHCI' | 'IDE')}
                  className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <option value="IDE">IDE (Modo Legado — sem NCQ e sem TRIM)</option>
                  <option value="AHCI">AHCI (Recomendado para SSD SATA III · NCQ + TRIM)</option>
                </select>
              </div>

              <fieldset className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900 p-4">
                <legend className="px-1 text-sm font-semibold text-sky-300">
                  Recursos de Desempenho e Segurança UEFI
                </legend>
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={virtualizacaoVtx}
                    onChange={(e) => setVirtualizacaoVtx(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-sky-500"
                  />
                  <span>
                    <strong className="block font-semibold text-white">
                      Intel VT-x (Virtualização de Hardware)
                    </strong>
                    <span className="text-xs text-slate-300">
                      Habilita aceleração de hardware para máquinas virtuais (KVM / VirtualBox).
                    </span>
                  </span>
                </label>

                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={perfilXmp}
                    onChange={(e) => setPerfilXmp(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-sky-500"
                  />
                  <span>
                    <strong className="block font-semibold text-white">
                      Perfil XMP (DDR4-2666 MHz Nominal)
                    </strong>
                    <span className="text-xs text-slate-300">
                      Aplica a frequência e latências nominais de fábrica dos módulos DDR4.
                    </span>
                  </span>
                </label>

                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={secureBoot}
                    onChange={(e) => setSecureBoot(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-sky-500"
                  />
                  <span>
                    <strong className="block font-semibold text-white">
                      Secure Boot UEFI (Inicialização Segura)
                    </strong>
                    <span className="text-xs text-slate-300">
                      Valida a assinatura criptográfica do carregador de boot contra rootkits.
                    </span>
                  </span>
                </label>
              </fieldset>

              <button
                type="button"
                onClick={() => {
                  const res = onSaveAdvancedBios({
                    modoSata,
                    virtualizacaoVtx,
                    perfilXmp,
                    secureBoot,
                  });
                  setFeedbackAvancado(res);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Sliders className="h-4 w-4" aria-hidden="true" />
                <span>Aplicar Configuração Avançada</span>
              </button>
            </section>
          )}

          {aba === 'termica' && onRunStressTest && (
            <section
              aria-label="Teste de estresse térmico e benchmark pós-POST"
              className="space-y-4"
            >
              <p className="text-sm text-slate-300">
                Submeta o processador, a memória RAM e o sistema de refrigeração a carga simulada de
                100% para detectar <em>thermal throttling</em>, validar a pasta térmica e conferir o
                desempenho em Dual-Channel:
              </p>

              {feedbackEstresse && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
                    feedbackEstresse.permitido
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-100'
                      : 'border-red-700 bg-red-950/80 text-red-100'
                  }`}
                >
                  {feedbackEstresse.permitido ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-semibold">{feedbackEstresse.mensagem}</p>
                    {feedbackEstresse.comoCorrigir && (
                      <p className="mt-0.5 text-xs opacity-90">
                        Como corrigir: {feedbackEstresse.comoCorrigir}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-slate-900 p-3.5">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    Temp. Repouso / Carga
                  </dt>
                  <dd
                    className={`mt-1 font-mono text-base font-bold ${
                      simulacaoTermica.throttling ? 'text-red-400' : 'text-emerald-300'
                    }`}
                  >
                    {simulacaoTermica.temperaturaIdleC} °C / {simulacaoTermica.temperaturaLoadC} °C
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900 p-3.5">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    Clock / CPU_FAN
                  </dt>
                  <dd className="mt-1 font-mono text-base font-bold text-slate-50">
                    {simulacaoTermica.fatorDesempenhoPct}% · {simulacaoTermica.rpmCooler} RPM
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900 p-3.5">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    Memória / Benchmark
                  </dt>
                  <dd className="mt-1 font-mono text-base font-bold text-sky-300">
                    {resumoHardwareOrcamento.dualChannelAtivo ? 'Dual-Channel' : 'Single-Channel'} ·{' '}
                    {simulacaoTermica.scoreBenchmark} pts
                  </dd>
                </div>
              </dl>

              <div
                className={`rounded-lg border p-3.5 text-xs ${
                  simulacaoTermica.throttling
                    ? 'border-amber-700 bg-amber-950/40 text-amber-100'
                    : 'border-emerald-800 bg-emerald-950/30 text-emerald-100'
                }`}
              >
                <p className="font-semibold">
                  {simulacaoTermica.throttling
                    ? 'Alerta de Estabilidade (RN-TERM-01): Thermal Throttling previsto sob carga!'
                    : 'Previsão térmica segura: pasta térmica aplicada e dissipação dentro do limite.'}
                </p>
                <p className="mt-1 opacity-90">{simulacaoTermica.diagnostico}</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const res = onRunStressTest();
                  setFeedbackEstresse(res);
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Activity className="h-4 w-4" aria-hidden="true" />
                <span>
                  {estado.testeEstresseAprovado
                    ? 'Reexecutar Teste de Estresse Térmico (Aprovado ✓)'
                    : 'Executar Teste de Estresse Térmico'}
                </span>
              </button>
            </section>
          )}

          {aba === 'diagnostico_uefi' && (onFlashBiosUsb || onRepairBootUefi) && (
            <section
              aria-label="Utilitário de atualização de firmware BIOS Flash e reparo UEFI"
              className="space-y-5"
            >
              {feedbackUefiDiag && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
                    feedbackUefiDiag.permitido
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-100'
                      : 'border-red-700 bg-red-950/80 text-red-100'
                  }`}
                >
                  {feedbackUefiDiag.permitido ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-semibold">{feedbackUefiDiag.mensagem}</p>
                    {feedbackUefiDiag.comoCorrigir && (
                      <p className="mt-0.5 text-xs opacity-90">
                        Como corrigir: {feedbackUefiDiag.comoCorrigir}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {onFlashBiosUsb && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-sky-300">
                      BIOS Flash via Pendrive USB (RN-DIAG-01)
                    </h3>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        estado.instaladas['ponto_usb_traseiro'] === 'pendrive-usb'
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {estado.instaladas['ponto_usb_traseiro'] === 'pendrive-usb'
                        ? 'Pendrive USB Detectado ✓'
                        : 'Pendrive USB Ausente'}
                    </span>
                  </div>

                  <div>
                    <label
                      htmlFor="bios-flash-arquivo"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Imagem de Firmware no Pendrive Técnico
                    </label>
                    <select
                      id="bios-flash-arquivo"
                      value={arquivoBios}
                      onChange={(e) => setArquivoBios(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    >
                      <option value="VH3D-LGA1151-v2.4-OFICIAL.bin">
                        VH3D-LGA1151-v2.4-OFICIAL.bin (Oficial Assinada · SHA-256 OK)
                      </option>
                      <option value="BIOS-GENERICA-AM4-NAO-VERIFICADA.bin">
                        BIOS-GENERICA-AM4-NAO-VERIFICADA.bin (Modelo diferente · Não assinada)
                      </option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const oficial = arquivoBios === 'VH3D-LGA1151-v2.4-OFICIAL.bin';
                      const res = onFlashBiosUsb({
                        arquivoBios,
                        imagemOficial: oficial,
                        compativelPlaca: oficial,
                      });
                      setFeedbackUefiDiag(res);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800"
                  >
                    <Usb className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {estado.biosAtualizada
                        ? 'Firmware v2.4 Atualizado ✓'
                        : 'Atualizar Firmware UEFI (Flash)'}
                    </span>
                  </button>
                </div>
              )}

              {onRepairBootUefi && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <h3 className="text-sm font-bold text-amber-300">
                    Reparo do Carregador de Boot UEFI / GRUB (RN-DIAG-02)
                  </h3>
                  <p className="text-xs text-slate-300">
                    Restaura o carregador GRUB UEFI quando o EZ Debug LED BOOT acende sem apagar os
                    arquivos do usuário.
                  </p>

                  <div>
                    <label
                      htmlFor="uefi-particao-efi"
                      className="block text-xs font-semibold text-slate-200"
                    >
                      Partição alvo da restauração
                    </label>
                    <select
                      id="uefi-particao-efi"
                      value={particaoEfi}
                      onChange={(e) => setParticaoEfi(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white"
                    >
                      <option value="/dev/sda1">/dev/sda1 — EFI System (512 MB · FAT32)</option>
                      <option value="/dev/sda2">/dev/sda2 — Raiz / (ext4 · Dados do SO)</option>
                    </select>
                  </div>

                  <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm text-slate-100">
                    <input
                      type="checkbox"
                      checked={reinstalarGrub}
                      onChange={(e) => setReinstalarGrub(e.target.checked)}
                      className="h-4 w-4 accent-amber-500"
                    />
                    <span>Reinstalar carregador GRUB UEFI e atualizar entrada NVRAM</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      const res = onRepairBootUefi({
                        particaoEfiSelecionada: particaoEfi,
                        reinstalarGrub,
                      });
                      setFeedbackUefiDiag(res);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <HardDrive className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {estado.bootUefiReparado
                        ? 'Bootloader UEFI Restaurado ✓'
                        : 'Reparar Bootloader UEFI (GRUB)'}
                    </span>
                  </button>
                </div>
              )}
            </section>
          )}

          {aba === 'bancada_testes' && (onRunMemTest || onRunSmart) && (
            <section
              aria-label="Testes de Bancada de Reparo: MemTest de RAM e S.M.A.R.T. de armazenamento"
              className="space-y-5"
            >
              {feedbackBancada && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
                    feedbackBancada.permitido
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-100'
                      : 'border-red-700 bg-red-950/80 text-red-100'
                  }`}
                >
                  {feedbackBancada.permitido ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-semibold">{feedbackBancada.mensagem}</p>
                    {feedbackBancada.comoCorrigir && (
                      <p className="mt-0.5 text-xs opacity-90">
                        Como corrigir: {feedbackBancada.comoCorrigir}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {onRunMemTest && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-sky-300">
                      MemTest86 Virtual — Integridade por Slot DIMM (RN-REP-03 · Aula 55)
                    </h3>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        resumoMemTest.aprovado ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      {resumoMemTest.aprovado ? '0 erros detectados' : 'Falha detectada na RAM'}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {resumoMemTest.slots.map((slot) => (
                      <div
                        key={slot.ponto}
                        className={`rounded-lg border p-3 text-xs ${
                          slot.status === 'falha'
                            ? 'border-red-700 bg-red-950/40 text-red-100'
                            : 'border-slate-800 bg-slate-950 text-slate-200'
                        }`}
                      >
                        <p className="font-mono font-bold text-white">{slot.ponto}</p>
                        <p className="mt-0.5">{slot.nome}</p>
                        <p className="mt-1 font-mono font-semibold">
                          Erros: {slot.erros} · Status: {slot.status === 'ok' ? 'OK' : 'FALHA'}
                        </p>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedbackBancada(onRunMemTest())}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Cpu className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {estado.memtestAprovado
                        ? 'MemTest Aprovado (0 Erros) ✓'
                        : 'Executar MemTest (RAM)'}
                    </span>
                  </button>
                </div>
              )}

              {onRunSmart && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-amber-300">
                      Telemetria S.M.A.R.T. — Saúde do Armazenamento (RN-REP-03 · Aula 56)
                    </h3>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        resumoSmart.aprovado ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      Saúde: {resumoSmart.saudePct}% · Setores Realocados:{' '}
                      {resumoSmart.setoresRealocados}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Unidade detectada:{' '}
                    <strong className="text-white">{resumoSmart.discoNome}</strong> · Temperatura:{' '}
                    <span className="font-mono">{resumoSmart.temperaturaC} °C</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setFeedbackBancada(onRunSmart())}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <HardDrive className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {estado.smartAprovado
                        ? 'S.M.A.R.T. Saudável (99%) ✓'
                        : 'Executar Diagnóstico S.M.A.R.T.'}
                    </span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Rodapé com ação Salvar e Sair (F10) */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900 px-5 py-3.5">
          <span className="font-mono text-xs text-slate-300">
            {aba === 'avancado'
              ? `SATA: ${modoSata} · VT-x: ${virtualizacaoVtx ? 'ON' : 'OFF'} · XMP: ${perfilXmp ? 'ON' : 'OFF'} · Secure Boot: ${secureBoot ? 'ON' : 'OFF'}`
              : `1º Boot: ${ordemLocal[0] ?? 'Padrão'}`}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-800 px-4 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={() => {
                if (aba === 'avancado' && onSaveAdvancedBios) {
                  const res = onSaveAdvancedBios({
                    modoSata,
                    virtualizacaoVtx,
                    perfilXmp,
                    secureBoot,
                  });
                  setFeedbackAvancado(res);
                  if (res.permitido) {
                    onClose();
                  }
                  return;
                }
                onSaveBootOrder(ordemLocal);
                onClose();
              }}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Salvar e Sair (F10)</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
