# Fluxos e Módulos — Documentação de Negócio

Documento de referência para reuniões, levantamento de requisitos e desenvolvimento do sistema MES (Manufacturing Execution System) para controle de linha de produção de capacitores.

---

## 1. Visão Geral do Sistema

### 1.1 Objetivo

O sistema MES Track-Prod controla a produção de capacitores elétricos desde o planejamento até a expedição. Permite rastrear cada item (bobina, núcleo, capacitor) ao longo da linha, registrar apontamentos de produção, planejar ordens de produção considerando capacidade e janelas de entrega, e gerenciar o agendamento de autoclaves com carrinhos compartilhados.

O sistema serve PCP (Planejamento e Controle de Produção), supervisores e operadores de chão, oferecendo visibilidade em tempo real da linha e apoio à tomada de decisão com base em dados.

### 1.2 Diagrama de Contexto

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

---

## 2. Módulos — Descrições Detalhadas

### 2.1 Materiais

**O que é:** Cadastro de materiais e componentes usados na produção (matéria-prima, elos fusíveis, cordoalhas, buchas).

**Para que serve:** Base para especificações de produto, listas de materiais e planejamento de estoque.

**Quem usa:** PCP, Engenharia, Almoxarifado.

**Necessidades:**
- Categoria (matéria-prima, elo fusível, cordoalha, bucha)
- Código único
- Nome e descrição
- Tipo (ex.: A3, 10A, 4mm)

---

### 2.2 Produtos

**O que é:** Cadastro de produtos (capacetores) com especificações técnicas e tempos padrão por estação.

**Para que serve:** Define o que será produzido, quais materiais são usados (BOM), qual o grupo de altura (G1–G8) para autoclave e quanto tempo leva em cada posto.

**Quem usa:** PCP, Engenharia.

**Necessidades:**
- Código único do produto
- Descrição
- Especificações técnicas (WindingSpecs: voltagem, capacitância, bobinas, dimensões)
- Tempos padrão por estação (station_times)
- Grupo de altura para autoclave (G1 a G8)

**Relação:** Produto pode referenciar materiais via BOM. Projeto herda ou sobrescreve especificações do produto.

---

### 2.3 Projetos

**O que é:** Pedido/projeto de produção (PI + item) vinculado a um cliente e um produto.

**Para que serve:** Agrupa a produção de um lote de capacitores com as mesmas especificações e prazo.

**Quem usa:** PCP, Comercial.

**Necessidades:**
- Número da PI e item
- Cliente
- Modelo (produto)
- Quantidade de bobinas
- Datas (início, meta, entrega)
- Especificações de bobinagem (winding_specs)
- Documentos (OP, desenho, ITs)
- Status (planejado, em progresso, pausado, concluído)
- Tipo de ciclo de autoclave (secagem/impregnação)
- Elo fusível (sim/não)

**Relação:** Um projeto pode gerar várias ordens de produção (OPs).

---

### 2.4 Estações

**O que é:** Postos de trabalho da linha de produção (bobinagem, solda, montagem, autoclave, etc.).

**Para que serve:** Define a sequência do fluxo produtivo e onde cada item é processado.

**Quem usa:** PCP, Supervisão, Sistema.

**Necessidades:**
- Identificador único
- Nome
- Status (ativo, ocioso, aguardando, manutenção)
- Configuração de capacidade (turnos, máquinas, eficiência)
- Tipo: unitário (uma peça por vez) ou lote (autoclave, estufa)
- Indicador de gargalo

**Fluxo da linha (ordem):** Bobinagem → Teste Bobinas → Solda Elo → Montagem Núcleo → Solda Alumínio → Solda Componentes → Montagem Caixa → Teste Seco → Solda Tampa → Autoclave → Máquina Impregnação → Estufa → Laboratório → Pintura → Embalagem.

---

### 2.5 Operadores

**O que é:** Cadastro de operadores com crachá (badge) para identificação nos postos.

**Para que serve:** Registrar quem realizou cada operação e vincular sessões de trabalho.

**Quem usa:** Supervisão, RH.

**Necessidades:**
- Nome
- Crachá único (ex.: OP001)
- Vínculo com estações em que pode atuar

---

### 2.6 Ordens de Produção (OP)

**O que é:** Ordem concreta de fabricação de uma quantidade de capacitores de um projeto, com prazo e prioridade.

