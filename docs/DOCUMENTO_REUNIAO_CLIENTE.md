# Documento Consolidado para Reunião com Cliente — Track-Prod MES

Documento único para alinhamento com o cliente: próximos passos, módulos, fluxos, entidades e jornadas. Permite confirmar necessidades, validar escopo e direcionar a implementação. **Não contém trechos de código.**

**Contexto:** O sistema está sendo refatorado para React (frontend) e Laravel (backend), com novas adições previstas.

---

## 1. Visão Geral e Contexto

### 1.1 Objetivo do MES Track-Prod

O sistema controla a linha de produção de capacitores elétricos desde o **planejamento** até a **expedição**. Permite:

- Rastrear cada item (bobina, núcleo, capacitor) ao longo da linha
- Registrar apontamentos de produção
- Planejar ordens considerando capacidade e janelas de entrega
- Gerenciar agendamento de autoclaves com carrinhos compartilhados

O MES atende **PCP**, **Supervisores** e **Operadores** de chão, com visibilidade em tempo real e apoio à tomada de decisão.

### 1.2 Contexto de Refatoração

O sistema está em processo de migração para:

- **Frontend:** React
- **Backend:** Laravel
- **Novas adições:** Serão incorporadas nesta base tecnológica

### 1.3 Atores e Interações

```mermaid
flowchart TB
    subgraph Atores [Atores]
        PCP[PCP / Planejador]
        Sup[Supervisor]
        Op[Operador]
    end

    subgraph Sistema [Sistema MES Track-Prod]
        Planej[Planejamento]
        Execucao[Execução na Linha]
        Qualidade[Qualidade e Métricas]
    end

    subgraph Dados [Armazenamento]
        BD[(Banco de Dados)]
    end

    PCP -->|Cria OPs, agenda, visualiza| Planej
    Sup -->|Monitora, libera OPs, acompanha| Execucao
    Op -->|Registra apontamentos, escaneia itens| Execucao

    Planej --> BD
    Execucao --> BD
    Qualidade --> BD

    BD -->|Fornece dados| Planej
    BD -->|Fornece dados| Execucao
    BD -->|Fornece dados| Qualidade
```

| Ator | Papel principal |
|------|-----------------|
| **PCP** | Cria projetos e OPs, agenda produção, visualiza ocupação e carrinhos |
| **Supervisor** | Monitora linha, libera OPs, acompanha métricas e alertas |
| **Operador** | Registra apontamentos via scanner (badge e itens), executa trabalho nas estações |

---

## 2. Módulos e Escopo

| Módulo | O que faz | Quem usa | Campos/Fluxos principais |
|--------|-----------|----------|---------------------------|
| **Materiais** | Cadastro de componentes (matéria-prima, elos, cordoalhas, buchas) | PCP, Engenharia | categoria, código, nome, tipo, descrição |
| **Produtos** | Cadastro de capacitores com specs e tempos por estação | PCP, Engenharia | código, specs, station_times, heightGroup G1-G8 |
| **Projetos** | PI + item, cliente, modelo, datas | PCP, Comercial | pi_number, item, customer, winding_specs, status |
| **Estações** | Postos da linha (14 estações) | PCP, Supervisão | id, nome, status, capacidade, tipo unitário/lote |
| **Operadores** | Cadastro com badge único | Supervisão, RH | nome, badge, vínculo com estações |
| **Ordens de Produção** | OPs com prazo e prioridade | PCP, Supervisão | order_number, quantity, janela (deadline_earliest/latest) |
| **Work Items** | Itens rastreáveis (bobinas, núcleos, capacitores) | Operadores | item_code, current_station, status |
| **Scheduling** | Agendamento por capacidade | PCP | production_schedules, daily_station_load |
| **Autoclave e Carrinhos** | Slots, carrinhos compartilhados, regras G1-G8 | PCP, Operador autoclave | autoclave_carts, autoclave_cart_items |
| **Produção e Qualidade** | Logs, testes, paradas | Operadores, Laboratório | production_logs, quality_records, downtime_events |

---

## 3. Fluxo da Linha de Produção (14 estações)

