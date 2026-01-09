-- Adicionar colunas na tabela projects
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS quantity_pieces INTEGER,
ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium';

-- Tabela production_orders
CREATE TABLE IF NOT EXISTS production_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES projects(id) NOT NULL,
  order_number VARCHAR(50) NOT NULL UNIQUE,
  quantity_pieces INTEGER NOT NULL,
  status VARCHAR(20) DEFAULT 'planned',
  start_date TIMESTAMPTZ,
  due_date TIMESTAMPTZ,
  priority VARCHAR(20) DEFAULT 'medium',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_status CHECK (status IN ('planned', 'released', 'in-progress', 'completed', 'cancelled', 'paused'))
);

-- Índices
CREATE INDEX idx_production_orders_project ON production_orders(project_id);
CREATE INDEX idx_production_orders_status ON production_orders(status);

-- Adicionar FK em work_items
ALTER TABLE work_items
ADD COLUMN IF NOT EXISTS production_order_id UUID REFERENCES production_orders(id);

CREATE INDEX idx_work_items_production_order ON work_items(production_order_id);

-- Trigger para updated_at
CREATE TRIGGER update_production_orders_updated_at BEFORE UPDATE ON production_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
