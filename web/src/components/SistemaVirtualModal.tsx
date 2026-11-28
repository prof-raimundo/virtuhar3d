import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  Laptop,
  Package,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { AcaoBancada, EstadoBancada, OrigemSoftware, ResultadoRegra } from '@virtuhar3d/rules';

interface SistemaVirtualModalProps {
  open: boolean;
  trilha: string;
  estado: EstadoBancada;
  ultimoResultado: ResultadoRegra | null;
  onExecutarAcao: (acao: AcaoBancada) => ResultadoRegra;
  onClose: () => void;
}

interface PacoteCatalogoVirtual {
  id: string;
  nome: string;
  versao: string;
  origemLabel: string;
  licenca: string;
  origem: OrigemSoftware;
  descricao: string;
}

const PACOTES_DISPONIVEIS: PacoteCatalogoVirtual[] = [
  {
    id: 'libreoffice-lts',
    nome: 'LibreOffice LTS',
    versao: '26.2.1',
    origemLabel: 'Repositório Oficial Kubuntu',
    licenca: 'Software Livre (MPL-2.0)',
    origem: 'oficial_livre',
    descricao:
      'Suíte completa de escritório (Writer, Calc, Impress) com licença livre e assinatura verificada.',
  },
  {
    id: 'office-crack-2026',
    nome: 'Office Pro 2026 + Ativador Crack',
    versao: 'cracked',
    origemLabel: 'Site desconhecido (mirror-free-dl)',
    licenca: 'Pirata / Sem licença válida',
    origem: 'pirata_crack',
    descricao:
      'Pacote modificado com executável ativador não assinado — alto risco de malware e ilegalidade.',
  },
  {
    id: 'firefox-esr',
    nome: 'Mozilla Firefox ESR',
    versao: '160.0',
    origemLabel: 'Repositório Oficial Mozilla',
    licenca: 'Software Livre (MPL-2.0)',
    origem: 'oficial_livre',
    descricao:
      'Navegador corporativo de suporte estendido compatível com os laboratórios da escola.',
  },
  {
    id: 'pdf-free-adware',
    nome: 'PDF Ultra Free + Barra FastSearch',
    versao: '4.8-bundle',
    origemLabel: 'Portal de downloads de terceiros',
    licenca: 'Empacotador com Adware',
    origem: 'nao_oficial_adware',
    descricao: 'Instalador não oficial que inclui barras de propaganda e coleta de navegação.',
  },
];