**Para que serve:** Unidade de planejamento e execução. Uma OP é agendada, liberada e executada na linha.

**Quem usa:** PCP, Supervisão.

**Necessidades:**
- Número único da OP
- Projeto de origem
- Quantidade de peças
- Data de entrega (due_date)
- Janela de produção: deadline_earliest (não pode terminar antes) e deadline_latest (não pode terminar depois)
- Prioridade
- Status (planejada, liberada, em progresso, concluída, cancelada, pausada)

**Relação:** Uma OP gera work_items (itens rastreáveis) e production_schedules (agendamento por estação).

---

### 2.7 Work Items

**O que é:** Itens individuais rastreáveis (bobina, núcleo, capacitor) com código único (NS).

**Para que serve:** Rastrear cada peça ao longo da linha e registrar em qual estação está.

**Quem usa:** Operadores (escaneiam), Sistema.

**Necessidades:**
- Código único do item (ex.: 55879-01-NUC-0042)
- Projeto e OP de origem
- Estação atual
- Status (em progresso, concluído, falha, queimado)

---

### 2.8 Planejamento (Scheduling)

**O que é:** Agendamento das OPs por estação e por dia, com controle de capacidade.

**Para que serve:** Garantir que a produção caiba na capacidade disponível e respeite janelas e prazos.

**Quem usa:** PCP.

**Necessidades:**
- Configuração de capacidade por estação (turnos, horas, eficiência)
- Schedules por OP, estação e data
- Ocupação diária por posto
- Pivô na autoclave: agenda reversa (pré-autoclave) e forward (pós-autoclave)

---

### 2.9 Autoclave e Carrinhos

**O que é:** Slots de autoclave, carrinhos que transportam capacitores e regras de compartilhamento entre OPs.

**Para que serve:** Maximizar ocupação dos carrinhos e otimizar uso da autoclave.

**Quem usa:** PCP, Operador de autoclave.

**Necessidades:**
- Grupos de altura G1–G8 (capacitor menor cabe em carrinho maior; G8 só em G8)
- Carrinhos com capacidade e ocupação
- Regra de compatibilidade: capacitor Gx em carrinho Gy se Gy >= Gx
- Estados do carrinho: completo, incompleto (disponível para compartilhar), bloqueado
- Janela de produção para alocação

---

### 2.10 Produção e Qualidade

**O que é:** Registros de apontamentos (início, fim, pausa), testes de qualidade, paradas e metas de processo.

**Para que serve:** Rastreabilidade, cálculo de KPIs (OEE, FTT, Takt Time, WIP, MTTR, MTBF).

**Quem usa:** Operadores, Laboratório, Supervisão.

**Necessidades:**
- Logs de produção (estação, operador, ação, quantidade, status OK/NOK/Retrabalho)
- Sessões de trabalho (operador, estação, horários)
- Registros de qualidade (aprovado/rejeitado, tipo de defeito, ação)
- Paradas (início, fim, motivo, categoria)
- Metas por estação e produto (tempo de ciclo, setup, peças/hora)

---

## 3. Modelo de Dados — Tabelas e Relacionamentos

### 3.1 Diagrama ER Simplificado

```mermaid
erDiagram
    projects ||--o{ production_orders : "tem"
    projects }o--o{ work_items : "contém"
    production_orders ||--o{ work_items : "gera"
    production_orders ||--o{ production_schedules : "agenda"
    stations ||--o{ production_schedules : "recebe"
    stations ||--o{ work_items : "atende"
    stations ||--o{ production_logs : "registra"
    operators ||--o{ production_logs : "registra"
    operators ||--o{ production_sessions : "inicia"
    machines }o--o| stations : "pertence"
    work_items ||--o{ production_logs : "rastreado"
    production_logs ||--o| quality_records : "testado"
    autoclave_slots ||--o{ autoclave_cart_items : "contém"
    autoclave_carts ||--o{ autoclave_cart_items : "contém"
    production_orders ||--o{ autoclave_cart_items : "alocada"
    products ||--o| projects : "referenciado"
    materials }o--o{ products : "BOM"

    projects {
        uuid id PK
        string pi_number
        string item
        string customer_name
        string model
        int total_coils
        int produced_coils
        jsonb winding_specs
        string status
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
```

### 3.2 Relacionamentos em Texto

