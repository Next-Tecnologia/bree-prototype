# 📋 ANÁLISE COMPLETA E PRD - SISTEMA DE CARRINHOS COMPARTILHADOS E JANELAS DE PRODUÇÃO

Excelente! Terminei a análise completa do sistema atual. Vou apresentar um PRD detalhado que combina os dois modelos fornecidos, analisando o estado atual do programa e especificando as mudanças necessárias.

---

## 🔍 ANÁLISE DO SISTEMA ATUAL

### **Estado Atual (O que já existe):**

✅ **Banco de Dados:**
- Tabelas `autoclave_slots` e `autoclave_slot_items` (migration 010)
- Sistema de máquinas com configuração JSONB
- Alocação de produção em slots

✅ **Algoritmo de Alocação:**
- `calculateLoad()`: Calcula carrinhos necessários baseado em dimensões
- `optimizeSlot()`: Algoritmo Tetris para otimização vertical
- `findBestSlot()`: JIT com splitting automático entre máquinas
- Grupos de altura (G1-G8) baseados em dimensões da caixa

✅ **Agendamento:**
- Sistema de schedules com agendamento reverso (JIT)
- Autoclave como pivô central
- Suporte a múltiplas alocações (splitting)

### **Limitações Atuais (O que precisa melhorar):**

❌ **Carrinhos NÃO são compartilhados:**
- Cada OP cria seus próprios carrinhos
- Carrinhos incompletos desperdiçam espaço
- Exemplo: OP-001 com 25 caps = 4 carrinhos cheios + 1 com apenas 1 peça (83% de desperdício)

❌ **Janelas de Produção Incompletas:**
- `due_date` existe, mas não há `factory_deadline` nem `earliest_start`
- Não há cálculo de prioridade dinâmica baseado em urgência
- Agendamento usa JIT simples, mas não respeita janelas ideais

❌ **Estrutura de Carrinhos Ausente:**
- Não existe entidade `autoclave_carts` independente
- Carrinhos são implícitos dentro dos slots
- Não há tracking de ocupação parcial

---

## 📘 PRD - SISTEMA DE CARRINHOS COMPARTILHADOS E JANELAS DE PRODUÇÃO

**Versão:** 2.0  
**Data:** 28/01/2026  
**Status:** Planejado  
**Autor:** Sistema Track-Prod

---

### 📋 1. SUMÁRIO EXECUTIVO

Este PRD descreve a evolução do sistema de agendamento de autoclaves para incluir:

1. **Carrinhos Compartilhados:** Múltiplas OPs podem preencher o mesmo carrinho quando compatíveis
2. **Janelas de Produção:** Sistema de datas críticas (earliestStart → factoryDeadline → dueDateOP)
3. **Priorização Inteligente:** Alocação baseada em urgência e compatibilidade

**Objetivos:**
- ✅ Aumentar ocupação das autoclaves em 15-20%
- ✅ Reduzir carrinhos com ocupação < 50%
- ✅ Garantir 100% das OPs críticas dentro da janela ideal
- ✅ Automatizar decisões de alocação

---

### 🎯 2. PROBLEMA E SOLUÇÃO

#### **2.1. Problema Atual**

```
CENÁRIO REAL:
OP-001: 25 capacitores G6 (6 caps/carrinho)
  └─ Resultado: [6][6][6][6][1] = 5 carrinhos
  └─ Carrinho #5: 1/6 = 83% de DESPERDÍCIO ❌

OP-002: 22 capacitores G6
  └─ Resultado: [6][6][6][4] = 4 carrinhos
  └─ Carrinho #4: 4/6 = 33% de desperdício ❌

Total: 9 carrinhos (2 incompletos)
```

#### **2.2. Solução Proposta**

