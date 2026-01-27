-- Migration 010: Autoclave Scheduling System

-- 1. Add configuration to machines (for rail positions and cycle times)
ALTER TABLE machines 
ADD COLUMN IF NOT EXISTS configuration JSONB DEFAULT '{}'::jsonb;

-- 2. Add autoclave cycle type to projects
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS autoclave_cycle_type TEXT CHECK (autoclave_cycle_type IN ('secagem', 'impregnacao'));

-- 3. Create autoclave slots table
CREATE TABLE IF NOT EXISTS autoclave_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES machines(id),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  cycle_type TEXT NOT NULL CHECK (cycle_type IN ('secagem', 'impregnacao')),
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'locked', 'active', 'completed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for slots
CREATE INDEX idx_autoclave_slots_machine ON autoclave_slots(machine_id);
CREATE INDEX idx_autoclave_slots_time ON autoclave_slots(start_time, end_time);
CREATE INDEX idx_autoclave_slots_status ON autoclave_slots(status);

-- 4. Create autoclave slot items table (allocations)
CREATE TABLE IF NOT EXISTS autoclave_slot_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id UUID NOT NULL REFERENCES autoclave_slots(id) ON DELETE CASCADE,
  production_order_id UUID NOT NULL REFERENCES production_orders(id),
  planned_quantity INTEGER NOT NULL,
  scanned_quantity INTEGER DEFAULT 0,
  rail_allocation JSONB DEFAULT '{}'::jsonb, -- Stores specific allocation snapshot
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for items
CREATE INDEX idx_autoclave_items_slot ON autoclave_slot_items(slot_id);
CREATE INDEX idx_autoclave_items_order ON autoclave_slot_items(production_order_id);

-- Trigger to update updated_at
CREATE TRIGGER update_autoclave_slots_updated_at
  BEFORE UPDATE ON autoclave_slots
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_autoclave_slot_items_updated_at
  BEFORE UPDATE ON autoclave_slot_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