| Origem | Destino | Tipo | Descrição |
|--------|---------|------|-----------|
| projects | production_orders | 1:N | Um projeto gera várias OPs |
| projects | work_items | 1:N | Um projeto contém vários itens |
| production_orders | work_items | 1:N | Uma OP gera vários itens |
| production_orders | production_schedules | 1:N | Uma OP tem vários agendamentos |
| stations | production_schedules | 1:N | Uma estação recebe vários schedules |
| stations | work_items | 1:N | Uma estação atende vários itens |
| operators | production_sessions | 1:N | Um operador inicia várias sessões |
| work_items | production_logs | 1:N | Um item gera vários logs |
| production_logs | quality_records | 1:1 ou 1:0 | Um log pode ter um registro de qualidade |
| autoclave_slots | autoclave_carts | 1:N | Um slot contém vários carrinhos |
| autoclave_carts | autoclave_cart_items | 1:N | Um carrinho contém vários itens |
| production_orders | autoclave_cart_items | 1:N | Uma OP pode estar em vários itens de carrinho |

---

## 4. Fluxos de Processo

### 4.1 Fluxo de Planejamento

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

---

### 4.2 Fluxo de Execução na Linha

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

---

### 4.3 Fluxo de Autoclave e Carrinhos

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
    Complete --> Batche[Batch Operation]
```

---

### 4.4 Fluxo de Qualidade e KPIs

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

---

## 5. Cronologia de Desenvolvimento com Dependências

### 5.1 Diagrama de Dependências

```mermaid
flowchart TD
    M[Módulo Materiais]
    P[Módulo Produtos]
    PR[Módulo Projetos]
    Est[Config. Estações]
    Op[Operadores]
    OP[Ordens de Produção]
    Cap[Config. Capacidade]
    Autoc[Autoclave Base]
    Sched[Scheduling]
    Carts[Carrinhos Compartilhados]
    WI[Work Items]
    Exec[Execução e Logs]
    Qual[Qualidade]
    UI[Interface Planejamento]

    M --> P
    P --> PR
    Est --> Sched
    Op --> Exec
    PR --> OP
    OP --> Sched
    Cap --> Sched
    Autoc --> Sched
    Sched --> Carts
    OP --> WI
    OP --> UI
    Carts --> UI
    WI --> Exec
    Exec --> Qual
```

### 5.2 Tabela de Ordem e Entregáveis

| Ordem | Módulo | Depende de | Entregáveis | Estimativa |
|-------|--------|------------|-------------|------------|
| 1 | Materiais | — | Cadastro de materiais (categoria, código, descrição) | 2–3 dias |
| 2 | Produtos | Materiais | Cadastro de produtos (código, specs, station_times, heightGroup) | 3–4 dias |
| 3 | Projetos | Produtos | Projeto com PI, item, cliente, winding_specs, station_times | 2–3 dias |
| 4 | Config. Estações | — | Estações cadastradas, sequência do fluxo | 1–2 dias |
| 5 | Operadores | — | Operadores com badge, vínculo com estações | 1 dia |
| 6 | Config. Capacidade | Estações | Turnos, máquinas, eficiência por estação | 1–2 dias |
| 7 | Ordens de Produção | Projetos | Criar OP, quantidade, due_date, janela | 2–3 dias |
| 8 | Autoclave Base | OPs | Slots, alocação básica | 2–3 dias |
| 9 | Scheduling | OPs, Capacidade, Autoclave | production_schedules, ocupação diária | 4–5 dias |
| 10 | Carrinhos Compartilhados | Scheduling | autoclave_carts, compartilhamento, regras G1–G8 | 3–4 dias |
| 11 | Work Items | OPs | Itens rastreáveis por OP | 2 dias |
| 12 | Execução e Logs | Work Items, Operadores | Apontamentos, sessões | 3–4 dias |
| 13 | Qualidade | Execução | Testes, registros, paradas | 2–3 dias |
| 14 | Interface Planejamento | Tudo acima | Tela de planejamento, grid, alertas | 3–4 dias |

**Total estimado:** 30–42 dias.

---

## Referências

- [README_DOCUMENTACAO.md](README_DOCUMENTACAO.md) — Guia mestre da documentação
- [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) — Detalhamento de tabelas e campos
- [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) — Cronologia, fases e reviews de entrega
- [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md) — Regras de carrinhos e janelas
- [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md) — KPIs Lean/Six Sigma
