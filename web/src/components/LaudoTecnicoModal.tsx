import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, FileText, Printer, X } from 'lucide-react';
import type { AcaoBancada, EstadoBancada, PecaCatalogo, ResultadoRegra } from '@virtuhar3d/rules';
import { obterCodigoPostHex, simularMemTest, simularSmartDisco } from '@virtuhar3d/rules';
import { salvarLaudoTecnico, type LaudoTecnicoData } from '../api/client.js';

interface LaudoTecnicoModalProps {
  open: boolean;
  sessaoId: string | null;
  missaoId: string;
  equipamento: string;
  defeitoRelatado: string;
  estado: EstadoBancada;
  catalogo: Record<string, PecaCatalogo>;
  pecasIniciais: Record<string, string>;
  ultimoResultado: ResultadoRegra | null;
  onExecutarAcao: (acao: AcaoBancada) => ResultadoRegra;
  onLaudoSalvo?: (laudo: LaudoTecnicoData) => void;
  onClose: () => void;
}

export function LaudoTecnicoModal({
  open,
  sessaoId,
  missaoId,
  equipamento,
  defeitoRelatado,
  estado,
  catalogo,
  pecasIniciais,
  ultimoResultado,
  onExecutarAcao,
  onLaudoSalvo,
  onClose,
}: LaudoTecnicoModalProps) {
  const [causaRaiz, setCausaRaiz] = useState('');
  const [solucaoAplicada, setSolucaoAplicada] = useState('');
  const [parecerFinal, setParecerFinal] = useState<'aprovado_entrega' | 'aguardando_peca'>(
    'aprovado_entrega',
  );
  const [feedback, setFeedback] = useState<ResultadoRegra | null>(null);
  const [salvando, setSalvando] = useState(false);

  if (!open) {
    return null;
  }

  const postHex = obterCodigoPostHex(estado, ultimoResultado, catalogo);
  const memtest = simularMemTest(estado, catalogo);
  const smart = simularSmartDisco(estado, catalogo);

  const evidencias: string[] = [
    `Placa POST Hexadecimal: ${postHex.codigo} (${postHex.titulo})`,
    `Bateria CMOS CR2032: ${(estado.tensaoCmosV ?? 3.0).toFixed(2)} V${estado.cmosResetado ? ' · Clear CMOS executado' : ''}`,
    `MemTest (RAM): ${memtest.aprovado ? 'APROVADO (0 erros)' : 'PENDENTE / COM FALHA'}`,
    `S.M.A.R.T. (Armazenamento): ${smart.aprovado ? `SAUDÁVEL (${smart.saudePct}%, 0 setores realocados)` : `CRÍTICO (${smart.saudePct}%, ${smart.setoresRealocados} setores)`}`,
    `Protocolo ESD: ${estado.violacoesEsd === 0 ? 'Conforme (0 violações)' : `${estado.violacoesEsd} violação(ões)`}`,
  ];

  // Peças adicionadas ou substituídas em relação ao estado inicial da OS
  const pecasSubstituidas: Array<{ nome: string; precoBrl: number }> = [];
  for (const [ponto, pecaId] of Object.entries(estado.instaladas)) {
    if (pecasIniciais[ponto] !== pecaId && pecaId !== 'placa-diagnostico-post') {
      const peca = catalogo[pecaId];
      if (peca && (peca.precoBrl ?? 0) > 0) {
        pecasSubstituidas.push({
          nome: peca.nome,
          precoBrl: peca.precoBrl ?? 0,
        });
      }
    }
  }
  const maoDeObraBrl = 80;
  const totalPecasBrl = pecasSubstituidas.reduce((acc, item) => acc + item.precoBrl, 0);
  const orcamentoTotalBrl = totalPecasBrl + maoDeObraBrl;

  const preencherModeloSugerido = () => {
    const causas: string[] = [];
    const solucoes: string[] = [];
    if (estado.cmosResetado || estado.instaladas['ponto_bateria_cmos'] === 'bateria-cr2032') {
      causas.push('CMOS corrompida (Código POST D0) e bateria CR2032 abaixo de 2,5 V');
      solucoes.push(
        'Executado Clear CMOS seguro (fonte 0 + ESD) e instalada bateria CR2032 3,0 V nova',
      );
    }
    if (estado.memtestAprovado) {
      causas.push('Módulo de memória RAM com erros de bit-flip identificados no MemTest');
      solucoes.push('Substituído o módulo DDR4 defeituoso em ponto_ram2 e revalidado com 0 erros');
    }
    if (estado.smartAprovado) {
      causas.push('SSD SATA com desgaste crítico no S.M.A.R.T. (setores realocados)');
      solucoes.push('Substituído o SSD degradado por SSD SATA 480 GB saudável (99% S.M.A.R.T.)');
    }
    if (causas.length === 0) {
      causas.push('Falha de alimentação/conexão identificada na triagem da bancada de reparo');
      solucoes.push('Restabelecidas conexões elétricas, validado POST AA e estabilidade geral');
    }
    setCausaRaiz(causas.join('; ') + '.');
    setSolucaoAplicada(solucoes.join('; ') + '.');
  };

  const handleEmitir = async () => {
    const res = onExecutarAcao({
      tipo: 'emitir_laudo_tecnico',
      causaRaiz,
      solucaoAplicada,
      parecerFinal,
    });
    setFeedback(res);
    if (!res.permitido) {
      return;
    }
    const payload: LaudoTecnicoData = {
      missaoId,
      equipamento,
      defeitoRelatado,
      evidencias,
      causaRaiz: causaRaiz.trim(),
      solucaoAplicada: solucaoAplicada.trim(),
      pecasSubstituidas,
      orcamentoTotalBrl,
      parecerFinal,
    };
    if (sessaoId) {
      setSalvando(true);
      try {
        const salvo = await salvarLaudoTecnico(sessaoId, payload);
        onLaudoSalvo?.(salvo);
      } catch {
        onLaudoSalvo?.(payload);
      } finally {
        setSalvando(false);
      }
    } else {
      onLaudoSalvo?.(payload);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-laudo-tecnico"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-2 border-emerald-700 bg-slate-950 text-slate-100 shadow-2xl">
        <header className="flex items-center justify-between gap-4 border-b border-emerald-800 bg-emerald-950 px-5 py-3.5">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-emerald-200">
              VIRTUHAR3D · Laudo Técnico Oficial de Assistência (V5 · Módulo VIII)
            </p>
            <h2 id="titulo-laudo-tecnico" className="text-lg font-bold text-white">
              Emissão de Laudo Técnico e Orçamento — {missaoId}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-slate-900 px-3 text-xs font-semibold text-emerald-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Laudo Técnico"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-slate-900 px-3 text-sm font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Fechar</span>
            </button>
          </div>
        </header>

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start gap-2.5 border-b px-5 py-2.5 text-sm ${
              feedback.permitido
                ? 'border-emerald-800 bg-emerald-950/70 text-emerald-100'
                : 'border-red-800 bg-red-950/80 text-red-100'
            }`}
          >
            {feedback.permitido ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            )}
            <div>
              <p className="font-semibold">{feedback.mensagem}</p>
              {feedback.comoCorrigir && (
                <p className="mt-0.5 text-xs opacity-90">Como corrigir: {feedback.comoCorrigir}</p>
              )}
            </div>
          </div>
        )}

        <div
          tabIndex={0}
          className="flex-1 space-y-4 overflow-y-auto p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400"
        >
          <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Equipamento
              </p>
              <p className="mt-1 text-sm font-semibold text-white">{equipamento}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Orçamento do Reparo (Peças + Mão de Obra)
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-emerald-300">
                R$ {orcamentoTotalBrl} (Peças: R$ {totalPecasBrl} + Serviço: R$ {maoDeObraBrl})
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Defeito Relatado na Ordem de Serviço
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">{defeitoRelatado}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <section
              aria-label="Evidências coletadas na bancada"
              className="rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-sky-300">
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Evidências da Telemetria</span>
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                {evidencias.map((ev) => (
                  <li key={ev}>• {ev}</li>
                ))}
              </ul>
            </section>

            <section
              aria-label="Peças substituídas e orçamento"
              className="rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                Peças Substituídas / Instaladas
              </h3>
              {pecasSubstituidas.length === 0 ? (
                <p className="mt-2 text-xs text-slate-300">
                  Nenhuma substituição onerosa de peça registrada (apenas serviço técnico R${' '}
                  {maoDeObraBrl}).
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                  {pecasSubstituidas.map((item, idx) => (
                    <li key={`${item.nome}-${idx}`} className="flex justify-between gap-2">
                      <span>{item.nome}</span>
                      <span className="font-mono font-semibold text-emerald-300">
                        R$ {item.precoBrl}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Redação Técnica do Laudo (RN-REP-04)</h3>
              <button
                type="button"
                onClick={preencherModeloSugerido}
                className="min-h-[36px] rounded-lg border border-sky-700 bg-sky-950/60 px-3 text-xs font-semibold text-sky-200 hover:bg-sky-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                Preencher Rascunho com Evidências da Bancada
              </button>
            </div>

            <div>
              <label
                htmlFor="laudo-causa-raiz"
                className="block text-xs font-semibold text-slate-200"
              >
                Causa Raiz Identificada (mínimo 10 caracteres)
              </label>
              <textarea
                id="laudo-causa-raiz"
                rows={2}
                value={causaRaiz}
                onChange={(e) => setCausaRaiz(e.target.value)}
                placeholder="Ex.: Bateria CMOS CR2032 descarregada (1,80 V) e parâmetros corrompidos (POST D0)..."
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              />
            </div>

            <div>
              <label htmlFor="laudo-solucao" className="block text-xs font-semibold text-slate-200">
                Solução Aplicada e Validação Final (mínimo 10 caracteres)
              </label>
              <textarea
                id="laudo-solucao"
                rows={2}
                value={solucaoAplicada}
                onChange={(e) => setSolucaoAplicada(e.target.value)}
                placeholder="Ex.: Executado Clear CMOS seguro, trocada bateria CR2032 e validado POST AA..."
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              />
            </div>

            <div>
              <label htmlFor="laudo-parecer" className="block text-xs font-semibold text-slate-200">
                Parecer Técnico Final
              </label>
              <select
                id="laudo-parecer"
                value={parecerFinal}
                onChange={(e) =>
                  setParecerFinal(e.target.value as 'aprovado_entrega' | 'aguardando_peca')
                }
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <option value="aprovado_entrega">
                  Equipamento reparado, testado e APROVADO para entrega ao cliente
                </option>
                <option value="aguardando_peca">
                  Diagnóstico concluído — aguardando aprovação/peça adicional
                </option>
              </select>
            </div>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900 px-5 py-3.5">
          <span className="text-xs text-slate-300">
            {estado.laudoEmitido
              ? 'Laudo Técnico oficial emitido e registrado na sessão.'
              : 'Assine e emita o laudo para liberar a conclusão da Ordem de Serviço.'}
          </span>
          <button
            type="button"
            disabled={salvando}
            onClick={() => void handleEmitir()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-60"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>
              {salvando
                ? 'Salvando laudo...'
                : estado.laudoEmitido
                  ? 'Laudo Emitido ✓ (Atualizar)'
                  : 'Assinar e Emitir Laudo Técnico'}
            </span>
          </button>
        </footer>
      </div>
    </div>
  );
}
