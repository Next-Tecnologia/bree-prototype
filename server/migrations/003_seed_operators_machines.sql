-- ============================================
-- MIGRATION 003: Seed de Operadores e Máquinas
-- ============================================
-- 
-- Esta migration insere dados iniciais de operadores e máquinas
-- para permitir o funcionamento das estações de trabalho.
--
-- Execute este script no Supabase SQL Editor.
-- ============================================

-- ============================================
-- INSERIR OPERADORES
-- ============================================

INSERT INTO operators (name, badge, active) VALUES
  ('João Silva', 'OP001', true),
  ('Maria Santos', 'OP002', true),
  ('Pedro Oliveira', 'OP003', true),
  ('Ana Costa', 'OP004', true),
  ('Carlos Souza', 'OP005', true),
  ('Juliana Lima', 'OP006', true),
  ('Roberto Alves', 'OP007', true),
  ('Fernanda Rocha', 'OP008', true),
  ('Lucas Martins', 'OP009', true),
  ('Patricia Ferreira', 'OP010', true)
ON CONFLICT (badge) DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - BOBINAGEM
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Bobinadeira 01', 'Bobinadeira Automática', 'available', 'bobinagem'),
  ('Bobinadeira 02', 'Bobinadeira Automática', 'available', 'bobinagem'),
  ('Bobinadeira 03', 'Bobinadeira Semi-automática', 'available', 'bobinagem')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - SOLDA DO ELO
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Soldadora Elo 01', 'Máquina de Solda', 'available', 'solda-elo'),
  ('Soldadora Elo 02', 'Máquina de Solda', 'available', 'solda-elo')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - MONTAGEM DO NÚCLEO
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Bancada Montagem 01', 'Bancada Manual', 'available', 'montagem-nucleo'),
  ('Bancada Montagem 02', 'Bancada Manual', 'available', 'montagem-nucleo'),
  ('Bancada Montagem 03', 'Bancada Manual', 'available', 'montagem-nucleo')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - SOLDA DO ALUMÍNIO
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Soldadora Alumínio 01', 'Máquina de Solda TIG', 'available', 'solda-aluminio'),
  ('Soldadora Alumínio 02', 'Máquina de Solda TIG', 'available', 'solda-aluminio')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - SOLDA DOS COMPONENTES
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Soldadora Componentes 01', 'Estação de Solda', 'available', 'solda-componentes'),
  ('Soldadora Componentes 02', 'Estação de Solda', 'available', 'solda-componentes')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - MONTAGEM NA CAIXA
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Bancada Caixa 01', 'Bancada Manual', 'available', 'montagem-caixa'),
  ('Bancada Caixa 02', 'Bancada Manual', 'available', 'montagem-caixa')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - TESTE A SECO
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Testador 01', 'Equipamento de Teste', 'available', 'teste-seco'),
  ('Testador 02', 'Equipamento de Teste', 'available', 'teste-seco')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - SOLDA DA TAMPA
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Soldadora Tampa 01', 'Máquina de Solda', 'available', 'solda-tampa'),
  ('Soldadora Tampa 02', 'Máquina de Solda', 'available', 'solda-tampa')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - AUTOCLAVE
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Autoclave 01', 'Autoclave Industrial', 'available', 'autoclave'),
  ('Autoclave 02', 'Autoclave Industrial', 'available', 'autoclave')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - MÁQUINA DE IMPREGNAÇÃO
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Impregnadora 01', 'Máquina de Impregnação', 'available', 'maquina-impregnacao')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - ESTUFA
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Estufa 01', 'Estufa Industrial', 'available', 'estufa'),
  ('Estufa 02', 'Estufa Industrial', 'available', 'estufa')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - LABORATÓRIO
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Bancada Teste 01', 'Equipamento de Teste', 'available', 'laboratorio'),
  ('Bancada Teste 02', 'Equipamento de Teste', 'available', 'laboratorio')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - PINTURA
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Cabine Pintura 01', 'Cabine de Pintura', 'available', 'pintura')
ON CONFLICT DO NOTHING;

-- ============================================
-- INSERIR MÁQUINAS - EMBALAGEM
-- ============================================

INSERT INTO machines (name, type, status, station_id) VALUES
  ('Bancada Embalagem 01', 'Bancada Manual', 'available', 'embalagem'),
  ('Bancada Embalagem 02', 'Bancada Manual', 'available', 'embalagem')
ON CONFLICT DO NOTHING;

-- Mensagem de sucesso
DO $$
DECLARE
  operator_count INTEGER;
  machine_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO operator_count FROM operators WHERE active = true;
  SELECT COUNT(*) INTO machine_count FROM machines WHERE status = 'available';
  
  RAISE NOTICE '✅ Migration 003 executada com sucesso!';
  RAISE NOTICE '👷 Operadores cadastrados: %', operator_count;
  RAISE NOTICE '🔧 Máquinas cadastradas: %', machine_count;
  RAISE NOTICE '🏭 Sistema pronto para uso!';
END $$;