Sequência do fluxo produtivo:

```mermaid
flowchart LR
    Bob[Bobinagem] --> TB[Teste Bobinas]
    TB --> SE[Solda Elo]
    SE --> MN[Montagem Núcleo]
    MN --> SA[Solda Alumínio]
    SA --> SC[Solda Componentes]
    SC --> MC[Montagem Caixa]
    MC --> TS[Teste Seco]
    TS --> ST[Solda Tampa]
    ST --> Autoc[Autoclave]
    Autoc --> Imp[Impregnação]
    Imp --> Est[Estufa]
    Est --> Lab[Laboratório]
    Lab --> Pint[Pintura]
    Pint --> Emb[Embalagem]
```

| # | Estação |
|---|---------|
| 1 | Bobinagem |
| 2 | Teste Bobinas |
| 3 | Solda Elo |
| 4 | Montagem Núcleo |
| 5 | Solda Alumínio |
| 6 | Solda Componentes |
| 7 | Montagem Caixa |
| 8 | Teste Seco |
| 9 | Solda Tampa |
| 10 | Autoclave |
| 11 | Impregnação |
| 12 | Estufa |
| 13 | Laboratório |
| 14 | Pintura |
| 15 | Embalagem |

---

## 4. Entidades e Campos (por grupo)

Resumo em linguagem de negócio — sem detalhes técnicos de implementação.

### 4.1 Mestres

**projects (Projetos)**
- Identificador, número da PI, item, cliente, modelo
- Quantidade de bobinas (total e produzidas), elo fusível (sim/não)
- Tensão, capacitância, bobinas por capacitor
- Datas: início, meta, entrega
- Status (planejado, em progresso, concluído, pausado, rascunho)
- Especificações de bobinagem, tempos por estação, documentos
- Tipo de ciclo de autoclave (secagem/impregnação), capacidade da autoclave

**stations (Estações)**
- Identificador do posto, nome, status (ativo, ocioso, aguardando, manutenção)
- Produto em processamento, quantidade processada no dia
- Tempo médio de ciclo, eficiência, indicador de gargalo
- Quantidade na fila, documentos e instruções

**operators (Operadores)**
- Identificador, nome completo, crachá (único), indicação se está ativo

**machines (Máquinas)**
- Identificador, nome, tipo (Bobinadeira, Soldadora etc.), status
- Posto onde a máquina está, configurações

**materials (Materiais)**
- Identificador, categoria (matéria-prima, elo fusível, cordoalha, bucha)
- Nome, tipo/especificação, código único, descrição

**products (Produtos)**
- Identificador, código, descrição
- Especificações técnicas, tempos padrão por estação
- Grupo de altura para autoclave (G1 a G8)

### 4.2 Produção

**production_orders (Ordens de Produção)**
- Identificador, projeto de origem, número da OP
- Quantidade de peças, status (planejada, liberada, em progresso, concluída, cancelada, pausada)
- Datas: início prevista, entrega, acordada com cliente
- Janela: deadline_earliest (não terminar antes), deadline_latest (não terminar depois)
- Prioridade, prioridade calculada para agendamento
- Datas planejadas de início e término, indicador se já foi planejada, observações

**work_items (Itens Rastreáveis)**
- Identificador, projeto e OP de origem
- Código único do item (NS), sequência
- Posto atual, status (em progresso, concluído, falha, queimado)

**production_logs (Histórico de Apontamentos)**
- Identificador, data/hora do registro
- Posto, operador, máquina, projeto, item rastreado, OP
- Ação (START, FINISH, PAUSE, RESUME)
- Quantidade, status (OK, NOK, REWORK), observações
- Sessão (agrupa logs da mesma sessão)

**production_sessions (Sessões de Trabalho)**
- Identificador da sessão, operador, posto, máquina, projeto
- Horário de início e fim, último sinal de atividade
- Status da sessão (ativa, ociosa, concluída)

### 4.3 Qualidade e Paradas

**quality_records (Registros de Qualidade)**
- Identificador, log de produção relacionado, item testado, posto, operador
- Data/hora do teste, resultado (aprovado, rejeitado)
- Tipo de defeito, severidade, ação tomada (refugo, retrabalho, concessão)
- Indica se pode recuperar, custo estimado, observações

