# FASE 1: Preparação e Estrutura Base — Multi-Operador

**Contexto:** Este documento faz parte da documentação de features do MES Track-Prod. O sistema multi-operador se encaixa no módulo de Execução (Review R3). Visão geral da documentação em [README_DOCUMENTACAO.md](README_DOCUMENTACAO.md). Guia operacional em [MULTI_OPERADOR_GUIA_COMPLETO.md](MULTI_OPERADOR_GUIA_COMPLETO.md).

---

## Status: CONCLUÍDA

Esta fase estabeleceu toda a estrutura base necessária para o sistema multi-operador nos postos de solda.

---

## 📦 Arquivos Criados

### 1. **`src/types/multiOperator.ts`**
Definições de tipos TypeScript para o sistema multi-operador.

**Principais tipos:**
- `SlotState` - Estados possíveis de um slot (idle, scanning-operator, ready-for-item, welding, etc.)
- `OperatorSlotData` - Dados completos de um slot individual
- `GlobalStationMetrics` - Métricas globais da estação
- `ErrorType` e `ERROR_CONFIGS` - Configuração de erros e mensagens
- `SOUND_CONFIG` - Configuração de sons
- `TIMEOUT_CONFIG` - Configuração de timeouts

**Destaques:**
```typescript
export type SlotState = 
  | 'idle'                    // Aguardando badge do operador
  | 'scanning-operator'       // Badge escaneado, validando
  | 'ready-for-item'         // Operador validado, aguarda núcleo
  | 'scanning-item'          // Núcleo escaneado, validando
  | 'welding'                // Em processo de solda
  | 'finalizing'             // Finalizando registro
  | 'error';                 // Erro

export interface OperatorSlotData {
  id: string;
  state: SlotState;
  operator: Operator | null;
  sessionId: string | null;
  currentItem: string | null;
  startTime: Date | null;
  accumulatedTime: number;
  error: string | null;
  lastScanTime: Date | null;
  lastActivity: Date | null;
}
```

---

### 2. **`src/utils/scanDetection.ts`**
Utilitários para detecção e validação de códigos escaneados.

**Principais funções:**
- `detectScanType(code)` - Identifica se é badge de operador ou código de item
- `isValidBadge(code)` - Valida formato de badge
- `isValidItem(code)` - Valida formato de item
- `normalizeItemCode(code)` - Normaliza código para formato padrão
- `shouldProcessScan(code, debounce)` - Previne scans duplicados rápidos

**Formatos suportados:**
```typescript
// Badge de operador: OP-001, OP-002, etc.
// Formato: /^OP-\d{3,}$/i

// Núcleo formato 1: 55879-01-NUC-0042
// Formato: /^\d+-\d+-NUC-\d+$/i

// Núcleo formato 2: 55879-01/005 (convertido automaticamente)
// Formato: /^\d+-\d+\/\d+$/
```

**Debounce de segurança:**
- 300ms entre scans do mesmo código
- Previne leituras duplicadas acidentais

---

### 3. **`src/hooks/useMultiOperatorSlots.ts`**
Hook principal que gerencia toda a lógica do sistema multi-operador.

**Parâmetros:**
```typescript
interface UseMultiOperatorSlotsOptions {
  stationId: string;      // ID da estação
  slotCount?: number;     // Número de slots (padrão: 2)
  enableSound?: boolean;  // Habilitar sons (padrão: true)
}
```

**Retorno:**
```typescript
interface UseMultiOperatorSlotsReturn {
  slots: OperatorSlotData[];
  globalMetrics: GlobalStationMetrics;
  activeSlotId: string | null;
  handleScan: (code: string) => Promise<void>;
  resetSlot: (slotId: string) => void;
  pauseSlot: (slotId: string) => void;
  resumeSlot: (slotId: string) => void;
  isProcessing: boolean;
}
```

**Funcionalidades implementadas:**
- ✅ Gerenciamento de N slots simultâneos
- ✅ Detecção automática de tipo de scan
- ✅ Validação de operadores no backend
- ✅ Validação de itens na fila
- ✅ Início de sessão lazy (apenas quando escanear núcleo)
- ✅ Registro de produção automático
- ✅ Timeout de inatividade (30 min)
- ✅ Métricas globais em tempo real
- ✅ Sistema de sons (sucesso/erro/aviso)
- ✅ Tratamento robusto de erros

---

## 🔄 Fluxo de Operação

