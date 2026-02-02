# 🏭 Sistema Multi-Operador - Solda

Sistema completo para gerenciamento de múltiplos operadores trabalhando simultaneamente em postos de solda.

---

## 📋 Visão Geral

O sistema multi-operador permite que 2-4 operadores trabalhem independentemente no mesmo posto físico, cada um com seu próprio slot virtual, scanner compartilhado e rastreamento individual de produção.

### ✨ Principais Características

- ✅ **Múltiplos Operadores Simultâneos:** 2-4 slots configuráveis
- ✅ **Scanner Global Inteligente:** Detecção automática de badge vs núcleo
- ✅ **Rastreamento Individual:** Cada slot tem timer e métricas próprias
- ✅ **Métricas Consolidadas:** Dashboard global em tempo real
- ✅ **Feedback Visual Rico:** 7 estados visuais por slot
- ✅ **Feedback Sonoro:** Sons configuráveis para eventos
- ✅ **100% Responsivo:** Funciona em tablet e desktop
- ✅ **Zero Cliques:** Operação 100% via scanner

---

## 🚀 Início Rápido

### Acessar o Sistema

```
URL: http://localhost:5173/solda-aluminio-multi
```

### Fluxo Básico

```
1. Escanear badge (OP-001)
2. Escanear núcleo (55879-01-NUC-0042)
3. Realizar solda
4. Escanear núcleo novamente
5. Repetir
```

---

## 📦 Estrutura de Arquivos

```
src/
├── types/
│   └── multiOperator.ts              # Tipos TypeScript
├── utils/
│   └── scanDetection.ts              # Detecção de scans
├── hooks/
│   └── useMultiOperatorSlots.ts      # Lógica principal
├── components/
│   └── MultiOperator/
│       ├── index.ts                  # Exports
│       ├── OperatorSlot.tsx          # Slot individual
│       ├── GlobalMetrics.tsx         # Métricas globais
│       ├── MultiOperatorWeldingStation.tsx  # Container
│       └── README.md                 # Este arquivo
└── pages/
    └── MultiOperatorSoldaAluminioStation.tsx  # Página principal
```

---

## 🎯 Como Usar

### Para Operadores

1. **Iniciar Trabalho:**
   - Escanear seu badge (ex: OP-001)
   - Aguardar confirmação visual (slot azul)

2. **Processar Núcleo:**
   - Escanear código do núcleo
   - Realizar a solda
   - Escanear núcleo novamente para finalizar

3. **Próximo Núcleo:**
   - Sistema reseta automaticamente
   - Próximo operador pode usar o slot

### Para Desenvolvedores

```tsx
import { MultiOperatorWeldingStation } from '@/components/MultiOperator';

function MyStation() {
  return (
    <MultiOperatorWeldingStation
      stationId="solda-aluminio"
      stationName="Solda de Alumínio"
      slotCount={2}
      enableSound={true}
    />
  );
}
```

---

## ⚙️ Configuração

### Props do Componente Principal

| Prop | Tipo | Padrão | Descrição |
|------|------|--------|-----------|
| `stationId` | `string` | - | ID da estação (obrigatório) |
| `stationName` | `string` | - | Nome exibido (obrigatório) |
| `slotCount` | `number` | `2` | Quantidade de slots (1-4) |
| `enableSound` | `boolean` | `true` | Habilitar sons |

### Exemplos de Configuração

**2 Operadores (Padrão):**
```tsx
<MultiOperatorWeldingStation
  stationId="solda-aluminio"
  stationName="Solda de Alumínio"
  slotCount={2}
/>
```

**4 Operadores:**
```tsx
<MultiOperatorWeldingStation
  stationId="solda-aluminio"
  stationName="Solda de Alumínio - Alta Produção"
  slotCount={4}
/>
```

**Sem Sons:**
```tsx
<MultiOperatorWeldingStation
  stationId="solda-aluminio"
  stationName="Solda de Alumínio"
  enableSound={false}
/>
```

---

## 🎨 Estados Visuais

### Cores por Estado

| Estado | Cor | Ícone | Descrição |
|--------|-----|-------|-----------|
| **idle** | Cinza | 👤 | Aguardando badge |
| **scanning-operator** | Amarelo | 👤 | Validando badge |
| **ready-for-item** | Azul | 📦 | Aguardando núcleo |
| **scanning-item** | Azul | 📦 | Validando núcleo |
| **welding** | Verde | ⚡ | Solda em andamento |
| **finalizing** | Verde | ✅ | Registrando produção |
| **error** | Vermelho | ⚠️ | Erro ocorreu |

