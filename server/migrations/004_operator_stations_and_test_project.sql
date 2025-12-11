-- ============================================
-- MIGRATION 004: Relacionamento Operador-Estação e Projeto de Teste
-- ============================================
-- 
-- Esta migration:
-- 1. Cria tabela de relacionamento operator_stations
-- 2. Vincula operadores às estações
-- 3. Cria um projeto de teste completo
--
-- Execute este script no Supabase SQL Editor.
-- ============================================

-- ============================================
-- CRIAR TABELA DE RELACIONAMENTO
-- ============================================

CREATE TABLE IF NOT EXISTS operator_stations (
  operator_id UUID REFERENCES operators(id) ON DELETE CASCADE,
  station_id VARCHAR(50) REFERENCES stations(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (operator_id, station_id)
);

-- Índices para performance
CREATE INDEX idx_operator_stations_operator ON operator_stations(operator_id);
CREATE INDEX idx_operator_stations_station ON operator_stations(station_id);

COMMENT ON TABLE operator_stations IS 'Relacionamento entre operadores e estações (N:N)';

-- ============================================
-- VINCULAR OPERADORES ÀS ESTAÇÕES
-- ============================================

-- Buscar IDs dos operadores (assumindo que já existem da migration 003)
DO $$
DECLARE
  op1_id UUID;
  op2_id UUID;
  op3_id UUID;
  op4_id UUID;
  op5_id UUID;
  op6_id UUID;
  op7_id UUID;
  op8_id UUID;
  op9_id UUID;
  op10_id UUID;
BEGIN
  -- Buscar IDs dos operadores por badge
  SELECT id INTO op1_id FROM operators WHERE badge = 'OP001';
  SELECT id INTO op2_id FROM operators WHERE badge = 'OP002';
  SELECT id INTO op3_id FROM operators WHERE badge = 'OP003';
  SELECT id INTO op4_id FROM operators WHERE badge = 'OP004';
  SELECT id INTO op5_id FROM operators WHERE badge = 'OP005';
  SELECT id INTO op6_id FROM operators WHERE badge = 'OP006';
  SELECT id INTO op7_id FROM operators WHERE badge = 'OP007';
  SELECT id INTO op8_id FROM operators WHERE badge = 'OP008';
  SELECT id INTO op9_id FROM operators WHERE badge = 'OP009';
  SELECT id INTO op10_id FROM operators WHERE badge = 'OP010';

  -- Vincular operadores às estações
  -- Bobinagem: João, Maria, Pedro
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op1_id, 'bobinagem'),
    (op2_id, 'bobinagem'),
    (op3_id, 'bobinagem')
  ON CONFLICT DO NOTHING;

  -- Solda do Elo: Ana, Carlos
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op4_id, 'solda-elo'),
    (op5_id, 'solda-elo')
  ON CONFLICT DO NOTHING;

  -- Montagem do Núcleo: Juliana, Roberto, Fernanda
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op6_id, 'montagem-nucleo'),
    (op7_id, 'montagem-nucleo'),
    (op8_id, 'montagem-nucleo')
  ON CONFLICT DO NOTHING;

  -- Solda do Alumínio: Lucas, Patricia
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op9_id, 'solda-aluminio'),
    (op10_id, 'solda-aluminio')
  ON CONFLICT DO NOTHING;

  -- Solda dos Componentes: João (polivalente), Ana
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op1_id, 'solda-componentes'),
    (op4_id, 'solda-componentes')
  ON CONFLICT DO NOTHING;

  -- Montagem na Caixa: Maria, Carlos
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op2_id, 'montagem-caixa'),
    (op5_id, 'montagem-caixa')
  ON CONFLICT DO NOTHING;

  -- Teste a Seco: Pedro, Juliana
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op3_id, 'teste-seco'),
    (op6_id, 'teste-seco')
  ON CONFLICT DO NOTHING;

  -- Solda da Tampa: Roberto, Fernanda
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op7_id, 'solda-tampa'),
    (op8_id, 'solda-tampa')
  ON CONFLICT DO NOTHING;

  -- Autoclave: Lucas, Patricia
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op9_id, 'autoclave'),
    (op10_id, 'autoclave')
  ON CONFLICT DO NOTHING;

  -- Máquina de Impregnação: João, Maria
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op1_id, 'maquina-impregnacao'),
    (op2_id, 'maquina-impregnacao')
  ON CONFLICT DO NOTHING;

  -- Estufa: Pedro, Ana
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op3_id, 'estufa'),
    (op4_id, 'estufa')
  ON CONFLICT DO NOTHING;

  -- Laboratório: Carlos, Juliana
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op5_id, 'laboratorio'),
    (op6_id, 'laboratorio')
  ON CONFLICT DO NOTHING;

  -- Pintura: Roberto, Fernanda
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op7_id, 'pintura'),
    (op8_id, 'pintura')
  ON CONFLICT DO NOTHING;

  -- Embalagem: Lucas, Patricia
  INSERT INTO operator_stations (operator_id, station_id) VALUES
    (op9_id, 'embalagem'),
    (op10_id, 'embalagem')
  ON CONFLICT DO NOTHING;

END $$;

-- ============================================
-- CRIAR PROJETO DE TESTE
-- ============================================

INSERT INTO projects (
  pi_number,
  item,
  customer_name,
  model,
  total_coils,
  produced_coils,
  coils_with_fuse_link,
  voltage,
  capacitance,
  coils_per_capacitor,
  has_fuse_link,
  start_date,
  target_date,
  status,
  winding_specs
) VALUES (
  '99999',
  '01',
  'Cliente Teste - Bree Capacitores',
  'C-440V-100kVAr-TESTE',
  100,
  0,
  0,
  '440V',
  '100 kVAr',
  6,
  true,
  NOW(),
  NOW() + INTERVAL '30 days',
  'in-progress',
  '{
    "aluminumLength": "45.5m",
    "axisDiameter": "25mm",
    "capacitorFeatures": {
      "type": "MH",
      "power": "100KVAR",
      "voltage": "7960V",
      "frequency": "60 hz",
      "bushingType1": "G457",
      "bushingQty1": 2,
      "bushingType2": "",
      "bushingQty2": 0,
      "handleHeight": "130mm",
      "nbi": "34 /110 KV",
      "capacitorCode": "4876250"
    },
    "sectionFeatures": {
      "voltsPerSection": "440V",
      "dryCapacitance": "8.33 uF",
      "spaceFactor": "0.92",
      "turns": "125",
      "frequency": "60Hz"
    },
    "coreFeatures": {
      "assemblyDrawing": "DES-00123",
      "seriesGroups": "3",
      "parallelGroups": "2",
      "dryCapacitance": "8.33 uF",
      "sideWedge": "Calço A",
      "sidePlate": "Placa B"
    }
  }'::jsonb
) ON CONFLICT (pi_number, item) DO UPDATE SET
  status = 'in-progress',
  updated_at = NOW();

-- Mensagem de sucesso
DO $$
DECLARE
  operator_station_count INTEGER;
  project_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO operator_station_count FROM operator_stations;
  SELECT COUNT(*) INTO project_count FROM projects WHERE pi_number = '99999';
  
  RAISE NOTICE '✅ Migration 004 executada com sucesso!';
  RAISE NOTICE '🔗 Relacionamentos operador-estação criados: %', operator_station_count;
  RAISE NOTICE '📦 Projeto de teste criado: % projeto(s)', project_count;
  RAISE NOTICE '🏭 Sistema pronto para testes completos!';
END $$;
