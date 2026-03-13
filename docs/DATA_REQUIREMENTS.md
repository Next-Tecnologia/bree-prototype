# Requisitos de Dados para Controle de Produção (Lean / Six Sigma)

Este documento define a estrutura de dados necessária para suportar os cálculos de indicadores de desempenho (KPIs) avançados no dashboard de produção.

## 1. Visão Geral dos Indicadores

Para implementar conceitos de **Lean Manufacturing**, **Six Sigma** e **Black Belt**, o sistema necessita calcular:

- **OEE (Overall Equipment Effectiveness):** Disponibilidade × Performance × Qualidade.
- **FTT (First Time Through):** % de peças aprovadas sem retrabalho.
- **Takt Time:** Ritmo de produção necessário para atender a demanda.
- **WIP (Work In Process):** Quantidade de material em processamento.
- **MTTR (Mean Time To Repair):** Tempo médio para reparo de falhas.
- **MTBF (Mean Time Between Failures):** Tempo médio entre falhas.

## 2. Tabelas e Campos Necessários

### 2.1. Tabela: `production_logs` (Histórico de Produção)

Registra cada evento de produção, garantindo rastreabilidade unitária ou por lote.


| Campo         | Tipo     | Descrição                            | Uso no KPI               |
| ------------- | -------- | ------------------------------------ | ------------------------ |
| `id`          | UUID     | Identificador único                  | -                        |
| `timestamp`   | DATETIME | Data/Hora do registro                | Takt Time, Throughput    |
| `station_id`  | STRING   | ID do posto de trabalho              | Performance por Posto    |
| `operator_id` | STRING   | ID do operador                       | Produtividade Individual |
| `machine_id`  | STRING   | ID da máquina (se houver)            | OEE (Disponibilidade)    |
| `project_id`  | STRING   | ID do projeto/PI                     | Rastreabilidade          |
| `item_code`   | STRING   | Código único do item/NS              | Rastreabilidade          |
| `action`      | ENUM     | 'START', 'FINISH', 'PAUSE'           | Tempo de Ciclo           |
| `quantity`    | INTEGER  | Quantidade produzida (1 p/ unitário) | Volume de Produção       |
| `status`      | ENUM     | 'OK', 'NOK', 'REWORK'                | Qualidade (FTT)          |


### 2.2. Tabela: `downtime_events` (Paradas e Falhas)

Essencial para o cálculo de **Disponibilidade** no OEE.


| Campo              | Tipo     | Descrição                                   | Uso no KPI              |
| ------------------ | -------- | ------------------------------------------- | ----------------------- |
| `id`               | UUID     | Identificador único                         | -                       |
| `station_id`       | STRING   | ID do posto afetado                         | Gargalos                |
| `machine_id`       | STRING   | ID da máquina afetada                       | MTTR / MTBF             |
| `start_time`       | DATETIME | Início da parada                            | Disponibilidade         |
| `end_time`         | DATETIME | Fim da parada (nulo se ativo)               | Disponibilidade         |
| `duration_seconds` | INTEGER  | Duração calculada                           | Pareto de Perdas        |
| `reason_code`      | STRING   | Código do motivo (ex: MAN-01)               | Pareto de Motivos       |
| `category`         | ENUM     | 'Setup', 'Maintenance', 'Material', 'Other' | Classificação Six Sigma |
| `comment`          | TEXT     | Descrição detalhada                         | Análise de Causa Raiz   |


### 2.3. Tabela: `quality_records` (Controle de Qualidade)

Registro detalhado de falhas para cálculo de **Qualidade** no OEE e **FTT**.


| Campo               | Tipo    | Descrição                               | Uso no KPI                 |
| ------------------- | ------- | --------------------------------------- | -------------------------- |
| `id`                | UUID    | Identificador único                     | -                          |
| `production_log_id` | UUID    | Vínculo com a produção                  | Rastreabilidade            |
| `station_id`        | STRING  | Onde a falha foi detectada              | Mapa de Calor de Qualidade |
| `failure_type`      | STRING  | Tipo de defeito (ex: 'Curto', 'Visual') | Pareto de Defeitos         |
| `severity`          | ENUM    | 'Low', 'Medium', 'Critical'             | Priorização de Ação        |
| `action_taken`      | ENUM    | 'Scrap', 'Rework', 'Concession'         | Custo da Não-Qualidade     |
| `cost_impact`       | DECIMAL | Custo estimado da perda                 | Gestão Financeira          |


### 2.4. Tabela: `process_targets` (Metas e Padrões)

Define os padrões para comparação (Standard Work).


| Campo               | Tipo    | Descrição                | Uso no KPI                |
| ------------------- | ------- | ------------------------ | ------------------------- |
| `station_id`        | STRING  | ID do posto              | -                         |
| `product_model`     | STRING  | Modelo do produto        | -                         |
| `cycle_time_target` | INTEGER | Tempo padrão em segundos | Performance (OEE)         |
| `setup_time_target` | INTEGER | Tempo padrão de setup    | SMED Analysis             |
| `units_per_hour`    | DECIMAL | Meta de produção horária | Monitoramento Hora-a-Hora |


## 3. Consultas para KPIs (Exemplos Lógicos)

### Cálculo de OEE

- **Disponibilidade:** `(Tempo Total - Tempo Parado) / Tempo Total`
  - *Fonte:* `downtime_events`
- **Performance:** `(Total Produzido * Tempo de Ciclo Padrão) / Tempo Operando`
  - *Fonte:* `production_logs` + `process_targets`
- **Qualidade:** `(Total Produzido - Refugos) / Total Produzido`
  - *Fonte:* `production_logs` (status='OK') vs `quality_records`

### Cálculo de FTT (First Time Through)

- `FTT = (Total Entradas - (Refugos + Retrabalhos)) / Total Entradas`
  - Indica a eficiência real do processo sem as "correções" ocultas.

### Análise de Gargalo

- Identificar `station_id` com maior `cycle_time_avg` ou maior acúmulo de `WIP` (Work In Process).