**downtime_events (Paradas)**
- Identificador, posto afetado, máquina afetada, operador
- Início e fim da parada, duração em segundos
- Código do motivo, categoria (Setup, Manutenção, Material, Qualidade, Outro)
- Comentário

**process_targets (Metas de Processo)**
- Posto, modelo do produto
- Tempo de ciclo alvo, tempo de setup alvo, peças por hora

### 4.4 Planejamento

**production_schedules (Agendamentos)**
- OP, posto, data planejada
- Início e fim planejados, quantidade planejada, duração em minutos
- Percentual da capacidade usada, ordem no dia
- Status (planejado, em progresso, concluído, atrasado, cancelado)
- Início real, fim real, duração real, observações

**station_capacity (Capacidade por Posto)**
- Posto, quantidade de máquinas, operadores por máquina
- Turnos por dia, horas por turno, fator de eficiência
- Indica se é posto em lote (autoclave, estufa)
- Tempo do ciclo em minutos, capacidade por ciclo, ciclos por dia

**daily_station_load (Ocupação Diária)**
- Posto, data
- Capacidade total, minutos alocados, minutos disponíveis
- Percentual de ocupação, quantidade de projetos e OPs

### 4.5 Autoclave

**autoclave_slots (Slots de Autoclave)**
- Autoclave (máquina), início e fim do slot
- Tipo de ciclo (secagem, impregnação), status (planejado, bloqueado, ativo, concluído)

**autoclave_carts (Carrinhos)**
- Slot, grupo de altura (G1 a G8)
- Capacidade máxima, ocupação atual
- Status (completo, incompleto, bloqueado)
- Indica se é compartilhado, posição no trilho e no carrinho

**autoclave_cart_items (Itens nos Carrinhos)**
- Carrinho, OP, quantidade alocada
- Posição inicial e final (1 a 6), grupo de altura
- Data/hora da alocação

### 4.6 Sistema

**system_settings (Configurações Globais)**
- Chave, valor (configuração), descrição

**alerts (Alertas)**
- Tipo (gargalo, atraso, qualidade, manutenção, estufa completa)
- Posto, mensagem, severidade
- Indica se foi reconhecido, por quem e quando

---

## 5. Fluxos de Utilização Detalhados

### 5.1 Fluxo de Cadastro (Jornada PCP/Engenharia)

Ordem recomendada para preparar os dados mestres:

```mermaid
flowchart LR
    M[Materiais] --> P[Produtos]
    P --> PR[Projetos]
    PR --> E[Estações]
    E --> O[Operadores]
```

| Passo | Ação | Entidade | Próxima ação |
|-------|------|----------|--------------|
| 1 | Cadastrar materiais (categoria, código, descrição) | materials | Cadastrar produtos |
| 2 | Cadastrar produtos (código, specs, tempos, heightGroup) | products | Cadastrar projetos |
| 3 | Cadastrar projetos (PI, item, cliente, winding_specs) | projects | Configurar estações |
| 4 | Configurar estações e sequência do fluxo | stations | Cadastrar operadores |
| 5 | Cadastrar operadores (nome, badge, estações) | operators | Pronto para planejamento |

### 5.2 Fluxo de Planejamento (Jornada PCP)

```mermaid
flowchart LR
    subgraph DadosMestres [Dados Mestres]
        M[Materiais]
        P[Produtos]
    end

    subgraph Projetos [Projetos]
        PR[Projeto PI+Item]
    end

    subgraph Planejamento [Planejamento]
        OP[Criar OP]
        Janela[Calcular Janela]
        Cap[Verificar Capacidade]
        Sched[Gerar Schedules]
    end

    subgraph Autoclave [Autoclave]
        Autoc[Alocar Carrinhos/Slots]
    end

    subgraph Chao [Chão]
        Release[Liberar OP]
    end

    M --> P
    P --> PR
    PR --> OP
    OP --> Janela
    Janela --> Cap
    Cap --> Sched
    Sched --> Autoc
    Autoc --> Release
```

