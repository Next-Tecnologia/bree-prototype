# Backend - Sistema de Controle de Linha de Produção de Capacitores

Backend completo para o sistema de rastreamento e controle de produção de capacitores, desenvolvido com Node.js, Express, TypeScript e Supabase (PostgreSQL).

## 📋 Índice

- [Tecnologias](#tecnologias)
- [Pré-requisitos](#pré-requisitos)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Executando o Projeto](#executando-o-projeto)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [API Endpoints](#api-endpoints)
- [Banco de Dados](#banco-de-dados)
- [Deploy em Produção](#deploy-em-produção)

---

## 🚀 Tecnologias

- **Node.js** v18+
- **TypeScript** v5.5
- **Express** v4.18 - Framework web
- **Supabase** v2.39 - Backend-as-a-Service (PostgreSQL + APIs)
- **UUID** v9.0 - Geração de IDs únicos
- **Helmet** v7.1 - Segurança HTTP
- **CORS** v2.8 - Cross-Origin Resource Sharing
- **Morgan** v1.10 - Logger de requisições

---

## 📦 Pré-requisitos

Antes de começar, certifique-se de ter instalado:

- **Node.js** (versão 18 ou superior)
- **npm** (geralmente vem com o Node.js)
- Conta no **Supabase** (gratuita) - https://supabase.com

---

## 🔧 Instalação

### 1. Clone o repositório (se ainda não fez)

```bash
git clone <url-do-repositorio>
cd Rastreamento-da-Linha-de-Produ-o/server
```

### 2. Instale as dependências

```bash
npm install
```

Isso instalará todas as dependências listadas no `package.json`.

---

## ⚙️ Configuração

### 1. Criar conta no Supabase

1. Acesse https://supabase.com
2. Crie uma conta (gratuita)
3. Crie um novo projeto
4. Aguarde a criação do projeto (leva ~2 minutos)

### 2. Obter credenciais do Supabase

1. No painel do Supabase, vá em **Settings** > **API**
2. Copie as seguintes informações:
   - **Project URL** (ex: `https://xxxxx.supabase.co`)
   - **anon public** key
   - **service_role** key (⚠️ NUNCA exponha essa chave no frontend!)

### 3. Configurar variáveis de ambiente

1. Copie o arquivo de exemplo:

```bash
cp .env.example .env
```

2. Edite o arquivo `.env` e preencha com suas credenciais:

```env
NODE_ENV=development
PORT=3001
CORS_ORIGIN=http://localhost:5173

SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_ANON_KEY=sua-chave-anonima-aqui
SUPABASE_SERVICE_KEY=sua-chave-service-role-aqui
```

### 4. Criar o schema do banco de dados

1. No painel do Supabase, vá em **SQL Editor**
2. Clique em **New Query**
3. Copie todo o conteúdo do arquivo `migrations/001_initial_schema.sql`
4. Cole no editor e clique em **Run**
5. Aguarde a execução (deve aparecer "Success" no canto inferior direito)

✅ Pronto! O banco de dados está configurado com todas as tabelas, índices e funções.

---

## 🏃 Executando o Projeto

### Modo Desenvolvimento (com hot-reload)

```bash
npm run dev
```

O servidor iniciará em `http://localhost:3001` e reiniciará automaticamente quando você modificar os arquivos.

### Modo Produção

```bash
# 1. Compilar TypeScript para JavaScript
npm run build

# 2. Executar o servidor compilado
npm start
```

### Verificar se está funcionando

Abra o navegador e acesse:

```
http://localhost:3001/health
```

Você deve ver uma resposta JSON:

```json
{
  "status": "ok",
  "timestamp": "2025-01-12T20:00:00.000Z",
  "environment": "development"
}
```

---

## 📁 Estrutura do Projeto

```
server/
├── src/
│   ├── config/
│   │   └── supabase.ts          # Configuração do cliente Supabase
│   ├── routes/
│   │   ├── projects.ts          # Rotas de projetos (PI)
│   │   ├── stations.ts          # Rotas de estações
│   │   ├── operators.ts         # Rotas de operadores
│   │   ├── machines.ts          # Rotas de máquinas
│   │   ├── production.ts        # Rotas de apontamento ⭐
│   │   ├── quality.ts           # Rotas de qualidade
│   │   ├── metrics.ts           # Rotas de métricas/KPIs
│   │   └── alerts.ts            # Rotas de alertas
│   ├── services/
│   │   ├── productionService.ts # Lógica de negócio de produção ⭐
│   │   ├── metricsService.ts    # Cálculo de KPIs (OEE, FTT, etc)
│   │   └── qualityService.ts    # Lógica de qualidade
│   ├── types/
│   │   └── index.ts             # Tipos TypeScript compartilhados
│   └── index.ts                 # Entry point do servidor
├── migrations/
│   └── 001_initial_schema.sql   # Schema inicial do banco
├── .env.example                 # Exemplo de variáveis de ambiente
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md                    # Este arquivo
```

---

## 🌐 API Endpoints

### Health Check

```
GET /health
```

Verifica se o servidor está rodando.

---

### Projetos (PI)

```
GET    /api/projects              # Lista todos os projetos
GET    /api/projects/:id          # Detalhes de um projeto
POST   /api/projects              # Cria novo projeto
PUT    /api/projects/:id          # Atualiza projeto
DELETE /api/projects/:id          # Remove projeto
GET    /api/projects/:id/progress # Progresso detalhado
```

---

### Estações

```
GET /api/stations              # Lista todas as estações
GET /api/stations/:id          # Detalhes de uma estação
PUT /api/stations/:id          # Atualiza status da estação
GET /api/stations/:id/queue    # Fila de trabalho
GET /api/stations/:id/metrics  # Métricas da estação
```

---

### Operadores

```
GET  /api/operators                  # Lista operadores
POST /api/operators                  # Cria operador
GET  /api/operators/:id/performance  # Performance do operador
```

---

### Máquinas

```
GET /api/machines              # Lista máquinas
PUT /api/machines/:id          # Atualiza status
GET /api/machines/:id/history  # Histórico de uso
```

---

### Produção (Apontamentos) ⭐

```
POST /api/production/start-session   # Inicia sessão de trabalho
POST /api/production/log             # Registra apontamento
POST /api/production/pause           # Pausa operação
POST /api/production/resume          # Retoma operação
POST /api/production/finish-session  # Finaliza sessão
GET  /api/production/history         # Histórico de produção
```

#### Exemplo: Iniciar Sessão

```bash
POST http://localhost:3001/api/production/start-session
Content-Type: application/json

{
  "stationId": "bobinagem",
  "operatorId": "uuid-do-operador",
  "machineId": "uuid-da-maquina",
  "projectId": "uuid-do-projeto"
}
```

#### Exemplo: Registrar Apontamento

```bash
POST http://localhost:3001/api/production/log
Content-Type: application/json

{
  "sessionId": "uuid-da-sessao",
  "stationId": "bobinagem",
  "operatorId": "uuid-do-operador",
  "projectId": "uuid-do-projeto",
  "action": "FINISH",
  "quantity": 1,
  "status": "OK",
  "itemCode": "NS-12345"
}
```

---

### Qualidade

```
POST /api/quality/test      # Registra teste
GET  /api/quality/records   # Histórico de testes
GET  /api/quality/failures  # Análise de falhas
```

---

### Métricas/KPIs

```
GET /api/metrics/dashboard    # Métricas do dashboard
GET /api/metrics/oee          # Cálculo de OEE
GET /api/metrics/ftt          # First Time Through
GET /api/metrics/takt-time    # Takt Time
GET /api/metrics/bottlenecks  # Análise de gargalos
```

---

### Alertas

```
GET  /api/alerts                  # Lista alertas ativos
POST /api/alerts/:id/acknowledge  # Marca alerta como lido
```

---

## 🗄️ Banco de Dados

### Tabelas Principais

1. **projects** - Projetos de produção (PIs)
2. **stations** - Estações de trabalho
3. **operators** - Operadores da linha
4. **machines** - Máquinas e equipamentos
5. **work_items** - Itens individuais (NS escaneados)
6. **production_logs** - Histórico completo de apontamentos ⭐
7. **downtime_events** - Registro de paradas
8. **quality_records** - Controle de qualidade
9. **batch_operations** - Operações em lote (Estufa, Autoclave)
10. **process_targets** - Metas e padrões
11. **alerts** - Alertas do sistema

### Funções Auxiliares

- `increment_produced_coils(project_id, increment)` - Incrementa contador de bobinas
- `update_updated_at_column()` - Atualiza timestamp automaticamente

### Visualizar Dados

Você pode visualizar e editar os dados diretamente no painel do Supabase:

1. Acesse seu projeto no Supabase
2. Vá em **Table Editor**
3. Selecione a tabela desejada

---

## 🚀 Deploy em Produção

### Opção 1: Supabase Self-hosted (Recomendado para servidor local)

#### 1. Instalar Docker no servidor

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install docker.io docker-compose
```

#### 2. Clonar e configurar Supabase

```bash
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker
cp .env.example .env
```

#### 3. Editar `.env` do Supabase

```env
POSTGRES_PASSWORD=sua-senha-forte-aqui
JWT_SECRET=sua-chave-jwt-forte-aqui
ANON_KEY=gerar-com-supabase-cli
SERVICE_ROLE_KEY=gerar-com-supabase-cli
```

#### 4. Iniciar Supabase

```bash
docker-compose up -d
```

O Supabase estará disponível em `http://localhost:8000`

#### 5. Executar migração no banco local

1. Acesse `http://localhost:8000`
2. Vá em SQL Editor
3. Execute o script `migrations/001_initial_schema.sql`

#### 6. Configurar backend para produção

Edite o `.env` do backend:

```env
NODE_ENV=production
PORT=3001
CORS_ORIGIN=http://ip-do-servidor:5173

SUPABASE_URL=http://localhost:8000
SUPABASE_SERVICE_KEY=sua-chave-service-local
```

#### 7. Executar backend

```bash
npm run build
npm start
```

### Opção 2: Manter Supabase Cloud

Se preferir manter o Supabase na nuvem (mais simples):

1. Mantenha as mesmas credenciais do desenvolvimento
2. Configure `NODE_ENV=production` no `.env`
3. Execute `npm run build && npm start`

---

## 🔒 Segurança

### Boas Práticas

✅ **Nunca exponha a `SERVICE_KEY` no frontend**
✅ Use HTTPS em produção
✅ Configure firewall no servidor
✅ Mantenha as dependências atualizadas
✅ Use senhas fortes no PostgreSQL
✅ Faça backups regulares do banco

### Backup do Banco de Dados

```bash
# Supabase Cloud: Use o painel web (Settings > Database > Backups)

# Supabase Self-hosted:
docker exec supabase-db pg_dump -U postgres postgres > backup.sql
```

---

## 🐛 Troubleshooting

### Erro: "Cannot find module '@supabase/supabase-js'"

```bash
npm install
```

### Erro: "SUPABASE_URL is required"

Verifique se o arquivo `.env` existe e está configurado corretamente.

### Erro ao conectar com o banco

1. Verifique se as credenciais estão corretas
2. Verifique se o projeto Supabase está ativo
3. Teste a conexão no painel do Supabase

### Porta 3001 já está em uso

Altere a porta no `.env`:

```env
PORT=3002
```

---

## 📚 Documentação Adicional

- [Supabase Docs](https://supabase.com/docs)
- [Express.js Guide](https://expressjs.com/en/guide/routing.html)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

---

## 👥 Suporte

Para dúvidas ou problemas:

1. Verifique a seção [Troubleshooting](#troubleshooting)
2. Consulte os logs do servidor
3. Entre em contato com a equipe de desenvolvimento

---

## 📝 Licença

MIT

---

**Desenvolvido por Bree** 🚀
