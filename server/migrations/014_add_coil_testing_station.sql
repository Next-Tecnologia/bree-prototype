-- ============================================
-- MIGRATION: 014_add_coil_testing_station
-- Adiciona o posto de Teste das Bobinas
-- ============================================

-- Inserir estação Teste das Bobinas
INSERT INTO stations (id, name, status) 
VALUES ('teste-bobinas', 'Teste das Bobinas', 'idle')
ON CONFLICT (id) DO NOTHING;

-- Log de sucesso
DO $$
BEGIN
  RAISE NOTICE '✅ Posto Teste das Bobinas criado com sucesso!';
END $$;
