# 🐳 Docker - Guia Rápido

## 📦 Estrutura dos Arquivos

```
track-prod/
├── Dockerfile              # Build multi-stage otimizado
├── .dockerignore          # Arquivos excluídos do build
├── docker-compose.yml     # Teste local (opcional)
└── DEPLOY-COOLIFY.md      # Guia completo de deploy
```

---

## 🚀 Quick Start

### 1. Build da Imagem
```bash
docker build -t track-prod:latest .
```

### 2. Executar Container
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

### 3. Verificar Status
```bash
# Logs
docker logs -f track-prod

# Health check
curl http://localhost:3001/health

# Inspecionar
docker exec -it track-prod sh
```

---

## 🧪 Testar com Docker Compose

### Iniciar
```bash
# Build e start
docker-compose up --build

# Em background
docker-compose up -d
```

### Parar
```bash
docker-compose down
```

### Logs
```bash
docker-compose logs -f
```

---

## 📊 Informações da Imagem

### Tamanho
```bash
docker images track-prod
# Esperado: ~150-200MB
```

### Camadas
```bash
docker history track-prod:latest
```

### Inspeção
```bash
docker inspect track-prod:latest
```

---

## 🔧 Variáveis de Ambiente

### Obrigatórias
```bash
NODE_ENV=production          # Modo de produção
PORT=3001                    # Porta do servidor
CORS_ORIGIN=https://seu.com  # Origem CORS
```

### Supabase
```bash
SUPABASE_URL=https://...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_KEY=...
```

### Opcional
```bash
LOG_LEVEL=info              # error, warn, info, debug
REQUEST_TIMEOUT=30000       # ms
RATE_LIMIT_MAX=100          # requisições/min
```

---

## 🏗️ Build Multi-Stage

### Stage 1: Frontend Builder
- Base: `node:20-alpine`
- Instala deps do frontend
- Executa `npm run build`
- Output: `dist/` (assets estáticos)

### Stage 2: Backend Builder
- Base: `node:20-alpine`
- Instala deps do backend
- Compila TypeScript → JavaScript
- Output: `dist/` (código compilado)

### Stage 3: Production Runtime
- Base: `node:20-alpine` (limpa)
- Copia apenas arquivos necessários
- User não-root (segurança)
- Tamanho final: ~150MB

---

## 🎯 Otimizações Implementadas

### ✅ Cache de Layers
```dockerfile
# Copia package*.json PRIMEIRO
COPY package*.json ./
RUN npm ci

# Depois copia código fonte
COPY src/ ./src/
```
Resultado: Rebuild mais rápido se deps não mudaram

### ✅ Build Args (se necessário)
```bash
docker build \
  --build-arg NODE_ENV=production \
  -t track-prod:latest .
```

### ✅ .dockerignore
Exclui:
- `node_modules/` (reinstalado)
- `.git/` (desnecessário)
- `docs/` (não precisa em prod)
- Arquivos de teste

Resultado: Build 50%+ mais rápido

---

## 🔒 Segurança

### ✅ Implementado

1. **User não-root**
   ```dockerfile
   RUN adduser -S nodejs -u 1001
   USER nodejs
   ```

2. **Healthcheck**
   ```dockerfile
   HEALTHCHECK CMD node -e "..."
   ```

3. **Image mínima**
   - Alpine Linux (5MB base)
   - Apenas runtime, sem build tools

4. **Variáveis de ambiente**
   - Nunca hardcoded no Dockerfile
   - Passadas em runtime

---

## 📈 Performance

### Tempo de Build
- **Primeira vez**: 3-5 minutos
- **Com cache**: 30-60 segundos
- **Mudança apenas código**: 10-20 segundos

### Tamanho Final
- **Sem otimização**: 800MB-1GB
- **Com multi-stage**: 150-200MB
- **Compressão**: 80% menor

### Startup Time
- **Cold start**: 3-5 segundos
- **Com healthcheck**: 5-8 segundos

---

## 🐛 Debug

### Container não inicia
```bash
# Logs detalhados
docker logs --tail 100 track-prod

# Entrar no container
docker exec -it track-prod sh

# Verificar arquivos
ls -la /app
ls -la /app/public
ls -la /app/dist
```

### Build falha
```bash
# Build verbose
docker build --no-cache --progress=plain -t track-prod:latest .

# Verificar stage específico
docker build --target frontend-builder -t test .
```

### Port binding error
```bash
# Verificar porta em uso
netstat -ano | findstr :3001

# Usar porta diferente
docker run -p 8080:3001 ...
```

---

## 🌐 Deploy em Produção

### Coolify (Recomendado)
Ver: [DEPLOY-COOLIFY.md](./DEPLOY-COOLIFY.md)

### Docker Hub
```bash
# Tag
docker tag track-prod:latest usuario/track-prod:latest

# Push
docker push usuario/track-prod:latest

# Pull em produção
docker pull usuario/track-prod:latest
```

### Registry Privado
```bash
# Tag para registry
docker tag track-prod:latest registry.empresa.com/track-prod:latest

# Login
docker login registry.empresa.com

# Push
docker push registry.empresa.com/track-prod:latest
```

---

## 🔄 CI/CD

### GitHub Actions (exemplo)
```yaml
name: Build and Deploy

on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Build Docker image
        run: docker build -t track-prod:${{ github.sha }} .
      
      - name: Push to registry
        run: |
          docker login -u ${{ secrets.DOCKER_USER }} -p ${{ secrets.DOCKER_PASS }}
          docker push track-prod:${{ github.sha }}
```

---

## 📚 Comandos Úteis

### Limpeza
```bash
# Remove container
docker rm -f track-prod

# Remove imagem
docker rmi track-prod:latest

# Limpa tudo não usado
docker system prune -a
```

### Monitoramento
```bash
# Stats em tempo real
docker stats track-prod

# Top processes
docker top track-prod

# Events
docker events --filter container=track-prod
```

### Backup
```bash
# Export imagem
docker save track-prod:latest | gzip > track-prod.tar.gz

# Import imagem
docker load < track-prod.tar.gz
```

---

## ❓ FAQ

### P: Por que multi-stage?
**R:** Reduz tamanho final da imagem em 80%+. Imagem menor = deploy mais rápido.

### P: Por que Alpine?
**R:** Base mínima (5MB) com segurança. Node.js Alpine tem tudo que precisamos.

### P: Posso usar Node 18?
**R:** Sim, mas Node 20 é recomendado (LTS atual, melhor performance).

### P: Como atualizar?
**R:** 
1. Git pull
2. `docker-compose down`
3. `docker-compose up --build`

### P: Logs ocupam muito espaço?
**R:** Configure log rotation no docker-compose.yml (já incluído).

---

## 📞 Suporte

- **Issues**: Problemas com build/deploy
- **Docs**: Docker, Coolify, Supabase
- **Community**: Docker forums, Stack Overflow

---

**🚀 Happy Deploying!**