| Passo | Ação | Resultado |
|-------|------|-----------|
| 1 | Ter dados mestres (materiais, produtos, projetos, estações, operadores) | Base pronta |
| 2 | Criar projeto (se ainda não existir) | Projeto disponível |
| 3 | Criar OP com quantidade e data de entrega | OP criada |
| 4 | Sistema calcula janela (deadline_earliest, deadline_latest) | Janela definida |
| 5 | Verificar capacidade dos postos | Capacidade validada |
| 6 | Gerar schedules por OP, posto e data | Agendamentos criados |
| 7 | Alocar OPs em carrinhos/slots de autoclave | Alocação feita |
| 8 | Liberar OP para execução | OP liberada para chão |

### 5.3 Fluxo de Execução na Linha (Jornada Operador)

```mermaid
flowchart TB
    Start[OP Liberada] --> Est1[Bobinagem]
    Est1 --> Est2[Teste Bobinas]
    Est2 --> Est3[Solda Elo]
    Est3 --> Est4[Montagem Núcleo]
    Est4 --> Est5[Solda Alumínio]
    Est5 --> Est6[Solda Componentes]
    Est6 --> Est7[Montagem Caixa]
    Est7 --> Est8[Teste Seco]
    Est8 --> Est9[Solda Tampa]
    Est9 --> Est10[Autoclave]
    Est10 --> Est11[Impregnação]
    Est11 --> Est12[Estufa]
    Est12 --> Est13[Laboratório]
    Est13 --> Est14[Pintura]
    Est14 --> End[Embalagem]

    Op[Operador escaneia badge e item] --> Log[Registro em production_logs]
    Log --> WI[Atualiza work_item]
```

| Passo | Ação | Registro |
|-------|------|----------|
| 1 | OP já liberada no sistema | — |
| 2 | Operador escaneia badge | Valida operador e vínculo com estação |
| 3 | Operador escaneia item (núcleo, bobina, capacitor) | Valida item e sequência na fila |
| 4 | Sistema registra ação START | production_logs, sessão iniciada |
| 5 | Operador realiza o trabalho manualmente | — |
| 6 | Operador escaneia o mesmo item novamente | Ação FINISH |
| 7 | Sistema atualiza work_item (current_station) | Item avança para próxima estação |

### 5.4 Fluxo de Autoclave e Carrinhos

```mermaid
flowchart TB
    OP[Ordem de Produção] --> Compat[Verificar compatibilidade Gx/Gy]
    Compat --> Buscar[Buscar carrinhos incompletos]
    Buscar --> Preencher[Preencher carrinhos existentes]
    Preencher --> Novo{Criar novos carrinhos?}
    Novo -->|Sim| Slot[Buscar slot na janela]
    Slot --> Criar[Criar carrinhos]
    Criar --> Alocar[Alocar capacitores]
    Novo -->|Não| Alocar
    Alocar --> Status{Status do carrinho}
    Status -->|100%| Complete[COMPLETE]
    Status -->|<100%| Incomplete[INCOMPLETE]
    Complete --> Batche[Operação em Lote]
```

**Regras G1–G8:** Capacitor de grupo Gx pode entrar em carrinho Gy se e somente se Gy ≥ Gx.

| Passo | Ação | Regra |
|-------|------|-------|
| 1 | Verificar compatibilidade | Gx ≤ Gy (ex.: G6 em G6, G7 ou G8) |
| 2 | Buscar carrinhos incompletos na janela | Filtra por heightGroup e datas |
| 3 | Preencher carrinhos existentes ou criar novos | Economia de carrinhos |
| 4 | Atualizar status do carrinho | COMPLETE, INCOMPLETE ou BLOCKED |

### 5.5 Fluxo de Qualidade e KPIs