```
COM COMPARTILHAMENTO:
OP-001 (25 caps G6): [6][6][6][6][1*] = 5 carrinhos
OP-002 (22 caps G6): 
  - Completar [1*] → [6] (usa 5 caps) ✅
  - Criar novos: [6][6][6][5*]
  
Total: 8 carrinhos (1 incompleto) ✅
Economia: 1 carrinho (11% de redução)
```

---

### ⚙️ 3. ESPECIFICAÇÃO TÉCNICA

#### **3.1. Nova Entidade: Carrinhos de Autoclave**

**Conceito:** Carrinhos passam a ter ciclo de vida independente das OPs.

**Estados do Carrinho:**
- ✅ **COMPLETO:** Ocupação = 100%. Pronto para autoclave. Não aceita novos itens.
- 🟡 **INCOMPLETO:** Ocupação < 100%. Disponível para compartilhamento (se grupo compatível).
- 🔒 **BLOQUEADO:** Tem espaço físico, mas não aceita novos itens (incompatibilidade de grupo ou regra de negócio).

**Tabela: `autoclave_carts`**

```sql
CREATE TABLE autoclave_carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id UUID NOT NULL REFERENCES autoclave_slots(id) ON DELETE CASCADE,
  height_group TEXT NOT NULL CHECK (height_group IN ('G1','G2','G3','G4','G5','G6','G7','G8')),
  max_capacity INTEGER NOT NULL DEFAULT 6,
  current_occupancy INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'incomplete' CHECK (status IN ('complete', 'incomplete', 'blocked')),
  is_shared BOOLEAN DEFAULT FALSE,
  rail_position INTEGER,  -- Posição no trilho (índice 0-7)
  cart_position INTEGER,  -- Posição horizontal no carrinho (0-2: 3 carrinhos por trilho)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT check_occupancy CHECK (current_occupancy <= max_capacity)
);
```

**Tabela: `autoclave_cart_items`**

```sql
CREATE TABLE autoclave_cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES autoclave_carts(id) ON DELETE CASCADE,
  production_order_id UUID NOT NULL REFERENCES production_orders(id),
  quantity INTEGER NOT NULL,
  position_start INTEGER NOT NULL,  -- Posição inicial no carrinho (1-6)
  position_end INTEGER NOT NULL,    -- Posição final no carrinho (1-6)
  height_group TEXT NOT NULL,
  allocated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT check_positions CHECK (position_end >= position_start)
);
```

#### **3.2. Regra de Compatibilidade de Grupos**

**Matriz de Compatibilidade:**

```
Capacitor Gx pode entrar em Carrinho Gy se e somente se: Gy >= Gx

Exemplos:
✅ Capacitor G6 pode entrar em carrinho G6, G7 ou G8
✅ Capacitor G1 pode entrar em qualquer carrinho (G1-G8)
❌ Capacitor G6 NÃO pode entrar em carrinho G5 (não cabe!)
❌ Capacitor G8 SÓ pode entrar em carrinho G8
```

**Implementação:**

```typescript
function canFitInCart(capacitorGroup: string, cartGroup: string): boolean {
  const groupOrder = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'];
  const capIndex = groupOrder.indexOf(capacitorGroup);
  const cartIndex = groupOrder.indexOf(cartGroup);
  
  // Carrinho deve ser maior ou igual ao capacitor
  return cartIndex >= capIndex;
}
```

#### **3.3. Sistema de Janelas de Produção**

**Novas Colunas em `production_orders`:**

```sql
ALTER TABLE production_orders
ADD COLUMN due_date_op TIMESTAMPTZ,          -- Data cliente (acordada)
ADD COLUMN factory_deadline TIMESTAMPTZ,     -- due_date_op - 5 dias
ADD COLUMN earliest_start TIMESTAMPTZ,       -- factory_deadline - 15 dias
ADD COLUMN production_window_days INTEGER DEFAULT 15,
ADD COLUMN scheduling_priority NUMERIC(10,2) DEFAULT 0;
```

**Cálculo Automático:**

