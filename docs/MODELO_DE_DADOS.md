# Modelo de Dados — Track-Prod MES

Documento de referência para tabelas, campos e relacionamentos do sistema, descritos em linguagem de negócio.

---

## 1. Visão Geral

O banco de dados organiza-se em grupos funcionais:

- **Mestres:** projetos, estações, operadores, máquinas, materiais, produtos
- **Produção:** ordens de produção, itens rastreáveis, logs de produção, sessões
- **Qualidade e paradas:** registros de qualidade, paradas, metas de processo
- **Planejamento:** schedules, capacidade, ocupação diária
- **Autoclave:** slots, carrinhos, itens dos carrinhos
- **Sistema:** configurações globais, alertas

---

## 2. Diagrama ER (Mermaid)

```mermaid
erDiagram
    projects ||--o{ production_orders : "tem"
    projects }o--o{ work_items : "contém"
    production_orders ||--o{ work_items : "gera"
    production_orders ||--o{ production_schedules : "agenda"
    production_orders ||--o{ autoclave_slot_items : "alocada em slot"
    production_orders ||--o{ autoclave_cart_items : "alocada em carrinho"
    stations ||--o{ production_schedules : "recebe"
    stations ||--o{ work_items : "atende"
    stations ||--o{ production_logs : "registra"
    stations ||--o| station_capacity : "configuração"
    operators ||--o{ production_logs : "registra"
    operators ||--o{ production_sessions : "inicia"
    operators }o--o{ stations : "operator_stations"
    machines }o--o| stations : "pertence"
    work_items ||--o{ production_logs : "rastreado"
    production_logs ||--o| quality_records : "testado"
    autoclave_slots ||--o{ autoclave_slot_items : "contém"
    autoclave_slots ||--o{ autoclave_carts : "contém"
    autoclave_carts ||--o{ autoclave_cart_items : "contém"
    products ||--o| projects : "modelo referenciado"
    assembly_components }o--|| work_items : "parent_item"
    assembly_components }o--|| work_items : "child_item"

    projects {
        uuid id PK
        string pi_number
        string item
        string customer_name
        string model
        int total_coils
        int produced_coils
        jsonb winding_specs
        jsonb station_times
        string status
        string autoclave_cycle_type
    }

    production_orders {
        uuid id PK
        uuid project_id FK
        string order_number
        int quantity_pieces
        timestamp due_date
        timestamp deadline_earliest
        timestamp deadline_latest
        string status
    }

    work_items {
        uuid id PK
        uuid project_id FK
        uuid production_order_id FK
        string item_code
        string current_station_id FK
        string status
    }

    stations {
        string id PK
        string name
        string status
    }

    production_schedules {
        uuid id PK
        uuid production_order_id FK
        string station_id FK
        date scheduled_date
        int planned_quantity
        string status
    }

    autoclave_slots {
        uuid id PK
        uuid machine_id FK
        timestamp start_time
        timestamp end_time
        string cycle_type
        string status
    }

    autoclave_carts {
        uuid id PK
        uuid slot_id FK
        string height_group
        int max_capacity
        int current_occupancy
        string status
    }
```

---

## 3. Tabelas Detalhadas

### 3.1 projects

**Descrição:** Projetos de produção (PIs) com especificações técnicas e cliente.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| pi_number | VARCHAR(50) | Número da PI (Pedido Interno) |
| item | VARCHAR(10) | Item do pedido |
| customer_name | VARCHAR(255) | Nome do cliente |
| model | VARCHAR(100) | Modelo do capacitor |
| total_coils | INTEGER | Quantidade total de bobinas do projeto |
| produced_coils | INTEGER | Bobinas já produzidas |
| coils_with_fuse_link | INTEGER | Bobinas com elo fusível |
| voltage | VARCHAR(50) | Tensão do capacitor |
| capacitance | VARCHAR(50) | Capacitância |
| coils_per_capacitor | INTEGER | Bobinas por capacitor |
| has_fuse_link | BOOLEAN | Indica uso de elo fusível |
| start_date | TIMESTAMPTZ | Data de início |
| target_date | TIMESTAMPTZ | Data meta |
| delivery_date | TIMESTAMPTZ | Data de entrega |
| status | VARCHAR(20) | planned, in-progress, completed, paused, draft |
| winding_specs | JSONB | Especificações técnicas de bobinagem |
| station_times | JSONB | Tempos padrão por estação |
| documents | JSONB | Documentos do projeto (OP, desenho, ITs) |
| autoclave_cycle_type | TEXT | secagem ou impregnacao |
| autoclave_capacity | INTEGER | Capacidade da autoclave para este modelo |
| quantity_pieces | INTEGER | Quantidade de peças |
| priority | VARCHAR(20) | Prioridade do projeto |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |
| deleted_at | TIMESTAMPTZ | Soft delete (null se ativo) |