```mermaid
flowchart LR
    subgraph Producao [Produção]
        Logs[production_logs]
        Sessions[production_sessions]
    end

    subgraph Paradas [Paradas]
        Downtime[downtime_events]
    end

    subgraph Qualidade [Qualidade]
        Quality[quality_records]
    end

    subgraph Metas [Metas]
        Targets[process_targets]
    end

    subgraph KPIs [Indicadores]
        OEE[OEE]
        FTT[FTT]
        Takt[Takt Time]
        WIP[WIP]
        MTTR[MTTR]
        MTBF[MTBF]
    end

    Logs --> OEE
    Logs --> FTT
    Logs --> Takt
    Logs --> WIP
    Downtime --> OEE
    Downtime --> MTTR
    Downtime --> MTBF
    Quality --> OEE
    Quality --> FTT
    Targets --> OEE
```

### 5.6 Jornada Multi-Operador (Solda Alumínio)

Posto com 2–4 operadores simultâneos; operação 100% via scanner.

| Passo | Ação | Estado do Slot | Próxima ação |
|-------|------|----------------|--------------|
| 1 | Escanear badge | idle → ready-for-item | Escanear núcleo |
| 2 | Escanear núcleo | ready-for-item → welding | Timer inicia |
| 3 | Realizar solda manualmente | welding (timer ativo) | Concluir trabalho |
| 4 | Escanear mesmo núcleo novamente | welding → finalizing → idle | Registro e reset do slot |

**Estados do Slot**

| Estado | Cor | Significado |
|--------|-----|-------------|
| idle | Cinza | Aguardando badge |
| scanning-operator | Amarelo | Validando badge |
| ready-for-item | Azul | Aguardando núcleo |
| scanning-item | Azul | Validando núcleo |
| welding | Verde | Solda em andamento (timer ativo) |
| finalizing | Verde | Registrando conclusão |
| error | Vermelho | Erro — resolver ou aguardar dismiss |

---

## 6. Regras de Negócio Principais

| Regra | Descrição |
|-------|-----------|
| **Janela de produção** | deadline_earliest = due_date_op − 20 dias; deadline_latest = due_date_op − 5 dias (valores configuráveis) |
| **Compatibilidade autoclave** | Capacitor Gx em carrinho Gy somente se Gy ≥ Gx |
| **Estados do carrinho** | COMPLETE (100%), INCOMPLETE (disponível para compartilhamento), BLOCKED (fora da janela, sem lead time ou cheio) |
| **Priorização dinâmica** | Baseada em dias até o deadline (mais urgente = maior prioridade) |
| **Bloqueio de carrinho** | Carrinho BLOCKED quando: fora da janela, sem lead time ou cheio |

---

## 7. KPIs e Indicadores

| KPI | Descrição | Fonte de dados |
|-----|-----------|----------------|
| **OEE** | Disponibilidade × Performance × Qualidade | production_logs, downtime_events, quality_records, process_targets |
| **FTT** | % de peças aprovadas sem retrabalho | production_logs, quality_records |
| **Takt Time** | Ritmo necessário para atender a demanda | production_logs, production_orders |
| **WIP** | Trabalho em processo | work_items, production_logs |
| **MTTR** | Tempo médio para reparo | downtime_events |
| **MTBF** | Tempo médio entre falhas | downtime_events |

---

## 8. Próximos Passos e Módulos a Desenvolver

### 8.1 Diagrama de Dependências

```mermaid
flowchart TD
    subgraph Base [Base]
        M[Materiais]
        Est[Estações]
        Op[Operadores]
    end

    subgraph Cadastro [Cadastro]
        P[Produtos]
        PR[Projetos]
    end

    subgraph Planejamento [Planejamento]
        Cap[Capacidade]
        OPM[Ordens de Produção]
        Autoc[Autoclave Base]
        Sched[Scheduling]
        Carts[Carrinhos Compartilhados]
    end

    subgraph Execucao [Execução]
        WI[Work Items]
        Exec[Logs]
        Qual[Qualidade]
    end

    subgraph Interface [Interface]
        UI[Interface Planejamento]
    end

    M --> P
    P --> PR
    Est --> Cap
    OPM --> Sched
    PR --> OPM
    Cap --> Sched
    Autoc --> Sched
    Sched --> Carts
    OPM --> WI
    OPM --> UI
    WI --> Exec
    Exec --> Qual
    Carts --> UI
```