```typescript
interface ProductionWindow {
  dueDateOP: Date;           // Data acordada com cliente
  factoryDeadline: Date;     // dueDateOP - 5 dias (limite fábrica)
  earliestStart: Date;       // factoryDeadline - 15 dias (início permitido)
  productionWindowDays: 15;  // Janela ideal (15 dias)
}

function calculateProductionWindow(dueDateOP: Date): ProductionWindow {
  const factoryDeadline = new Date(dueDateOP);
  factoryDeadline.setDate(factoryDeadline.getDate() - 5);
  
  const earliestStart = new Date(factoryDeadline);
  earliestStart.setDate(earliestStart.getDate() - 15);
  
  return { dueDateOP, factoryDeadline, earliestStart, productionWindowDays: 15 };
}
```

**Exemplo Visual:**

```
OP criada com Due Date: 25/02/2026

Cálculos:
┌──────────────────────────────────────────────────────┐
│ dueDateOP (entrega):      25/02/2026                 │
│ ↓ -5 dias                                            │
│ factoryDeadline (limite): 20/02/2026 🔴 CRÍTICO     │
│ ↓ -15 dias                                           │
│ earliestStart (início):   05/02/2026 🟢 IDEAL       │
└──────────────────────────────────────────────────────┘

Janela de Produção Ideal: 05/02 → 20/02 (15 dias)
```

**Priorização Dinâmica:**

```typescript
function calculateSchedulingPriority(order: ProductionOrder): number {
  const now = Date.now();
  const deadline = order.factoryDeadline.getTime();
  const daysToDeadline = (deadline - now) / (24 * 60 * 60 * 1000);
  
  // Base: quanto menor o prazo, maior a prioridade
  let priority = 1000 - daysToDeadline;
  
  // Boost para OPs críticas
  if (daysToDeadline < 5) priority += 500;   // Menos de 5 dias
  if (daysToDeadline < 2) priority += 1000;  // URGENTE: menos de 2 dias
  if (daysToDeadline < 0) priority += 2000;  // ATRASADO!
  
  return Math.max(0, priority);
}
```

---

### 🏗️ 4. ALGORITMO DE ALOCAÇÃO

#### **4.1. Fluxo Principal (com Compartilhamento)**

```typescript
async function allocateCapacitorsWithSharing(
  order: ProductionOrder,
  load: LoadRequirement
): Promise<AllocationResult> {
  
  let remainingCapacitors = load.totalCapacitors;
  const allocations: CartAllocation[] = [];
  
  // PASSO 1: Buscar carrinhos INCOMPLETOS compatíveis
  const incompleteCarts = await findIncompleteCarts({
    heightGroup: load.heightGroup,
    minGroup: load.heightGroup,  // Carrinho >= capacitor
    withinDateWindow: {
      start: order.earliestStart,
      end: order.factoryDeadline
    },
    excludeBlocked: true
  });
  
  // Ordenar por ocupação DESCENDENTE (preencher mais cheios primeiro)
  incompleteCarts.sort((a, b) => b.currentOccupancy - a.currentOccupancy);
  
  // PASSO 2: Tentar preencher carrinhos existentes
  for (const cart of incompleteCarts) {
    const availableSpace = cart.maxCapacity - cart.currentOccupancy;
    const toAllocate = Math.min(availableSpace, remainingCapacitors);
    
    if (toAllocate > 0) {
      await addCapacitorsToCart(cart.id, order.id, toAllocate);
      remainingCapacitors -= toAllocate;
      
      allocations.push({
        cartId: cart.id,
        quantity: toAllocate,
        isNew: false,
        isShared: true  // ✅ Carrinho compartilhado!
      });
      
      // Atualizar status do carrinho
      const newOccupancy = cart.currentOccupancy + toAllocate;
      if (newOccupancy === cart.maxCapacity) {
        await updateCartStatus(cart.id, 'complete');
      }
    }
    
    if (remainingCapacitors === 0) break;
  }
  
  // PASSO 3: Criar novos carrinhos para o saldo restante
  if (remainingCapacitors > 0) {
    const newCarts = createNewCarts(
      remainingCapacitors,
      load.heightGroup,
      load.piecesPerCart
    );
    
    for (const cart of newCarts) {
      // Buscar slot de autoclave (JIT com janela)
      const slot = await findBestSlotWithWindow(
        cart,
        order.earliestStart,
        order.factoryDeadline,
        order.schedulingPriority
      );
      
      await allocateCartToSlot(cart, slot);
      
      allocations.push({
        cartId: cart.id,
        quantity: cart.currentOccupancy,
        isNew: true,
        isShared: false
      });
    }
  }
  
  return {
    allocations,
    totalAllocated: load.totalCapacitors,
    cartsUsed: allocations.length,
    sharedCarts: allocations.filter(a => a.isShared).length
  };
}
```