**Relacionamentos:** Um projeto gera várias OPs. Um projeto contém vários work_items.

---

### 3.2 stations

**Descrição:** Postos de trabalho da linha de produção.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | VARCHAR(50) | Identificador do posto (ex.: bobinagem, autoclave) |
| name | VARCHAR(100) | Nome do posto |
| status | VARCHAR(20) | active, idle, waiting, maintenance |
| current_product | VARCHAR(50) | Produto em processamento |
| products_processed_today | INTEGER | Quantidade processada no dia |
| average_time_seconds | INTEGER | Tempo médio de ciclo |
| efficiency_percentage | DECIMAL | Eficiência do posto |
| is_bottleneck | BOOLEAN | Indica gargalo |
| queue_count | INTEGER | Quantidade na fila |
| documents | JSONB | Documentos e instruções |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.3 operators

**Descrição:** Operadores da linha de produção.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| name | VARCHAR(255) | Nome completo |
| badge | VARCHAR(50) | Crachá/matrícula (único) |
| active | BOOLEAN | Indica se está ativo |
| created_at | TIMESTAMPTZ | Data de criação |

---

### 3.4 machines

**Descrição:** Máquinas e equipamentos da produção.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| name | VARCHAR(255) | Nome da máquina |
| type | VARCHAR(100) | Tipo (ex.: Bobinadeira, Soldadora) |
| status | VARCHAR(20) | available, in-use, maintenance |
| station_id | VARCHAR(50) FK | Posto onde a máquina está |
| configuration | JSONB | Configurações (posições, tempos de ciclo) |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.5 materials

**Descrição:** Materiais e componentes (matéria-prima, elos, cordoalhas, buchas).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| category | VARCHAR(50) | raw_material, fuse_link, braid, bushing |
| name | VARCHAR(255) | Nome do material |
| type | VARCHAR(100) | Tipo ou especificação (ex.: A3, 10A) |
| code | VARCHAR(100) | Código único |
| description | TEXT | Descrição |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.6 products

**Descrição:** Cadastro mestre de produtos (capacetores).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| code | VARCHAR(50) | Código do produto |
| description | TEXT | Descrição |
| specs | JSONB | Especificações técnicas (WindingSpecs) |
| station_times | JSONB | Tempos padrão por estação |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.7 production_orders

**Descrição:** Ordens de produção (OPs).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| project_id | UUID FK | Projeto de origem |
| order_number | VARCHAR(50) | Número único da OP |
| quantity_pieces | INTEGER | Quantidade de peças |
| status | VARCHAR(20) | planned, released, in-progress, completed, cancelled, paused |
| start_date | TIMESTAMPTZ | Data de início prevista |
| due_date | TIMESTAMPTZ | Data de entrega |
| due_date_op | TIMESTAMPTZ | Data acordada com cliente |
| deadline_earliest | TIMESTAMPTZ | Limite mínimo para término |
| deadline_latest | TIMESTAMPTZ | Limite máximo para término |
| priority | VARCHAR(20) | Prioridade |
| scheduling_priority | NUMERIC | Prioridade calculada para agendamento |
| planned_start_date | DATE | Data planejada de início |
| planned_end_date | DATE | Data planejada de término |
| is_scheduled | BOOLEAN | Indica se já foi planejada |
| notes | TEXT | Observações |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |
| deleted_at | TIMESTAMPTZ | Soft delete |

---

### 3.8 work_items

**Descrição:** Itens rastreáveis (bobinas, núcleos, capacitores) com código único.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| project_id | UUID FK | Projeto de origem |
| production_order_id | UUID FK | OP de origem |
| item_code | VARCHAR(100) | Código único do item (NS) |
| sequence | INTEGER | Sequência |
| current_station_id | VARCHAR(50) FK | Posto atual |
| status | VARCHAR(20) | in-progress, completed, failed, burned |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.9 production_logs

**Descrição:** Histórico de apontamentos de produção.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| timestamp | TIMESTAMPTZ | Data/hora do registro |
| station_id | VARCHAR(50) FK | Posto onde ocorreu |
| operator_id | UUID FK | Operador que registrou |
| machine_id | UUID FK | Máquina utilizada |
| project_id | UUID FK | Projeto |
| work_item_id | UUID FK | Item rastreado |
| production_order_id | UUID FK | OP |
| action | VARCHAR(20) | START, FINISH, PAUSE, RESUME |
| quantity | INTEGER | Quantidade |
| status | VARCHAR(20) | OK, NOK, REWORK |
| notes | TEXT | Observações |
| session_id | UUID | Agrupa logs da mesma sessão |
| created_at | TIMESTAMPTZ | Data de criação |

---

### 3.10 production_sessions

