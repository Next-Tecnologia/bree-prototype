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
  start_date TIMESTAMPTZ NOT NULL,
  target_date TIMESTAMPTZ,
  delivery_date TIMESTAMPTZ,
  status VARCHAR(20) DEFAULT 'planned',
  winding_specs JSONB,
  documents JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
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
COMMENT ON COLUMN projects.documents IS 'Lista de documentos específicos do projeto (JSONB)';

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
  documents JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_station_status CHECK (status IN ('active', 'idle', 'waiting', 'maintenance'))
);

-- Índices
CREATE INDEX idx_stations_status ON stations(status);
CREATE INDEX idx_stations_bottleneck ON stations(is_bottleneck) WHERE is_bottleneck = true;

COMMENT ON TABLE stations IS 'Estações de trabalho da linha de produção';
COMMENT ON COLUMN stations.is_bottleneck IS 'Indica se a estação é um gargalo identificado';
COMMENT ON COLUMN stations.documents IS 'Lista de documentos de qualidade e instruções (JSONB)';

-- ============================================
-- TABELA: operators
-- Operadores da linha de produção
-- ============================================
CREATE TABLE IF NOT EXISTS operators (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  badge VARCHAR(50) UNIQUE NOT NULL,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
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
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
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
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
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
  timestamp TIMESTAMPTZ DEFAULT NOW(),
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
  created_at TIMESTAMPTZ DEFAULT NOW(),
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
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ,
  duration_seconds INTEGER,
  reason_code VARCHAR(50),
  category VARCHAR(50),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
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
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  result VARCHAR(20) NOT NULL,
  failure_type VARCHAR(100),
  severity VARCHAR(20),
  action_taken VARCHAR(50),
  can_recover BOOLEAN DEFAULT false,
  cost_impact DECIMAL(10,2),
  notes TEXT,
  test_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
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
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ,
  duration_seconds INTEGER,
  countdown_duration_seconds INTEGER,
  status VARCHAR(20) DEFAULT 'in-progress',
  work_item_ids UUID[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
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
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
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
  created_at TIMESTAMPTZ DEFAULT NOW(),
  acknowledged BOOLEAN DEFAULT false,
  acknowledged_by UUID REFERENCES operators(id),
  acknowledged_at TIMESTAMPTZ,
  CONSTRAINT valid_alert_type CHECK (type IN ('bottleneck', 'delay', 'quality', 'maintenance', 'estufa-complete')),
  CONSTRAINT valid_alert_severity CHECK (severity IN ('low', 'medium', 'high'))
);

-- Índices
CREATE INDEX idx_alerts_created_at ON alerts(created_at DESC);
CREATE INDEX idx_alerts_acknowledged ON alerts(acknowledged);
CREATE INDEX idx_alerts_station ON alerts(station_id);

COMMENT ON TABLE alerts IS 'Alertas e notificações do sistema';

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

-- ============================================
-- TABELA: operator_stations
-- Relacionamento entre operadores e estações (N:N)
-- ============================================
CREATE TABLE IF NOT EXISTS operator_stations (
  operator_id UUID REFERENCES operators(id) ON DELETE CASCADE,
  station_id VARCHAR(50) REFERENCES stations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (operator_id, station_id)
);

-- Índices para performance
CREATE INDEX idx_operator_stations_operator ON operator_stations(operator_id);
CREATE INDEX idx_operator_stations_station ON operator_stations(station_id);

COMMENT ON TABLE operator_stations IS 'Relacionamento entre operadores e estações (N:N)';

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
  
CREATE TRIGGER update_production_sessions_updated_at BEFORE UPDATE ON production_sessions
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

-- Inserir operadores
INSERT INTO operators (name, badge, active) VALUES
  ('João Silva', 'OP001', true),
  ('Maria Santos', 'OP002', true),
  ('Pedro Oliveira', 'OP003', true),
  ('Ana Costa', 'OP004', true),
  ('Carlos Souza', 'OP005', true),
  ('Juliana Lima', 'OP006', true),
  ('Roberto Alves', 'OP007', true),
  ('Fernanda Rocha', 'OP008', true),
  ('Lucas Martins', 'OP009', true),
  ('Patricia Ferreira', 'OP010', true)
ON CONFLICT (badge) DO NOTHING;

-- Inserir máquinas
INSERT INTO machines (name, type, status, station_id) VALUES
  ('Bobinadeira 01', 'Bobinadeira Automática', 'available', 'bobinagem'),
  ('Bobinadeira 02', 'Bobinadeira Automática', 'available', 'bobinagem'),
  ('Bobinadeira 03', 'Bobinadeira Semi-automática', 'available', 'bobinagem'),
  ('Soldadora Elo 01', 'Máquina de Solda', 'available', 'solda-elo'),
  ('Soldadora Elo 02', 'Máquina de Solda', 'available', 'solda-elo'),
  ('Bancada Montagem 01', 'Bancada Manual', 'available', 'montagem-nucleo'),
  ('Bancada Montagem 02', 'Bancada Manual', 'available', 'montagem-nucleo'),
  ('Bancada Montagem 03', 'Bancada Manual', 'available', 'montagem-nucleo'),
  ('Soldadora Alumínio 01', 'Máquina de Solda TIG', 'available', 'solda-aluminio'),
  ('Soldadora Alumínio 02', 'Máquina de Solda TIG', 'available', 'solda-aluminio'),
  ('Soldadora Componentes 01', 'Estação de Solda', 'available', 'solda-componentes'),
  ('Soldadora Componentes 02', 'Estação de Solda', 'available', 'solda-componentes'),
  ('Bancada Caixa 01', 'Bancada Manual', 'available', 'montagem-caixa'),
  ('Bancada Caixa 02', 'Bancada Manual', 'available', 'montagem-caixa'),
  ('Testador 01', 'Equipamento de Teste', 'available', 'teste-seco'),
  ('Testador 02', 'Equipamento de Teste', 'available', 'teste-seco'),
  ('Soldadora Tampa 01', 'Máquina de Solda', 'available', 'solda-tampa'),
  ('Soldadora Tampa 02', 'Máquina de Solda', 'available', 'solda-tampa'),
  ('Autoclave 01', 'Autoclave Industrial', 'available', 'autoclave'),
  ('Autoclave 02', 'Autoclave Industrial', 'available', 'autoclave'),
  ('Impregnadora 01', 'Máquina de Impregnação', 'available', 'maquina-impregnacao'),
  ('Estufa 01', 'Estufa Industrial', 'available', 'estufa'),
  ('Estufa 02', 'Estufa Industrial', 'available', 'estufa'),
  ('Bancada Teste 01', 'Equipamento de Teste', 'available', 'laboratorio'),
  ('Bancada Teste 02', 'Equipamento de Teste', 'available', 'laboratorio'),
  ('Cabine Pintura 01', 'Cabine de Pintura', 'available', 'pintura'),
  ('Bancada Embalagem 01', 'Bancada Manual', 'available', 'embalagem'),
  ('Bancada Embalagem 02', 'Bancada Manual', 'available', 'embalagem')
ON CONFLICT DO NOTHING;

-- Vincular operadores às estações
DO $$
DECLARE
  op1_id UUID;
  op2_id UUID;
  op3_id UUID;
  op4_id UUID;
  op5_id UUID;
  op6_id UUID;
  op7_id UUID;
  op8_id UUID;
  op9_id UUID;
  op10_id UUID;
BEGIN
  -- Buscar IDs dos operadores por badge
  SELECT id INTO op1_id FROM operators WHERE badge = 'OP001';
  SELECT id INTO op2_id FROM operators WHERE badge = 'OP002';
  SELECT id INTO op3_id FROM operators WHERE badge = 'OP003';
  SELECT id INTO op4_id FROM operators WHERE badge = 'OP004';
  SELECT id INTO op5_id FROM operators WHERE badge = 'OP005';
  SELECT id INTO op6_id FROM operators WHERE badge = 'OP006';
  SELECT id INTO op7_id FROM operators WHERE badge = 'OP007';
  SELECT id INTO op8_id FROM operators WHERE badge = 'OP008';
  SELECT id INTO op9_id FROM operators WHERE badge = 'OP009';
  SELECT id INTO op10_id FROM operators WHERE badge = 'OP010';

  -- Vincular operadores às estações
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op1_id, 'bobinagem'), (op2_id, 'bobinagem'), (op3_id, 'bobinagem'),
    (op4_id, 'solda-elo'), (op5_id, 'solda-elo'),
    (op6_id, 'montagem-nucleo'), (op7_id, 'montagem-nucleo'), (op8_id, 'montagem-nucleo'),
    (op9_id, 'solda-aluminio'), (op10_id, 'solda-aluminio'),
    (op1_id, 'solda-componentes'), (op4_id, 'solda-componentes'),
    (op2_id, 'montagem-caixa'), (op5_id, 'montagem-caixa'),
    (op3_id, 'teste-seco'), (op6_id, 'teste-seco'),
    (op7_id, 'solda-tampa'), (op8_id, 'solda-tampa'),
    (op9_id, 'autoclave'), (op10_id, 'autoclave'),
    (op1_id, 'maquina-impregnacao'), (op2_id, 'maquina-impregnacao'),
    (op3_id, 'estufa'), (op4_id, 'estufa'),
    (op5_id, 'laboratorio'), (op6_id, 'laboratorio'),
    (op7_id, 'pintura'), (op8_id, 'pintura'),
    (op9_id, 'embalagem'), (op10_id, 'embalagem')
  ON CONFLICT DO NOTHING;