#### **4.2. Busca de Slots com Janela de Produção**

```typescript
async function findBestSlotWithWindow(
  cart: AutoclaveCart,
  earliestStart: Date,
  factoryDeadline: Date,
  priority: number
): Promise<AutoclaveSlot> {
  
  const machines = await getCompatibleMachines(cart.heightGroup);
  
  // PRIORIDADE 1: Slots DENTRO da janela ideal ✅
  const idealSlots = await findSlotsInWindow(
    machines,
    earliestStart,
    factoryDeadline
  );
  
  if (idealSlots.length > 0) {
    // Ordenar por JIT (mais próximo do deadline)
    idealSlots.sort((a, b) => 
      Math.abs(b.endTime - factoryDeadline.getTime()) - 
      Math.abs(a.endTime - factoryDeadline.getTime())
    );
    return idealSlots[0];
  }
  
  // PRIORIDADE 2: Slots ANTES da janela (antecipação) ⚠️
  const earlySlots = await findSlotsBeforeWindow(
    machines,
    earliestStart
  );
  
  if (earlySlots.length > 0) {
    console.warn(`⚠️ Slot alocado antes da janela (capacitor pronto cedo)`);
    return earlySlots[0];
  }
  
  // PRIORIDADE 3: Slots DEPOIS da janela (risco de atraso) ❌
  const lateSlots = await findSlotsAfterWindow(
    machines,
    factoryDeadline
  );
  
  if (lateSlots.length > 0) {
    console.error(`❌ ALERTA: Slot alocado após deadline! Risco de atraso.`);
    await createDelayAlert(cart, lateSlots[0], priority);
    return lateSlots[0];
  }
  
  throw new Error('Nenhum slot disponível em nenhuma autoclave!');
}
```

---

### 📊 5. PLANO DE IMPLEMENTAÇÃO (CHECKPOINTS)

#### **✅ CHECKPOINT 1: Estrutura de Dados (3 dias)**

**Objetivo:** Criar infraestrutura de banco de dados

- [ ] Criar migration `011_shared_carts_system.sql`
  - [ ] Criar tabela `autoclave_carts`
  - [ ] Criar tabela `autoclave_cart_items`
  - [ ] Alterar tabela `production_orders` (adicionar campos de janela)
  - [ ] Criar índices para performance
  - [ ] Criar triggers para atualização automática de status

**Arquivos:**
- `server/migrations/011_shared_carts_system.sql`

**Validação:**
- [ ] Executar migration sem erros
- [ ] Verificar constraints funcionando
- [ ] Testar triggers de atualização

---

#### **✅ CHECKPOINT 2: Cálculo de Janelas de Produção (2 dias)**

**Objetivo:** Implementar lógica de datas críticas

- [ ] Atualizar `ProductionOrderService.createOrder()`:
  - [ ] Calcular automaticamente `factoryDeadline` e `earliestStart`
  - [ ] Calcular `schedulingPriority` inicial
  
