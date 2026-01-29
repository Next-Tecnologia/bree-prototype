# PRD - Sistema de Carrinhos Compartilhados e Janelas de Producao

**Versao:** 2.0
**Data:** 29/01/2026
**Status:** Aprovado para Implementacao
**Autor:** Sistema Track-Prod

---

## 1. SUMARIO EXECUTIVO

Este PRD descreve a evolucao do sistema de agendamento de autoclaves para incluir:

1. **Carrinhos Compartilhados:** Multiplas OPs podem preencher o mesmo carrinho quando compativeis
2. **Janelas de Producao:** Sistema de datas criticas (deadlineEarliest -> deadlineLatest -> dueDateOP)
3. **Priorizacao Inteligente:** Alocacao baseada em urgencia e compatibilidade

### Objetivos
- Aumentar ocupacao das autoclaves em 15-20%
- Reduzir carrinhos com ocupacao < 50%
- Garantir 100% das OPs criticas dentro da janela ideal
- Automatizar decisoes de alocacao

---

## 2. ANALISE DO SISTEMA ATUAL

### 2.1 O que ja existe (MANTER)

| Componente | Descricao | Arquivo |
|------------|-----------|--------|
| Grupos de Altura | G1-G8 baseados em boxHeight | autoclaveService.ts |
| Algoritmo Tetris | optimizeSlot() para alocacao vertical | autoclaveService.ts |
| Splitting | Divisao automatica entre maquinas | autoclaveService.ts |
| JIT | Agendamento baseado em due_date | advancedSchedulingService.ts |
| Pivo Autoclave | Agendamento reverso pre e forward pos | advancedSchedulingService.ts |

### 2.2 Limitacoes Atuais (RESOLVER)

| Problema | Impacto | Solucao |
|----------|---------|--------|
| Carrinhos implicitos | Nao ha entidade independente | Criar tabela autoclave_carts |
| Sem compartilhamento | Cada OP cria seus carrinhos | Buscar carrinhos incompletos |
| Janelas incompletas | So existe due_date | Adicionar deadline_earliest/latest |
| Priorizacao simples | Nao considera urgencia | Calcular priority dinamico |

---

## 3. ESPECIFICACAO TECNICA

### 3.1 Nova Tabela: system_settings

Configuracoes globais do sistema (incluindo janela de producao).

### 3.2 Nova Tabela: autoclave_carts

Carrinhos independentes com ciclo de vida proprio.

**Estados do Carrinho:**
- COMPLETE: Ocupacao = 100%. Pronto para autoclave.
- INCOMPLETE: Ocupacao < 100%. Disponivel para compartilhamento.
- BLOCKED: Nao aceita novos itens (fora da janela, sem leadtime, ou cheio).

### 3.3 Nova Tabela: autoclave_cart_items

Relacao N:N entre carrinhos e OPs (compartilhamento).

### 3.4 Alteracoes em production_orders

Novos campos para janela de producao:
- due_date_op: Data acordada com cliente
- deadline_latest: due_date_op - 5 dias (configuravel)
- deadline_earliest: due_date_op - 20 dias (configuravel)
- scheduling_priority: Prioridade calculada dinamicamente

---

## 4. ALGORITMOS

### 4.1 Calculo de Janela de Producao

Quando uma OP e criada com due_date_op, calcular automaticamente:

`
deadline_latest = due_date_op - deadlineLatestDays (config global, padrao 5)
deadline_earliest = due_date_op - deadlineEarliestDays (config global, padrao 20)
window_days = deadlineEarliestDays - deadlineLatestDays (padrao 15)
`

**Exemplo:**
`
due_date_op: 25/02/2026
deadline_latest: 20/02/2026 (limite maximo - nao pode terminar DEPOIS)
deadline_earliest: 05/02/2026 (limite minimo - nao pode terminar ANTES)
Janela: 05/02 ate 20/02 (15 dias)
`

### 4.2 Regra de Compatibilidade de Grupos

Capacitor Gx pode entrar em Carrinho Gy se e somente se: Gy >= Gx

- Capacitor G6 pode entrar em carrinho G6, G7 ou G8
- Capacitor G1 pode entrar em qualquer carrinho (G1-G8)
- Capacitor G8 SO pode entrar em carrinho G8

### 4.3 Regras de Bloqueio de Carrinho

