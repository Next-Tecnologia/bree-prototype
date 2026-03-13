# Migrations — Banco de Dados

Migrations devem ser executadas **na ordem numérica** no Supabase SQL Editor (ou via script de migração).

## Ordem de Execução

| # | Arquivo | Descrição | Depende de |
|---|---------|-----------|------------|
| 1 | 001_initial_schema.sql | Schema inicial (projects, stations, operators, machines, production_logs, work_items, downtime_events, quality_records, process_targets, sessions) | — |
| 2 | 002_assembly_components.sql | Componentes de montagem | 001 |
| 3 | 003_products_and_project_times.sql | Tabela products, station_times em projects | 001 |
| 4 | 004_materials.sql | Tabela materials, seed | — |
| 5 | 005_production_orders.sql | Tabela production_orders, FK em work_items | 001 |
| 6 | 006_session_ops.sql | production_order_id em sessions e production_logs | 001, 005 |
| 7 | 007_add_draft_status.sql | Status draft em projects | 001 |
| 8 | 008_soft_delete_projects.sql | Soft delete em projects | 001 |
| 9 | 009_production_scheduling.sql | production_schedules, daily_station_load, station_capacity | 005 |
| 10 | 010_autoclave_scheduling.sql | autoclave_slots, autoclave_slot_items | 005 |
| 11 | 011_shared_carts_system.sql | autoclave_carts, autoclave_cart_items, system_settings, campos janela em production_orders | 005 |
| 12 | 012_production_orders_soft_delete.sql | Soft delete em production_orders | 005 |
| 13 | 013_add_uti_station.sql | Estação UTI | 001 |
| 14 | 014_add_coil_testing_station.sql | Estação teste de bobinas | 001 |
| 15 | 015_assign_operators_to_coil_test.sql | Operadores no teste de bobinas | 001, 014 |
| 16 | 016_add_integrated_test_machine.sql | Máquina de teste integrada | 001 |

## Alinhamento com DATA_REQUIREMENTS (KPIs Lean/Six Sigma)

As tabelas `production_logs`, `downtime_events`, `quality_records` e `process_targets` em 001_initial_schema.sql já atendem aos requisitos para OEE, FTT, Takt Time, WIP, MTTR e MTBF. Ver [docs/DATA_REQUIREMENTS.md](../../docs/DATA_REQUIREMENTS.md).

## Como aplicar

1. Acesse o Supabase SQL Editor do projeto
2. Execute cada arquivo na ordem acima
3. Ou use o script: `pnpm --prefix server migrate` (quando implementado)
