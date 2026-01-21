# 📊 Sistema Avançado de Planejamento de Produção

## ✅ Implementação Completa - Backend (FASE 1)

### 🎯 O Que Foi Implementado

#### 1. **Banco de Dados** (`server/migrations/009_production_scheduling.sql`)

**Tabelas Criadas:**
- `station_capacity` - Configuração de capacidade de cada posto
  - Máquinas, operadores, turnos, horas/turno, eficiência
  - Suporte a postos em lote (autoclave, estufa, etc)
  - Capacidade fixa vs variável

- `production_schedules` - Planejamento persistente
  - Schedule de cada OP em cada posto por dia
  - Datas planejadas vs reais (comparativo)
  - Status, duração, % de ocupação

- `daily_station_load` - Cache de ocupação diária
  - Capacidade total vs alocada por dia
  - Percentual de ocupação
  - Contadores de projetos

**Funcionalidades Automáticas:**
- ✅ Funções SQL para calcular capacidade diária
- ✅ Triggers para atualizar ocupação automaticamente
- ✅ Dados iniciais (seed) com capacidades padrão

#### 2. **Serviços Backend**

**`server/src/services/capacityService.ts`**
- Gerenciamento de configurações de capacidade
- Cálculo de capacidade diária
- Validação de dados
- CRUD completo

**`server/src/services/advancedSchedulingService.ts`**
- **Algoritmo de Scheduling Avançado:**
  - ✅ Fluxo contínuo (pipeline) entre postos unitários
  - ✅ Constraint: posto seguinte nunca termina antes do anterior
  - ✅ Início assim que há saldo suficiente do posto anterior
  - ✅ Postos em lote: aguardam término completo do anterior
  - ✅ Validação de capacidade e conflitos
  - ✅ Ajuste automático de datas em caso de sobrecarga

- **Funcionalidades:**
  - Criar planejamento completo de uma OP
  - Buscar schedules por OP
  - Buscar ocupação diária (grid)
  - Buscar projetos por posto/dia
  - Replanejar (arrastar e soltar)
  - Deletar planejamento

#### 3. **APIs REST**

**`/api/capacity` - Gerenciamento de Capacidade**
```
GET    /api/capacity                    Lista todas as configurações
GET    /api/capacity/calculations       Calcula capacidades com detalhes
GET    /api/capacity/:stationId         Busca capacidade de um posto
POST   /api/capacity                    Cria/atualiza capacidade
POST   /api/capacity/bulk               Atualiza múltiplas capacidades
PUT    /api/capacity/:stationId         Atualiza capacidade específica
DELETE /api/capacity/:stationId         Remove capacidade
```

**`/api/advanced-scheduling` - Planejamento Avançado**
```
POST   /api/advanced-scheduling/schedule                    Cria planejamento de OP
GET    /api/advanced-scheduling/order/:id                   Busca schedules de OP
GET    /api/advanced-scheduling/daily-loads                 Busca ocupação diária
GET    /api/advanced-scheduling/occupation-grid            Busca grid completo
GET    /api/advanced-scheduling/station-day/:station/:date  Projetos do dia
POST   /api/advanced-scheduling/reschedule                  Replaneja OP
DELETE /api/advanced-scheduling/order/:id                   Deleta planejamento
```

---

## 🚀 Próximos Passos - Frontend (FASE 2)

### Arquivos a Serem Criados/Modificados

#### 1. **Atualizar Tipos TypeScript** (`src/types/index.ts`)
```typescript
// Adicionar novos tipos
export interface StationCapacity { ... }
export interface ProductionSchedule { ... }
export interface DailyStationLoad { ... }
export interface ScheduleConflict { ... }
```

#### 2. **Atualizar API Service** (`src/services/api.ts`)
```typescript
export const api = {
  // ... APIs existentes
  
  capacity: {
    getAll: () => fetchAPI(`${API_URL}/api/capacity`),
    getByStation: (stationId) => ...,
    upsert: (data) => ...,
    bulkUpdate: (data) => ...,
  },
  
  advancedScheduling: {
    scheduleOrder: (data) => ...,
    getByOrder: (id) => ...,
    getDailyLoads: (params) => ...,
    getOccupationGrid: (startDate, endDate) => ...,
    getProjectsForDay: (stationId, date) => ...,
    reschedule: (data) => ...,
  }
}
```

