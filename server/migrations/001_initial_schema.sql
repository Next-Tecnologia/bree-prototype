-- ============================================
-- SCHEMA INICIAL DO BANCO DE DADOS
-- Sistema de Controle de Linha de Produção de Capacitores
-- ============================================
-- 
-- Este arquivo contém a estrutura completa do banco de dados.
-- Execute este script no Supabase SQL Editor para criar todas as tabelas.
--
-- IMPORTANTE: Execute apenas UMA VEZ no banco de dados limpo.
-- ============================================

-- Habilita a extensão UUID (se não estiver habilitada)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TABELA: projects
-- Armazena informações sobre projetos/PIs
-- ============================================
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pi_number VARCHAR(50) NOT NULL,
  item VARCHAR(10) NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  model VARCHAR(100) NOT NULL,
  total_coils INTEGER NOT NULL,
  produced_coils INTEGER DEFAULT 0,
  coils_with_fuse_link INTEGER DEFAULT 0,
  voltage VARCHAR(50),
  capacitance VARCHAR(50),
  coils_per_capacitor INTEGER,
  has_fuse_link BOOLEAN DEFAULT false,
  start_date TIMESTAMP NOT NULL,
  target_date TIMESTAMP,
  delivery_date TIMESTAMP,
  status VARCHAR(20) DEFAULT 'planned',
  winding_specs JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_pi_item UNIQUE(pi_number, item),
  CONSTRAINT valid_status CHECK (status IN ('planned', 'in-progress', 'completed', 'paused'))
);

-- Índices para melhor performance
CREATE INDEX idx_projects_status ON projects(status);
CREATE INDEX idx_projects_pi_number ON projects(pi_number);

-- Comentários para documentação
COMMENT ON TABLE projects IS 'Projetos de produção (PIs)';
COMMENT ON COLUMN projects.pi_number IS 'Número da PI (Pedido Interno)';
COMMENT ON COLUMN projects.item IS 'Item do pedido';
COMMENT ON COLUMN projects.winding_specs IS 'Especificações técnicas de bobinagem (JSON)';

-- ============================================
-- TABELA: stations
-- Estações de trabalho da linha de produção
-- ============================================
CREATE TABLE IF NOT EXISTS stations (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  status VARCHAR(20) DEFAULT 'idle',
  current_product VARCHAR(50),
  products_processed_today INTEGER DEFAULT 0,
  average_time_seconds INTEGER,
  efficiency_percentage DECIMAL(5,2),
  is_bottleneck BOOLEAN DEFAULT false,
  queue_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT valid_station_status CHECK (status IN ('active', 'idle', 'waiting', 'maintenance'))
);

-- Índices
CREATE INDEX idx_stations_status ON stations(status);
CREATE INDEX idx_stations_bottleneck ON stations(is_bottleneck) WHERE is_bottleneck = true;

COMMENT ON TABLE stations IS 'Estações de trabalho da linha de produção';
COMMENT ON COLUMN stations.is_bottleneck IS 'Indica se a estação é um gargalo identificado';

-- ============================================
-- TABELA: operators
-- Operadores da linha de produção
-- ============================================
CREATE TABLE IF NOT EXISTS operators (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  badge VARCHAR(50) UNIQUE NOT NULL,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_operators_active ON operators(active);
CREATE INDEX idx_operators_badge ON operators(badge);

COMMENT ON TABLE operators IS 'Operadores da linha de produção';
COMMENT ON COLUMN operators.badge IS 'Crachá/matrícula do operador';

-- ============================================
-- TABELA: machines
-- Máquinas utilizadas na produção
-- ============================================
CREATE TABLE IF NOT EXISTS machines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  type VARCHAR(100),
  status VARCHAR(20) DEFAULT 'available',
  station_id VARCHAR(50) REFERENCES stations(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT valid_machine_status CHECK (status IN ('available', 'in-use', 'maintenance'))
);

-- Índices
CREATE INDEX idx_machines_status ON machines(status);
CREATE INDEX idx_machines_station ON machines(station_id);

COMMENT ON TABLE machines IS 'Máquinas e equipamentos da produção';

-- ============================================
-- TABELA: work_items
-- Itens de trabalho (bobinas, núcleos, capacitores)
-- ============================================
CREATE TABLE IF NOT EXISTS work_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  item_code VARCHAR(100) UNIQUE NOT NULL,
  sequence INTEGER,
  current_station_id VARCHAR(50) REFERENCES stations(id),
  status VARCHAR(20) DEFAULT 'in-progress',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT valid_work_item_status CHECK (status IN ('in-progress', 'completed', 'failed', 'burned'))
);

-- Índices
CREATE INDEX idx_work_items_project ON work_items(project_id);
CREATE INDEX idx_work_items_station ON work_items(current_station_id);
CREATE INDEX idx_work_items_status ON work_items(status);
CREATE INDEX idx_work_items_code ON work_items(item_code);

