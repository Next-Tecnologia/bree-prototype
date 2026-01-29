-- ============================================
-- MIGRACAO 011: SISTEMA DE CARRINHOS COMPARTILHADOS E JANELAS DE PRODUCAO
-- ============================================
--
-- Esta migracao cria as tabelas necessarias para:
-- 1. Configuracoes globais do sistema (system_settings)
-- 2. Carrinhos de autoclave independentes (autoclave_carts)
-- 3. Itens dos carrinhos com suporte a compartilhamento (autoclave_cart_items)
-- 4. Campos de janela de producao em production_orders
--
-- ============================================

-- ============================================
-- TABELA: system_settings
-- Configuracoes globais do sistema
-- ============================================
CREATE TABLE IF NOT EXISTS system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key VARCHAR(100) UNIQUE NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(key);

COMMENT ON TABLE system_settings IS 'Configuracoes globais do sistema';
COMMENT ON COLUMN system_settings.key IS 'Chave unica da configuracao';
COMMENT ON COLUMN system_settings.value IS 'Valor da configuracao em formato JSON';

-- ============================================
-- TABELA: autoclave_carts
-- Carrinhos independentes com ciclo de vida proprio
-- ============================================
CREATE TABLE IF NOT EXISTS autoclave_carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id UUID NOT NULL REFERENCES autoclave_slots(id) ON DELETE CASCADE,
  height_group TEXT NOT NULL CHECK (height_group IN ('G1','G2','G3','G4','G5','G6','G7','G8')),
  max_capacity INTEGER NOT NULL DEFAULT 6,
  current_occupancy INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'incomplete' CHECK (status IN ('complete', 'incomplete', 'blocked')),
  is_shared BOOLEAN DEFAULT FALSE,
  rail_position INTEGER,
  cart_position INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT check_occupancy CHECK (current_occupancy <= max_capacity AND current_occupancy >= 0)
);

-- Indices para performance
CREATE INDEX IF NOT EXISTS idx_autoclave_carts_slot ON autoclave_carts(slot_id);
CREATE INDEX IF NOT EXISTS idx_autoclave_carts_status ON autoclave_carts(status);
CREATE INDEX IF NOT EXISTS idx_autoclave_carts_height ON autoclave_carts(height_group);

COMMENT ON TABLE autoclave_carts IS 'Carrinhos de autoclave com ciclo de vida independente';
COMMENT ON COLUMN autoclave_carts.height_group IS 'Grupo de altura do carrinho (G1-G8)';
COMMENT ON COLUMN autoclave_carts.max_capacity IS 'Capacidade maxima de capacitores no carrinho';
COMMENT ON COLUMN autoclave_carts.current_occupancy IS 'Quantidade atual de capacitores no carrinho';
COMMENT ON COLUMN autoclave_carts.status IS 'Status: complete (cheio), incomplete (disponivel), blocked (bloqueado)';
COMMENT ON COLUMN autoclave_carts.is_shared IS 'Indica se o carrinho e compartilhado entre multiplas OPs';

-- ============================================
-- TABELA: autoclave_cart_items
-- Relacao N:N entre carrinhos e OPs (compartilhamento)
-- ============================================
CREATE TABLE IF NOT EXISTS autoclave_cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES autoclave_carts(id) ON DELETE CASCADE,
  production_order_id UUID NOT NULL REFERENCES production_orders(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  position_start INTEGER NOT NULL CHECK (position_start >= 1),
  position_end INTEGER NOT NULL CHECK (position_end >= 1),
  height_group TEXT NOT NULL CHECK (height_group IN ('G1','G2','G3','G4','G5','G6','G7','G8')),
  allocated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT check_positions CHECK (position_end >= position_start)
);

-- Indices para performance
CREATE INDEX IF NOT EXISTS idx_autoclave_cart_items_cart ON autoclave_cart_items(cart_id);
CREATE INDEX IF NOT EXISTS idx_autoclave_cart_items_order ON autoclave_cart_items(production_order_id);

COMMENT ON TABLE autoclave_cart_items IS 'Itens alocados nos carrinhos - permite compartilhamento entre OPs';
COMMENT ON COLUMN autoclave_cart_items.quantity IS 'Quantidade de capacitores desta OP neste carrinho';
COMMENT ON COLUMN autoclave_cart_items.position_start IS 'Posicao inicial no carrinho (1-6)';
COMMENT ON COLUMN autoclave_cart_items.position_end IS 'Posicao final no carrinho (1-6)';

