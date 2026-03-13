# Cronologia de Desenvolvimento — Track-Prod MES

Ordem sugerida de implementação dos módulos, critérios de conclusão e estimativas.

---

## 1. Diagrama de Dependências

```mermaid
flowchart TD
    subgraph Base [Base]
        M[Materiais]
        Est[Config. Estações]
        Op[Operadores]
    end

    subgraph Cadastro [Cadastro]
        P[Produtos]
        PR[Projetos]
    end

    subgraph Planejamento [Planejamento]
        Cap[Config. Capacidade]
        OP[Ordens de Produção]
        Autoc[Autoclave Base]
        Sched[Scheduling]
        Carts[Carrinhos Compartilhados]
    end

    subgraph Execucao [Execução]
        WI[Work Items]
        Exec[Execução e Logs]
        Qual[Qualidade]
    end

    subgraph Interface [Interface]
        UI[Interface Planejamento]
    end

    M --> P
    P --> PR
    Est --> Cap
    OP --> Sched
    PR --> OP
    Cap --> Sched
    Autoc --> Sched
    Sched --> Carts
    OP --> WI
    OP --> UI
    WI --> Exec
    Exec --> Qual
    Carts --> UI
```

---

## 2. Ordem Sugerida de Desenvolvimento

| Ordem | Módulo | Depende de | Entregáveis | Estimativa |
|-------|--------|------------|-------------|------------|
| 1 | **Materiais** | — | Cadastro de materiais com categoria (raw_material, fuse_link, braid, bushing), código único, nome, tipo e descrição | 2–3 dias |
| 2 | **Produtos** | Materiais | Cadastro de produtos com código, specs (WindingSpecs), station_times e heightGroup (G1–G8) | 3–4 dias |
| 3 | **Projetos** | Produtos | Projeto com PI, item, cliente, winding_specs, station_times, autoclave_cycle_type, datas e status | 2–3 dias |
| 4 | **Config. Estações** | — | Estações cadastradas com sequência do fluxo produtivo | 1–2 dias |
| 5 | **Operadores** | — | Operadores com badge único e vínculo com estações (operator_stations) | 1 dia |
| 6 | **Config. Capacidade** | Estações | Turnos, máquinas, eficiência e tipo (unitário/lote) por estação | 1–2 dias |
| 7 | **Ordens de Produção** | Projetos | Criar OP com quantidade, due_date, janela (deadline_earliest, deadline_latest) e prioridade | 2–3 dias |
| 8 | **Autoclave Base** | OPs | Slots e alocação básica (autoclave_slots, autoclave_slot_items) | 2–3 dias |
| 9 | **Scheduling** | OPs, Capacidade, Autoclave | production_schedules, daily_station_load e ocupação diária | 4–5 dias |
| 10 | **Carrinhos Compartilhados** | Scheduling | autoclave_carts, autoclave_cart_items, regras G1–G8 e compartilhamento entre OPs | 3–4 dias |
| 11 | **Work Items** | OPs | Itens rastreáveis por OP com item_code e current_station | 2 dias |
| 12 | **Execução e Logs** | Work Items, Operadores | Apontamentos (production_logs), sessões (production_sessions) e atualização de work_items | 3–4 dias |
| 13 | **Qualidade** | Execução | quality_records, downtime_events e integração com produção | 2–3 dias |
| 14 | **Interface Planejamento** | Módulos anteriores | Tela de planejamento, grid de schedules e alertas | 3–4 dias |

**Total estimado:** 30–42 dias.

---

## 3. Critérios de “Pronto” por Módulo

### Materiais
- [ ] CRUD de materiais com todas as categorias
- [ ] Validação de código único
- [ ] Seed inicial carregado

### Produtos
- [ ] CRUD de produtos
- [ ] Specs e station_times em JSONB
- [ ] heightGroup definido
- [ ] Produto vinculado a materiais (BOM) se aplicável

### Projetos
- [ ] CRUD de projetos
- [ ] winding_specs e station_times
- [ ] autoclave_cycle_type e autoclave_capacity
- [ ] Campos de datas e status

### Config. Estações
- [ ] Estações padrão cadastradas
- [ ] Sequência do fluxo definida (STATION_FLOW)
- [ ] Integração com station_capacity

### Operadores
- [ ] CRUD de operadores
- [ ] Badge único
- [ ] Vínculo operator_stations com estações

### Config. Capacidade
- [ ] station_capacity preenchida para todos os postos
- [ ] Parâmetros de turno, eficiência e tipo (unitário/lote)
- [ ] Função calculate_daily_capacity operacional

### Ordens de Produção
- [ ] CRUD de OPs
- [ ] Cálculo de janela (deadline_earliest, deadline_latest)
- [ ] Prioridade e status
- [ ] Vinculação com projeto

### Autoclave Base
- [ ] autoclave_slots e autoclave_slot_items
- [ ] Alocação de OP em slot
- [ ] Tipos de ciclo (secagem/impregnação)

