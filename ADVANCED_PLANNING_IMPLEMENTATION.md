# PRD - Sistema de Planejamento Avançado de Autoclaves (APS-Autoclave)

Este documento define os requisitos técnicos e o plano de implementação para o novo módulo de agendamento de produção focado no gargalo das Autoclaves.

## 1. Contexto e Problema
A Autoclave é o recurso restritivo da fábrica. Sua capacidade depende diretamente da geometria das peças (altura e profundidade) e da otimização do espaço (trilhos). O sistema atual não considera essas variáveis, gerando gargalos ou ociosidade.
Precisamos de um sistema que planeje "de dentro para fora" (Center-Out), começando pela Autoclave e distribuindo as tarefas para trás (preparação) e para frente (acabamento).

## 2. Glossário e Definições

### 2.1. Entidades Físicas
- **Autoclaves (AC):** Equipamentos de cura. Possuem trilhos em alturas fixas.
- **Carrinho:** Unidade de transporte. Dimensões: Comprimento 1020mm. Possui 2 fileiras.
- **Trilho:** Suporte lateral na autoclave onde os carrinhos são inseridos. Capacidade: 3 carrinhos por trilho.
- **Slot de Autoclave:** Um ciclo agendado em uma máquina específica, com hora de início, fim e tipo de ciclo definidos.

### 2.2. Grupos de Altura (Peças)
| Grupo | Altura Máxima (mm) |
|-------|-------------------|
| G1    | 375               |
| G2    | 450               |
| G3    | 665               |
| G4    | 875               |
| G5    | 1085              |
| G6    | 1340              |
| G7    | 1555              |
| G8    | 2500              |

### 2.3. Configuração das Máquinas (Trilhos - Altura do Chão)
*Nota: As alturas indicam a posição do suporte. O espaço disponível em um nível é `Altura(Nível+1) - Altura(Nível)`.*

- **AC1:** [0, 685, 885, 1110, 1360, 1575, 2150]
- **AC2:** [0, 685, 895, 1370, 1580, 1790, 2050, 2750]
- **AC3:** [0, 685, 895, 1370, 1580, 1790, 2040, 2710, 3515]

## 3. Regras de Negócio

### 3.1. Cálculo de Carga (Carts Calculation)
Para cada OP, calcular quantos carrinhos são necessários:
1.  **Peças por Carrinho:** `Floor(1020 / boxDepth) * 2` (2 fileiras).
2.  **Total de Carrinhos:** `Ceil(QtdTotalPeças / PeçasPorCarrinho)`.
3.  **Grupo de Altura:** Determinado pelo `boxHeight` comparado à tabela G1-G8.

### 3.2. Estratégia de Ocupação Máxima ("Tetris" e Best Fit)
O objetivo é maximizar o volume útil das autoclaves, evitando desperdício de espaço vertical e combinando cargas de diferentes projetos (Lotes Mistos).

1.  **Lotes Mistos (Batching):** O sistema prioriza preencher slots já abertos (com mesmo ciclo e data compatível) antes de criar novos.
2.  **Menor Desperdício (Best Fit):** Ao escolher uma máquina/trilho, o algoritmo calcula o espaço livre acima do carrinho (`AlturaTrilhoSuperior - (AlturaTrilhoBase + AlturaCarrinho)`). A alocação que gerar o **menor desperdício positivo** é escolhida. Isso preserva espaços grandes para peças grandes.
3.  **Tetris Dinâmico (Re-otimização):**
    - A cada nova carga adicionada a um slot, o sistema **recalcula** toda a disposição das cargas virtuais.
    - Ordena todas as cargas (existentes + nova) por altura (Decrescente).
    - Tenta re-encaixar tudo nos trilhos. Se couber, o novo arranjo é salvo.
    - Isso garante que a ordem de chegada das OPs não prejudique a ocupação final.
4.  **Colisão Vertical:**
    - Ao colocar um carrinho no **Nível i** com altura **H_cart**: `Top = H_rail_i + H_cart`.
    - Qualquer trilho **j** acima onde **H_rail_j < Top** é marcado como **INDISPONÍVEL**.

### 3.3. Agendamento Just-in-Time (Reverse Scheduling)
1.  **Data Alvo:** `Data Entrega - Tempo Pós-Autoclave - Buffer Dias`.
2.  **Busca de Slot:**
    - Procurar slot existente com mesmo `Ciclo` (Secagem/Impregnação) próximo à Data Alvo.
    - Verificar se cabe a carga (usando Lógica de Colisão).
    - Se couber: Adicionar OP ao slot (Sistema de Cotas).
    - Se não couber: Criar novo slot na melhor máquina disponível (Best Fit).

### 3.4. Sistema de Cotas (Quota System)
- Uma OP pode ser dividida entre múltiplos slots.
- Ex: OP de 50 peças -> 30 no Slot A (AC1), 20 no Slot B (AC2).
- Controle: `AutoclaveSlotItem` armazena `plannedQuantity`.
- Execução: Operador escaneia peças aleatórias da OP. O sistema preenche a cota do primeiro slot disponível até lotar, depois direciona para o próximo.

### 3.5. Fluxo de Processo Dinâmico
- Se `Ciclo == 'impregnacao'`: O roteiro de produção **pula** a estação "Máquina de Impregnação" (vai da Autoclave direto para Estufa).
- Se `Ciclo == 'secagem'`: Segue fluxo normal (Autoclave -> Máq. Impregnação -> Estufa).