COMMENT ON TABLE work_items IS 'Itens individuais de trabalho (NS escaneados)';
COMMENT ON COLUMN work_items.item_code IS 'Código único do item (NS escaneado)';

-- ============================================
-- TABELA: production_logs
-- Histórico completo de apontamentos de produção
-- ============================================
CREATE TABLE IF NOT EXISTS production_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  timestamp TIMESTAMP DEFAULT NOW(),
  station_id VARCHAR(50) REFERENCES stations(id),
  operator_id UUID REFERENCES operators(id),
  machine_id UUID REFERENCES machines(id),
  project_id UUID REFERENCES projects(id),
  work_item_id UUID REFERENCES work_items(id),
  action VARCHAR(20) NOT NULL,
  quantity INTEGER DEFAULT 1,
  status VARCHAR(20),
  notes TEXT,
  session_id UUID,
  created_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT valid_action CHECK (action IN ('START', 'FINISH', 'PAUSE', 'RESUME')),
  CONSTRAINT valid_production_status CHECK (status IS NULL OR status IN ('OK', 'NOK', 'REWORK'))
);

-- Índices para queries de performance
CREATE INDEX idx_production_logs_station ON production_logs(station_id);
CREATE INDEX idx_production_logs_project ON production_logs(project_id);
CREATE INDEX idx_production_logs_timestamp ON production_logs(timestamp DESC);
CREATE INDEX idx_production_logs_session ON production_logs(session_id);
CREATE INDEX idx_production_logs_operator ON production_logs(operator_id);

COMMENT ON TABLE production_logs IS 'Histórico completo de apontamentos de produção';
COMMENT ON COLUMN production_logs.action IS 'Ação realizada: START, FINISH, PAUSE, RESUME';
COMMENT ON COLUMN production_logs.session_id IS 'Agrupa logs da mesma sessão de trabalho';

-- ============================================
-- TABELA: downtime_events
-- Registro de paradas e falhas
-- ============================================
CREATE TABLE IF NOT EXISTS downtime_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id VARCHAR(50) REFERENCES stations(id),
  machine_id UUID REFERENCES machines(id),
  operator_id UUID REFERENCES operators(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  duration_seconds INTEGER,
  reason_code VARCHAR(50),
  category VARCHAR(50),
  comment TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT valid_downtime_category CHECK (category IS NULL OR category IN ('Setup', 'Maintenance', 'Material', 'Quality', 'Other'))
);

-- Índices
CREATE INDEX idx_downtime_station ON downtime_events(station_id);
CREATE INDEX idx_downtime_start ON downtime_events(start_time DESC);
CREATE INDEX idx_downtime_category ON downtime_events(category);

COMMENT ON TABLE downtime_events IS 'Registro de paradas e tempos de inatividade';
COMMENT ON COLUMN downtime_events.duration_seconds IS 'Duração calculada da parada em segundos';

-- ============================================
-- TABELA: quality_records
-- Registros de controle de qualidade
-- ============================================
CREATE TABLE IF NOT EXISTS quality_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  production_log_id UUID REFERENCES production_logs(id),
  work_item_id UUID REFERENCES work_items(id),
  station_id VARCHAR(50) REFERENCES stations(id),
  operator_id UUID REFERENCES operators(id),
  timestamp TIMESTAMP DEFAULT NOW(),
  result VARCHAR(20) NOT NULL,
  failure_type VARCHAR(100),
  severity VARCHAR(20),
  action_taken VARCHAR(50),
  can_recover BOOLEAN DEFAULT false,
  cost_impact DECIMAL(10,2),
  notes TEXT,
  test_data JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT valid_quality_result CHECK (result IN ('approved', 'rejected')),
  CONSTRAINT valid_severity CHECK (severity IS NULL OR severity IN ('low', 'medium', 'critical')),
  CONSTRAINT valid_action CHECK (action_taken IS NULL OR action_taken IN ('scrap', 'rework', 'concession'))
);

-- Índices
CREATE INDEX idx_quality_work_item ON quality_records(work_item_id);
CREATE INDEX idx_quality_station ON quality_records(station_id);
CREATE INDEX idx_quality_result ON quality_records(result);
CREATE INDEX idx_quality_timestamp ON quality_records(timestamp DESC);

COMMENT ON TABLE quality_records IS 'Registros de testes e controle de qualidade';
COMMENT ON COLUMN quality_records.test_data IS 'Dados específicos dos testes (voltagem, capacitância, etc)';

-- ============================================
-- TABELA: batch_operations
-- Operações em lote (Estufa, Autoclave, etc)
-- ============================================
CREATE TABLE IF NOT EXISTS batch_operations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id VARCHAR(50) REFERENCES stations(id),
  operator_id UUID REFERENCES operators(id),
  machine_id UUID REFERENCES machines(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  duration_seconds INTEGER,
  countdown_duration_seconds INTEGER,
  status VARCHAR(20) DEFAULT 'in-progress',
  work_item_ids UUID[],
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT valid_batch_status CHECK (status IN ('in-progress', 'completed'))
);