### **Ciclo Completo:**

```
1. [Slot Idle] ─────────────────────────────────────┐
   "ESCANEIE SEU BADGE"                             │
                                                     │
2. Operador escaneia badge (OP-001)                 │
   ↓                                                 │
   Valida no backend                                │
   ↓                                                 │
   [Slot Ready] ────────────────────────────────┐   │
   "ESCANEIE O NÚCLEO"                          │   │
                                                │   │
3. Operador escaneia núcleo (55879-01-NUC-0042)│   │
   ↓                                            │   │
   Valida item na fila                          │   │
   ↓                                            │   │
   Inicia sessão com projectId                  │   │
   ↓                                            │   │
   [Slot Welding] ──────────────────────────┐   │   │
   "SOLDANDO" + Timer ativo                 │   │   │
                                            │   │   │
4. Operador realiza solda (trabalho manual)  │   │   │
                                            │   │   │
5. Operador escaneia núcleo novamente       │   │   │
   (mesmo código)                           │   │   │
   ↓                                        │   │   │
   Registra produção                        │   │   │
   ↓                                        │   │   │
   Finaliza sessão                          │   │   │
   ↓                                        │   │   │
   [Volta para Slot Idle] ──────────────────┴───┴───┘
   "ESCANEIE SEU BADGE" (próximo operador)
```

---

## 🎨 Estados dos Slots

| Estado | Descrição | Próxima Ação Esperada |
|--------|-----------|------------------------|
| `idle` | Aguardando operador | Escanear badge |
| `scanning-operator` | Validando badge | Aguardar validação |
| `ready-for-item` | Operador pronto | Escanear núcleo |
| `scanning-item` | Validando núcleo | Aguardar validação |
| `welding` | Solda em andamento | Escanear núcleo para finalizar |
| `finalizing` | Registrando produção | Aguardar conclusão |
| `error` | Erro (auto-reset ou manual) | Aguardar dismiss |

---

## 🔊 Sistema de Sons

| Evento | Som | Descrição |
|--------|-----|-----------|
| Badge válido | `operatorScanSuccess` | Operador validado com sucesso |
| Núcleo válido | `itemScanSuccess` | Item validado, processo iniciado |
| Solda finalizada | `finishSuccess` | Produção registrada com sucesso |
| Erro | `error` | Erro de validação ou operação |
| Aviso | `warning` | Aviso (ex: timeout) |

**Arquivos de som esperados em `/public/sounds/`:**
- `beep-success.mp3`
- `beep-double.mp3`
- `complete.mp3`
- `error-beep.mp3`
- `warning.mp3`

---

## ⚠️ Validações Implementadas

### **Validação de Badge:**
1. ✅ Formato correto (`OP-XXX`)
2. ✅ Operador existe no sistema
3. ✅ Operador ativo para a estação
4. ✅ Não está já ativo em outro slot

### **Validação de Item:**
1. ✅ Formato correto (normalizado automaticamente)
2. ✅ Item existe no banco de dados
3. ✅ Item pertence ao projeto correto
4. ✅ Item está na fila da estação
5. ✅ Item não foi processado ainda

### **Validação de Operação:**
1. ✅ Sessão ativa antes de finalizar
2. ✅ Código correto ao finalizar (mesmo da início)
3. ✅ Debounce para evitar scans duplicados
4. ✅ Timeout de inatividade (30 min)

---

## 📊 Métricas Globais

O hook atualiza automaticamente a cada 30 segundos:

```typescript
interface GlobalStationMetrics {
  totalProducedToday: number;     // Total produzido hoje
  currentRate: number;            // Ritmo atual (unid/hora)
  queueSize: number;              // Tamanho da fila
  activeOperators: number;        // Operadores ativos agora
  averageTimePerItem: number;     // Tempo médio (segundos)
}
```

**Cálculos:**
- **Total do dia:** Soma de todos os FINISH desde 00:00
- **Ritmo atual:** Produção das últimas 2 horas ÷ 2
- **Fila:** Quantidade de itens aguardando
- **Operadores ativos:** Slots em estado `ready-for-item` ou `welding`
- **Tempo médio:** Média dos duration_seconds das últimas 2h

---

## ⏱️ Timeouts e Configurações

```typescript
export const TIMEOUT_CONFIG = {
  inactivityWarning: 25 * 60 * 1000,  // 25 min - aviso
  inactivityReset: 30 * 60 * 1000,    // 30 min - reset auto
  scanDebounce: 300,                   // 300ms - debounce
  errorAutoDismiss: 3000               // 3s - dismiss auto
};
```

