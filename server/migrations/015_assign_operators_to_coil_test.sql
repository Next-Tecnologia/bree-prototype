-- ============================================
-- MIGRATION: 015_assign_operators_to_coil_test
-- Vincula automaticamente 2 operadores ao novo posto
-- Critério: Operadores com menos postos vinculados
-- ============================================

INSERT INTO operator_stations (operator_id, station_id)
SELECT o.id, 'teste-bobinas'
FROM operators o
LEFT JOIN operator_stations os ON o.id = os.operator_id
GROUP BY o.id
ORDER BY COUNT(os.station_id) ASC
LIMIT 2
ON CONFLICT DO NOTHING;

-- Log de sucesso
DO $$
DECLARE
    v_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_count FROM operator_stations WHERE station_id = 'teste-bobinas';
    RAISE NOTICE '✅ % operadores foram vinculados ao Teste de Bobinas.', v_count;
END $$;