-- ============================================
-- ALTER TABLE: production_orders
-- Adicionar campos de janela de producao
-- ============================================
ALTER TABLE production_orders
ADD COLUMN IF NOT EXISTS due_date_op TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS deadline_earliest TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS deadline_latest TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS scheduling_priority NUMERIC(10,2) DEFAULT 0;

COMMENT ON COLUMN production_orders.due_date_op IS 'Data acordada com cliente para entrega';
COMMENT ON COLUMN production_orders.deadline_earliest IS 'Limite minimo para termino (nao pode terminar ANTES)';
COMMENT ON COLUMN production_orders.deadline_latest IS 'Limite maximo para termino (nao pode terminar DEPOIS)';
COMMENT ON COLUMN production_orders.scheduling_priority IS 'Prioridade calculada dinamicamente para agendamento';

-- Indice para busca por prioridade
CREATE INDEX IF NOT EXISTS idx_production_orders_priority ON production_orders(scheduling_priority DESC);
CREATE INDEX IF NOT EXISTS idx_production_orders_deadline ON production_orders(deadline_latest);

-- ============================================
-- TRIGGERS
-- ============================================

-- Trigger para atualizar updated_at em system_settings
CREATE TRIGGER update_system_settings_updated_at
  BEFORE UPDATE ON system_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger para atualizar updated_at em autoclave_carts
CREATE TRIGGER update_autoclave_carts_updated_at
  BEFORE UPDATE ON autoclave_carts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Funcao para atualizar status do carrinho automaticamente
CREATE OR REPLACE FUNCTION update_cart_status()
RETURNS TRIGGER AS $$
DECLARE
  v_total_quantity INTEGER;
  v_max_capacity INTEGER;
  v_item_count INTEGER;
BEGIN
  -- Buscar capacidade maxima e total alocado
  SELECT max_capacity INTO v_max_capacity
  FROM autoclave_carts WHERE id = COALESCE(NEW.cart_id, OLD.cart_id);
  
  SELECT COALESCE(SUM(quantity), 0), COUNT(DISTINCT production_order_id) 
  INTO v_total_quantity, v_item_count
  FROM autoclave_cart_items 
  WHERE cart_id = COALESCE(NEW.cart_id, OLD.cart_id);
  
  -- Atualizar carrinho
  UPDATE autoclave_carts SET
    current_occupancy = v_total_quantity,
    is_shared = (v_item_count > 1),
    status = CASE 
      WHEN v_total_quantity >= v_max_capacity THEN 'complete'
      ELSE 'incomplete'
    END,
    updated_at = NOW()
  WHERE id = COALESCE(NEW.cart_id, OLD.cart_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger para atualizar status do carrinho quando items mudam
CREATE TRIGGER cart_items_update_cart_status
  AFTER INSERT OR UPDATE OR DELETE ON autoclave_cart_items
  FOR EACH ROW
  EXECUTE FUNCTION update_cart_status();

-- ============================================
-- DADOS INICIAIS (SEED)
-- ============================================

-- Configuracao padrao da janela de producao
INSERT INTO system_settings (key, value, description) VALUES
('production_window', 
 '{"deadlineLatestDays": 5, "deadlineEarliestDays": 20, "windowDays": 15}',
 'Configuracao global da janela de producao. deadlineLatestDays = dias antes da due_date para deadline maximo. deadlineEarliestDays = dias antes da due_date para deadline minimo.')
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  updated_at = NOW();

-- ============================================
-- FIM DA MIGRACAO
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ Migracao 011 concluida com sucesso!';
  RAISE NOTICE '📊 Tabelas criadas: system_settings, autoclave_carts, autoclave_cart_items';
  RAISE NOTICE '🔧 Campos adicionados em production_orders: due_date_op, deadline_earliest, deadline_latest, scheduling_priority';
  RAISE NOTICE '⚡ Triggers configurados para atualizacao automatica de status';
  RAISE NOTICE '⚙️ Configuracao production_window inserida em system_settings';
END $$;