---

## 🔊 Sistema de Sons

### Eventos Sonoros

| Evento | Som | Quando |
|--------|-----|--------|
| Badge válido | `beep-success.mp3` | Operador confirmado |
| Núcleo válido | `beep-double.mp3` | Item validado |
| Solda finalizada | `complete.mp3` | Produção registrada |
| Erro | `error-beep.mp3` | Erro de validação |
| Aviso | `warning.mp3` | Timeout ou aviso |

**Localização dos sons:** `/public/sounds/`

---

## 📊 Métricas Rastreadas

### Métricas Globais

- **Produção Hoje:** Total de núcleos produzidos
- **Ritmo Atual:** Núcleos/hora (últimas 2h)
- **Operadores Ativos:** Quantidade trabalhando agora
- **Tempo Médio:** Segundos por núcleo
- **Fila de Espera:** Núcleos aguardando

### Métricas por Slot

- **Operador:** Nome e badge
- **Item Atual:** Código do núcleo
- **Tempo Decorrido:** Timer em tempo real
- **Estado:** Status atual
- **Última Atividade:** Timestamp

---

## 🔧 Manutenção

### Adicionar Novo Posto

1. Criar nova página:
```tsx
// src/pages/MultiOperatorSoldaComponentesStation.tsx
export function MultiOperatorSoldaComponentesStation() {
  return (
    <MultiOperatorWeldingStation
      stationId="solda-componentes"
      stationName="Solda de Componentes"
      slotCount={2}
    />
  );
}
```

2. Adicionar rota no `App.tsx`:
```tsx
import { MultiOperatorSoldaComponentesStation } from './pages/MultiOperatorSoldaComponentesStation';

<Route 
  path="/solda-componentes-multi" 
  element={<MultiOperatorSoldaComponentesStation />} 
/>
```

### Alterar Formatos de Códigos

Edite `src/utils/scanDetection.ts`:

```typescript
// Adicionar novo formato
export function isValidItem(code: string): boolean {
  return /^NOVO-FORMATO-\d+$/.test(code);
}
```

---

## 🐛 Solução de Problemas

### Scanner não responde

**Problema:** Scanner não captura códigos
**Solução:** 
- Verificar se input está com focus
- Pressionar F5 para recarregar
- Verificar configuração do scanner (Enter no final)

### Slot não reseta

**Problema:** Slot fica "travado"
**Solução:**
- Aguardar 30 minutos (timeout automático)
- Ou recarregar página (F5)

### Operador duplicado

**Problema:** "Badge já ativo em outro slot"
**Solução:**
- Aguardar outro slot ficar idle
- Ou operador finalizar trabalho atual

### Métricas não atualizam

**Problema:** Números não mudam
**Solução:**
- Verificar conexão com backend
- Aguardar 30 segundos (intervalo de atualização)
- Recarregar página

---

## 📚 Documentação Completa

- **FASE 1:** [Estrutura Base](../../../docs/FASE1_MULTI_OPERADOR.md)
- **FASE 2:** [Componentes Visuais](../../../docs/FASE2_COMPONENTES_VISUAIS.md)
- **FASE 3:** [Container Principal](../../../docs/FASE3_CONTAINER_PRINCIPAL.md)
- **FASE 4:** [Integração Final](../../../docs/FASE4_INTEGRACAO_FINAL.md)
- **Guia Geral:** [Documentação Completa](../../../docs/MULTI_OPERADOR_GUIA_COMPLETO.md)

---

## 🤝 Contribuindo

### Reportar Bugs

Use o comando `/reportbug` no chat do sistema.

### Sugerir Melhorias

Entre em contato com a equipe de TI.

---

## 📝 Changelog

### v1.0.0 (02/02/2026)
- ✅ Sistema multi-operador completo
- ✅ 2-4 slots configuráveis
- ✅ Scanner global inteligente
- ✅ Métricas em tempo real
- ✅ Feedback visual e sonoro
- ✅ Documentação completa

---

**Desenvolvido por:** Cline AI Assistant  
**Mantido por:** Equipe TI  
**Última atualização:** 02/02/2026
