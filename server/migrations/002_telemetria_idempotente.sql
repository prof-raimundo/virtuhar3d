-- VIRTUHAR3D — Migração 002: Telemetria idempotente por seq monotônico
-- Compatível com PostgreSQL 16+ e pg-mem

ALTER TABLE eventos_sessao ADD COLUMN IF NOT EXISTS seq INTEGER NULL;

CREATE INDEX IF NOT EXISTS idx_eventos_sessao_seq ON eventos_sessao(sessao_id, seq);
