# 🚀 Guia de Deploy no Coolify

## 📋 Pré-requisitos

- [x] Coolify instalado e configurado
- [x] Conta Supabase com projeto criado
- [x] Domínio configurado (opcional, mas recomendado)
- [x] Repositório Git acessível

---

## 🐳 Arquitetura do Deploy

### Container Único
```
┌─────────────────────────────────────┐
│   Container Node.js (Porta 3001)    │
├─────────────────────────────────────┤
│  /api/*  → Backend Express (API)    │
│  /*      → Frontend React (SPA)     │
└─────────────────────────────────────┘
```

### Build Multi-Stage
- **Stage 1**: Build do Frontend (Vite)
- **Stage 2**: Build do Backend (TypeScript)
- **Stage 3**: Runtime (Node.js Alpine ~150MB)

---

## 📝 Passo a Passo no Coolify

### 1️⃣ Criar Novo Projeto

1. Acesse o Coolify
2. Clique em **"New Project"**
3. Selecione **"Git Repository"**
4. Configure:
   - **Repository URL**: `https://github.com/seu-usuario/track-prod`
   - **Branch**: `main` (ou sua branch principal)
   - **Build Pack**: Docker (Coolify detectará o Dockerfile automaticamente)

### 2️⃣ Configurar Build

1. Na aba **"Build"**, verifique:
   - **Dockerfile Path**: `/Dockerfile` (raiz do projeto)
   - **Docker Context**: `.` (raiz)
   - **Port**: `3001`

2. **Build Arguments** (opcional):
   - Deixe vazio, não precisa de build args

### 3️⃣ Configurar Variáveis de Ambiente

Na aba **"Environment"**, adicione as seguintes variáveis:

#### 🔴 Obrigatórias

```env
NODE_ENV=production
PORT=3001
```

#### 🔵 CORS (configure conforme seu domínio)

```env
# Para domínio personalizado:
CORS_ORIGIN=https://seu-dominio.com

# Para subdomínio Coolify:
CORS_ORIGIN=https://seu-app.coolify.io
```

#### 🟢 Supabase (obtenha em https://supabase.com)

```env
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

> ⚠️ **IMPORTANTE**: Nunca commite essas chaves no Git!

### 4️⃣ Configurar Domínio

#### Opção A: Usar Domínio Coolify
- Coolify gerará automaticamente: `seu-app.coolify.io`
- Configure o `CORS_ORIGIN` com esse domínio

#### Opção B: Domínio Personalizado
1. Vá em **"Domains"**
2. Adicione seu domínio: `producao.suaempresa.com`
3. Configure DNS:
   ```
   Type: A
   Name: producao (ou @)
   Value: IP_DO_COOLIFY
   ```
4. Aguarde propagação (5-30 min)
5. Coolify gerará certificado SSL automaticamente

### 5️⃣ Configurações Avançadas (Opcional)

#### Health Check
```
Path: /health
Port: 3001
Interval: 30s
Timeout: 3s
```

#### Resources Limits
```
CPU: 1 core
Memory: 512MB (mínimo) | 1GB (recomendado)
```

#### Restart Policy
```
Policy: unless-stopped
Max Retries: 3
```

---

## 🔧 Deploy Manual

Se preferir fazer deploy via Docker CLI:

### Build Local
```bash
docker build -t track-prod:latest .
```

### Testar Local
```bash
docker run -d \
  -p 3001:3001 \
  -e NODE_ENV=production \
  -e CORS_ORIGIN=http://localhost:3001 \
  -e SUPABASE_URL=sua-url \
  -e SUPABASE_ANON_KEY=sua-key \
  -e SUPABASE_SERVICE_KEY=sua-key \
  --name track-prod \
  track-prod:latest
```

### Verificar
```bash
# Health check
curl http://localhost:3001/health

# Logs
docker logs -f track-prod
```

---

## 🗄️ Configuração do Banco de Dados

### 1. Criar Projeto no Supabase

1. Acesse https://supabase.com
2. Crie novo projeto
3. Aguarde provisionamento (~2 min)

### 2. Executar Migrations

As migrations estão em: `server/migrations/`

**Via Supabase Dashboard:**
1. Vá em **SQL Editor**
2. Execute cada arquivo `.sql` na ordem:
   - `001_initial_schema.sql`
   - `002_assembly_components.sql`
   - `003_products_and_project_times.sql`
   - ... (ordem numérica)

**Via CLI (após deploy):**
```bash
# SSH no container Coolify
docker exec -it <container-id> sh

