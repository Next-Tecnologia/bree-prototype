# Guia da Documentação — MES Track-Prod

Documento mestre para entender a estrutura da pasta `docs/`, como os conteúdos se conectam e como utilizá-la em um novo repositório. Útil para onboarding, reuniões com cliente e planejamento de entregas.

**Skill para AI/agentes:** O arquivo [SKILL_DOCUMENTACAO_MES.md](SKILL_DOCUMENTACAO_MES.md) contém instruções para interpretar e trabalhar com esta documentação (propor ajustes, organizar reviews, migração). Pode ser usado como referência ou copiado para `.cursor/skills/mes-documentation/SKILL.md` em projetos que utilizam esta pasta.

**Diagrama Excalidraw:** O arquivo [MES_DOCUMENTACAO.excalidraw](MES_DOCUMENTACAO.excalidraw) é gerado pelo script `pnpm generate:excalidraw` e pode ser aberto em [excalidraw.com](https://excalidraw.com) para visualização e edição.

**Skill Excalidraw:** A pasta [skills/excalidraw-skill/](skills/excalidraw-skill/) contém uma skill para criação e edição programática de diagramas Excalidraw via MCP ou REST API. Veja o [README](skills/excalidraw-skill/README.md) para ativação no Cursor.

---

## 1. Visão Geral da Estrutura

A documentação está organizada em camadas: **negócio/processo** (o quê e porquê) e **especificação técnica** (regras e dados).

```mermaid
flowchart TB
    subgraph Negocio [Documentação de Negócio]
        FLUX[FLUXOS_E_MODULOS]
        CRON[CRONOLOGIA_DESENVOLVIMENTO]
        MOD[MODELO_DE_DADOS]
    end

    subgraph Especificacao [Especificação Técnica]
        PRD[PRD-PLANEJAMENTO-AVANCADO]
        DATA[DATA_REQUIREMENTS]
    end

    subgraph Features [Features Específicas]
        MULTI[MULTI_OPERADOR_GUIA]
        FASE1[FASE1_MULTI_OPERADOR]
        FASE2[FASE2_COMPONENTES]
        FASE3[FASE3_CONTAINER]
        FASE4[FASE4_INTEGRACAO_FINAL]
    end

    subgraph Navegacao [Navegação]
        ARCH[ARCHITECTURE]
    end

    ARCH --> Negocio
    ARCH --> Especificacao
    FLUX --> MOD
    FLUX --> CRON
    MOD --> PRD
    MOD --> DATA
    CRON --> Especificacao
    MULTI --> FASE1
    FASE1 --> FASE2
    FASE2 --> FASE3
    FASE3 --> FASE4
```

---

## 2. Mapamento dos Documentos

| Documento | Propósito | Quando usar |
|-----------|-----------|-------------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Visão geral, diagrama de contexto, índice da documentação | Entrada principal; entender escopo do sistema |
| [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) | Fluxos de negócio, módulos, cronologia e dependências | Reuniões, levantamento de requisitos, estimativas |
| [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) | Tabelas, campos, relacionamentos e KPIs | Design de dados, migrações, integração |
| [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) | Ordem de desenvolvimento, critérios de pronto, fases e reviews | Planejamento, sprints, entregas ao cliente |
| [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md) | Regras de carrinhos compartilhados e janelas de produção | Implementação do planejamento e autoclave |
| [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md) | KPIs Lean/Six Sigma e requisitos de dados | Implementação de indicadores e dashboard |
| [MULTI_OPERADOR_GUIA_COMPLETO.md](MULTI_OPERADOR_GUIA_COMPLETO.md) | Guia do sistema multi-operador | Operação e manutenção das estações multi-operador |
| [FASE1_MULTI_OPERADOR.md](FASE1_MULTI_OPERADOR.md), [FASE2](FASE2_COMPONENTES_VISUAIS.md), [FASE3](FASE3_CONTAINER_PRINCIPAL.md), [FASE4_INTEGRACAO_FINAL.md](FASE4_INTEGRACAO_FINAL.md) | Documentação técnica das fases multi-operador | Implementação e evolução das estações de solda |

---

## 3. Conexão entre Documentos (Cronologia)

A cronologia de desenvolvimento vincula os documentos da seguinte forma:

```mermaid
flowchart LR
    subgraph Entrada [Ponto de Partida]
        M[Materiais]
        P[Produtos]
        Est[Estações]
        Op[Operadores]
    end

    subgraph Planejamento [Planejamento]
        PR[Projetos]
        OPs[Ordens de Produção]
        Cap[Capacidade]
        Autoc[Autoclave]
        Sched[Scheduling]
        Carts[Carrinhos]
    end

    subgraph Execucao [Execução]
        WI[Work Items]
        Logs[Logs]
        Qual[Qualidade]
    end

    M --> P
    P --> PR
    Est --> Cap
    PR --> OPs
    OPs --> Sched
    Cap --> Sched
    Autoc --> Sched
    Sched --> Carts
    OPs --> WI
    WI --> Logs
    Logs --> Qual
```

- **FLUXOS_E_MODULOS.md** descreve o quê cada módulo faz e o fluxo de dados.
- **MODELO_DE_DADOS.md** define as tabelas e relacionamentos usados por cada módulo.
- **CRONOLOGIA_DESENVOLVIMENTO.md** define a ordem de implementação e dependências.
- **PRD-PLANEJAMENTO-AVANCADO.md** detalha as regras dos módulos Autoclave e Carrinhos.

---

## 4. Fluxo de Uso em Reuniões e Desenvolvimento

### 4.1 Levantamento de Requisitos (Reunião com Cliente)

1. Usar [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) — seção "Módulos" e fluxos (planejamento, execução, autoclave, qualidade).
2. Validar regras de negócio com [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md).
3. Consolidar respostas em um documento de requisitos (ex.: `REQ-REUNIAO-YYYY-MM-DD.md`).

### 4.2 Estimativa e Planejamento

1. Consultar [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) — ordem, dependências e estimativas.
2. Cruzar com [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) — tabela "Ordem e Entregáveis".
3. Montar cronograma com base nas fases e reviews de entrega.

### 4.3 Implementação

1. Modelo de dados: [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md).
2. Regras de planejamento/autoclave: [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md).
3. KPIs: [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md).
4. Multi-operador: [MULTI_OPERADOR_GUIA_COMPLETO.md](MULTI_OPERADOR_GUIA_COMPLETO.md) e [FASE1](FASE1_MULTI_OPERADOR.md) a [FASE4_INTEGRACAO_FINAL](FASE4_INTEGRACAO_FINAL.md).

---

## 5. Migração para Novo Repositório

### 5.1 O que levar

Copie toda a pasta `docs/` para o novo repositório. Todos os links internos (ex.: `[FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md)`) continuam válidos.

### 5.2 Ajustes após migração

1. Atualize referências a caminhos de código (ex.: `server/migrations/`, `src/data/stations.ts`) se a estrutura do novo repositório for diferente.
2. Revise [ARCHITECTURE.md](ARCHITECTURE.md) para refletir a nova estrutura de diretórios.

### 5.3 Como propor ajustes

| Tipo de ajuste | Onde registrar | Motivo |
|----------------|----------------|--------|
| Nova regra de negócio | PRD-PLANEJAMENTO-AVANCADO ou novo documento PRD | Evitar regras apenas em código |
| Novo módulo ou fluxo | FLUXOS_E_MODULOS | Manter visão de negócio atualizada |
| Nova tabela ou campo | MODELO_DE_DADOS | Manter schema documentado |
| Mudança na ordem de desenvolvimento | CRONOLOGIA_DESENVOLVIMENTO | Alinhar cronograma e dependências |
| Novo KPI | DATA_REQUIREMENTS | Definir fonte de dados e cálculo |

Sempre descrever o **motivo** do ajuste (ex.: "Cliente solicitou X; impacta Y").

---

## 6. Reviews de Entrega ao Cliente

As reviews de entrega estão organizadas em [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) — seção "Reviews de Entrega". Resumo:

| Review | Escopo | Critérios de aceite |
|--------|--------|---------------------|
| **R1 — Base** | Materiais, Produtos, Projetos, Estações, Operadores | CRUD funcional; dados mestres consistentes |
| **R2 — Planejamento** | OPs, Capacidade, Autoclave Base, Scheduling, Carrinhos | Criação de OP; agendamento; janelas |
| **R3 — Execução** | Work Items, Logs, Sessões | Apontamentos; rastreabilidade |
| **R4 — Qualidade e Métricas** | Qualidade, Paradas, KPIs | Testes; paradas; OEE, FTT, etc. |
| **R5 — Interface** | Tela de planejamento; alertas | Grid; ocupação; alertas |

---

## 7. Índice Rápido por Necessidade

| Preciso… | Documento |
|----------|-----------|
| Entender o sistema em alto nível | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Ver fluxos de processo | [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) seções 4.1 a 4.4 |
| Ver tabelas e campos | [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) |
| Planejar sprints/entregas | [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) |
| Implementar carrinhos/janelas | [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md) |
| Implementar KPIs | [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md) |
| Operar multi-operador | [MULTI_OPERADOR_GUIA_COMPLETO.md](MULTI_OPERADOR_GUIA_COMPLETO.md) |
