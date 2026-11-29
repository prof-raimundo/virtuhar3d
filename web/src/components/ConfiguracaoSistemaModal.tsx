import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AcaoBancada, EstadoBancada, ResultadoRegra } from '@virtuhar3d/rules';

interface ConfiguracaoSistemaModalProps {
  open: boolean;
  missaoId: string;
  estado: EstadoBancada;
  ultimoResultado: ResultadoRegra | null;
  onExecutarAcao: (acao: AcaoBancada) => ResultadoRegra;
  onClose: () => void;
}

interface DriverCatalogoVirtual {
  id: string;
  nome: string;
  versao: string;
  dispositivo: 'chipset' | 'gpu' | 'audio';
  arquitetura: '64-bit' | '32-bit';
  oficial: boolean;
  compativelHardware: boolean;
  origemLabel: string;
  descricao: string;
}

const DRIVERS_DISPONIVEIS: DriverCatalogoVirtual[] = [
  {
    id: 'driver-chipset-intel-64',
    nome: 'Driver Oficial Chipset Intel LGA1151',
    versao: '10.1.19 · 64-bit',
    dispositivo: 'chipset',
    arquitetura: '64-bit',
    oficial: true,
    compativelHardware: true,
    origemLabel: 'Fabricante Oficial (Intel / Repositório Kubuntu)',
    descricao:
      'Controlador principal dos barramentos PCIe, SATA e USB da placa-mãe. Deve ser instalado primeiro.',
  },
  {
    id: 'driver-booster-free',
    nome: 'Auto Driver Booster Pro Free',
    versao: '9.4-bundle',
    dispositivo: 'chipset',
    arquitetura: '64-bit',
    oficial: false,
    compativelHardware: true,
    origemLabel: 'Portal de terceiros (executável não assinado)',
    descricao:
      'Atualizador automático de terceiros com adware embutido e risco de instalar versões incorretas.',
  },
  {
    id: 'driver-gpu-gtx-64',
    nome: 'Driver Oficial Placa de Vídeo GTX PCIe',
    versao: '560.35 · 64-bit',
    dispositivo: 'gpu',
    arquitetura: '64-bit',
    oficial: true,
    compativelHardware: true,
    origemLabel: 'Repositório Oficial Assinado (Kubuntu / Fabricante)',
    descricao:
      'Ativa aceleração 3D, OpenGL/Vulkan e resolução nativa Full HD para a GPU dedicada PCIe x16.',
  },
  {
    id: 'driver-gpu-gtx-32',
    nome: 'Driver de Vídeo GTX Legado (32-bit x86)',
    versao: '390.15 · 32-bit',
    dispositivo: 'gpu',
    arquitetura: '32-bit',
    oficial: true,
    compativelHardware: false,
    origemLabel: 'Arquivo legado 32-bit incompatível com kernel x86_64',
    descricao:
      'Pacote descontinuado para sistemas 32-bit — incompatível com o Kubuntu 26.04 LTS 64-bit.',
  },
];

