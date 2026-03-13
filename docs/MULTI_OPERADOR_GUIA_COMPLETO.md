# 🏭 Sistema Multi-Operador - Guia Completo

## 📋 Índice

1. [Visão Geral](#visão-geral)
2. [Arquitetura](#arquitetura)
3. [Instalação e Uso](#instalação-e-uso)
4. [Configuração](#configuração)
5. [Operação](#operação)
6. [Troubleshooting](#troubleshooting)
7. [Referência Técnica](#referência-técnica)
8. [FAQ](#faq)

---

## 📖 Visão Geral

### O que é?

O Sistema Multi-Operador é uma solução completa para gerenciamento de múltiplos operadores trabalhando simultaneamente em postos de solda. Permite que 2-4 operadores utilizem o mesmo posto físico com rastreamento individual e métricas consolidadas em tempo real.

### Benefícios

✅ **Produtividade:** Até 4x mais núcleos processados simultaneamente  
✅ **Eficiência:** Zero cliques, operação 100% via scanner  
✅ **Rastreabilidade:** Cada operação rastreada individualmente  
✅ **Métricas:** Dashboard em tempo real com KPIs consolidados  
✅ **Flexibilidade:** Configurável para 1-4 operadores  
✅ **Usabilidade:** Interface intuitiva com feedback visual e sonoro  

### Tecnologias

- **Frontend:** React 18 + TypeScript
- **Styling:** TailwindCSS
- **Routing:** React Router v6
- **State:** React Hooks
- **Icons:** Lucide React
- **Build:** Vite

---

## 🏗️ Arquitetura

### Estrutura em Camadas

```
┌─────────────────────────────────────────┐
│          APRESENTAÇÃO (UI)              │
│  ├─ MultiOperatorWeldingStation         │
│  ├─ OperatorSlot                        │
│  └─ GlobalMetrics                       │
├─────────────────────────────────────────┤
│          LÓGICA DE NEGÓCIO              │
│  └─ useMultiOperatorSlots (Hook)        │
├─────────────────────────────────────────┤
│          UTILITÁRIOS                    │
│  ├─ scanDetection                       │
│  └─ tipos TypeScript                    │
├─────────────────────────────────────────┤
│          INTEGRAÇÃO                     │
│  ├─ API Service                         │
│  └─ React Router                        │
└─────────────────────────────────────────┘
```

### Fluxo de Dados

```
Scanner Input
    ↓
detectScanType()
    ↓
useMultiOperatorSlots
    ├─ validação backend
    ├─ atualização de estado
    └─ métricas
    ↓
Componentes UI
    ├─ OperatorSlot (visual)
    └─ GlobalMetrics (dashboard)
```

### Arquivos Principais

| Arquivo | Linhas | Responsabilidade |
|---------|--------|------------------|
| `multiOperator.ts` | 177 | Tipos TypeScript |
| `scanDetection.ts` | 125 | Detecção de scans |
| `useMultiOperatorSlots.ts` | 457 | Lógica principal |
| `OperatorSlot.tsx` | 319 | UI do slot |
| `GlobalMetrics.tsx` | 176 | UI de métricas |
| `MultiOperatorWeldingStation.tsx` | 268 | Container |

**Total:** ~1.522 linhas de código

---

## 🚀 Instalação e Uso

### Requisitos

- Node.js 18+
- npm ou yarn
- Scanner configurado para Enter após código

### Acesso

```bash
# URL do sistema
http://localhost:5173/solda-aluminio-multi
```

### Primeira Utilização

1. **Acessar a página**
2. **Escanear badge do operador** (ex: OP-001)
3. **Aguardar confirmação visual** (slot fica azul)
4. **Escanear código do núcleo** (ex: 55879-01-NUC-0042)
5. **Realizar a solda** (trabalho manual)
6. **Escanear o mesmo núcleo novamente**
7. **Sistema registra e reseta** automaticamente

---

## ⚙️ Configuração

### Configuração Básica

```typescript
// src/pages/MultiOperatorSoldaAluminioStation.tsx
export function MultiOperatorSoldaAluminioStation() {
  return (
    <MultiOperatorWeldingStation
      stationId="solda-aluminio"
      stationName="Solda de Alumínio"
      slotCount={2}              // 2 operadores
      enableSound={true}          // Sons ativos
    />
  );
}
```

### Configurações Avançadas

#### 4 Operadores Simultâneos

```typescript
<MultiOperatorWeldingStation
  stationId="solda-aluminio"
  stationName="Solda de Alumínio - Linha Alta"
  slotCount={4}
/>
```

#### Desabilitar Sons

```typescript
<MultiOperatorWeldingStation
  stationId="solda-aluminio"
  stationName="Solda de Alumínio"
  enableSound={false}
/>
```

#### Timeouts Customizados

```typescript
// src/types/multiOperator.ts
export const TIMEOUT_CONFIG = {
  inactivityWarning: 25 * 60 * 1000,  // 25 min
  inactivityReset: 30 * 60 * 1000,    // 30 min
  scanDebounce: 300,                   // 300ms
  errorAutoDismiss: 3000               // 3s
};
```

### Formatos de Código Aceitos

**Badge de Operador:**
```
OP-001, OP-002, ..., OP-999
Formato: /^OP-\d{3,}$/i
```

**Núcleo (Formato 1):**
```
55879-01-NUC-0042
Formato: /^\d+-\d+-NUC-\d+$/i
```

**Núcleo (Formato 2):**
```
55879-01/005 (convertido automaticamente para 55879-01-NUC-0005)
Formato: /^\d+-\d+\/\d+$/
```

---

## 👥 Operação

### Fluxo Normal

#### Passo 1: Login do Operador
```
Ação: Escanear badge
Estado: idle → scanning-operator → ready-for-item
Tempo: ~1 segundo
Feedback: Slot fica azul + som de sucesso
```

#### Passo 2: Início da Solda
```
Ação: Escanear núcleo
Estado: ready-for-item → scanning-item → welding
Tempo: ~1 segundo
Feedback: Slot fica verde + timer inicia + som de sucesso
```

#### Passo 3: Trabalho Manual
```
Ação: Realizar solda
Estado: welding (timer contando)
Tempo: Variável (operador define)
Feedback: Timer visível em tempo real
```

#### Passo 4: Finalização
```
Ação: Escanear mesmo núcleo
Estado: welding → finalizing → idle
Tempo: ~2 segundos
Feedback: Som de conclusão + slot reseta
```

### Múltiplos Operadores

**Cenário:** 2 operadores trabalhando

```
Slot 1:
├─ João (OP-001)
├─ Núcleo 55879-01-NUC-0042
├─ Estado: welding
└─ Timer: 00:15:30

Slot 2:
├─ Maria (OP-002)
├─ Aguardando núcleo
├─ Estado: ready-for-item
└─ Timer: --:--:--

Scanner: Ativo, captura ambos
```

**Comportamento:**
- Scans roteados automaticamente
- Total independência entre slots
- Métricas consolidadas no topo

### Estados do Slot

| Estado | Cor | Próxima Ação |
|--------|-----|--------------|
| idle | Cinza | Escanear badge |
| scanning-operator | Amarelo | Aguardar validação |
| ready-for-item | Azul | Escanear núcleo |
| scanning-item | Azul | Aguardar validação |
| welding | Verde | Escanear núcleo para finalizar |
| finalizing | Verde | Aguardar registro |
| error | Vermelho | Resolver erro ou aguardar dismiss |

---

## 🐛 Troubleshooting

### Problemas Comuns

#### 1. Scanner não captura códigos

**Sintomas:**
- Input não responde
- Códigos não aparecem

**Diagnóstico:**
```
1. Verificar focus no input (deve estar sempre ativo)
2. Testar scanner em outro aplicativo (Notepad)
3. Verificar configuração do scanner (Enter no final?)
```

**Solução:**
- Clicar no input do scanner
- Pressionar F5 para recarregar
- Reconfigurar scanner para adicionar Enter

#### 2. Badge duplicado

**Sintoma:**
```
Erro: "Badge já está ativo em outro slot"
```

**Causa:**
Operador já está usando outro slot

**Solução:**
- Aguardar outro slot ficar idle
- Ou finalizar trabalho no slot atual primeiro

#### 3. Item não está na fila

**Sintoma:**
```
Erro: "Item não encontrado na fila"
```

**Causas possíveis:**
- Núcleo já foi processado
- Núcleo não pertence ao projeto ativo
- Erro de digitação no código

**Solução:**
- Verificar código do núcleo
- Conferir fila no backend
- Validar projeto ativo

#### 4. Slot travado

**Sintoma:**
Slot não reseta após finalizar

**Solução Automática:**
- Aguardar 30 minutos (timeout automático)

**Solução Manual:**
- Pressionar F5 (recarrega página)
- Ou fechar e abrir novamente

#### 5. Métricas não atualizam

**Sintomas:**
- Números não mudam
- Fila desatualizada

**Diagnóstico:**
```
1. Verificar console do navegador (F12)
2. Verificar conexão com backend
3. Verificar logs do servidor
```

**Solução:**
- Aguardar 30 segundos (intervalo de atualização)
- Verificar status do backend
- Recarregar página (F5)

### Logs e Debug

#### Console do Navegador

```javascript
// Ver logs do scanner
console.log('🔍 [Scanner] Código capturado:', code);

// Ver estado dos slots
console.log('Slots:', slots);

// Ver métricas
console.log('Métricas:', globalMetrics);
```

#### Ativar Debug Mode

```typescript
// No hook useMultiOperatorSlots
const DEBUG = true;

if (DEBUG) {
  console.log('[DEBUG] Estado atualizado:', newState);
}
```

---

## 📚 Referência Técnica

### Tipos TypeScript

#### OperatorSlotData

```typescript
interface OperatorSlotData {
  id: string;                    // ID único do slot
  state: SlotState;              // Estado atual
  operator: Operator | null;     // Operador logado
  sessionId: string | null;      // ID da sessão
  currentItem: string | null;    // Código do núcleo
  startTime: Date | null;        // Início da solda
  accumulatedTime: number;       // Tempo acumulado (pausas)
  error: string | null;          // Mensagem de erro
  lastScanTime: Date | null;     // Último scan
  lastActivity: Date | null;     // Última atividade
}
```

#### GlobalStationMetrics

```typescript
interface GlobalStationMetrics {
  totalProducedToday: number;    // Total produzido hoje
  currentRate: number;           // Ritmo atual (núcleos/hora)
  queueSize: number;             // Tamanho da fila
  activeOperators: number;       // Operadores ativos
  averageTimePerItem: number;    // Tempo médio (segundos)
}
```

### APIs Utilizadas

#### 1. Validar Operador

```typescript
const operators = await api.operators.getActive(stationId);
const operator = operators.find(op => op.badge === code);
```

#### 2. Validar Item

```typescript
const validation = await api.production.validateItem(
  itemCode, 
  projectId, 
  stationId
);
```

#### 3. Iniciar Sessão

```typescript
const session = await api.production.startSession({
  stationId,
  operatorId,
  projectId
});
```

#### 4. Registrar Produção

```typescript
await api.production.logProduction({
  sessionId,
  stationId,
  operatorId,
  action: 'FINISH',
  quantity: 1,
  status: 'OK',
  itemCode
});
```

#### 5. Finalizar Sessão

```typescript
await api.production.finishSession({
  sessionId,
  stationId
});
```

### Eventos e Hooks

#### useEffect - Timer

```typescript
useEffect(() => {
  if (slotData.state === 'welding' && slotData.startTime) {
    const interval = setInterval(() => {
      const elapsed = calculateElapsed();
      setElapsedTime(elapsed);
    }, 1000);
    return () => clearInterval(interval);
  }
}, [slotData.state, slotData.startTime]);
```

#### useEffect - Métricas

```typescript
useEffect(() => {
  const updateMetrics = async () => {
    // Buscar dados
    // Calcular métricas
    // Atualizar estado
  };
  
  updateMetrics();
  const interval = setInterval(updateMetrics, 30000);
  return () => clearInterval(interval);
}, [stationId, slots]);
```

---

## ❓ FAQ

### Perguntas Gerais

**P: Quantos operadores podem trabalhar simultaneamente?**  
R: De 1 a 4 operadores, configurável via prop `slotCount`.

**P: O sistema funciona offline?**  
R: Não, requer conexão com o backend para validações e registro.

**P: Posso usar mouse ao invés de scanner?**  
R: Sim, para testes. Mas em produção recomenda-se scanner.

**P: Os dados são salvos em tempo real?**  
R: Sim, cada finalização registra imediatamente no banco.

### Perguntas Técnicas

**P: Posso mudar os formatos de código aceitos?**  
R: Sim, editando `src/utils/scanDetection.ts`.

**P: Como adicionar um novo posto?**  
R: Criar nova página e adicionar rota no App.tsx. Ver seção Manutenção do README.

**P: O sistema é testado?**  
R: Sim, possui validações robustas e tratamento de erros completo.

**P: Posso integrar com outros sistemas?**  
R: Sim, via API do backend. Todos os eventos são registrados.

### Perguntas de Operação

**P: O que acontece se escanear código errado?**  
R: Sistema mostra erro visual + sonoro e aguarda novo scan.

**P: Posso pausar uma solda?**  
R: Não diretamente, mas o timeout de 30min reseta automaticamente.

**P: Múltiplos operadores podem usar o mesmo núcleo?**  
R: Não, cada núcleo só pode ser processado uma vez.

**P: O que acontece se o scanner parar de funcionar?**  
R: É possível digitar códigos manualmente como fallback.

---

## 📊 Estatísticas do Projeto

### Métricas de Código

- **Total de Arquivos:** 10
- **Total de Linhas:** ~1.522
- **Linguagens:** TypeScript (95%), CSS (5%)
- **Componentes:** 3 principais + 1 container
- **Hooks Customizados:** 1
- **Páginas:** 1
- **Documentos:** 5

### Cobertura de Funcionalidades

- ✅ Multi-operador (2-4 slots)
- ✅ Scanner global inteligente
- ✅ Validações backend
- ✅ Métricas em tempo real
- ✅ Estados visuais (7 tipos)
- ✅ Feedback sonoro (5 tipos)
- ✅ Responsividade completa
- ✅ Timeout de segurança
- ✅ Tratamento de erros
- ✅ Documentação completa

---

## 🎓 Treinamento

### Para Novos Operadores

**Duração:** 15 minutos

1. **Introdução (5min)**
   - Explicar conceito de slots
   - Mostrar interface
   - Demonstrar fluxo básico

2. **Prática Supervisionada (5min)**
   - Escanear badge
   - Processar 2-3 núcleos
   - Observar métricas

3. **Prática Independente (5min)**
   - Operador trabalha sozinho
   - Supervisor observa
   - Tira dúvidas

### Para Desenvolvedores

**Duração:** 1 hora

1. **Arquitetura (15min)**
   - Revisar estrutura de arquivos
   - Entender fluxo de dados
   - Ver integrações

2. **Código (30min)**
   - Ler hook principal
   - Entender componentes
   - Ver utilitários

3. **Customização (15min)**
   - Adicionar novo posto
   - Modificar validações
   - Ajustar timeouts

---

## 📞 Suporte

### Contatos

- **TI:** ti@empresa.com
- **Desenvolvedor:** Cline AI Assistant
- **Documentação:** `/docs`
- **Bugs:** Use `/reportbug`

### Recursos

- [README_DOCUMENTACAO](README_DOCUMENTACAO.md) — Guia mestre da documentação
- [Documentação FASE 1](FASE1_MULTI_OPERADOR.md)
- [Documentação FASE 2](FASE2_COMPONENTES_VISUAIS.md)
- [Documentação FASE 3](FASE3_CONTAINER_PRINCIPAL.md)
- [Documentação FASE 4](FASE4_INTEGRACAO_FINAL.md)
- [README do Componente](../src/components/MultiOperator/README.md)

---

## 📝 Changelog

### v1.0.0 (02/02/2026)
- ✅ Release inicial
- ✅ Sistema completo multi-operador
- ✅ Solda de Alumínio implementada
- ✅ Documentação completa
- ✅ Testes realizados

### Próximas Versões

#### v1.1.0 (Planejado)
- [ ] Replicar para Solda de Componentes
- [ ] Adicionar modo escuro
- [ ] Melhorar acessibilidade

#### v1.2.0 (Planejado)
- [ ] Dashboard de análise
- [ ] Relatórios automatizados
- [ ] Integração com BI

---

**Desenvolvido por:** Cline AI Assistant  
**Versão:** 1.0.0  
**Data:** 02/02/2026  
**Licença:** Proprietário - Uso Interno