- [ ] Criar `ProductionOrderService.updatePriority()`:
  - [ ] Recalcular prioridade dinamicamente (chamado periodicamente)
  
- [ ] Atualizar tipos em `types/index.ts`:
  - [ ] Adicionar campos de janela em `ProductionOrder`

**Arquivos:**
- `server/src/services/productionOrderService.ts`
- `server/src/types/index.ts`

**Validação:**
- [ ] Criar OP e verificar cálculo de datas
- [ ] Verificar prioridade aumenta conforme deadline se aproxima

---

#### **✅ CHECKPOINT 3: Entidade de Carrinhos (4 dias)**

**Objetivo:** Implementar gestão de carrinhos compartilhados

- [ ] Criar `AutoclaveCartService`:
  - [ ] `findIncompleteCarts(filters)`: Busca carrinhos disponíveis
  - [ ] `canFitInCart(capGroup, cartGroup)`: Valida compatibilidade
  - [ ] `addCapacitorsToCart(cartId, orderId, quantity)`: Adiciona itens
  - [ ] `updateCartStatus(cartId, status)`: Atualiza estado
  - [ ] `createNewCart(slotId, group, capacity)`: Cria novo carrinho
  
- [ ] Criar tipos em `types/index.ts`:
  - [ ] `AutoclaveCart`
  - [ ] `AutoclaveCartItem`
  - [ ] `CartAllocation`

**Arquivos:**
- `server/src/services/autoclaveCartService.ts` (NOVO)
- `server/src/types/index.ts`

**Validação:**
- [ ] Teste: Carrinho G6 aceita capacitor G6 ✅
- [ ] Teste: Carrinho G6 aceita capacitor G5 ✅
- [ ] Teste: Carrinho G5 rejeita capacitor G6 ❌
- [ ] Teste: Status muda para 'complete' ao encher 100%

---

#### **✅ CHECKPOINT 4: Integração com AutoclaveService (5 dias)**

**Objetivo:** Refatorar alocação para usar carrinhos compartilhados

- [ ] Refatorar `autoclaveService.ts`:
  - [ ] Substituir lógica antiga por `allocateCapacitorsWithSharing()`
  - [ ] Atualizar `findBestSlot()` para usar `findBestSlotWithWindow()`
  - [ ] Adicionar suporte a priorização baseada em janela
  
- [ ] Manter backward compatibility:
  - [ ] Migrar dados antigos (`autoclave_slot_items` → `autoclave_cart_items`)
  - [ ] Suportar consultas antigas durante transição

**Arquivos:**
- `server/src/services/autoclaveService.ts`
- `server/src/services/advancedSchedulingService.ts`

**Validação:**
- [ ] Teste integração: Criar 2 OPs com carrinhos incompletos
- [ ] Verificar compartilhamento automático
- [ ] Verificar splitting ainda funciona

---

#### **✅ CHECKPOINT 5: Interface e Visualização (4 dias)**

**Objetivo:** Exibir carrinhos compartilhados e janelas no frontend

- [ ] Atualizar `AutoclaveConfiguration.tsx`:
  - [ ] Exibir ocupação real dos carrinhos (não apenas slots)
  - [ ] Indicar visualmente carrinhos compartilhados
  - [ ] Mostrar % de ocupação por carrinho
  
- [ ] Atualizar `ProductionPlanning.tsx`:
  - [ ] Exibir janela de produção (earliestStart → factoryDeadline)
  - [ ] Alertas visuais para OPs fora da janela
  - [ ] Indicador de prioridade (cor baseada em urgência)
  
- [ ] Criar componente `CartOccupationGrid.tsx`:
  - [ ] Grid visual de carrinhos
  - [ ] Cores diferentes para carrinhos completos/incompletos/compartilhados

**Arquivos:**
- `src/pages/AutoclaveConfiguration.tsx`
- `src/pages/ProductionPlanning.tsx`
- `src/components/CartOccupationGrid.tsx` (NOVO)