Um carrinho e BLOQUEADO quando:
1. **Fora da Janela:** slot_end_time < op.deadline_earliest OU slot_end_time > op.deadline_latest
2. **Sem Leadtime:** tempo ate slot_start < tempo de fabricacao necessario
3. **Cheio:** current_occupancy = max_capacity

### 4.4 Algoritmo de Alocacao com Compartilhamento

Fluxo principal:

1. **BUSCAR CARRINHOS INCOMPLETOS COMPATIVEIS**
   - Filtrar por: heightGroup >= capacitor.heightGroup
   - Filtrar por: slot dentro da janela (deadline_earliest <= slot_end <= deadline_latest)
   - Filtrar por: status = incomplete
   - Ordenar por: MIX de ocupacao DESC + deadline ASC

2. **PREENCHER CARRINHOS EXISTENTES**
   - Para cada carrinho compativel:
     - Calcular espaco disponivel = max_capacity - current_occupancy
     - Alocar min(espaco_disponivel, capacitores_restantes)
     - Marcar carrinho como is_shared = true
     - Se ocupacao = 100%, atualizar status para complete

3. **CRIAR NOVOS CARRINHOS**
   - Se ainda restam capacitores:
     - Buscar slot dentro da janela (JIT - mais proximo do deadline_latest)
     - Criar carrinhos necessarios
     - Alocar capacitores

### 4.5 Priorizacao Dinamica

Formula de prioridade:
`
priority = 1000 - daysToDeadline
+ 500 se daysToDeadline < 5 (critico)
+ 1000 se daysToDeadline < 2 (urgente)
+ 2000 se daysToDeadline < 0 (atrasado)
`

---

## 5. PLANO DE IMPLEMENTACAO (CHECKPOINTS)

### CHECKPOINT 1: Migration - Estrutura de Dados (1 dia)

**Objetivo:** Criar infraestrutura de banco de dados

**Arquivo:** server/migrations/011_shared_carts_system.sql

**Tarefas:**
- [ ] Criar tabela system_settings
- [ ] Criar tabela autoclave_carts
- [ ] Criar tabela autoclave_cart_items
- [ ] Alterar production_orders (campos de janela)
- [ ] Criar indices para performance
- [ ] Criar triggers para atualizacao automatica de status
- [ ] Inserir configuracoes padrao (production_window)

**Validacao:**
- [ ] Migration executa sem erros
- [ ] Constraints funcionando
- [ ] Triggers de atualizacao ativos

---

### CHECKPOINT 2: Calculo de Janelas de Producao (1 dia)

**Objetivo:** Implementar logica de datas criticas

**Arquivos:**
- server/src/services/productionOrderService.ts
- server/src/types/index.ts

**Tarefas:**
- [ ] Criar funcao getProductionWindowConfig() - buscar config global
- [ ] Atualizar createOrder() - calcular deadline_earliest e deadline_latest
- [ ] Criar funcao calculateSchedulingPriority()
- [ ] Adicionar tipos ProductionWindow e campos em ProductionOrder

**Validacao:**
- [ ] Criar OP com due_date e verificar calculo automatico
- [ ] Verificar prioridade aumenta conforme deadline se aproxima

---

### CHECKPOINT 3: AutoclaveCartService (2 dias)

**Objetivo:** Implementar gestao de carrinhos compartilhados

**Arquivo:** server/src/services/autoclaveCartService.ts (NOVO)

**Tarefas:**
- [ ] Criar findIncompleteCarts(filters) - busca carrinhos disponiveis
- [ ] Criar canFitInCart(capGroup, cartGroup) - valida compatibilidade
- [ ] Criar isCartBlocked(cart, op) - verifica regras de bloqueio
- [ ] Criar addCapacitorsToCart(cartId, orderId, quantity)
- [ ] Criar updateCartStatus(cartId, status)
- [ ] Criar createNewCart(slotId, group, capacity)
- [ ] Adicionar tipos AutoclaveCart e AutoclaveCartItem em types/index.ts

**Validacao:**
- [ ] Carrinho G6 aceita capacitor G6
- [ ] Carrinho G6 aceita capacitor G5
- [ ] Carrinho G5 rejeita capacitor G6
- [ ] Status muda para complete ao atingir 100%
- [ ] Carrinho fora da janela e bloqueado