END $$;

-- Inserir projeto de teste
INSERT INTO projects (
  pi_number, item, customer_name, model, total_coils, produced_coils, coils_with_fuse_link,
  voltage, capacitance, coils_per_capacitor, has_fuse_link, start_date, target_date, status, winding_specs
) VALUES (
  '99999', '01', 'Cliente Teste - Bree Capacitores', 'C-440V-100kVAr-TESTE', 100, 0, 0,
  '440V', '100 kVAr', 6, true, NOW(), NOW() + INTERVAL '30 days', 'in-progress',
  '{
    "aluminumLength": "45.5m", "axisDiameter": "25mm",
    "capacitorFeatures": { "type": "MH", "power": "100KVAR", "voltage": "7960V", "frequency": "60 hz", "bushingType1": "G457", "bushingQty1": 2, "bushingType2": "", "bushingQty2": 0, "handleHeight": "130mm", "nbi": "34 /110 KV", "capacitorCode": "4876250" },
    "sectionFeatures": { "voltsPerSection": "440V", "dryCapacitance": "8.33 uF", "spaceFactor": "0.92", "turns": "125", "frequency": "60Hz" },
    "coreFeatures": { "assemblyDrawing": "DES-00123", "seriesGroups": "3", "parallelGroups": "2", "dryCapacitance": "8.33 uF", "sideWedge": "Calço A", "sidePlate": "Placa B" }
  }'::jsonb
) ON CONFLICT (pi_number, item) DO UPDATE SET
  status = 'in-progress',
  updated_at = NOW();

-- ============================================
-- FIM DO SCHEMA
-- ============================================

-- Mensagem de sucesso
DO $$
BEGIN
  RAISE NOTICE '✅ Schema criado com sucesso!';
END $$;
