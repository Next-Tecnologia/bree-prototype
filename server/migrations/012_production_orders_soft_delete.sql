-- Adicionar coluna deleted_at para exclusão lógica (Soft Delete)
ALTER TABLE production_orders
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Índice para performance em queries que filtram excluídos
CREATE INDEX IF NOT EXISTS idx_production_orders_deleted_at ON production_orders(deleted_at);

COMMENT ON COLUMN production_orders.deleted_at IS 'Data de exclusão lógica. Se preenchido, a OP foi excluída.';
