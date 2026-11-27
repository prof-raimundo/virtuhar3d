-- VIRTUHAR3D — Migração 003: Ranking opcional por turma (US-17 / RF-25 / RN-16)
ALTER TABLE turmas
  ADD COLUMN IF NOT EXISTS ranking_ativo BOOLEAN NOT NULL DEFAULT FALSE;