**Validação:**
- [ ] Visualizar carrinhos compartilhados no grid
- [ ] Alertas aparecem para OPs atrasadas
- [ ] UI responsiva e clara

---

#### **✅ CHECKPOINT 6: Testes e Validação (2 dias)**

**Objetivo:** Garantir funcionamento em cenários reais

- [ ] **Teste de Unidade:**
  - [ ] Compatibilidade de grupos (20 casos)
  - [ ] Cálculo de janelas de produção
  - [ ] Priorização dinâmica
  
- [ ] **Teste de Integração:**
  - [ ] Cenário 1: 3 OPs compartilhando carrinhos
  - [ ] Cenário 2: OP urgente (2 dias para deadline)
  - [ ] Cenário 3: Splitting + compartilhamento
  
- [ ] **Teste de Carga:**
  - [ ] 50 OPs simultâneas
  - [ ] Performance de queries < 200ms

**Arquivos:**
- `server/tests/autoclaveCartService.test.ts` (NOVO)
- `server/tests/productionWindow.test.ts` (NOVO)

**Validação:**
- [ ] 100% dos testes passando
- [ ] Sem regressões em funcionalidades antigas

---

### 📈 6. MÉTRICAS DE SUCESSO

**KPIs Principais:**

| Métrica | Baseline Atual | Meta | Medição |
|---------|---------------|------|---------|
| Taxa de Ocupação de Carrinhos | ~65% | ≥ 85% | `AVG(current_occupancy / max_capacity)` |
| Carrinhos Compartilhados | 0% | ≥ 20% | `COUNT(is_shared = true) / COUNT(*)` |
| OPs dentro da Janela | N/A | 100% | `(allocated_date BETWEEN earliest_start AND factory_deadline)` |
| Redução de Carrinhos | Baseline | -15% | `COUNT(carts) comparado com sistema antigo` |

**Dashboards:**
- [ ] Gráfico de ocupação média por dia
- [ ] Percentual de compartilhamento semanal
- [ ] Alertas de OPs fora da janela

---

### 🔧 7. DIAGRAMA DE ARQUITETURA

```
┌─────────────────────────────────────────────────────────────┐
│                     PRODUCTION ORDER                         │
│  - due_date_op                                              │
│  - factory_deadline (due_date_op - 5 dias)                 │
│  - earliest_start (factory_deadline - 15 dias)             │
│  - scheduling_priority (calculado dinamicamente)            │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ↓
┌─────────────────────────────────────────────────────────────┐
│            AUTOCLAVE SCHEDULING SERVICE                      │
│  1. Calcular janela de produção                            │
│  2. Buscar carrinhos incompletos compatíveis               │
│  3. Alocar em carrinhos existentes (COMPARTILHAMENTO)      │
│  4. Criar novos carrinhos se necessário                    │
│  5. Buscar slots dentro da janela (PRIORIZADO)             │
└──────────────────────┬──────────────────────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        ↓                             ↓
┌──────────────────┐         ┌──────────────────┐
│ AUTOCLAVE_CARTS  │         │ AUTOCLAVE_SLOTS  │
│ - status         │◄────────┤ - start_time     │
│ - occupancy      │         │ - end_time       │
│ - is_shared      │         │ - cycle_type     │
└────────┬─────────┘         └──────────────────┘
         │
         ↓
┌──────────────────────┐
│ AUTOCLAVE_CART_ITEMS │
│ - cart_id            │
│ - production_order_id│
│ - quantity           │
│ - position           │
└──────────────────────┘
```

---

### ⚠️ 8. RISCOS E MITIGAÇÕES

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| Migração de dados antiga | Alta | Médio | Criar script de migração automática + rollback |
| Performance de queries | Média | Alto | Índices otimizados + cache de carrinhos incompletos |
| Lógica de compatibilidade complexa | Baixa | Alto | Testes extensivos + validação de regras |
| Usuários não entendem compartilhamento | Média | Baixo | Treinamento + tooltips explicativos na UI |