### Scheduling
- [ ] Geração de production_schedules
- [ ] Atualização de daily_station_load
- [ ] Pivô na autoclave (agenda reversa e forward)
- [ ] Validação de capacidade

### Carrinhos Compartilhados
- [ ] autoclave_carts e autoclave_cart_items
- [ ] Regra Gx ≤ Gy (compatibilidade)
- [ ] Estados complete, incomplete, blocked
- [ ] Compartilhamento entre OPs

### Work Items
- [ ] Criação de itens a partir da OP
- [ ] item_code único
- [ ] Atualização de current_station conforme fluxo

### Execução e Logs
- [ ] Apontamentos START, FINISH, PAUSE, RESUME
- [ ] Sessão ativa por operador/posto
- [ ] Heartbeat para sessões
- [ ] Atualização de work_items e production_logs

### Qualidade
- [ ] Registro de testes (approved/rejected)
- [ ] failure_type, severity, action_taken
- [ ] Registro de paradas (downtime_events)
- [ ] Integração com production_logs

### Interface Planejamento
- [ ] Tela de planejamento com grid
- [ ] Visualização de schedules e ocupação
- [ ] Alertas de sobrecarga ou conflitos
- [ ] Navegação por data e posto

---

## 4. Diagrama de Fases

```mermaid
flowchart LR
    F1[Fase 1: Base] --> F2[Fase 2: Cadastro]
    F2 --> F3[Fase 3: Planejamento]
    F3 --> F4[Fase 4: Execução]
    F4 --> F5[Fase 5: Interface]

    subgraph F1 [Fase 1 — Base]
        M1[Materiais]
        E1[Estações]
        O1[Operadores]
    end

    subgraph F2 [Fase 2 — Cadastro]
        P1[Produtos]
        PR1[Projetos]
    end

    subgraph F3 [Fase 3 — Planejamento]
        C1[Capacidade]
        OP1[OPs]
        A1[Autoclave]
        S1[Scheduling]
        CA1[Carrinhos]
    end

    subgraph F4 [Fase 4 — Execução]
        WI1[Work Items]
        EX1[Logs]
        Q1[Qualidade]
    end

    subgraph F5 [Fase 5 — Interface]
        UI1[Planejamento]
    end
```

---

## 5. Próximas Fases de Desenvolvimento — Detalhamento

### 5.1 Fase 1 — Base de Dados Mestres (Módulos 1–5)

**Objetivo:** Ter dados mestres cadastrados e consistentes para alimentar o restante do sistema.

| Módulo | Tabelas envolvidas | Passos principais |
|--------|--------------------|-------------------|
| Materiais | materials | Criar/listar/editar materiais; validar código único; categorias raw_material, fuse_link, braid, bushing |
| Produtos | products | Criar produtos com specs, station_times, heightGroup; vínculo opcional com materiais (BOM) |
| Projetos | projects | Criar projetos com PI, item, cliente, winding_specs, station_times; vincular a produto |
| Config. Estações | stations | Estações padrão; STATION_FLOW definido; vínculo com station_capacity |
| Operadores | operators, operator_stations | CRUD operadores; badge único; vínculo N:N com estações |

**Saída da Fase 1:** Dados mestres prontos para criar OPs e agendar produção.

---

### 5.2 Fase 2 — Planejamento (Módulos 6–10)

**Objetivo:** Permitir criação de OPs, agendamento por capacidade e alocação em autoclave com carrinhos.

| Módulo | Tabelas envolvidas | Passos principais |
|--------|--------------------|-------------------|
| Config. Capacidade | station_capacity | Turnos, máquinas, eficiência; tipo unitário/lote; calculate_daily_capacity |
| Ordens de Produção | production_orders | Criar OP; calcular janela (deadline_earliest, deadline_latest); prioridade |
| Autoclave Base | autoclave_slots, autoclave_slot_items | Slots por máquina; alocação de OP em slot; cycle_type |
| Scheduling | production_schedules, daily_station_load | Gerar schedules; pivô autoclave; ocupação diária |
| Carrinhos Compartilhados | autoclave_carts, autoclave_cart_items | Regra Gx ≤ Gy; estados complete/incomplete/blocked; compartilhamento |

**Saída da Fase 2:** OPs criadas, agendadas e alocadas em autoclave; visão de ocupação.

---

### 5.3 Fase 3 — Execução na Linha (Módulos 11–13)

**Objetivo:** Rastrear itens na linha, registrar apontamentos e qualidade.

| Módulo | Tabelas envolvidas | Passos principais |
|--------|--------------------|-------------------|
| Work Items | work_items | Criar itens por OP; item_code único; atualizar current_station |
| Execução e Logs | production_logs, production_sessions | Apontamentos START/FINISH/PAUSE/RESUME; sessões; heartbeat |
| Qualidade | quality_records, downtime_events | Testes aprovado/rejeitado; paradas; integração com logs |

**Saída da Fase 3:** Rastreabilidade completa; dados para KPIs.

---

### 5.4 Fase 4 — Interface e Métricas (Módulo 14)

**Objetivo:** Interface de planejamento e alertas; KPIs no dashboard.

