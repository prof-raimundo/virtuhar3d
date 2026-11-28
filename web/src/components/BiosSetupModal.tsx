import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Cpu, HardDrive, Save, Volume2, X } from 'lucide-react';
import type { EstadoBancada, PecaCatalogo } from '@virtuhar3d/rules';
import { emitAudioCue, type AudioCueType } from '../audio/biosAudio.js';

interface BiosSetupModalProps {
  open: boolean;
  estado: EstadoBancada;
  catalogo: Record<string, PecaCatalogo>;
  audioMuted: boolean;
  ordemBootAtual: string[];
  onSaveBootOrder: (novaOrdem: string[]) => void;
  onEmitCaption: (caption: string) => void;
  onClose: () => void;
}

type BiosTab = 'hardware' | 'boot' | 'bipes';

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
  estado,
  catalogo,
  audioMuted,
  ordemBootAtual,
  onSaveBootOrder,
  onEmitCaption,
  onClose,
}: BiosSetupModalProps) {
  const [aba, setAba] = useState<BiosTab>('hardware');
  const [ordemLocal, setOrdemLocal] = useState<string[]>(ordemBootAtual);
  const [legendaBipeLocal, setLegendaBipeLocal] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setOrdemLocal(ordemBootAtual);
      setLegendaBipeLocal(null);
    }
    wasOpenRef.current = open;
  }, [open, ordemBootAtual]);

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
        </div>

        {/* Conteúdo da aba ativa */}
        <div className="flex-1 overflow-y-auto p-5">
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
            </section>
          )}
        </div>

        {/* Rodapé com ação Salvar e Sair (F10) */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900 px-5 py-3.5">
          <span className="font-mono text-xs text-slate-300">
            1º Boot: {ordemLocal[0] ?? 'Padrão'}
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