**Descrição:** Sessões de trabalho dos operadores (badge + posto).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| session_id | UUID | Identificador único |
| operator_id | UUID FK | Operador |
| station_id | VARCHAR(50) FK | Posto |
| machine_id | UUID FK | Máquina |
| project_id | UUID FK | Projeto em que está trabalhando |
| start_time | TIMESTAMPTZ | Início da sessão |
| end_time | TIMESTAMPTZ | Fim da sessão |
| last_heartbeat | TIMESTAMPTZ | Último sinal de atividade |
| session_status | VARCHAR(20) | active, idle, completed |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.11 quality_records

**Descrição:** Registros de testes e controle de qualidade.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| production_log_id | UUID FK | Log de produção relacionado |
| work_item_id | UUID FK | Item testado |
| station_id | VARCHAR(50) FK | Posto do teste |
| operator_id | UUID FK | Operador |
| timestamp | TIMESTAMPTZ | Data/hora do teste |
| result | VARCHAR(20) | approved, rejected |
| failure_type | VARCHAR(100) | Tipo de defeito |
| severity | VARCHAR(20) | low, medium, critical |
| action_taken | VARCHAR(50) | scrap, rework, concession |
| can_recover | BOOLEAN | Pode ser recuperado |
| cost_impact | DECIMAL | Custo estimado |
| notes | TEXT | Observações |
| test_data | JSONB | Dados específicos do teste |
| created_at | TIMESTAMPTZ | Data de criação |

---

### 3.12 downtime_events

**Descrição:** Paradas e tempos de inatividade.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| station_id | VARCHAR(50) FK | Posto afetado |
| machine_id | UUID FK | Máquina afetada |
| operator_id | UUID FK | Operador |
| start_time | TIMESTAMPTZ | Início da parada |
| end_time | TIMESTAMPTZ | Fim da parada |
| duration_seconds | INTEGER | Duração em segundos |
| reason_code | VARCHAR(50) | Código do motivo |
| category | VARCHAR(50) | Setup, Maintenance, Material, Quality, Other |
| comment | TEXT | Descrição |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.13 process_targets

**Descrição:** Metas e tempos padrão por posto e produto.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| station_id | VARCHAR(50) FK | Posto |
| product_model | VARCHAR(100) | Modelo do produto |
| cycle_time_target_seconds | INTEGER | Tempo de ciclo alvo |
| setup_time_target_seconds | INTEGER | Tempo de setup alvo |
| units_per_hour | DECIMAL | Peças por hora |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.14 production_schedules

**Descrição:** Planejamento persistente (agendamento por OP e posto).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| production_order_id | UUID FK | OP |
| station_id | VARCHAR(50) FK | Posto |
| scheduled_date | DATE | Data planejada |
| planned_start | TIMESTAMPTZ | Início planejado |
| planned_end | TIMESTAMPTZ | Fim planejado |
| planned_quantity | INTEGER | Quantidade planejada |
| planned_duration_minutes | INTEGER | Duração em minutos |
| capacity_used_percent | DECIMAL | Percentual da capacidade usada |
| sequence_order | INTEGER | Ordem dentro do dia |
| status | VARCHAR(20) | planned, in-progress, completed, delayed, cancelled |
| actual_start | TIMESTAMPTZ | Início real |
| actual_end | TIMESTAMPTZ | Fim real |
| actual_duration_minutes | INTEGER | Duração real |
| notes | TEXT | Observações |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.15 station_capacity

**Descrição:** Configuração de capacidade de cada posto.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| station_id | VARCHAR(50) FK | Posto |
| machines_count | INTEGER | Quantidade de máquinas |
| operators_per_machine | INTEGER | Operadores por máquina |
| shifts_per_day | INTEGER | Turnos por dia |
| hours_per_shift | DECIMAL | Horas por turno |
| efficiency_factor | DECIMAL | Fator de eficiência |
| is_batch_station | BOOLEAN | Posto em lote (autoclave, estufa) |
| batch_time_minutes | INTEGER | Tempo do ciclo em minutos |
| batch_capacity_type | VARCHAR(20) | fixed ou variable |
| batch_default_capacity | INTEGER | Capacidade padrão por ciclo |
| cycles_per_day | INTEGER | Ciclos possíveis por dia |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.16 daily_station_load

**Descrição:** Cache de ocupação diária por posto.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| station_id | VARCHAR(50) FK | Posto |
| load_date | DATE | Data |
| total_capacity_minutes | INTEGER | Capacidade total em minutos |
| allocated_minutes | INTEGER | Minutos alocados |
| available_minutes | INTEGER | Minutos disponíveis |
| occupation_percent | DECIMAL | Percentual de ocupação |
| projects_count | INTEGER | Quantidade de projetos |
| orders_count | INTEGER | Quantidade de OPs |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.17 autoclave_slots