-- Índices
CREATE INDEX idx_batch_station ON batch_operations(station_id);
CREATE INDEX idx_batch_status ON batch_operations(status);
CREATE INDEX idx_batch_start ON batch_operations(start_time DESC);

COMMENT ON TABLE batch_operations IS 'Operações em lote para estações como Estufa e Autoclave';
COMMENT ON COLUMN batch_operations.work_item_ids IS 'Array de IDs dos work_items processados no lote';

-- ============================================
-- TABELA: process_targets
-- Metas e padrões de processo
-- ============================================
CREATE TABLE IF NOT EXISTS process_targets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id VARCHAR(50) REFERENCES stations(id),
  product_model VARCHAR(100),
  cycle_time_target_seconds INTEGER,
  setup_time_target_seconds INTEGER,
  units_per_hour DECIMAL(10,2),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_station_model UNIQUE(station_id, product_model)
);

-- Índices
CREATE INDEX idx_targets_station ON process_targets(station_id);

COMMENT ON TABLE process_targets IS 'Metas e tempos padrão para cálculo de performance';

-- ============================================
-- TABELA: alerts
-- Alertas do sistema
-- ============================================
CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type VARCHAR(50) NOT NULL,
  station_id VARCHAR(50) REFERENCES stations(id),
  message TEXT NOT NULL,
  severity VARCHAR(20) DEFAULT 'medium',
  created_at TIMESTAMP DEFAULT NOW(),
  acknowledged BOOLEAN DEFAULT false,
  acknowledged_by UUID REFERENCES operators(id),
  acknowledged_at TIMESTAMP,
  CONSTRAINT valid_alert_type CHECK (type IN ('bottleneck', 'delay', 'quality', 'maintenance', 'estufa-complete')),
  CONSTRAINT valid_alert_severity CHECK (severity IN ('low', 'medium', 'high'))
);

-- Índices
CREATE INDEX idx_alerts_created_at ON alerts(created_at DESC);
CREATE INDEX idx_alerts_acknowledged ON alerts(acknowledged);
CREATE INDEX idx_alerts_station ON alerts(station_id);

COMMENT ON TABLE alerts IS 'Alertas e notificações do sistema';

-- ============================================
-- FUNÇÕES AUXILIARES
-- ============================================

-- Função para incrementar contador de bobinas produzidas
CREATE OR REPLACE FUNCTION increment_produced_coils(
  project_id UUID,
  increment INTEGER DEFAULT 1
)
RETURNS void AS $$
BEGIN
  UPDATE projects
  SET 
    produced_coils = produced_coils + increment,
    updated_at = NOW()
  WHERE id = project_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION increment_produced_coils IS 'Incrementa o contador de bobinas produzidas de um projeto';

-- Função para atualizar timestamp de updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para atualizar updated_at automaticamente
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_stations_updated_at BEFORE UPDATE ON stations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_machines_updated_at BEFORE UPDATE ON machines
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_work_items_updated_at BEFORE UPDATE ON work_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_downtime_events_updated_at BEFORE UPDATE ON downtime_events
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_batch_operations_updated_at BEFORE UPDATE ON batch_operations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_process_targets_updated_at BEFORE UPDATE ON process_targets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- DADOS INICIAIS (SEED)
-- ============================================

-- Inserir estações padrão
INSERT INTO stations (id, name, status) VALUES
  ('bobinagem', 'Bobinagem', 'idle'),
  ('solda-elo', 'Solda do Elo Fusível', 'idle'),
  ('montagem-nucleo', 'Montagem do Núcleo', 'idle'),
  ('solda-aluminio', 'Solda do Alumínio', 'idle'),
  ('solda-componentes', 'Solda dos Componentes', 'idle'),
  ('montagem-caixa', 'Montagem na Caixa', 'idle'),
  ('teste-seco', 'Teste a Seco', 'idle'),
  ('solda-tampa', 'Solda da Tampa', 'idle'),
  ('autoclave', 'Autoclave', 'idle'),
  ('maquina-impregnacao', 'Máquina de Impregnação', 'idle'),
  ('estufa', 'Estufa', 'idle'),
  ('laboratorio', 'Laboratório', 'idle'),
  ('pintura', 'Pintura', 'idle'),
  ('embalagem', 'Embalagem', 'idle')
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- FIM DO SCHEMA
-- ============================================

-- Mensagem de sucesso
DO $$
BEGIN
  RAISE NOTICE '✅ Schema criado com sucesso!';
  RAISE NOTICE '📊 Tabelas criadas: 11';
  RAISE NOTICE '🔧 Funções criadas: 2';
  RAISE NOTICE '⚡ Triggers criados: 8';
  RAISE NOTICE '🏭 Estações inseridas: 14';
END $$;
