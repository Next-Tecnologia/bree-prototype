-- Create products table
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  station_times JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for faster lookups
CREATE INDEX idx_products_code ON products(code);

-- Add station_times to projects
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS station_times JSONB DEFAULT '[]'::jsonb;

-- Trigger to update updated_at
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE products IS 'Tabela mestre de produtos (Capacitores)';
COMMENT ON COLUMN products.specs IS 'Especificações técnicas do produto (WindingSpecs)';
COMMENT ON COLUMN products.station_times IS 'Tempos padrão de processo por estação';
COMMENT ON COLUMN projects.station_times IS 'Tempos de processo específicos deste projeto';