| Módulo | Funcionalidades | Passos principais |
|--------|-----------------|-------------------|
| Interface Planejamento | Tela principal | Grid de schedules; ocupação por posto; alertas de sobrecarga; janela de produção |
| KPIs (DATA_REQUIREMENTS) | Dashboard | OEE, FTT, Takt Time, WIP, MTTR, MTBF |

**Saída da Fase 4:** Sistema utilizável end-to-end; indicadores visíveis.

---

## 6. Reviews de Entrega ao Cliente

Organização das entregas em reviews formais para validação com o cliente.

### 6.1 Review 1 — Base (R1)

**Escopo:** Materiais, Produtos, Projetos, Estações, Operadores

**Entregáveis demonstráveis:**
- Listagem e cadastro de materiais por categoria
- Listagem e cadastro de produtos com specs e tempos
- Listagem e cadastro de projetos vinculados a produtos
- Estações cadastradas com sequência do fluxo
- Operadores com badge e vínculo com estações

**Critérios de aceite:**
- [ ] Dados mestres podem ser criados, editados e listados
- [ ] Validações de unicidade funcionando (código material, badge)
- [ ] Projeto exibe dados do produto associado

**Estimativa:** 8–12 dias

---

### 6.2 Review 2 — Planejamento (R2)

**Escopo:** Capacidade, OPs, Autoclave Base, Scheduling, Carrinhos

**Entregáveis demonstráveis:**
- Criação de OP com quantidade, due_date e janela calculada
- Configuração de capacidade por estação
- Agendamento de OPs em slots de autoclave
- Alocação em carrinhos com compartilhamento (G1–G8)
- Grid de ocupação diária por posto

**Critérios de aceite:**
- [ ] OP criada e janela (deadline_earliest/latest) calculada
- [ ] Schedules gerados por posto e data
- [ ] Carrinhos incompletos podem ser preenchidos por múltiplas OPs
- [ ] Regra de compatibilidade Gx ≤ Gy respeitada

**Estimativa:** 12–17 dias (após R1)

---

### 6.3 Review 3 — Execução (R3)

**Escopo:** Work Items, Apontamentos, Sessões

**Entregáveis demonstráveis:**
- Itens rastreáveis criados por OP
- Apontamentos de produção (início, fim, pausa)
- Sessão ativa por operador/posto
- Atualização de work_item.current_station conforme fluxo

**Critérios de aceite:**
- [ ] Operador escaneia badge e item; log registrado
- [ ] Work item avança de estação conforme apontamentos
- [ ] Sessão mantida com heartbeat

**Estimativa:** 8–10 dias (após R2)

---

### 6.4 Review 4 — Qualidade e Métricas (R4)

**Escopo:** quality_records, downtime_events, KPIs

**Entregáveis demonstráveis:**
- Registro de testes (aprovado/rejeitado) com failure_type
- Registro de paradas (início, fim, motivo, categoria)
- Indicadores: OEE, FTT, Takt Time, WIP, MTTR, MTBF

**Critérios de aceite:**
- [ ] Teste registrado vinculado a production_log
- [ ] Parada registrada com duração calculada
- [ ] Dashboard exibe ao menos OEE e FTT

**Estimativa:** 5–6 dias (após R3)

---

### 6.5 Review 5 — Interface de Planejamento (R5)

**Escopo:** Tela de planejamento, grid, alertas

**Entregáveis demonstráveis:**
- Tela única de planejamento com grid de schedules
- Ocupação por posto e data
- Alertas de OPs fora da janela ou sobrecarga
- Navegação por data e posto

**Critérios de aceite:**
- [ ] Grid mostra OPs agendadas por dia/posto
- [ ] Ocupação percentual visível
- [ ] Alertas destacam conflitos ou atrasos

**Estimativa:** 3–4 dias (após R4)

---

### 6.6 Resumo das Reviews

| Review | Módulos | Estimativa acumulada |
|--------|---------|----------------------|
| R1 — Base | 1–5 | 8–12 dias |
| R2 — Planejamento | 6–10 | 20–29 dias |
| R3 — Execução | 11–13 | 28–39 dias |
| R4 — Qualidade | 13 | 33–45 dias |
| R5 — Interface | 14 | 36–49 dias |

**Total:** 36–49 dias (considerando dependências e integrações).

---

## 7. Riscos e Mitigações

| Risco | Mitigação |
|-------|-----------|
| Complexidade do scheduling | Implementar versão simplificada primeiro; evoluir para pivô e carrinhos |
| Regras de carrinhos G1–G8 | Documentar regras em PRD; validar com usuários antes de codificar |
| Sincronização de sessões | Heartbeat com timeout; sessão idle após 30s sem heartbeat |

---

## Referências

- [README_DOCUMENTACAO.md](README_DOCUMENTACAO.md) — Guia mestre da documentação e migração
- [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) — Fluxos e módulos
- [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) — Tabelas e campos
- [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md) — Regras de carrinhos e janelas
- [server/migrations/README.md](../server/migrations/README.md) — Ordem das migrations