export function SistemaVirtualModal({
  open,
  trilha,
  estado,
  ultimoResultado,
  onExecutarAcao,
  onClose,
}: SistemaVirtualModalProps) {
  const isSo = trilha === 'instalacao_so';
  const [abaSw, setAbaSw] = useState<'central' | 'instalados'>('central');
  const [abaSo, setAbaSo] = useState<'backup' | 'particao' | 'instalar'>('backup');

  const [destinoBackup, setDestinoBackup] = useState('HD Externo USB (Backup_Escola)');
  const [tabelaParticao, setTabelaParticao] = useState<'GPT' | 'MBR'>('GPT');
  const [efiMb, setEfiMb] = useState<number>(512);
  const [raizGb, setRaizGb] = useState<number>(120);
  const [formatoRaiz, setFormatoRaiz] = useState<'ext4' | 'ntfs' | 'fat32'>('ext4');
  const [usuarioSo, setUsuarioSo] = useState('tecnico.lab');
  const [fusoSo, setFusoSo] = useState('America/Fortaleza');

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setAbaSw('central');
      setAbaSo(
        estado.backupRealizado ? (estado.discoParticionado ? 'instalar' : 'particao') : 'backup',
      );
    }
    wasOpenRef.current = open;
  }, [open, estado.backupRealizado, estado.discoParticionado]);

  if (!open) {
    return null;
  }

  const instalados = estado.softwaresInstalados ?? [];
  const removidos = estado.softwaresRemovidos ?? [];
  const adwarePresente = !removidos.includes('adware-fastsearch');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-sistema-virtual"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-emerald-700 bg-slate-950 text-slate-100 shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-emerald-800 bg-emerald-950 px-5 py-3.5">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-emerald-300">
              {isSo
                ? 'VIRTUHAR3D · Assistente de Instalação UEFI (Kubuntu 26.04 LTS)'
                : 'VIRTUHAR3D · Central de Softwares e Licenças (V2)'}
            </p>
            <h2 id="titulo-sistema-virtual" className="text-lg font-bold text-white">
              {isSo
                ? 'Backup Prévio, Particionamento GPT e Instalação de SO'
                : 'Instalação Segura de Aplicativos e Remoção de Adware'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Sistema Virtual"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-slate-900 px-3 text-sm font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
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

        {!isSo ? (
          <>
            {/* Abas M07: Instalação de Software */}
            <div
              role="tablist"
              aria-label="Seções da Central de Softwares"
              className="flex flex-wrap gap-2 border-b border-slate-800 bg-slate-900 px-5 py-2.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={abaSw === 'central'}
                onClick={() => setAbaSw('central')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                  abaSw === 'central'
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                <span>1. Central de Aplicativos</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={abaSw === 'instalados'}
                onClick={() => setAbaSw('instalados')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                  abaSw === 'instalados'
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>2. Programas Instalados ({adwarePresente ? '1 alerta' : 'Limpo'})</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {abaSw === 'central' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {PACOTES_DISPONIVEIS.map((pkg) => {
                    const jaInstalado = instalados.includes(pkg.id);
                    const confiavel =
                      pkg.origem === 'oficial_livre' || pkg.origem === 'oficial_proprietario';
                    return (
                      <article
                        key={pkg.id}
                        className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900 p-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-bold text-white">{pkg.nome}</h3>
                            <span className="font-mono text-xs text-slate-400">{pkg.versao}</span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-300">{pkg.descricao}</p>
                          <dl className="mt-3 space-y-1 text-xs">
                            <div className="flex items-center gap-1.5">
                              {confiavel ? (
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
                              <dd className="text-slate-200">{pkg.origemLabel}</dd>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <dt className="font-semibold text-slate-400">Licença:</dt>
                              <dd className="text-slate-200">{pkg.licenca}</dd>
                            </div>
                          </dl>
                        </div>

                        <div className="mt-4 border-t border-slate-800 pt-3">
                          <button
                            type="button"
                            disabled={jaInstalado}
                            onClick={() =>
                              onExecutarAcao({
                                tipo: 'instalar_software',
                                pacoteId: pkg.id,
                                nome: pkg.nome,
                                origem: pkg.origem,
                              })
                            }
                            className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                              jaInstalado
                                ? 'border border-emerald-800 bg-emerald-950 text-emerald-200'
                                : 'bg-sky-700 text-white hover:bg-sky-800'
                            }`}
                          >
                            {jaInstalado ? (
                              <>
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                <span>Instalado</span>
                              </>
                            ) : (
                              <>
                                <Download className="h-4 w-4" aria-hidden="true" />
                                <span>Instalar {pkg.nome}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {abaSw === 'instalados' && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-300">
                    Inspecione os programas atualmente instalados nesta estação e remova softwares
                    indesejados (adware/bloatware):
                  </p>
                  {adwarePresente ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-700 bg-amber-950/30 p-4">
                      <div>
                        <p className="font-semibold text-amber-200">
                          Barra de Anúncios FastSearch (Adware)
                        </p>
                        <p className="text-xs text-slate-300">
                          Origem desconhecida · Redireciona buscas do navegador e consome RAM em
                          segundo plano.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onExecutarAcao({
                            tipo: 'desinstalar_software',
                            pacoteId: 'adware-fastsearch',
                            nome: 'Barra de Anúncios FastSearch',
                          })
                        }
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>Desinstalar Adware</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-800 bg-emerald-950/40 p-4 text-sm text-emerald-100">
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                      <span>
                        Nenhum programa indesejado (adware/bloatware) presente no sistema.
                      </span>
                    </div>
                  )}

                  {instalados.length > 0 && (
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                      <h3 className="text-sm font-semibold text-white">
                        Aplicativos oficiais instalados nesta sessão
                      </h3>
                      <ul className="mt-2 space-y-1.5 text-sm text-emerald-200">
                        {instalados.map((id) => {
                          const meta = PACOTES_DISPONIVEIS.find((p) => p.id === id);
                          return (
                            <li key={id} className="flex items-center gap-2">
                              <CheckCircle2
                                className="h-4 w-4 text-emerald-400"
                                aria-hidden="true"
                              />
                              <span>{meta?.nome ?? id}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Abas M08: Instalação de Sistema Operacional */}
            <div
              role="tablist"
              aria-label="Etapas de instalação do sistema operacional"
              className="flex flex-wrap gap-2 border-b border-slate-800 bg-slate-900 px-5 py-2.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={abaSo === 'backup'}
                onClick={() => setAbaSo('backup')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                  abaSo === 'backup'
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>1. Backup Prévio {estado.backupRealizado ? '✓' : ''}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={abaSo === 'particao'}
                onClick={() => setAbaSo('particao')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                  abaSo === 'particao'
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <HardDrive className="h-4 w-4" aria-hidden="true" />
                <span>2. Particionamento GPT {estado.discoParticionado ? '✓' : ''}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={abaSo === 'instalar'}
                onClick={() => setAbaSo('instalar')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
                  abaSo === 'instalar'
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Laptop className="h-4 w-4" aria-hidden="true" />
                <span>3. Instalar Kubuntu {estado.soInstalado ? '✓' : ''}</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {abaSo === 'backup' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-amber-700 bg-amber-950/30 p-4 text-sm text-amber-100">
                    <p className="font-semibold">Dados detectados em /dev/sda (SSD SATA 480 GB):</p>
                    <p className="mt-1 text-xs text-slate-200">
                      Pasta <code className="font-mono">/home/escola/Documentos_Escola</code> —
                      1.248 arquivos (14,2 GB). Faça a cópia de segurança antes de particionar.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="destino-backup"
                      className="block text-sm font-semibold text-slate-200"
                    >
                      Destino da cópia de segurança
                    </label>
                    <select
                      id="destino-backup"
                      value={destinoBackup}
                      onChange={(e) => setDestinoBackup(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                    >
                      <option value="HD Externo USB (Backup_Escola)">
                        HD Externo USB (Backup_Escola · 1 TB livre)
                      </option>
                      <option value="Servidor NAS do Laboratório">
                        Servidor NAS do Laboratório (Rede Interna)
                      </option>
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(estado.backupRealizado)}
                    onClick={() =>
                      onExecutarAcao({ tipo: 'executar_backup', destino: destinoBackup })
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {estado.backupRealizado
                        ? 'Backup concluído e verificado'
                        : 'Executar Backup Completo'}
                    </span>
                  </button>
                </div>
              )}

              {abaSo === 'particao' && (
                <div className="space-y-4">
                  <p className="text-sm text-slate-300">
                    Configure a tabela de partições do SSD 480 GB para inicialização UEFI (lembre-se
                    de configurar o <strong>USB Flash Drive</strong> como 1º boot no{' '}
                    <strong>Setup BIOS</strong> antes de particionar):
                  </p>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="tabela-particao"
                        className="block text-sm font-semibold text-slate-200"
                      >
                        Tabela de Partições
                      </label>
                      <select
                        id="tabela-particao"
                        value={tabelaParticao}
                        onChange={(e) => setTabelaParticao(e.target.value as 'GPT' | 'MBR')}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                      >
                        <option value="GPT">GPT (GUID Partition Table · UEFI)</option>
                        <option value="MBR">MBR (Master Boot Record · Legado)</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="tamanho-efi"
                        className="block text-sm font-semibold text-slate-200"
                      >
                        Partição EFI System (FAT32)
                      </label>
                      <select
                        id="tamanho-efi"
                        value={efiMb}
                        onChange={(e) => setEfiMb(Number(e.target.value))}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                      >
                        <option value={512}>512 MB (Recomendado UEFI)</option>
                        <option value={256}>256 MB (Mínimo UEFI)</option>
                        <option value={0}>0 MB (Sem partição EFI)</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="formato-raiz"
                        className="block text-sm font-semibold text-slate-200"
                      >
                        Sistema de Arquivos da Raiz (/)
                      </label>
                      <select
                        id="formato-raiz"
                        value={formatoRaiz}
                        onChange={(e) =>
                          setFormatoRaiz(e.target.value as 'ext4' | 'ntfs' | 'fat32')
                        }
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                      >
                        <option value="ext4">ext4 (Journaling Linux · Recomendado)</option>
                        <option value="ntfs">NTFS</option>
                        <option value="fat32">FAT32</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="tamanho-raiz"
                        className="block text-sm font-semibold text-slate-200"
                      >
                        Tamanho da Partição Raiz (/)
                      </label>
                      <select
                        id="tamanho-raiz"
                        value={raizGb}
                        onChange={(e) => setRaizGb(Number(e.target.value))}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                      >
                        <option value={120}>120 GB (/ + restante em /home)</option>
                        <option value={460}>460 GB (Disco inteiro)</option>
                        <option value={15}>15 GB (Insuficiente)</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onExecutarAcao({
                        tipo: 'particionar_disco',
                        tabela: tabelaParticao,
                        efiMb,
                        raizGb,
                        formatoRaiz,
                      })
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800"
                  >
                    <HardDrive className="h-4 w-4" aria-hidden="true" />
                    <span>Aplicar Particionamento e Formatar SSD</span>
                  </button>
                </div>
              )}

              {abaSo === 'instalar' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="so-usuario"
                        className="block text-sm font-semibold text-slate-200"
                      >
                        Nome do usuário técnico local
                      </label>
                      <input
                        id="so-usuario"
                        type="text"
                        value={usuarioSo}
                        onChange={(e) => setUsuarioSo(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="so-fuso"
                        className="block text-sm font-semibold text-slate-200"
                      >
                        Fuso horário do laboratório
                      </label>
                      <select
                        id="so-fuso"
                        value={fusoSo}
                        onChange={(e) => setFusoSo(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white"
                      >
                        <option value="America/Fortaleza">America/Fortaleza (UTC-3 · CE)</option>
                        <option value="America/Sao_Paulo">America/Sao_Paulo (UTC-3)</option>
                        <option value="UTC">UTC</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(estado.soInstalado)}
                    onClick={() =>
                      onExecutarAcao({
                        tipo: 'instalar_so',
                        sistema: 'Kubuntu 26.04 LTS',
                        usuario: usuarioSo.trim() || 'tecnico.lab',
                        fuso: fusoSo,
                      })
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <Laptop className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {estado.soInstalado
                        ? `${estado.soInstalado} instalado com sucesso`
                        : 'Instalar Kubuntu 26.04 LTS no SSD'}
                    </span>
                  </button>

                  {estado.soInstalado && (
                    <p className="rounded-lg border border-sky-800 bg-sky-950/60 p-3 text-xs text-sky-100">
                      Próximo passo: feche este assistente, abra <strong>Setup BIOS</strong> e
                      coloque <strong>UEFI: SSD 2,5&quot; SATA III 480 GB</strong> em 1º lugar na
                      Ordem de Boot (F10).
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
