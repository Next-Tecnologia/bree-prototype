-- Migration: Adicionar Bobinadeira Nova com configuração de teste integrado

-- Garantir que a coluna configuration existe
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'machines' AND column_name = 'configuration') THEN
        ALTER TABLE machines ADD COLUMN configuration JSONB DEFAULT '{}'::jsonb;
    END IF;
END $$;

-- Inserir a nova máquina
INSERT INTO machines (name, type, status, station_id, configuration)
VALUES (
  'Bobinadeira Nova',
  'Bobinadeira Automática',
  'available',
  'bobinagem',
  '{"integrated_test": true}'::jsonb
);
