# API — Endpoints

Base URL: `/api`

## Principais

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | /health | Health check |
| GET | /api/projects | Lista projetos |
| GET | /api/production-orders | Lista ordens de produção |
| POST | /api/production-orders | Cria OP |
| POST | /api/production/start-session | Inicia sessão |
| POST | /api/production/log | Registra apontamento |
| POST | /api/quality/test | Registra teste |
| GET | /api/metrics/dashboard | Métricas do dashboard |
| GET | /api/advanced-scheduling/schedules | Schedules de planejamento |

## Módulos

- `/api/projects` — Projetos
- `/api/stations` — Estações
- `/api/operators` — Operadores
- `/api/machines` — Máquinas
- `/api/production` — Produção
- `/api/quality` — Qualidade
- `/api/batch` — Lotes
- `/api/metrics` — Métricas
- `/api/alerts` — Alertas
- `/api/documents` — Documentos
- `/api/products` — Produtos
- `/api/materials` — Materiais
- `/api/production-orders` — Ordens de produção
- `/api/work-items` — Work items
- `/api/scheduling` — Scheduling
- `/api/capacity` — Capacidade
- `/api/advanced-scheduling` — Planejamento avançado
- `/api/machines/:id/autoclave-slots` — Slots de autoclave