# Execute migrations manualmente ou crie script
```

### 3. Obter Credenciais

Em **Settings > API**:
- **URL**: `https://seu-projeto.supabase.co`
- **anon key**: Chave pública
- **service_role key**: Chave privada (⚠️ nunca exponha)

---

## 🔍 Troubleshooting

### ❌ Container não inicia

```bash
# Verificar logs no Coolify
# Ou via Docker CLI:
docker logs <container-name>
```

**Possíveis causas:**
- ❌ Variáveis de ambiente faltando
- ❌ Conexão com Supabase falhou
- ❌ Porta 3001 já em uso

### ❌ Frontend não carrega

**Sintoma:** API funciona em `/api/*` mas `/` retorna 404

**Solução:**
1. Verifique se `NODE_ENV=production` está setado
2. Confirme que `public/` existe no container:
   ```bash
   docker exec -it <container> ls -la /app/public
   ```

### ❌ CORS Error

**Sintoma:** Frontend mostra erro de CORS

**Solução:**
1. Verifique `CORS_ORIGIN` na variável de ambiente
2. Deve ser o domínio **exato** do frontend
3. Inclua protocolo: `https://` (não `http://`)

### ❌ Build falha

**Erro comum:** `npm ci failed`

**Solução:**
1. Verifique se `package-lock.json` existe no repo
2. Certifique-se que não há arquivos corrompidos
3. Teste build local primeiro:
   ```bash
   docker build -t test .
   ```

### ❌ Healthcheck falha

**Sintoma:** Container reinicia constantemente

**Solução:**
1. Verifique se `/health` responde:
   ```bash
   docker exec -it <container> wget -O- http://localhost:3001/health
   ```
2. Ajuste timeout se necessário (Coolify settings)

---

## 📊 Monitoramento

### Logs em Tempo Real
No Coolify, vá em **"Logs"** para ver output do container.

### Métricas
- CPU e memória disponíveis no dashboard
- Configure alertas para uso > 80%

### Health Check Endpoint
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

---

## 🔄 Atualização / Redeploy

### Automático (Git Push)
1. Faça commit das alterações
2. Push para branch configurada
3. Coolify detecta e faz redeploy automático

### Manual
No Coolify, clique em **"Redeploy"**

### Rollback
1. Vá em **"Deployments"**
2. Selecione versão anterior
3. Clique em **"Rollback"**

---

## 🔒 Segurança

### ✅ Checklist

- [x] HTTPS habilitado (Coolify SSL automático)
- [x] Container roda como user não-root
- [x] Variáveis sensíveis em environment (não no código)
- [x] CORS configurado corretamente
- [x] Helmet.js ativo para headers de segurança
- [x] Service role key do Supabase **nunca** exposta no frontend

### 🛡️ Recomendações

1. **Backup Regular**
   - Configure backups automáticos no Supabase
   - Frequência: diária

2. **Monitoramento**
   - Configure alertas de erro no Coolify
   - Monitore uso de recursos

3. **Rate Limiting**
   - Considere adicionar rate limiting na API
   - Protege contra abuso

---

## 📞 Suporte

### Documentação Oficial
- **Coolify**: https://coolify.io/docs
- **Supabase**: https://supabase.com/docs
- **Docker**: https://docs.docker.com

### Problemas Comuns
Se encontrar problemas, verifique:
1. Logs do container no Coolify
2. Status do Supabase (https://status.supabase.com)
3. Configurações de DNS (se usar domínio próprio)

---

## 🎉 Conclusão

Seu sistema MES está agora rodando em produção!

**URLs principais:**
- 🌐 Frontend: `https://seu-dominio.com`
- 🔌 API: `https://seu-dominio.com/api`
- 💚 Health: `https://seu-dominio.com/health`

**Próximos passos:**
1. Configurar backups automáticos
2. Configurar monitoramento de erros
3. Testar todos os fluxos em produção
4. Documentar processos de manutenção

---

**Desenvolvido com ❤️ por Bree**
