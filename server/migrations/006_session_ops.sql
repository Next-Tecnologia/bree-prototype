-- Adicionar production_order_id em production_sessions
ALTER TABLE production_sessions
ADD COLUMN IF NOT EXISTS production_order_id UUID REFERENCES production_orders(id);

CREATE INDEX idx_sessions_production_order ON production_sessions(production_order_id);

-- Adicionar production_order_id em production_logs
ALTER TABLE production_logs
ADD COLUMN IF NOT EXISTS production_order_id UUID REFERENCES production_orders(id);

CREATE INDEX idx_logs_production_order ON production_logs(production_order_id);
