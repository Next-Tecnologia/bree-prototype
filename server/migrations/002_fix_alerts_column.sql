-- ============================================
-- MIGRATION 002: Corrigir coluna da tabela alerts
-- ============================================
-- 
-- Esta migration corrige a tabela alerts existente,
-- renomeando a coluna 'timestamp' para 'created_at'
-- para manter consistência com outras tabelas do sistema.
--
-- Execute este script no Supabase SQL Editor se você
-- já executou a migration 001 anteriormente.
-- ============================================

-- Verificar se a coluna 'timestamp' existe antes de renomear
DO $$
BEGIN
  -- Renomear coluna timestamp para created_at
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'alerts' 
    AND column_name = 'timestamp'
  ) THEN
    ALTER TABLE alerts RENAME COLUMN timestamp TO created_at;
    RAISE NOTICE '✅ Coluna "timestamp" renomeada para "created_at"';
  ELSE
    RAISE NOTICE 'ℹ️  Coluna "timestamp" não encontrada, provavelmente já foi renomeada';
  END IF;
END $$;

-- Remover índice antigo se existir
DROP INDEX IF EXISTS idx_alerts_timestamp;

-- Criar novo índice com nome correto
CREATE INDEX IF NOT EXISTS idx_alerts_created_at ON alerts(created_at DESC);

-- Mensagem de sucesso
DO $$
BEGIN
  RAISE NOTICE '✅ Migration 002 executada com sucesso!';
  RAISE NOTICE '📝 Tabela alerts atualizada';
  RAISE NOTICE '🔍 Índice idx_alerts_created_at criado';
END $$;