### 3.6. Gatilhos de Execução
O processo de agendamento deve ser disparado **automaticamente** e imediatamente após a criação da Ordem de Produção (OP):
1.  **Evento:** `productionOrderService.createOrder` é concluído com sucesso.
2.  **Ação:** O sistema chama (sincrona ou assincronamente) o `AutoclaveService` para alocar a carga.
3.  **Resultado:** A OP já nasce com status "Planejado" e com suas cotas de autoclave definidas. Não há "fila de espera" para planejamento; a OP entra direto no cronograma reverso.

## 4. Especificação Técnica (Banco de Dados)

### 4.1. Alterações em Tabelas Existentes
- **`projects`**:
    - `autoclave_cycle_type`: string ('secagem' | 'impregnacao' | null)
- **`machines`**:
    - `configuration`: jsonb
      ```json
      {
        "railPositions": [0, 685, ...],
        "standardTimeDrying": 240,
        "standardTimeImpregnation": 360
      }
      ```

### 4.2. Novas Tabelas
- **`autoclave_slots`**
    - `id`: uuid (PK)
    - `machine_id`: uuid (FK machines)
    - `start_time`: timestamptz
    - `end_time`: timestamptz
    - `cycle_type`: string
    - `status`: string ('planned', 'locked', 'active', 'completed')
    - `created_at`, `updated_at`

- **`autoclave_slot_items`**
    - `id`: uuid (PK)
    - `slot_id`: uuid (FK autoclave_slots)
    - `production_order_id`: uuid (FK production_orders)
    - `planned_quantity`: integer (Cota)
    - `scanned_quantity`: integer (Realizado)
    - `rail_allocation`: jsonb (Snapshot do planejamento: { "railIndex": 0, "carts": 2 })

## 5. Plano de Implementação (Checkpoints)

### Phase 1: Fundação (Database & Models)
- [x] **CP 1.1:** Criar migrations para `machines`, `projects`, `autoclave_slots`, `autoclave_slot_items`.
- [x] **CP 1.2:** Atualizar tipos TypeScript (`types/index.ts`).
- [x] **CP 1.3:** Criar seed script para popular configurações das Autoclaves (AC1, AC2, AC3).

### Phase 2: Core Logic (Services)
- [x] **CP 2.1:** Implementar `AutoclaveService` e Lógica de Ocupação.
    - Função `calculateLoad(project)`: Retorna carrinhos e altura.
    - Função `optimizeSlot(slotItems)`: O "Tetris Dinâmico" (rearranjo de itens).
    - Função `checkCollision(machineConfig, currentLoad)`: Validação física.
- [x] **CP 2.2:** Implementar `SlotManager` (Best Fit & Batching).
    - Função `findBestSlot`: Busca JIT priorizando slots existentes (Lotes Mistos) e máquinas com menor desperdício (Best Fit).
    - Função `reserveQuota`: Cria registros em `autoclave_slot_items`.

### Phase 3: Integração de Agendamento
- [x] **CP 3.1:** Integrar Gatilhos e Fluxo.
    - ✅ `productionOrderService` dispara `advancedSchedulingService.scheduleProductionOrder` após criação da OP.
    - ✅ `advancedSchedulingService.scheduleWithAutoclaveAsPivot` usa slots de autoclave como pivô do agendamento reverso.
    - ✅ Agendamento PRÉ-AUTOCLAVE (reverso) e PÓS-AUTOCLAVE (forward) implementados.
- [x] **CP 3.2:** Implementar lógica "Split Flow" (Pular Máq. Impregnação).
    - ✅ Função `buildStationFlow` ajusta fluxo baseado em `has_fuse_link` e `autoclave_cycle_type`.
    - ✅ Se ciclo = 'impregnacao', o fluxo pula a Máquina de Impregnação.

### Phase 4: Interface e Execução (Completa)
- [x] **CP 4.1:** Atualizar Frontend `ProjectRegistration` (Adicionar seleção de Ciclo e visualização de carga estimada).
    - ✅ Campo `autoclaveCycleType` adicionado ao formulário.
    - ✅ Explicação visual do fluxo baseado no ciclo selecionado.
- [x] **CP 4.2:** Implementar Tela de Configuração de Autoclaves (CRUD completo de trilhos, tempos e buffer).
    - ✅ Página `AutoclaveConfiguration.tsx` criada.
    - ✅ Interface para configurar trilhos, tempos padrão e buffer.
    - ✅ Preview visual dos espaços disponíveis.
    - ✅ Rota `/autoclave-config` integrada no App.tsx.
    - ✅ Botão de acesso adicionado no ProductionPlanning.
- [x] **CP 4.3:** Implementar Interface do Operador (Scanner) com validação visual de slot/trilho.
    - ✅ Página `AutoclaveStation.tsx` completamente reformulada.
    - ✅ Scanner inteligente com validação de OP e cotas.
    - ✅ Visualização de slots agendados (planned/active).
    - ✅ Visualização de trilhos e ocupação em tempo real.
    - ✅ Feedback visual de progresso por OP.
    - ✅ API backend com rotas para scanner (`/api/autoclave-slots/:slotId/scan`).
    - ✅ Validação de cotas e mudança automática de status do slot.

## 6. Algoritmo de Tetris (Detalhe)
```typescript
function checkFit(rails: number[], items: Item[]): boolean {
  // 1. Ordenar itens por altura (Decrescente)
  // 2. Para cada item:
  //    a. Tentar colocar no trilho mais baixo possível (Best Fit).
  //    b. Verificar se:
  //       - O trilho já está cheio (max 3 carrinhos).
  //       - A altura do item não colide com trilhos ocupados acima.
  //    c. Se couber, marcar espaço ocupado.
  // 3. Se todos itens couberem, Retorna TRUE.
}
```