#### 3. **Tela de Configuração de Capacidade**
Criar: `src/pages/CapacityConfiguration.tsx`

**Funcionalidades:**
- Grid editável com todos os postos
- Campos: máquinas, operadores, turnos, horas, eficiência
- Seção especial para postos em lote
- Cálculo automático de capacidade diária
- Botão salvar (bulk update)

#### 4. **Nova Tela de Planejamento** 
Substituir/Melhorar: `src/pages/ProductionPlanning.tsx`

**Layout Principal:**
```
┌────────────────────────────────────────────────────────────────┐
│ [Projetos/OPs] │ [Grid de Ocupação por Posto/Dia com %)      │
│                │                                               │
│ PI 12345-01    │  Posto     │21/01│22/01│23/01│24/01│...     │
│ ├─ OP-001      │  Bobinagem │ 85% │ 92% │ 45% │ 30% │        │
│ └─ OP-002      │  Solda Elo │ 70% │ 88% │ 90% │ 60% │        │
│                │  Mont.Núcl │ 20% │ 75% │ 85% │ 80% │        │
│ PI 12346-01    │  ...       │     │     │     │     │        │
│ └─ OP-003      │                                               │
│                │ 🟢 <70%  🟡 70-90%  🔴 >90%  🟣 >100%       │
└────────────────────────────────────────────────────────────────┘

Botões: [30d] [60d] [90d] [120d] [180d] [365d]
```

**Funcionalidades:**
- ✅ Grid de ocupação por posto/dia
- ✅ Cores por % (verde, amarelo, vermelho, roxo)
- ✅ Clique na célula: modal com projetos do dia
- ✅ Botões para escolher horizonte (30-365 dias)
- ✅ Ao criar OP: botão "Planejar" que chama API
- ✅ Validação e alertas de conflitos

#### 5. **Modal de Detalhes do Dia**
Componente: `src/components/StationDayDetails.tsx`

```
┌──────────────────────────────────────────────┐
│ 📦 Bobinagem - 21/01/2026                    │
│ Ocupação: 85% (7.2h de 8.5h)                 │
├──────────────────────────────────────────────┤
│                                              │
│ OP-2026-0015 │ PI 12345-01 │ 20 cap │ 2.5h  │
│ OP-2026-0018 │ PI 12346-01 │ 15 cap │ 1.9h  │
│ OP-2026-0022 │ PI 12350-02 │ 25 cap │ 2.8h  │
│                                              │
│ [Ver Gantt do Projeto]                       │
└──────────────────────────────────────────────┘
```

#### 6. **Gantt Individual do Projeto**
Componente ou Tela: `src/components/ProjectGantt.tsx`

```
┌─────────────────────────────────────────────────────────────────┐
│ 🎯 PI 12345-01 - Cliente ABC - Modelo XYZ                      │
│ Quantidade: 50 cap | Entrega: 15/02/2026                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ Posto           │ 21 │ 22 │ 23 │ 24 │ 25 │ 26 │ 27 │ ...      │
│ ────────────────┼────┼────┼────┼────┼────┼────┼────┼──────────│
│ Bobinagem       │████████████████│    │    │    │    │        │
│ Solda Elo       │    │███████████████│    │    │    │        │
│ Montagem Núcleo │    │    │███████████████│    │    │        │
│ ...             │    │    │    │    │    │    │    │        │
│                                                                 │
│    [🔄 Replanejar] [↔️ Arrastar] [📋 Detalhes]                 │
└─────────────────────────────────────────────────────────────────┘
```

#### 7. **Drag & Drop para Replanejamento**
- Biblioteca sugerida: `react-dnd` ou `@dnd-kit/core`
- Arrastar barra do primeiro posto = move todo o projeto
- Validação automática de conflitos
- Modal de confirmação com opções:
  - "Apenas mover (pode gerar conflitos)"
  - "Reordenar outros projetos automaticamente"
  - "Cancelar"

#### 8. **Dashboard de Comparativo Planejado vs Realizado**
Componente: `src/components/PlanningAdherence.tsx`