### 8.2 Ordem Sugerida de Desenvolvimento

| Fase | Módulos | Saída |
|------|---------|-------|
| **Fase 1 — Base** | Materiais, Produtos, Projetos, Estações, Operadores | Dados mestres prontos |
| **Fase 2 — Planejamento** | Capacidade, OPs, Autoclave Base, Scheduling, Carrinhos | OPs agendadas e alocadas |
| **Fase 3 — Execução** | Work Items, Logs, Sessões | Rastreabilidade operacional |
| **Fase 4 — Qualidade** | quality_records, downtime_events, KPIs | Indicadores disponíveis |
| **Fase 5 — Interface** | Tela de planejamento, grid, alertas | Sistema end-to-end |

### 8.3 Checklist de Confirmação para Reunião

- [ ] Quais módulos serão priorizados na primeira entrega?
- [ ] Quais fluxos precisam de ajuste ou validação específica?
- [ ] Quais campos são obrigatórios em cada entidade?
- [ ] Regras de autoclave (G1–G8 e janelas) estão corretas?
- [ ] Multi-operador: replicar para outras estações além de Solda Alumínio?
- [ ] Quais KPIs são críticos para o dashboard inicial?

---

## 9. Reviews de Entrega

| Review | Escopo | Critérios de aceite | Estimativa |
|--------|--------|---------------------|------------|
| **R1 — Base** | Materiais, Produtos, Projetos, Estações, Operadores | CRUD de dados mestres funcional; validações de unicidade | 8–12 dias |
| **R2 — Planejamento** | Capacidade, OPs, Autoclave, Scheduling, Carrinhos | OP criada com janela; schedules; carrinhos compartilhados | 12–17 dias |
| **R3 — Execução** | Work Items, Logs, Sessões | Apontamentos via scanner; rastreabilidade | 8–10 dias |
| **R4 — Qualidade** | quality_records, downtime_events, KPIs | Testes, paradas, OEE e FTT no dashboard | 5–6 dias |
| **R5 — Interface** | Tela de planejamento | Grid de schedules, ocupação, alertas | 3–4 dias |

**Total estimado:** 36–49 dias (considerando dependências e integrações).

---

## 10. Diagrama ER Simplificado

```mermaid
erDiagram
    projects ||--o{ production_orders : tem
    projects }o--o{ work_items : contem
    production_orders ||--o{ work_items : gera
    production_orders ||--o{ production_schedules : agenda
    production_orders ||--o{ autoclave_cart_items : alocada
    stations ||--o{ production_schedules : recebe
    stations ||--o{ work_items : atende
    stations ||--o{ production_logs : registra
    operators ||--o{ production_logs : registra
    operators ||--o{ production_sessions : inicia
    operators }o--o{ stations : operator_stations
    machines }o--o| stations : pertence
    work_items ||--o{ production_logs : rastreado
    production_logs ||--o| quality_records : testado
    autoclave_slots ||--o{ autoclave_carts : contem
    autoclave_carts ||--o{ autoclave_cart_items : contem
    products ||--o| projects : modelo

    projects {
        string id PK
        string pi_number
        string item
        string customer_name
        string model
        string status
    }

    production_orders {
        string id PK
        string order_number
        int quantity_pieces
        timestamp deadline_earliest
        timestamp deadline_latest
        string status
    }

    work_items {
        string id PK
        string item_code
        string current_station_id
        string status
    }

    stations {
        string id PK
        string name
        string status
    }

    autoclave_carts {
        string id PK
        string height_group
        string status
    }
```

---

## Referências

Os documentos originais permanecem em `docs/` para consulta técnica:

- [ARCHITECTURE.md](ARCHITECTURE.md) — Visão geral e índice
- [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) — Fluxos e módulos de negócio
- [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) — Tabelas e campos em detalhe
- [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) — Ordem e critérios de conclusão
- [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md) — Regras de carrinhos e janelas
- [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md) — KPIs Lean/Six Sigma
- [MULTI_OPERADOR_GUIA_COMPLETO.md](MULTI_OPERADOR_GUIA_COMPLETO.md) — Guia do multi-operador
