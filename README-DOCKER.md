# 🐳 Sistema MES - Instalação Docker/Coolify

## 📋 Visão Geral

Sistema MES (Manufacturing Execution System) para controle de produção de capacitores, containerizado e pronto para deploy no Coolify.

### 🏗️ Arquitetura

```
Container Node.js (Porta 3001)
├─ Frontend: React + Vite + TypeScript
├─ Backend: Node.js + Express + TypeScript
└─ Database: Supabase (PostgreSQL)
```

---

## 🚀 Deploy Rápido (Coolify)

### 1️⃣ Pré-requisitos
- ✅ Coolify instalado
- ✅ Conta Supabase criada
- ✅ Git repository acessível

### 2️⃣ Criar App no Coolify
1. **New Project** → Git Repository
2. Configurar:
   - Branch: `main`
   - Port: `3001`
   - Build Pack: Docker

### 3️⃣ Variáveis de Ambiente
Adicione no Coolify:
```env
NODE_ENV=production
PORT=3001
CORS_ORIGIN=https://seu-dominio.com
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_ANON_KEY=sua-key...
SUPABASE_SERVICE_KEY=sua-key...
```

### 4️⃣ Deploy
- Coolify fará build e deploy automaticamente
- Acesse: `https://seu-dominio.com`

**📖 Guia completo:** [DEPLOY-COOLIFY.md](./DEPLOY-COOLIFY.md)

---

## 🧪 Teste Local

### Opção 1: Docker Compose (Recomendado)
```bash
# 1. Configure variáveis (edite docker-compose.yml)
# 2. Build e start
docker-compose up --build

# 3. Acesse
open http://localhost:3001
```

### Opção 2: Docker CLI
```bash
# Build
docker build -t track-prod:latest .

# Run
docker run -d \
  -p 3001:3001 \
  -e NODE_ENV=production \
  -e CORS_ORIGIN=http://localhost:3001 \
  -e SUPABASE_URL=sua-url \
  -e SUPABASE_ANON_KEY=sua-key \
  -e SUPABASE_SERVICE_KEY=sua-key \
  --name track-prod \
  track-prod:latest

# Logs
docker logs -f track-prod
```

**📖 Comandos detalhados:** [DOCKER.md](./DOCKER.md)

---

## 📁 Arquivos Criados

### 🐳 Docker
- **`Dockerfile`** - Build multi-stage otimizado (3 stages)
- **`.dockerignore`** - Otimização de build
- **`docker-compose.yml`** - Teste local

### 📚 Documentação
- **`DEPLOY-COOLIFY.md`** - Guia completo de deploy (troubleshooting, segurança, etc)
- **`DOCKER.md`** - Referência rápida Docker
- **`README-DOCKER.md`** - Este arquivo
- **`.env.production.example`** - Template de variáveis

### 🔧 Código Modificado
- **`server/src/index.ts`** - Backend serve frontend estático em produção

---

## 🗄️ Setup do Banco de Dados

### 1. Criar Projeto Supabase
1. Acesse https://supabase.com
2. Create New Project
3. Aguarde ~2 minutos

### 2. Executar Migrations
No SQL Editor do Supabase, execute em ordem:
```
server/migrations/001_initial_schema.sql
server/migrations/002_assembly_components.sql
server/migrations/003_products_and_project_times.sql
... (todos os arquivos na ordem numérica)
```

### 3. Obter Credenciais
**Settings → API:**
- URL: `https://xxx.supabase.co`
- anon key: Para frontend
- service_role key: Para backend (⚠️ nunca exponha)

---

## ✅ Checklist de Deploy

### Antes do Deploy
- [ ] Migrations executadas no Supabase
- [ ] Variáveis de ambiente configuradas
- [ ] CORS_ORIGIN com domínio correto
- [ ] Build local testado: `docker-compose up`

### Durante o Deploy
- [ ] Build concluído sem erros
- [ ] Container iniciado (health check ok)
- [ ] Logs sem erros críticos

### Após o Deploy
- [ ] Frontend acessível: `https://seu-dominio.com`
- [ ] API respondendo: `https://seu-dominio.com/health`
- [ ] Login funcionando
- [ ] Estações carregando

---

## 🔍 Troubleshooting

### ❌ Container não inicia
```bash
# Verifique logs no Coolify ou:
docker logs track-prod

# Causas comuns:
# - Variáveis de ambiente faltando
# - Erro de conexão Supabase
# - Porta já em uso
```

### ❌ CORS Error
```bash
# Verifique se CORS_ORIGIN está correto
# Deve ser o domínio EXATO (com https://)
```

### ❌ Frontend 404
```bash
# Verifique se NODE_ENV=production está setado
docker exec -it <container> env | grep NODE_ENV
```

**📖 Troubleshooting completo:** [DEPLOY-COOLIFY.md](./DEPLOY-COOLIFY.md#-troubleshooting)

---

## 📊 Especificações Técnicas

### Container
- **Base Image:** node:20-alpine
- **Tamanho:** ~150-200MB
- **Build Time:** 3-5 min (primeira vez), 30-60s (com cache)
- **Startup Time:** 3-5 segundos
- **Port:** 3001

### Recursos Recomendados
- **CPU:** 1 core (mínimo)
- **RAM:** 512MB (mínimo), 1GB (recomendado)
- **Storage:** 500MB (app + logs)

### Segurança
- ✅ User não-root
- ✅ HTTPS (via Coolify)
- ✅ Helmet.js (security headers)
- ✅ CORS configurável
- ✅ Healthcheck integrado

---

## 🔄 Atualização

### Automática (Git)
```bash
# 1. Commit + Push
git add .
git commit -m "Update"
git push

# 2. Coolify redeploy automático
```

### Manual
```bash
# No Coolify: botão "Redeploy"
```

### Rollback
```bash
# No Coolify: "Deployments" → selecione versão → "Rollback"
```

---

## 📈 Monitoramento

### Health Check
```bash
curl https://seu-dominio.com/health
```

Resposta esperada:
```json
{
  "status": "ok",
  "timestamp": "2026-02-03T12:00:00.000Z",
  "environment": "production"
}
```

### Logs
- Coolify: Dashboard → Logs
- Docker: `docker logs -f track-prod`

### Métricas
- CPU/RAM no dashboard Coolify
- Configure alertas para uso > 80%

---

## 🎯 Roadmap

### ✅ Implementado
- [x] Dockerfile otimizado multi-stage
- [x] Docker Compose para testes
- [x] Documentação completa
- [x] Backend serve frontend em produção
- [x] Healthcheck integrado
- [x] Segurança (user não-root)

### 🔮 Próximos Passos
- [ ] GitHub Actions (CI/CD)
- [ ] Migrations automáticas no startup
- [ ] Monitoramento avançado (Sentry, etc)
- [ ] Rate limiting na API
- [ ] Backup automático

---

## 📞 Suporte

### Documentação
- **Coolify:** https://coolify.io/docs
- **Docker:** https://docs.docker.com
- **Supabase:** https://supabase.com/docs

### Problemas?
1. Verifique logs do container
2. Consulte [DEPLOY-COOLIFY.md](./DEPLOY-COOLIFY.md)
3. Verifique status do Supabase

---

## 📄 Licença

MIT - Bree

---

## 🎉 Pronto para Produção!

Seu sistema MES está containerizado e otimizado para deploy no Coolify.

**Next Steps:**
1. Configure Supabase
2. Teste local: `docker-compose up`
3. Deploy no Coolify
4. Configure domínio
5. Profit! 🚀

---

**Desenvolvido com ❤️ pela equipe Bree**
