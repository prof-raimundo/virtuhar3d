import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import type { AcaoBancada, EstadoBancada, ResultadoRegra } from '@virtuhar3d/rules';

interface DiagnosticoSoftwareModalProps {
  open: boolean;
  estado: EstadoBancada;
  ultimoResultado: ResultadoRegra | null;
  onExecutarAcao: (acao: AcaoBancada) => ResultadoRegra;
  onClose: () => void;
}

interface ProcessoVirtual {
  id: string;
  nome: string;
  pid: number;
  cpuPct: number;
  ramMb: number;
  origem: string;
  criticoSistema: boolean;
  anomalo: boolean;
  descricao: string;
}

const PROCESSOS_SISTEMA: ProcessoVirtual[] = [
  {
    id: 'systemd-journald',
    nome: 'systemd-journald',
    pid: 412,
    cpuPct: 1,
    ramMb: 48,
    origem: '/usr/lib/systemd (Assinado Kubuntu)',
    criticoSistema: true,
    anomalo: false,
    descricao: 'Serviço essencial de registro de eventos do kernel e do sistema operacional.',
  },
  {
    id: 'kwin_wayland',
    nome: 'kwin_wayland',
    pid: 1184,
    cpuPct: 5,
    ramMb: 210,
    origem: '/usr/bin/kwin_wayland (Assinado KDE Plasma)',
    criticoSistema: true,
    anomalo: false,
    descricao: 'Compositor gráfico responsável pelas janelas e área de trabalho do Kubuntu.',
  },
  {
    id: 'firefox-esr',
    nome: 'firefox-esr',
    pid: 2450,
    cpuPct: 10,
    ramMb: 380,
    origem: '/usr/bin/firefox-esr (Repositório Oficial)',
    criticoSistema: false,
    anomalo: false,
    descricao: 'Navegador corporativo aberto com a página do ambiente virtual da escola.',
  },
  {
    id: 'cripto-miner-oculto',
    nome: 'cripto-miner-oculto',
    pid: 6913,
    cpuPct: 96,
    ramMb: 640,
    origem: '/tmp/.cache_xmr (Não assinado · Origem desconhecida)',
    criticoSistema: false,
    anomalo: true,
    descricao:
      'Executável oculto em segundo plano saturando todos os núcleos da CPU e elevando a temperatura.',
  },
];

export function DiagnosticoSoftwareModal({
  open,
  estado,
  ultimoResultado,
  onExecutarAcao,
  onClose,
}: DiagnosticoSoftwareModalProps) {
  if (!open) {
    return null;
  }

  const encerrados = estado.processosEncerrados ?? [];
  const mineradorAtivo = !encerrados.includes('cripto-miner-oculto');
  const usoCpuTotal = mineradorAtivo ? 99 : 4;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-diag-software"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-amber-700 bg-slate-950 text-slate-100 shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-amber-800 bg-amber-950 px-5 py-3.5">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-amber-200">
              VIRTUHAR3D · Monitor de Processos e Diagnóstico de Software (V4)
            </p>
            <h2 id="titulo-diag-software" className="text-lg font-bold text-white">
              Inspeção de Gargalo de CPU e Serviços do Kubuntu 26.04 LTS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Diagnóstico de Software"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-700 bg-slate-900 px-3 text-sm font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Fechar</span>
          </button>
        </header>

        {ultimoResultado && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start gap-2.5 border-b px-5 py-2.5 text-sm ${
              ultimoResultado.permitido
                ? 'border-emerald-800 bg-emerald-950/70 text-emerald-100'
                : 'border-red-800 bg-red-950/80 text-red-100'
            }`}
          >
            {ultimoResultado.permitido ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            )}
            <div>
              <p className="font-semibold">{ultimoResultado.mensagem}</p>
              {ultimoResultado.comoCorrigir && (
                <p className="mt-0.5 text-xs opacity-90">
                  Como corrigir: {ultimoResultado.comoCorrigir}
                </p>
              )}
            </div>
          </div>
        )}

        <div
          tabIndex={0}
          className="flex-1 space-y-4 overflow-y-auto p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="flex items-center gap-3">
              <Activity
                className={`h-6 w-6 ${mineradorAtivo ? 'text-red-400' : 'text-emerald-400'}`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-white">
                  Uso total da CPU:{' '}
                  <span
                    className={`font-mono ${mineradorAtivo ? 'text-red-300' : 'text-emerald-300'}`}
                  >
                    {usoCpuTotal}%
                  </span>
                </p>
                <p className="text-xs text-slate-300">
                  {mineradorAtivo
                    ? 'Alerta: saturação anômala detectada! Identifique o processo suspeito sem encerrar serviços críticos (RN-DIAG-03).'
                    : 'Sistema normalizado! Nenhum processo anômalo consumindo CPU em segundo plano.'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {PROCESSOS_SISTEMA.map((proc) => {
              const foiEncerrado = encerrados.includes(proc.id);
              return (
                <article
                  key={proc.id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
                    foiEncerrado
                      ? 'border-emerald-800 bg-emerald-950/30'
                      : proc.anomalo
                        ? 'border-amber-700 bg-slate-900'
                        : 'border-slate-800 bg-slate-900'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Terminal className="h-4 w-4 text-sky-400" aria-hidden="true" />
                      <h3 className="font-mono text-sm font-bold text-white">{proc.nome}</h3>
                      <span className="font-mono text-xs text-slate-400">PID {proc.pid}</span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-xs font-semibold ${
                          foiEncerrado
                            ? 'bg-emerald-950 text-emerald-200'
                            : proc.cpuPct >= 80
                              ? 'bg-red-950 text-red-200'
                              : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        CPU: {foiEncerrado ? '0%' : `${proc.cpuPct}%`} · RAM:{' '}
                        {foiEncerrado ? '0 MB' : `${proc.ramMb} MB`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{proc.descricao}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                      {proc.anomalo ? (
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      )}
                      <span>Origem: {proc.origem}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={foiEncerrado}
                    onClick={() =>
                      onExecutarAcao({
                        tipo: 'diagnosticar_servico_sistema',
                        processoId: proc.id,
                        nome: proc.nome,
                        criticoSistema: proc.criticoSistema,
                        anomalo: proc.anomalo,
                      })
                    }
                    className={`min-h-[42px] rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      foiEncerrado
                        ? 'border border-emerald-800 bg-emerald-950 text-emerald-200'
                        : 'bg-red-700 text-white hover:bg-red-800'
                    }`}
                  >
                    {foiEncerrado ? 'Encerrado e Bloqueado ✓' : `Encerrar ${proc.nome}`}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
