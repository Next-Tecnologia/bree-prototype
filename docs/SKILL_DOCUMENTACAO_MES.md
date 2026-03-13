---
name: mes-documentation
description: Interpreta e trabalha com a documentação do MES Track-Prod. Use ao migrar a pasta docs/ para novo repositório, propor ajustes na documentação, organizar reviews de entrega ou entender fluxos, módulos e cronologia do sistema.
---

# Skill — Documentação MES Track-Prod

Este documento orienta o uso da pasta `docs/` do MES Track-Prod: estrutura, conexões entre documentos, migração e organização de entregas.

---

## Quando usar

- Migrar a pasta `docs/` para um novo repositório
- Propor ajustes na documentação e justificar motivos
- Organizar próximos passos e reviews de entrega ao cliente
- Entender fluxos de negócio, modelo de dados e cronologia
- Responder perguntas sobre o sistema sem olhar código

---

## Estrutura da documentação

### Documento de entrada

[README_DOCUMENTACAO.md](README_DOCUMENTACAO.md) — ponto de partida. Contém:
- Mapa de documentos e propósito de cada um
- Como os documentos se conectam
- Fluxo de uso em reuniões e desenvolvimento
- Orientações de migração e proposição de ajustes

### Documentos de negócio

| Documento | Conteúdo principal |
|-----------|--------------------|
| [FLUXOS_E_MODULOS.md](FLUXOS_E_MODULOS.md) | Visão geral, módulos (Materiais, Produtos, Projetos, OPs, etc.), fluxos em Mermaid, cronologia |
| [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) | Tabelas, campos, tipos, relacionamentos, KPIs |
| [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) | Ordem de desenvolvimento, dependências, fases detalhadas, reviews de entrega |

### Documentos de especificação

| Documento | Conteúdo principal |
|-----------|--------------------|
| [PRD-PLANEJAMENTO-AVANCADO.md](PRD-PLANEJAMENTO-AVANCADO.md) | Carrinhos compartilhados, janelas de produção, regras G1–G8 |
| [DATA_REQUIREMENTS.md](DATA_REQUIREMENTS.md) | OEE, FTT, Takt Time, WIP, MTTR, MTBF e tabelas de suporte |

### Documentos de features

| Documento | Conteúdo principal |
|-----------|--------------------|
| [MULTI_OPERADOR_GUIA_COMPLETO.md](MULTI_OPERADOR_GUIA_COMPLETO.md) | Sistema multi-operador nas estações de solda |
| [FASE1_MULTI_OPERADOR.md](FASE1_MULTI_OPERADOR.md) a [FASE4_INTEGRACAO_FINAL.md](FASE4_INTEGRACAO_FINAL.md) | Documentação técnica de implementação do multi-operador (tipos, componentes, rotas) |

Os documentos FASE1–FASE4 são **documentação técnica de implementação**. Ao alterar a estrutura do código (caminhos de arquivos, componentes, rotas), propõe-se atualizar esses documentos. Registrar em "Propor ajustes" como tipo "Alteração em documentação de feature".

---

## Propor ajustes

Ao propor mudanças, indique:

1. **Onde** (documento e seção)
2. **O quê** (texto, tabela, diagrama)
3. **Motivo** (ex.: "Cliente solicitou X"; "Impacta Y")

| Tipo de ajuste | Documento sugerido |
|----------------|--------------------|
| Nova regra de negócio | PRD-PLANEJAMENTO-AVANCADO ou novo PRD |
| Novo módulo ou fluxo | FLUXOS_E_MODULOS |
| Nova tabela ou campo | MODELO_DE_DADOS |
| Mudança na ordem de desenvolvimento | CRONOLOGIA_DESENVOLVIMENTO |
| Novo KPI | DATA_REQUIREMENTS |
| Alteração em documentação de feature | FASE1–FASE4 (ex.: novo componente, mudança de caminho de arquivo) |

---

## Organizar reviews de entrega

As reviews estão definidas em [CRONOLOGIA_DESENVOLVIMENTO.md](CRONOLOGIA_DESENVOLVIMENTO.md) — seção 6:

| Review | Escopo | Estimativa acumulada |
|--------|--------|----------------------|
| R1 — Base | Materiais, Produtos, Projetos, Estações, Operadores | 8–12 dias |
| R2 — Planejamento | Capacidade, OPs, Autoclave, Scheduling, Carrinhos | 20–29 dias |
| R3 — Execução | Work Items, Logs, Sessões | 28–39 dias |
| R4 — Qualidade | quality_records, downtime_events, KPIs | 33–45 dias |
| R5 — Interface | Tela de planejamento, grid, alertas | 36–49 dias |

Use os critérios de aceite de cada review para validar entregas com o cliente.

---

## Migração para novo repositório

1. Copiar toda a pasta `docs/` para o novo repositório.
2. Links internos (ex.: `[FLUXOS_E_MODULOS](FLUXOS_E_MODULOS.md)`) permanecem válidos.
3. Atualizar referências a caminhos de código (ex.: `server/migrations/`, `src/data/stations.ts`) se a estrutura mudar.
4. Revisar [ARCHITECTURE.md](ARCHITECTURE.md) para refletir a nova estrutura de diretórios.

---

## Dependências entre módulos

```
Materiais → Produtos → Projetos → OPs → Scheduling → Carrinhos
Estações → Capacidade → Scheduling
Operadores → Execução/Logs
OPs → Work Items → Logs → Qualidade
```

O módulo de Planejamento depende de Materiais e Produtos implementados.
