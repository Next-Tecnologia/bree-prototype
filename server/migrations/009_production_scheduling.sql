-- ============================================
-- MIGRAÇÃO 009: SISTEMA AVANÇADO DE PLANEJAMENTO DE PRODUÇÃO
-- ============================================
-- 
-- Esta migração cria as tabelas necessárias para o sistema de planejamento
-- avançado com persistência de schedules, controle de capacidade e ocupação
-- diária dos postos.
--
-- Funcionalidades:
-- 1. Configuração de capacidade por posto (máquinas, turnos, eficiência)
-- 2. Planejamento persistente (schedules salvos no banco)
-- 3. Ocupação diária por posto (cache para visualização rápida)
-- 4. Suporte a postos em lote (autoclave, estufa, etc)
-- 5. Comparativo planejado vs realizado
--
-- ============================================

-- ============================================
-- TABELA: station_capacity
-- Configuração de capacidade de cada posto
-- ============================================
CREATE TABLE IF NOT EXISTS station_capacity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id VARCHAR(50) REFERENCES stations(id) ON DELETE CASCADE UNIQUE,
  
  -- Configuração para postos unitários
  machines_count INTEGER DEFAULT 1,
  operators_per_machine INTEGER DEFAULT 1,
  shifts_per_day INTEGER DEFAULT 1,
  hours_per_shift DECIMAL(4,2) DEFAULT 8.5,
  efficiency_factor DECIMAL(3,2) DEFAULT 0.85,
  
  -- Configuração para postos em lote
  is_batch_station BOOLEAN DEFAULT false,
  batch_time_minutes INTEGER, -- tempo fixo do ciclo
  batch_capacity_type VARCHAR(20) DEFAULT 'fixed', -- 'fixed' ou 'variable'
  batch_default_capacity INTEGER, -- capacidade padrão (ou fixa) por ciclo
  cycles_per_day INTEGER DEFAULT 1, -- quantos ciclos cabem no dia
  
  -- Metadados
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT valid_capacity_type CHECK (batch_capacity_type IN ('fixed', 'variable'))
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_station_capacity_station ON station_capacity(station_id);

-- Comentários
COMMENT ON TABLE station_capacity IS 'Configuração de capacidade e recursos de cada posto de trabalho';
COMMENT ON COLUMN station_capacity.machines_count IS 'Número de máquinas/equipamentos disponíveis';
COMMENT ON COLUMN station_capacity.operators_per_machine IS 'Operadores necessários por máquina';
COMMENT ON COLUMN station_capacity.shifts_per_day IS 'Turnos de trabalho por dia (1, 2 ou 3)';
COMMENT ON COLUMN station_capacity.hours_per_shift IS 'Horas trabalhadas por turno';
COMMENT ON COLUMN station_capacity.efficiency_factor IS 'Fator de eficiência (0-1) - considera setup, pausas, etc';
COMMENT ON COLUMN station_capacity.batch_capacity_type IS 'fixed: capacidade fixa (estufa), variable: depende do modelo (autoclave)';
COMMENT ON COLUMN station_capacity.batch_default_capacity IS 'Capacidade padrão/fixa de peças por ciclo';
COMMENT ON COLUMN station_capacity.cycles_per_day IS 'Número de ciclos possíveis por dia';

