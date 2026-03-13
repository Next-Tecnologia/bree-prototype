# Arquitetura — Track-Prod MES

## Visão geral

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Frontend      │────▶│   Backend       │────▶│   Supabase      │
│   React + Vite  │     │   Express       │     │   PostgreSQL    │
│   :5173         │     │   :3001 / :7001 │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

O sistema controla a linha de produção de capacitores, desde o planejamento até a expedição, atendendo PCP, supervisores e operadores de chão.

---

## Diagrama de contexto (atores)

```mermaid
flowchart LR
    PCP[PCP] --> MES[Sistema MES]
    Sup[Supervisor] --> MES
    Op[Operador] --> MES
    MES --> BD[(Banco de Dados)]
```

---

## Guia da documentação

O documento [README_DOCUMENTACAO.md](README_DOCUMENTACAO.md) é o ponto de entrada para entender a estrutura da pasta `docs/`, como os conteúdos se conectam e como utilizá-la em migrações ou novo repositório. Inclui mapa dos documentos, fluxo de uso em reuniões e organização de reviews de entrega ao cliente.

---

## Documentação de negócio e processos

Documentos focados em fluxos, módulos e dados (sem detalhes técnicos de implementação):

| Documento | Conteúdo |
|-----------|----------|
| [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) | Visão geral, descrição dos módulos, fluxos de planejamento e execução, cronologia |
| [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) | Tabelas, campos e relacionamentos em linguagem de negócio |
| [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) | Ordem de desenvolvimento, dependências, fases detalhadas e reviews de entrega |

---

## Documentação técnica

| Documento | Conteúdo |
|-----------|----------|
| [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md) | Regras de carrinhos compartilhados e janelas de produção |
| [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md) | KPIs Lean/Six Sigma e requisitos de dados |

---

## Documentação de features

| Documento | Conteúdo |
|-----------|----------|
| [MULTI_OPERADOR_GUIA_COMPLETO.md](MULTI_OPERADOR_GUIA_COMPLETO.md) | Guia do sistema multi-operador para postos de solda |
| [FASE1_MULTI_OPERADOR.md](FASE1_MULTI_OPERADOR.md) a [FASE4_INTEGRACAO_FINAL.md](FASE4_INTEGRACAO_FINAL.md) | Fases de implementação do multi-operador |

---

## Estrutura de diretórios

- `src/` — Frontend (páginas, componentes, hooks, types)
- `server/` — Backend (rotas, services, config)
- `shared/types` — Tipos compartilhados (enums, status)
- `docs/` — Documentação
