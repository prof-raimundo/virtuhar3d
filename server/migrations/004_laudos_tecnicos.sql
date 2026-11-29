-- VIRTUHAR3D — Migração 004: Laudos Técnicos oficiais da Bancada de Reparo (V5 / Módulo VIII / RN-REP-04)
CREATE TABLE IF NOT EXISTS laudos_tecnicos (
  sessao_id TEXT PRIMARY KEY REFERENCES sessoes_missao(id) ON DELETE CASCADE,
  aluno_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  missao_id TEXT NOT NULL,
  equipamento TEXT NOT NULL,
  defeito_relatado TEXT NOT NULL,
  evidencias_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  causa_raiz TEXT NOT NULL,
  solucao_aplicada TEXT NOT NULL,
  pecas_substituidas_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  orcamento_total_brl INTEGER NOT NULL DEFAULT 0,
  parecer_final TEXT NOT NULL CHECK (parecer_final IN ('aprovado_entrega', 'aguardando_peca')),
  emitido_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
