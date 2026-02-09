-- ============================================
-- MIGRATION: 013_add_uti_station
-- Adiciona o posto de UTI (Retrabalho)
-- ============================================

-- Inserir estação UTI
INSERT INTO stations (id, name, status) 
VALUES ('uti', 'UTI - Retrabalho', 'idle')
ON CONFLICT (id) DO NOTHING;

-- Vincular operadores existentes à nova estação (para que todos possam acessar)
INSERT INTO operator_stations (operator_id, station_id)
SELECT id, 'uti' FROM operators
ON CONFLICT DO NOTHING;

-- Log de sucesso
DO $$
BEGIN
  RAISE NOTICE '✅ Posto UTI criado com sucesso!';
END $$;