-- ============================================
-- TABELA: production_schedules
-- Planejamento persistente (schedule de cada OP em cada posto)
-- ============================================
CREATE TABLE IF NOT EXISTS production_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  production_order_id UUID REFERENCES production_orders(id) ON DELETE CASCADE,
  station_id VARCHAR(50) REFERENCES stations(id) ON DELETE CASCADE,
  
  -- Datas planejadas
  scheduled_date DATE NOT NULL,
  planned_start TIMESTAMPTZ NOT NULL,
  planned_end TIMESTAMPTZ NOT NULL,
  
  -- Quantidade e duração
  planned_quantity INTEGER NOT NULL,
  planned_duration_minutes INTEGER NOT NULL,
  capacity_used_percent DECIMAL(5,2),
  
  -- Ordenação e status
  sequence_order INTEGER DEFAULT 0, -- ordem dentro do dia (para priorização)
  status VARCHAR(20) DEFAULT 'planned',
  
  -- Datas reais (comparativo)
  actual_start TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  actual_duration_minutes INTEGER,
  
  -- Metadados
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT valid_schedule_status CHECK (status IN ('planned', 'in-progress', 'completed', 'delayed', 'cancelled'))
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_schedules_order ON production_schedules(production_order_id);
CREATE INDEX IF NOT EXISTS idx_schedules_station ON production_schedules(station_id);
CREATE INDEX IF NOT EXISTS idx_schedules_date ON production_schedules(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_schedules_station_date ON production_schedules(station_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_schedules_status ON production_schedules(status);

-- Comentários
COMMENT ON TABLE production_schedules IS 'Planejamento persistente de produção por posto e por dia';
COMMENT ON COLUMN production_schedules.sequence_order IS 'Ordem de execução dentro do dia (0 = primeiro)';
COMMENT ON COLUMN production_schedules.capacity_used_percent IS 'Percentual da capacidade diária utilizada por este schedule';
COMMENT ON COLUMN production_schedules.actual_start IS 'Timestamp real de início (para comparativo)';
COMMENT ON COLUMN production_schedules.actual_end IS 'Timestamp real de término (para comparativo)';

-- ============================================
-- TABELA: daily_station_load
-- Cache de ocupação diária por posto (para visualização rápida)
-- ============================================
CREATE TABLE IF NOT EXISTS daily_station_load (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id VARCHAR(50) REFERENCES stations(id) ON DELETE CASCADE,
  load_date DATE NOT NULL,
  
  -- Capacidade e ocupação
  total_capacity_minutes INTEGER NOT NULL,
  allocated_minutes INTEGER DEFAULT 0,
  available_minutes INTEGER DEFAULT 0,
  occupation_percent DECIMAL(5,2) DEFAULT 0,
  
  -- Contadores
  projects_count INTEGER DEFAULT 0,
  orders_count INTEGER DEFAULT 0,
  
  -- Metadados
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT unique_station_date UNIQUE(station_id, load_date)
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_daily_load_station ON daily_station_load(station_id);
CREATE INDEX IF NOT EXISTS idx_daily_load_date ON daily_station_load(load_date);
CREATE INDEX IF NOT EXISTS idx_daily_load_occupation ON daily_station_load(occupation_percent);

-- Comentários
COMMENT ON TABLE daily_station_load IS 'Cache de ocupação diária por posto - atualizado ao salvar schedules';
COMMENT ON COLUMN daily_station_load.total_capacity_minutes IS 'Capacidade total do posto neste dia (em minutos)';
COMMENT ON COLUMN daily_station_load.allocated_minutes IS 'Minutos já alocados/planejados';
COMMENT ON COLUMN daily_station_load.available_minutes IS 'Minutos ainda disponíveis';
COMMENT ON COLUMN daily_station_load.occupation_percent IS 'Percentual de ocupação (0-100+)';

-- ============================================
-- ALTER TABLE: projects
-- Adicionar campo para capacidade específica da autoclave por modelo
-- ============================================
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS autoclave_capacity INTEGER;

COMMENT ON COLUMN projects.autoclave_capacity IS 'Capacidade específica da autoclave para este modelo (quantas peças cabem)';

-- ============================================
-- ALTER TABLE: production_orders
-- Adicionar campos para controle de planejamento
-- ============================================
ALTER TABLE production_orders
ADD COLUMN IF NOT EXISTS planned_start_date DATE,
ADD COLUMN IF NOT EXISTS planned_end_date DATE,
ADD COLUMN IF NOT EXISTS is_scheduled BOOLEAN DEFAULT false;

COMMENT ON COLUMN production_orders.planned_start_date IS 'Data planejada de início da produção';
COMMENT ON COLUMN production_orders.planned_end_date IS 'Data planejada de término da produção';
COMMENT ON COLUMN production_orders.is_scheduled IS 'Indica se a OP já foi planejada/agendada';

-- ============================================
-- FUNÇÕES AUXILIARES
-- ============================================

-- Função para calcular capacidade diária de um posto
CREATE OR REPLACE FUNCTION calculate_daily_capacity(p_station_id VARCHAR)
RETURNS INTEGER AS $$
DECLARE
  v_capacity INTEGER;
  v_is_batch BOOLEAN;
  v_machines INTEGER;
  v_operators INTEGER;
  v_shifts INTEGER;
  v_hours DECIMAL;
  v_efficiency DECIMAL;
  v_batch_time INTEGER;
  v_cycles INTEGER;
BEGIN
  -- Buscar configuração do posto
  SELECT 
    is_batch_station,
    machines_count,
    operators_per_machine,
    shifts_per_day,
    hours_per_shift,
    efficiency_factor,
    batch_time_minutes,
    cycles_per_day
  INTO 
    v_is_batch,
    v_machines,
    v_operators,
    v_shifts,
    v_hours,
    v_efficiency,
    v_batch_time,
    v_cycles
  FROM station_capacity
  WHERE station_id = p_station_id;
  
  -- Se não encontrou configuração, retorna 8h padrão
  IF NOT FOUND THEN
    RETURN 480; -- 8 horas
  END IF;
  
  -- Calcular capacidade
  IF v_is_batch THEN
    -- Posto em lote: capacidade = tempo disponível para ciclos
    v_capacity := v_shifts * v_hours * 60; -- total de minutos no dia
  ELSE
    -- Posto unitário: capacidade = máquinas × operadores × turnos × horas × eficiência
    v_capacity := (v_machines * v_operators * v_shifts * v_hours * v_efficiency * 60)::INTEGER;
  END IF;
  
  RETURN v_capacity;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION calculate_daily_capacity IS 'Calcula capacidade total em minutos de um posto para um dia';

-- Função para atualizar ocupação diária após mudanças nos schedules
CREATE OR REPLACE FUNCTION update_daily_load(p_station_id VARCHAR, p_date DATE)
RETURNS void AS $$
DECLARE
  v_total_capacity INTEGER;
  v_allocated INTEGER;
  v_available INTEGER;
  v_occupation DECIMAL;
  v_projects_count INTEGER;
  v_orders_count INTEGER;
BEGIN
  -- Calcular capacidade total
  v_total_capacity := calculate_daily_capacity(p_station_id);
  
  -- Calcular minutos alocados e contar projetos/ordens
  SELECT 
    COALESCE(SUM(planned_duration_minutes), 0),
    COUNT(DISTINCT ps.production_order_id),
    COUNT(DISTINCT ps.production_order_id)
  INTO 
    v_allocated,
    v_projects_count,
    v_orders_count
  FROM production_schedules ps
  WHERE ps.station_id = p_station_id
    AND ps.scheduled_date = p_date
    AND ps.status IN ('planned', 'in-progress');
  
  -- Calcular disponível e ocupação
  v_available := v_total_capacity - v_allocated;
  v_occupation := CASE 
    WHEN v_total_capacity > 0 THEN (v_allocated::DECIMAL / v_total_capacity * 100)
    ELSE 0 
  END;
  
  -- Inserir ou atualizar
  INSERT INTO daily_station_load (
    station_id,
    load_date,
    total_capacity_minutes,
    allocated_minutes,
    available_minutes,
    occupation_percent,
    projects_count,
    orders_count,
    updated_at
  ) VALUES (
    p_station_id,
    p_date,
    v_total_capacity,
    v_allocated,
    v_available,
    v_occupation,
    v_projects_count,
    v_orders_count,
    NOW()
  )
  ON CONFLICT (station_id, load_date) 
  DO UPDATE SET
    total_capacity_minutes = EXCLUDED.total_capacity_minutes,
    allocated_minutes = EXCLUDED.allocated_minutes,
    available_minutes = EXCLUDED.available_minutes,
    occupation_percent = EXCLUDED.occupation_percent,
    projects_count = EXCLUDED.projects_count,
    orders_count = EXCLUDED.orders_count,
    updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_daily_load IS 'Atualiza cache de ocupação diária para um posto e data específicos';

-- Trigger para atualizar updated_at automaticamente
CREATE TRIGGER update_station_capacity_updated_at 
  BEFORE UPDATE ON station_capacity
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_production_schedules_updated_at 
  BEFORE UPDATE ON production_schedules
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger para atualizar daily_station_load quando schedules mudam
CREATE OR REPLACE FUNCTION trigger_update_daily_load()
RETURNS TRIGGER AS $$
BEGIN
  -- Atualizar para a data do schedule
  IF TG_OP = 'DELETE' THEN
    PERFORM update_daily_load(OLD.station_id, OLD.scheduled_date);
  ELSE
    PERFORM update_daily_load(NEW.station_id, NEW.scheduled_date);
    
    -- Se a data mudou, atualizar a data antiga também
    IF TG_OP = 'UPDATE' AND OLD.scheduled_date != NEW.scheduled_date THEN
      PERFORM update_daily_load(OLD.station_id, OLD.scheduled_date);
    END IF;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER schedule_changes_update_load
  AFTER INSERT OR UPDATE OR DELETE ON production_schedules
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_daily_load();

-- ============================================
-- DADOS INICIAIS (SEED)
-- ============================================

-- Inserir capacidades padrão para os postos existentes
INSERT INTO station_capacity (station_id, machines_count, operators_per_machine, shifts_per_day, hours_per_shift, efficiency_factor, is_batch_station) VALUES
  ('bobinagem', 3, 1, 2, 8.5, 0.85, false),
  ('solda-elo', 2, 1, 2, 8.5, 0.90, false),
  ('montagem-nucleo', 3, 1, 2, 8.5, 0.80, false),
  ('solda-aluminio', 2, 1, 2, 8.5, 0.85, false),
  ('solda-componentes', 2, 1, 2, 8.5, 0.85, false),
  ('montagem-caixa', 2, 1, 2, 8.5, 0.80, false),
  ('teste-seco', 2, 1, 2, 8.5, 0.90, false),
  ('solda-tampa', 2, 1, 2, 8.5, 0.85, false),
  ('autoclave', 2, 1, 2, 8.5, 1.0, true),
  ('maquina-impregnacao', 1, 1, 2, 8.5, 1.0, true),
  ('estufa', 2, 1, 2, 8.5, 1.0, true),
  ('laboratorio', 2, 1, 2, 8.5, 0.90, true),
  ('pintura', 1, 1, 1, 8.5, 0.85, true),
  ('embalagem', 2, 1, 2, 8.5, 0.90, false)
ON CONFLICT (station_id) DO NOTHING;

-- Atualizar postos em lote com configurações específicas
UPDATE station_capacity SET 
  batch_time_minutes = 180,
  batch_capacity_type = 'variable',
  batch_default_capacity = 50,
  cycles_per_day = 2
WHERE station_id = 'autoclave';

UPDATE station_capacity SET 
  batch_time_minutes = 120,
  batch_capacity_type = 'fixed',
  batch_default_capacity = 100,
  cycles_per_day = 4
WHERE station_id = 'maquina-impregnacao';

UPDATE station_capacity SET 
  batch_time_minutes = 480,
  batch_capacity_type = 'fixed',
  batch_default_capacity = 100,
  cycles_per_day = 1
WHERE station_id = 'estufa';

UPDATE station_capacity SET 
  batch_time_minutes = 60,
  batch_capacity_type = 'fixed',
  batch_default_capacity = 50,
  cycles_per_day = 8
WHERE station_id = 'laboratorio';

UPDATE station_capacity SET 
  batch_time_minutes = 120,
  batch_capacity_type = 'fixed',
  batch_default_capacity = 30,
  cycles_per_day = 4
WHERE station_id = 'pintura';

-- ============================================
-- FIM DA MIGRAÇÃO
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ Migração 009 concluída com sucesso!';
  RAISE NOTICE '📊 Tabelas criadas: station_capacity, production_schedules, daily_station_load';
  RAISE NOTICE '⚡ Funções criadas: calculate_daily_capacity, update_daily_load';
  RAISE NOTICE '🔄 Triggers configurados para atualização automática';
END $$;
