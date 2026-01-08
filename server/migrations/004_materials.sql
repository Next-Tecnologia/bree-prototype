-- Create materials table
CREATE TABLE IF NOT EXISTS materials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category VARCHAR(50) NOT NULL, -- 'raw_material', 'fuse_link', 'braid', 'bushing'
  name VARCHAR(255) NOT NULL,
  type VARCHAR(100),
  code VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_category CHECK (category IN ('raw_material', 'fuse_link', 'braid', 'bushing'))
);

-- Index
CREATE INDEX idx_materials_category ON materials(category);

-- Trigger for updated_at
CREATE TRIGGER update_materials_updated_at BEFORE UPDATE ON materials
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Seed Data (Exemplos)
INSERT INTO materials (category, name, type, code, description) VALUES
  -- Raw Materials
  ('raw_material', 'Alumínio', 'A3', 'AL-001', 'Alumínio 0,005x318.0mm'),
  ('raw_material', 'Polipropileno', 'PP', 'PP-002', 'Filme PP 10µm'),
  ('raw_material', 'Papel Kraft', 'PK', 'PK-003', 'Papel Kraft Isolante'),
  ('raw_material', 'Óleo', 'Mineral', 'OL-004', 'Óleo Isolante Tipo A'),
  
  -- Fuse Links (Elo)
  ('fuse_link', 'Elo Fusível', '10A', 'ELO-10', 'Elo Fusível 10 Ampères'),
  ('fuse_link', 'Elo Fusível', '15A', 'ELO-15', 'Elo Fusível 15 Ampères'),
  ('fuse_link', 'Elo Fusível', '20A', 'ELO-20', 'Elo Fusível 20 Ampères'),
  ('fuse_link', 'Elo Fusível', '25A', 'ELO-25', 'Elo Fusível 25 Ampères'),
  ('fuse_link', 'Elo Fusível', '46A', 'ELO-46', 'Elo Fusível 46 Ampères'),

  -- Braids (Cordoalha)
  ('braid', 'Cordoalha', '4mm', 'COR-04', 'Cordoalha de Cobre 4mm²'),
  ('braid', 'Cordoalha', '6mm', 'COR-06', 'Cordoalha de Cobre 6mm²'),
  ('braid', 'Cordoalha', '10mm', 'COR-10', 'Cordoalha de Cobre 10mm²'),
  
  -- Bushings (Buchas)
  ('bushing', 'Bucha', 'G385', 'BU-385', 'Bucha Porcelana 15kV'),
  ('bushing', 'Bucha', 'G457', 'BU-457', 'Bucha Porcelana 25kV')
ON CONFLICT (code) DO NOTHING;

COMMENT ON TABLE materials IS 'Tabela mestre de materiais e componentes';