**Descrição:** Slots de tempo na autoclave.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| machine_id | UUID FK | Autoclave (máquina) |
| start_time | TIMESTAMPTZ | Início do slot |
| end_time | TIMESTAMPTZ | Fim do slot |
| cycle_type | TEXT | secagem ou impregnacao |
| status | TEXT | planned, locked, active, completed |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.18 autoclave_slot_items

**Descrição:** Alocação de OPs em slots de autoclave (modelo legado/alocação direta).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| slot_id | UUID FK | Slot |
| production_order_id | UUID FK | OP |
| planned_quantity | INTEGER | Quantidade planejada |
| scanned_quantity | INTEGER | Quantidade escaneada |
| rail_allocation | JSONB | Detalhe de alocação |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.19 autoclave_carts

**Descrição:** Carrinhos de autoclave (suportam compartilhamento).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| slot_id | UUID FK | Slot onde o carrinho entra |
| height_group | TEXT | G1 a G8 (grupo de altura) |
| max_capacity | INTEGER | Capacidade máxima de capacitores |
| current_occupancy | INTEGER | Quantidade atual |
| status | TEXT | complete, incomplete, blocked |
| is_shared | BOOLEAN | Indica compartilhamento entre OPs |
| rail_position | INTEGER | Posição no trilho |
| cart_position | INTEGER | Posição do carrinho |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.20 autoclave_cart_items

**Descrição:** Itens alocados nos carrinhos (OP × carrinho × posição).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| cart_id | UUID FK | Carrinho |
| production_order_id | UUID FK | OP |
| quantity | INTEGER | Quantidade desta OP no carrinho |
| position_start | INTEGER | Posição inicial (1–6) |
| position_end | INTEGER | Posição final (1–6) |
| height_group | TEXT | G1 a G8 |
| allocated_at | TIMESTAMPTZ | Data/hora da alocação |

---

### 3.21 batch_operations

**Descrição:** Operações em lote (estufa, autoclave, etc.).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| station_id | VARCHAR(50) FK | Posto |
| operator_id | UUID FK | Operador |
| machine_id | UUID FK | Máquina |
| start_time | TIMESTAMPTZ | Início |
| end_time | TIMESTAMPTZ | Fim |
| duration_seconds | INTEGER | Duração em segundos |
| countdown_duration_seconds | INTEGER | Countdown do ciclo |
| status | VARCHAR(20) | in-progress, completed |
| work_item_ids | UUID[] | IDs dos itens do lote |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.22 system_settings

**Descrição:** Configurações globais do sistema.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| key | VARCHAR(100) | Chave única (ex.: production_window) |
| value | JSONB | Valor da configuração |
| description | TEXT | Descrição |
| created_at | TIMESTAMPTZ | Data de criação |
| updated_at | TIMESTAMPTZ | Última atualização |

---

### 3.23 alerts

**Descrição:** Alertas e notificações.

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| type | VARCHAR(50) | bottleneck, delay, quality, maintenance, estufa-complete |
| station_id | VARCHAR(50) FK | Posto relacionado |
| message | TEXT | Mensagem |
| severity | VARCHAR(20) | low, medium, high |
| acknowledged | BOOLEAN | Se foi reconhecido |
| acknowledged_by | UUID FK | Operador que reconheceu |
| acknowledged_at | TIMESTAMPTZ | Data/hora do reconhecimento |
| created_at | TIMESTAMPTZ | Data de criação |

---

### 3.24 assembly_components

**Descrição:** Relação de componentes em montagem (ex.: bobinas → núcleo).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| id | UUID | Identificador único |
| parent_item_id | UUID FK | Item pai (ex.: núcleo) |
| child_item_id | UUID FK | Item filho (ex.: bobina) |
| created_at | TIMESTAMPTZ | Data de criação |

---

### 3.25 operator_stations

**Descrição:** Vínculo entre operadores e estações (N:N).

| Campo | Tipo | Descrição (negócio) |
|-------|------|---------------------|
| operator_id | UUID FK | Operador |
| station_id | VARCHAR(50) FK | Estação |
| created_at | TIMESTAMPTZ | Data de criação |

---

## 4. Uso nos KPIs (Lean/Six Sigma)

| KPI | Tabelas principais |
|-----|--------------------|
| OEE | production_logs, downtime_events, quality_records, process_targets |
| FTT | production_logs, quality_records |
| Takt Time | production_logs, production_orders |
| WIP | work_items, production_logs |
| MTTR | downtime_events |
| MTBF | downtime_events |

---

## Referências

- [README_DOCUMENTACAO.md](README_DOCUMENTACAO.md) — Guia mestre da documentação
- [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) — Fluxos e módulos de negócio
- [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) — Ordem de desenvolvimento e reviews
- [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md) — Requisitos de KPIs
- [server/migrations/](../server/migrations/) — Scripts SQL de criação das tabelas