**Comportamento:**
- Após 30 minutos sem atividade, o slot é resetado automaticamente
- Mostra erro "Slot resetado por inatividade" por 5s
- Libera o slot para próximo operador

---

## 🐛 Tratamento de Erros

Todos os erros são configurados em `ERROR_CONFIGS`:

| Erro | Ação | Timeout | Som |
|------|------|---------|-----|
| `badge-already-active` | Auto-dismiss | 3s | error |
| `badge-invalid` | Auto-dismiss | 3s | error |
| `item-not-in-queue` | Manual | - | error |
| `item-already-processed` | Manual | - | error |
| `wrong-item-for-finalize` | Auto-dismiss | 5s | error |
| `no-operator-ready` | Auto-dismiss | 3s | error |
| `all-slots-occupied` | Auto-dismiss | 3s | warning |
| `slot-timeout` | Auto-dismiss | 5s | warning |
| `validation-error` | Auto-dismiss | 3s | error |

**Auto-dismiss:** Erro some automaticamente após timeout
**Manual:** Requer ação do usuário para continuar

---

## 🔧 Integração com Backend

### **APIs Utilizadas:**

1. **`api.operators.getActive(stationId)`**
   - Valida badge do operador
   - Retorna operadores ativos da estação

2. **`api.production.validateItem(itemCode, projectId, stationId)`**
   - Valida núcleo na fila
   - Retorna `{ isValid, projectId, message }`

3. **`api.production.startSession({ stationId, operatorId, projectId })`**
   - Inicia sessão de produção
   - Chamada apenas quando escanear o núcleo (lazy)

4. **`api.production.logProduction({ sessionId, stationId, itemCode, ... })`**
   - Registra finalização da solda
   - Marca item como processado

5. **`api.production.finishSession({ sessionId, stationId })`**
   - Finaliza sessão no backend
   - Libera operador e máquina

6. **`api.stations.getQueue(stationId)`**
   - Busca fila de itens aguardando
   - Usado para métricas

7. **`api.production.getHistory(filters)`**
   - Busca histórico de produção
   - Usado para métricas e ritmo

---

## 📝 Notas de Implementação

### **Decisões de Design:**

1. **Sessão Lazy Start:**
   - Sessão só é iniciada quando o núcleo é escaneado
   - Permite extrair `projectId` do núcleo automaticamente
   - Evita sessões sem projeto definido

2. **Normalização de Códigos:**
   - Suporta múltiplos formatos de entrada
   - Converte automaticamente para formato padrão
   - `55879-01/005` → `55879-01-NUC-0005`

3. **Debounce de Segurança:**
   - 300ms entre scans do mesmo código
   - Previne registros duplicados por leitura dupla do scanner

4. **Reset Automático:**
   - Após finalizar, slot volta para `idle`
   - Próximo operador pode usar imediatamente
   - Não mantém operador "logado"

5. **Métricas em Tempo Real:**
   - Atualização a cada 30s
   - Cálculos baseados em dados reais do backend
   - Ritmo calculado sobre últimas 2 horas

---

## ✅ Checklist de Conclusão

- [x] Tipos TypeScript criados e documentados
- [x] Utilitários de detecção de scan implementados
- [x] Hook principal com toda lógica de negócio
- [x] Validações robustas (badge + item)
- [x] Sistema de erros configurável
- [x] Sistema de sons integrado
- [x] Timeouts de segurança
- [x] Métricas globais em tempo real
- [x] Integração completa com backend
- [x] Compilação TypeScript sem erros
- [x] Documentação completa

---

## Referências

- [FASE2 — Componentes Visuais](FASE2_COMPONENTES_VISUAIS.md)
- [MULTI_OPERADOR_GUIA_COMPLETO](MULTI_OPERADOR_GUIA_COMPLETO.md)
- [README_DOCUMENTACAO](README_DOCUMENTACAO.md)

---

## Próximos Passos (FASE 2)

A FASE 2 focará na criação dos componentes visuais:
- `OperatorSlot.tsx` - Componente de slot individual
- Layout responsivo e animações
- Estados visuais para cada estado do slot
- Feedback visual rico para o operador

---

**Desenvolvido por:** Cline AI Assistant
**Data:** 02/02/2026
**Versão:** 1.0.0
