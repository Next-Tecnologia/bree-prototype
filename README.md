# Track-Prod — Sistema MES

Sistema de Controle de Linha de Produção de Capacitores (MES - Manufacturing Execution System).

## Pré-requisitos

- **Node.js** 20+
- **pnpm** 9+
- Conta **Supabase** (https://supabase.com)

## Instalação

```bash
# Instalar pnpm (se não tiver)
npm install -g pnpm

# Instalar dependências
pnpm install

# Copiar variáveis de ambiente
cp .env.example .env
# Editar .env com suas credenciais Supabase
```

## Desenvolvimento

```bash
# Subir frontend + backend juntos
pnpm dev:all

# Ou separadamente:
pnpm dev          # frontend (Vite) em http://localhost:5173
pnpm dev:server   # backend (Express) em http://localhost:3001
```

## Build

```bash
pnpm build:all
```

## Estrutura

- `src/` — Frontend React (Vite)
- `server/` — Backend Express + Supabase
- `shared/` — Tipos compartilhados

## Documentação

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arquitetura e fluxo
- [server/README.md](server/README.md) — Backend
- [server/docs/API.md](server/docs/API.md) — Endpoints da API
- [README-DOCKER.md](README-DOCKER.md) — Deploy