---

### CHECKPOINT 4: Integracao com AutoclaveService (2 dias)

**Objetivo:** Refatorar alocacao para usar carrinhos compartilhados

**Arquivos:**
- server/src/services/autoclaveService.ts
- server/src/services/advancedSchedulingService.ts

**Tarefas:**
- [ ] Criar allocateCapacitorsWithSharing() - algoritmo principal
- [ ] Refatorar findBestSlot() para usar findBestSlotWithWindow()
- [ ] Integrar priorizacao baseada em janela
- [ ] Manter compatibilidade com splitting existente

**Validacao:**
- [ ] Criar 2 OPs com carrinhos incompletos
- [ ] Verificar compartilhamento automatico
- [ ] Verificar splitting ainda funciona
- [ ] Verificar respeitando janelas

---

### CHECKPOINT 5: Interface e Visualizacao (2 dias)

**Objetivo:** Exibir carrinhos compartilhados e janelas no frontend

**Arquivos:**
- src/pages/ProductionPlanning.tsx
- src/components/OccupationGrid.tsx
- src/components/CartOccupationGrid.tsx (NOVO)

**Tarefas:**
- [ ] Exibir janela de producao (earliest -> latest) na criacao de OP
- [ ] Alertas visuais para OPs fora da janela
- [ ] Indicador de prioridade (cor baseada em urgencia)
- [ ] Criar componente CartOccupationGrid para visualizar carrinhos
- [ ] Indicar visualmente carrinhos compartilhados (badge)
- [ ] Mostrar % de ocupacao por carrinho

**Validacao:**
- [ ] Visualizar carrinhos compartilhados no grid
- [ ] Alertas aparecem para OPs atrasadas
- [ ] UI responsiva e clara

---

### CHECKPOINT 6: Testes e Validacao (1 dia)

**Objetivo:** Garantir funcionamento em cenarios reais

**Cenarios de Teste:**

**Teste 1 - Compartilhamento Basico:**
- OP-001: 25 capacitores G6 (cria 5 carrinhos, ultimo com 1 peca)
- OP-002: 22 capacitores G6 (preenche carrinho incompleto da OP-001)
- Resultado esperado: 8 carrinhos total (economia de 1)

**Teste 2 - Janela de Producao:**
- OP com due_date = hoje + 10 dias
- Verificar deadline_earliest e deadline_latest calculados corretamente
- Verificar alocacao respeita janela

**Teste 3 - Bloqueio de Carrinho:**
- Carrinho com slot fora da janela da OP
- Verificar que carrinho e ignorado na busca

**Teste 4 - Priorizacao:**
- OP-A: deadline em 15 dias
- OP-B: deadline em 3 dias (critica)
- Verificar OP-B tem prioridade maior

**Validacao:**
- [ ] 100% dos testes passando
- [ ] Sem regressoes em funcionalidades antigas
- [ ] Performance < 200ms para queries

---

## 6. METRICAS DE SUCESSO

### KPIs Principais

| Metrica | Baseline | Meta |
|---------|----------|------|
| Ocupacao de Carrinhos | 65% | 85% |
| Carrinhos Compartilhados | 0% | 20% |
| OPs dentro da Janela | N/A | 100% |
| Reducao de Carrinhos | - | -15% |

### Alertas
- OP fora da janela ideal (warning)
- OP com deadline menor que 5 dias (critico)
- OP atrasada (error)
- Autoclave com ocupacao maior que 95%

---

## 7. RESUMO PARA IMPLEMENTACAO

**Total de Checkpoints:** 6
**Tempo Estimado:** 9 dias

| CP | Descricao | Esforco | Arquivos |
|----|-----------|---------|----------|
| 1 | Migration | 1 dia | 011_shared_carts_system.sql |
| 2 | Janelas | 1 dia | productionOrderService.ts |
| 3 | CartService | 2 dias | autoclaveCartService.ts |
| 4 | Integracao | 2 dias | autoclaveService.ts |
| 5 | Frontend | 2 dias | ProductionPlanning.tsx |
| 6 | Testes | 1 dia | Cenarios de validacao |

**Comando para avancar:** Digite proximo checkpoint para iniciar cada fase.

---

*Documento gerado em 29/01/2026*
*Sistema Track-Prod v2.0*
