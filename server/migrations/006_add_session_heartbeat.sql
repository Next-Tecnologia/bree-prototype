-- ============================================
-- MIGRATION 006: Criar Tabela production_sessions
-- Sistema de Controle de Sessões com Heartbeat
-- ============================================
-- 
-- Esta migration cria uma nova tabela para gerenciar sessões
-- de produção com suporte a heartbeat para detectar sessões
-- ativas em múltiplos devices.
--
-- ============================================

-- ============================================
-- TABELA: production_sessions
-- Gerencia sessões de trabalho dos operadores
-- ============================================
CREATE TABLE IF NOT EXISTS production_sessions (
  session_id UUID PRIMARY KEY,
  operator_id UUID NOT NULL REFERENCES operators(id),
  station_id VARCHAR(50) NOT NULL REFERENCES stations(id),
  machine_id UUID REFERENCES machines(id),
  project_id UUID REFERENCES projects(id),
  start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_time TIMESTAMPTZ,
  last_heartbeat TIMESTAMPTZ DEFAULT NOW(),
  session_status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_session_status CHECK (session_status IN ('active', 'idle', 'completed'))
);

-- Índices para queries eficientes
CREATE INDEX IF NOT EXISTS idx_sessions_operator ON production_sessions(operator_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON production_sessions(session_status);
CREATE INDEX IF NOT EXISTS idx_sessions_heartbeat ON production_sessions(last_heartbeat DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_active ON production_sessions(operator_id, session_status) 
  WHERE session_status IN ('active', 'idle');

-- Comentários
COMMENT ON TABLE production_sessions IS 'Sessões de trabalho dos operadores com suporte a heartbeat';
COMMENT ON COLUMN production_sessions.last_heartbeat IS 'Timestamp do último heartbeat recebido (atualizado a cada 10s)';
COMMENT ON COLUMN production_sessions.session_status IS 'Status da sessão: active (recebendo heartbeat), idle (sem heartbeat > 30s), completed (finalizada)';

-- Trigger para atualizar updated_at
CREATE TRIGGER update_production_sessions_updated_at 
  BEFORE UPDATE ON production_sessions
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- POPULAR SESSÕES EXISTENTES
-- Migrar dados de production_logs para production_sessions
-- ============================================

-- Inserir sessões ativas baseadas em production_logs
INSERT INTO production_sessions (
  session_id,
  operator_id,
  station_id,
  machine_id,
  project_id,
  start_time,
  last_heartbeat,
  session_status
)
SELECT DISTINCT ON (session_id)
  session_id,
  operator_id,
  station_id,
  machine_id,
  project_id,
  timestamp as start_time,
  timestamp as last_heartbeat,
  'idle' as session_status  -- Marcar como idle pois não sabemos se está ativa
FROM production_logs
WHERE 
  session_id IS NOT NULL
  AND action = 'START'
  AND session_id NOT IN (
    -- Excluir sessões que já têm FINISH
    SELECT session_id 
    FROM production_logs 
    WHERE action = 'FINISH' 
      AND quantity IS NULL  -- FINISH de sessão (não de produção)
      AND session_id IS NOT NULL
  )
ORDER BY session_id, timestamp ASC
ON CONFLICT (session_id) DO NOTHING;

-- ============================================
-- FIM DA MIGRATION
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ Tabela production_sessions criada com sucesso!';
  RAISE NOTICE '💓 Sistema de heartbeat configurado';
  RAISE NOTICE '📊 Sessões existentes migradas';
END $$;