---

### 📚 9. REFERÊNCIAS E CONTEXTO

**Arquivos-Chave do Sistema Atual:**
- `server/migrations/010_autoclave_scheduling.sql` - Schema atual
- `server/src/services/autoclaveService.ts` - Lógica de alocação
- `server/src/services/advancedSchedulingService.ts` - Agendamento com pivô
- `src/pages/AutoclaveConfiguration.tsx` - Interface de configuração

**Conceitos Importantes:**
- **JIT (Just-in-Time):** Agendar o mais tarde possível antes do deadline
- **Splitting:** Dividir carga entre múltiplas máquinas quando não cabe em uma
- **Tetris Allocation:** Algoritmo de otimização vertical de carrinhos
- **Production Window:** Janela ideal entre earliest_start e factory_deadline

---

## ✅ RESUMO PARA IMPLEMENTAÇÃO

**Este PRD está pronto para ser implementado seguindo rigorosamente os checkpoints na ordem especificada.**

**Principais Mudanças:**
1. Nova tabela `autoclave_carts` (carrinhos independentes)
2. Nova tabela `autoclave_cart_items` (relação N:N entre carrinhos e OPs)
3. Campos de janela em `production_orders`
4. Novo serviço `AutoclaveCartService`
5. Refatoração de `autoclaveService.ts` para usar compartilhamento
6. UI atualizada para visualizar carrinhos e janelas

**Benefícios Esperados:**
- ✅ 15-20% de aumento na ocupação
- ✅ Redução de carrinhos incompletos
- ✅ 100% de pontualidade nas entregas críticas
- ✅ Automação completa de decisões

---

**Você gostaria que eu:**
1. Detalhe mais alguma seção específica?
2. Crie diagramas de fluxo adicionais?
3. Especifique casos de teste mais detalhados?
4. Ou está satisfeito com o PRD e quer que eu toggle para **Act Mode** para começar a implementação?

Por favor, me avise se há algum ajuste necessário antes de prosseguirmos!

============================================================================================================================================================================================================================================================================================================

Perfeito! Entendi a correção. A mudança é fundamental:

## 📌 CORREÇÃO DA LÓGICA DE PRAZOS

**❌ ANTES (erro no PRD anterior):**
- Janela era para INÍCIO da produção

**✅ AGORA (correto):**
- Janela é para TÉRMINO/CONCLUSÃO do capacitor
- `deadlineEarliest` = dueDateOP - 20 dias (não pode terminar ANTES disso)
- `deadlineLatest` = dueDateOP - 5 dias (não pode terminar DEPOIS disso)
- **Janela de Deadline: 15 dias** (período ideal para o capacitor ficar pronto)

**Exemplo:**
```
dueDateOP (entrega cliente): 25/02/2026

Cálculos:
┌────────────────────────────────────────────────────────┐
│ dueDateOP (entrega):        25/02/2026                 │
│ ↓ -5 dias                                              │
│ deadlineLatest (limite):    20/02/2026 🔴 Mais tarde  │
│ ↓ -15 dias (período de 15 dias)                       │
│ deadlineEarliest (início):  05/02/2026 🟢 Mais cedo  │
└────────────────────────────────────────────────────────┘

Janela de Deadline: 05/02 → 20/02 (15 dias)
✅ Capacitor DEVE estar pronto entre essas datas
⚠️ Se ficar pronto ANTES de 05/02: Muito adiantado (estoque)
❌ Se ficar pronto DEPOIS de 20/02: Risco de atraso na entrega
```

Vou agora criar o **PRD COMPLETO E CORRIGIDO** como um arquivo markdown detalhado para implementação. Por favor, **toggle para Act Mode** para que eu possa criar o documento.

Aguardando sua confirmação para prosseguir! 🚀