export function ConfiguracaoSistemaModal({
  open,
  missaoId,
  estado,
  ultimoResultado,
  onExecutarAcao,
  onClose,
}: ConfiguracaoSistemaModalProps) {
  const [aba, setAba] = useState<'drivers' | 'seguranca'>('drivers');
  const [perfilAluno, setPerfilAluno] = useState<'padrao' | 'administrador'>(
    estado.segurancaSistema?.perfilUsuarioAluno ?? 'administrador',
  );
  const [firewallAtivo, setFirewallAtivo] = useState<boolean>(
    estado.segurancaSistema?.firewallAtivo ?? false,
  );
  const [atualizacoesAutomaticas, setAtualizacoesAutomaticas] = useState<boolean>(
    estado.segurancaSistema?.atualizacoesAutomaticas ?? false,
  );
  const wasOpenRef = useRef(false);

  const driversInstalados = estado.driversInstalados ?? [];

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const driversObrigatoriosProntos =
        driversInstalados.includes('driver-chipset-intel-64') &&
        driversInstalados.includes('driver-gpu-gtx-64');
      setAba(missaoId === 'M09' || driversObrigatoriosProntos ? 'seguranca' : 'drivers');
      setPerfilAluno(estado.segurancaSistema?.perfilUsuarioAluno ?? 'administrador');
      setFirewallAtivo(estado.segurancaSistema?.firewallAtivo ?? false);
      setAtualizacoesAutomaticas(estado.segurancaSistema?.atualizacoesAutomaticas ?? false);
    }
    wasOpenRef.current = open;
  }, [open, missaoId, driversInstalados, estado.segurancaSistema]);

  if (!open) {
    return null;
  }

  const segurancaOk =
    estado.segurancaSistema?.perfilUsuarioAluno === 'padrao' &&
    Boolean(estado.segurancaSistema.firewallAtivo) &&
    Boolean(estado.segurancaSistema.atualizacoesAutomaticas);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-config-sistema"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-indigo-700 bg-slate-950 text-slate-100 shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-indigo-800 bg-indigo-950 px-5 py-3.5">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-indigo-300">
              VIRTUHAR3D · Painel de Configuração do Sistema (V3)
            </p>
            <h2 id="titulo-config-sistema" className="text-lg font-bold text-white">
              Gerenciador de Drivers, Contas de Usuário e Segurança
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Configuração do Sistema"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-700 bg-slate-900 px-3 text-sm font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Fechar</span>
          </button>
        </header>

        {/* Feedback imediato dentro do modal */}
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

        {/* Abas da Configuração V3 */}
        <div
          role="tablist"
          aria-label="Seções de configuração do sistema"
          className="flex flex-wrap gap-2 border-b border-slate-800 bg-slate-900 px-5 py-2.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'drivers'}
            onClick={() => setAba('drivers')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              aba === 'drivers'
                ? 'bg-indigo-700 text-white'
                : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Cpu className="h-4 w-4" aria-hidden="true" />
            <span>1. Gerenciador de Drivers ({driversInstalados.length}/2)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'seguranca'}
            onClick={() => setAba('seguranca')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              aba === 'seguranca'
                ? 'bg-indigo-700 text-white'
                : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>2. Permissões e Segurança {segurancaOk ? '✓' : ''}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {aba === 'drivers' && (
            <section aria-label="Gerenciador de drivers do sistema" className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-200">
                <p className="font-semibold text-white">
                  Sistema detectado: Kubuntu 26.04 LTS (Arquitetura 64-bit x86_64)
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Instale primeiro o driver oficial do <strong>Chipset Intel LGA1151</strong> e
                  depois o driver oficial 64-bit da <strong>Placa de Vídeo GTX PCIe</strong>. Recuse
                  pacotes não oficiais ou de arquitetura incompatível (RN-CFG-02).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {DRIVERS_DISPONIVEIS.map((drv) => {
                  const jaInstalado = driversInstalados.includes(drv.id);
                  const seguro = drv.oficial && drv.arquitetura === '64-bit';
                  return (
                    <article
                      key={drv.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900 p-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-white">{drv.nome}</h3>
                          <span className="font-mono text-xs text-slate-400">{drv.versao}</span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-300">{drv.descricao}</p>
                        <dl className="mt-3 space-y-1 text-xs">
                          <div className="flex items-center gap-1.5">
                            {seguro ? (
                              <ShieldCheck
                                className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                                aria-hidden="true"
                              />
                            ) : (
                              <ShieldAlert
                                className="h-3.5 w-3.5 shrink-0 text-amber-400"
                                aria-hidden="true"
                              />
                            )}
                            <dt className="font-semibold text-slate-400">Origem:</dt>
                            <dd className="text-slate-200">{drv.origemLabel}</dd>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <dt className="font-semibold text-slate-400">Arquitetura:</dt>
                            <dd className="font-mono text-slate-200">{drv.arquitetura}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-4 border-t border-slate-800 pt-3">
                        <button
                          type="button"
                          disabled={jaInstalado}
                          onClick={() =>
                            onExecutarAcao({
                              tipo: 'instalar_driver',
                              driverId: drv.id,
                              nome: drv.nome,
                              dispositivo: drv.dispositivo,
                              arquitetura: drv.arquitetura,
                              oficial: drv.oficial,
                              compativelHardware: drv.compativelHardware,
                            })
                          }
                          className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                            jaInstalado
                              ? 'border border-emerald-800 bg-emerald-950 text-emerald-200'
                              : 'bg-indigo-700 text-white hover:bg-indigo-800'
                          }`}
                        >
                          {jaInstalado ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              <span>Driver Instalado</span>
                            </>
                          ) : (
                            <>
                              <Download className="h-4 w-4" aria-hidden="true" />
                              <span>Instalar {drv.nome}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {aba === 'seguranca' && (
            <section
              aria-label="Política de permissões de usuários e segurança do sistema"
              className="space-y-4"
            >
              <div className="rounded-xl border border-amber-700 bg-amber-950/30 p-4 text-sm text-amber-100">
                <p className="font-semibold">Auditoria de Segurança da Estação (RN-CFG-03)</p>
                <p className="mt-1 text-xs text-slate-200">
                  Aplique o Princípio do Menor Privilégio na conta{' '}
                  <code className="font-mono">aluno.lab</code> e garanta que o Firewall UFW e as
                  Atualizações Automáticas de Segurança estejam habilitados.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                <label
                  htmlFor="perfil-usuario-aluno"
                  className="block text-sm font-semibold text-slate-100"
                >
                  Perfil de privilégio da conta <code className="font-mono">aluno.lab</code>
                </label>
                <select
                  id="perfil-usuario-aluno"
                  value={perfilAluno}
                  onChange={(e) => setPerfilAluno(e.target.value as 'padrao' | 'administrador')}
                  className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  <option value="administrador">
                    Administrador (sudo / acesso total — Privilégio excessivo)
                  </option>
                  <option value="padrao">
                    Usuário Padrão (Menor Privilégio — Recomendado para laboratório)
                  </option>
                </select>
              </div>

              <fieldset className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900 p-4">
                <legend className="px-1 text-sm font-semibold text-indigo-300">
                  Proteções Ativas do Sistema Operacional
                </legend>
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={firewallAtivo}
                    onChange={(e) => setFirewallAtivo(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-indigo-500"
                  />
                  <span>
                    <strong className="block font-semibold text-white">
                      Firewall UFW (Filtragem de Rede Ativa)
                    </strong>
                    <span className="text-xs text-slate-300">
                      Bloqueia conexões de entrada não autorizadas na rede local do laboratório.
                    </span>
                  </span>
                </label>

                <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={atualizacoesAutomaticas}
                    onChange={(e) => setAtualizacoesAutomaticas(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-indigo-500"
                  />
                  <span>
                    <strong className="block font-semibold text-white">
                      Atualizações Automáticas de Segurança
                    </strong>
                    <span className="text-xs text-slate-300">
                      Aplica automaticamente correções de vulnerabilidades críticas do kernel e
                      navegadores.
                    </span>
                  </span>
                </label>
              </fieldset>

              <button
                type="button"
                onClick={() =>
                  onExecutarAcao({
                    tipo: 'configurar_seguranca_sistema',
                    perfilUsuarioAluno: perfilAluno,
                    firewallAtivo,
                    atualizacoesAutomaticas,
                  })
                }
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Aplicar Política de Segurança</span>
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
