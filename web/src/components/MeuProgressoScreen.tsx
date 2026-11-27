import { useEffect, useState } from 'react';
import { AlertTriangle, Award, CheckCircle2, Lock, ShieldCheck, Trophy } from 'lucide-react';
import { ApiError, fetchProgressoAluno, type ProgressoAlunoData } from '../api/client.js';

interface MeuProgressoScreenProps {
  onBackToTrail: () => void;
}

export function MeuProgressoScreen({ onBackToTrail }: MeuProgressoScreenProps) {
  const [progresso, setProgresso] = useState<ProgressoAlunoData | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setCarregando(true);
    setErro(null);

    fetchProgressoAluno()
      .then((data) => {
        if (!cancelled) {
          setProgresso(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErro(
            err instanceof ApiError
              ? err.message
              : 'Não foi possível carregar seu progresso e insígnias.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCarregando(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const conquistadasMap = new Map(
    (progresso?.insigniasConquistadas ?? []).map((i) => [i.id, i.conquistadaEm]),
  );

  const percentualNivel =
    progresso && progresso.pontosProximoNivel
      ? Math.min(100, Math.round((progresso.pontosTotal / progresso.pontosProximoNivel) * 100))
      : 100;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <p className="text-sm font-medium text-sky-400">Gamificação Pedagógica · US-17</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-50 sm:text-3xl">
            Meu Progresso e Insígnias
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
            Acompanhe seus pontos acumulados, nível técnico na assistência, conquistas de boas
            práticas e o ranking opcional da turma.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToTrail}
          className="min-h-[44px] rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          Ir para Missões
        </button>
      </div>

      {carregando && (
        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-300">
          Carregando progresso do estudante...
        </div>
      )}

      {erro && (
        <div
          role="alert"
          className="mt-8 flex items-center gap-3 rounded-xl border border-red-800 bg-red-950 p-4 text-sm text-red-100"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <span>{erro}</span>
        </div>
      )}

      {!carregando && !erro && progresso && (
        <div className="mt-8 space-y-8">
          {/* Cartões de resumo */}
          <section
            aria-label="Indicadores de evolução do aluno"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-sm text-slate-400">Nível Técnico Atual</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-50">{progresso.nivel}</p>
              <p className="mt-2 text-xs text-slate-300">
                {progresso.proximoNivel && progresso.pontosProximoNivel !== null
                  ? `Faltam ${Math.max(0, progresso.pontosProximoNivel - progresso.pontosTotal)} pts para ${progresso.proximoNivel}`
                  : 'Nível máximo atingido na trilha!'}
              </p>
              <div
                role="progressbar"
                aria-label="Progresso até o próximo nível técnico"
                aria-valuenow={percentualNivel}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800"
              >
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{ width: `${percentualNivel}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-sm text-slate-400">Pontuação Acumulada</p>
              <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-slate-50">
                {progresso.pontosTotal} pts
              </p>
              <p className="mt-2 text-xs text-slate-300">
                Boas práticas (ESD e ordem técnica) valem mais do que velocidade.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-sm text-slate-400">Ordens de Serviço Concluídas</p>
              <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-slate-50">
                {progresso.missoesConcluidasIds.length}/{progresso.totalMissoesCatalogo}
              </p>
              <p className="mt-2 text-xs text-slate-300">
                {progresso.sessoesConcluidas}{' '}
                {progresso.sessoesConcluidas === 1 ? 'prática registrada' : 'práticas registradas'}{' '}
                · {progresso.insigniasConquistadas.length} insígnias
              </p>
            </div>
          </section>

          {/* Galeria completa de insígnias */}
          <section aria-label="Galeria de insígnias" className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-50">
              <Award className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <span>Insígnias de Boas Práticas</span>
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {progresso.catalogoInsignias.map((item) => {
                const conquistadaEm = conquistadasMap.get(item.id);
                const desbloqueada = Boolean(conquistadaEm);
                return (
                  <article
                    key={item.id}
                    className={`rounded-xl border p-5 ${
                      desbloqueada
                        ? 'border-emerald-700 bg-emerald-950/35'
                        : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-50">{item.nome}</h3>
                      {desbloqueada ? (
                        <CheckCircle2
                          role="img"
                          aria-label="Insígnia conquistada"
                          className="h-5 w-5 shrink-0 text-emerald-400"
                        />
                      ) : (
                        <Lock
                          role="img"
                          aria-label="Insígnia bloqueada"
                          className="h-5 w-5 shrink-0 text-slate-500"
                        />
                      )}
                    </div>
                    <p className="mt-2 text-sm text-slate-300">{item.descricao}</p>
                    <p className="mt-3 text-xs font-medium text-slate-400">
                      {desbloqueada ? 'Conquistada' : 'Ainda não conquistada'}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Ranking opcional da turma (US-17 / RN-16: sem expor erros individuais) */}
          <section
            aria-label="Ranking opcional da turma"
            className="rounded-xl border border-slate-800 bg-slate-900 p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-50">
                  <Trophy className="h-5 w-5 text-amber-400" aria-hidden="true" />
                  <span>
                    Ranking da Turma
                    {progresso.turmaRanking ? ` — ${progresso.turmaRanking.turmaNome}` : ''}
                  </span>
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Exibe apenas posição, nível técnico e pontuação acumulada — sem expor erros
                  individuais (RN-16).
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200">
                <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Privacidade preservada</span>
              </span>
            </div>

            {!progresso.turmaRanking ? (
              <p className="mt-4 text-sm text-slate-400">
                Você ainda não está vinculado a uma turma com ranking configurado.
              </p>
            ) : !progresso.turmaRanking.ativo ? (
              <p className="mt-4 rounded-lg border border-slate-800 bg-slate-950 p-4 text-sm text-slate-300">
                O ranking opcional está desativado pelo professor para a turma{' '}
                <strong>{progresso.turmaRanking.turmaNome}</strong>.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-4">Posição</th>
                      <th className="py-2.5 pr-4">Estudante</th>
                      <th className="py-2.5 pr-4">Nível</th>
                      <th className="py-2.5 text-right">Pontos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {progresso.turmaRanking.posicoes.map((row) => (
                      <tr
                        key={`${row.posicao}-${row.nome}`}
                        className={
                          row.ehUsuarioAtual ? 'bg-sky-950/50 text-white' : 'text-slate-200'
                        }
                      >
                        <td className="py-2.5 pr-4 font-mono font-bold tabular-nums">
                          #{row.posicao}
                        </td>
                        <td className="py-2.5 pr-4 font-medium">
                          {row.nome}
                          {row.ehUsuarioAtual ? ' (Você)' : ''}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-300">{row.nivel}</td>
                        <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                          {row.pontosTotal} pts
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
