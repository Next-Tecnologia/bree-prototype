# Componentes

## Estrutura

- **Station/** — Componentes de estações (AssemblyStation, WeldingStation, BatchProcessStation, etc.)
- **MultiOperator/** — Sistema multi-operador (OperatorSlot, GlobalMetrics, MultiOperatorWeldingStation)
- **LoadingSpinner** — Indicador de carregamento reutilizável

## Uso de LoadingSpinner

```tsx
import { LoadingSpinner } from './components/LoadingSpinner';

<LoadingSpinner size="md" />
```