```
┌─────────────────────────────────────────────────────────────────┐
│ 📈 Aderência ao Planejamento                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ Aderência Geral: 87%                                           │
│                                                                 │
│ ┌─────────────────┬──────────────┬──────────────┬────────────┐ │
│ │ Projeto         │ Plan. Início │ Real Início  │ Desvio     │ │
│ ├─────────────────┼──────────────┼──────────────┼────────────┤ │
│ │ PI 12345-01     │ 21/01        │ 21/01        │ 0 ✅       │ │
│ │ PI 12346-01     │ 22/01        │ 24/01        │ +2 ⚠️      │ │
│ └─────────────────┴──────────────┴──────────────┴────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📝 Fluxo de Uso Completo

### 1. **Configurar Capacidades** (Uma vez)
```
Usuário → Tela Configuração → Define capacidade de cada posto → Salva
```

### 2. **Criar OP** (Já existe)
```
Usuário → Cria OP para um projeto → Define quantidade e prazo
```

### 3. **Planejar OP** (NOVO)
```
Usuário → Clica em "Planejar OP" → Sistema calcula datas → Salva no banco
```

### 4. **Visualizar Ocupação** (NOVO)
```
Usuário → Vê grid com % ocupação → Clica no dia → Vê projetos planejados
```

### 5. **Replanejar** (NOVO - Drag & Drop)
```
Usuário → Seleciona projeto → Arrasta para nova data → Sistema recalcula → Confirma
```

### 6. **Acompanhar Execução** (NOVO)
```
Sistema → Compara planejado vs real → Mostra desvios no dashboard
```

---

## 🛠️ Como Executar a Migração

### 1. **Aplicar Migração SQL no Supabase**
```sql
-- Copiar conteúdo de: server/migrations/009_production_scheduling.sql
-- Colar no SQL Editor do Supabase
-- Executar
```

### 2. **Instalar Dependências (se necessário)**
```bash
cd server
npm install
```

### 3. **Reiniciar Servidor Backend**
```bash
npm run dev
```

### 4. **Testar APIs com Postman/Insomnia**
```
GET http://localhost:3001/api/capacity
GET http://localhost:3001/api/advanced-scheduling/occupation-grid?startDate=2026-01-21&endDate=2026-02-21
```

---

## 📚 Referências Técnicas

### Algoritmo de Scheduling

**Fluxo Contínuo (Pipeline):**
```
Bobinagem: ████████████████ (16h)
Solda Elo:     ████████████████ (inicia após primeira bobina)
Mont.Núcleo:       ████████████████ (inicia após N bobinas)
```

**Constraint de Fim:**
```
Se posto_atual.fim < posto_anterior.fim:
  ajustar inicio_atual = fim_anterior - duração_atual
```

**Validação de Capacidade:**
```
Se ocupação > 100%:
  mover para próximo dia
Senão se ocupação > 90%:
  alertar mas aceitar
```

---

## 🎨 Componentes Reutilizáveis Sugeridos

1. **`<OccupationCell>`** - Célula do grid com cor por %
2. **`<StationRow>`** - Linha do posto no grid
3. **`<DayModal>`** - Modal com projetos do dia
4. **`<GanttBar>`** - Barra do Gantt draggável
5. **`<ConflictAlert>`** - Alerta de conflito
6. **`<PeriodSelector>`** - Botões 30d, 60d, etc
7. **`<CapacityForm>`** - Form de configuração de capacidade

---

## ⚠️ Observações Importantes

1. **Migração SQL**: Execute a migração 009 antes de usar as APIs
2. **Dados Seed**: A migração já insere capacidades padrão para todos os postos
3. **Timezone**: Servidor configurado para America/Sao_Paulo
4. **Validações**: Backend valida conflitos automaticamente
5. **Performance**: Grid de ocupação tem cache (daily_station_load)
6. **Triggers**: Atualização de ocupação é automática ao salvar schedules

---

## 🚦 Status Atual

✅ **Backend Completo** - Pronto para uso  
⏳ **Frontend** - Aguardando implementação  
📝 **Documentação** - Este arquivo  

---

## 💡 Próximas Sessões de Desenvolvimento

**Sessão 1:** Criar tela de configuração de capacidade  
**Sessão 2:** Implementar grid de ocupação  
**Sessão 3:** Adicionar modal de detalhes e Gantt individual  
**Sessão 4:** Implementar drag & drop  
**Sessão 5:** Dashboard de comparativo  

---

**Desenvolvido por:** Paulo Santos  
**Data:** 21/01/2026  
**Versão:** 1.0.0
