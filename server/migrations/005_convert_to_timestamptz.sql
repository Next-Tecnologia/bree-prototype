-- ============================================
-- MIGRATION: Converter TIMESTAMP para TIMESTAMPTZ
-- ============================================
-- 
-- Esta migration converte todas as colunas TIMESTAMP para TIMESTAMPTZ
-- para resolver problemas de timezone.
--
-- TIMESTAMPTZ armazena timestamps em UTC e converte automaticamente
-- para o timezone do cliente, eliminando problemas de diferença de horário.
--
-- IMPORTANTE: Execute este script no Supabase SQL Editor
-- ============================================

-- ============================================
-- TABELA: projects
-- ============================================
ALTER TABLE projects 
  ALTER COLUMN start_date TYPE TIMESTAMPTZ USING start_date AT TIME ZONE 'UTC',
  ALTER COLUMN target_date TYPE TIMESTAMPTZ USING target_date AT TIME ZONE 'UTC',
  ALTER COLUMN delivery_date TYPE TIMESTAMPTZ USING delivery_date AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: stations
-- ============================================
ALTER TABLE stations
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: operators
-- ============================================
ALTER TABLE operators
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: machines
-- ============================================
ALTER TABLE machines
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: work_items
-- ============================================
ALTER TABLE work_items
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: production_logs
-- ============================================
ALTER TABLE production_logs
  ALTER COLUMN timestamp TYPE TIMESTAMPTZ USING timestamp AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: downtime_events
-- ============================================
ALTER TABLE downtime_events
  ALTER COLUMN start_time TYPE TIMESTAMPTZ USING start_time AT TIME ZONE 'UTC',
  ALTER COLUMN end_time TYPE TIMESTAMPTZ USING end_time AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: quality_records
-- ============================================
ALTER TABLE quality_records
  ALTER COLUMN timestamp TYPE TIMESTAMPTZ USING timestamp AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: batch_operations
-- ============================================
ALTER TABLE batch_operations
  ALTER COLUMN start_time TYPE TIMESTAMPTZ USING start_time AT TIME ZONE 'UTC',
  ALTER COLUMN end_time TYPE TIMESTAMPTZ USING end_time AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: process_targets
-- ============================================
ALTER TABLE process_targets
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- ============================================
-- TABELA: alerts
-- ============================================
ALTER TABLE alerts
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN acknowledged_at TYPE TIMESTAMPTZ USING acknowledged_at AT TIME ZONE 'UTC';

-- ============================================
-- ATUALIZAR FUNÇÃO update_updated_at_column
-- ============================================
-- Recriar a função para usar TIMESTAMPTZ
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW(); -- NOW() retorna TIMESTAMPTZ automaticamente
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FIM DA MIGRATION
-- ============================================

-- Mensagem de sucesso
DO $$
BEGIN
  RAISE NOTICE '✅ Migration 005 executada com sucesso!';
  RAISE NOTICE '🕐 Todas as colunas TIMESTAMP convertidas para TIMESTAMPTZ';
  RAISE NOTICE '🌍 Timestamps agora armazenados em UTC com conversão automática';
  RAISE NOTICE '⚡ Problema de timezone resolvido!';
END $$;
