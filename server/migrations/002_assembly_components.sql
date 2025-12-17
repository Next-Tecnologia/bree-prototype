CREATE TABLE IF NOT EXISTS assembly_components (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_item_id UUID NOT NULL REFERENCES work_items(id),
  child_item_id UUID NOT NULL REFERENCES work_items(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_child_component UNIQUE(child_item_id)
);

CREATE INDEX idx_assembly_parent ON assembly_components(parent_item_id);
CREATE INDEX idx_assembly_child ON assembly_components(child_item_id);

COMMENT ON TABLE assembly_components IS 'Relação de componentes usados em uma montagem (ex: Bobinas -> Núcleo)';
