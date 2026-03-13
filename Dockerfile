# ============================================
# MULTI-STAGE DOCKERFILE - SISTEMA MES
# Container único: Backend Express + Frontend React
# Projeto usa pnpm (monorepo com root + server)
# ============================================

# ============================================
# STAGE 1: Build Frontend
# ============================================
FROM node:20-alpine AS frontend-builder

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

WORKDIR /app

# Copia arquivos do workspace pnpm (necessário para install)
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY server/package.json ./server/

# Instala dependências (usa lockfile existente)
RUN pnpm install --frozen-lockfile

# Copia código fonte do frontend
COPY index.html ./
COPY postcss.config.js ./
COPY tailwind.config.js ./
COPY tsconfig.json ./
COPY tsconfig.node.json ./
COPY vite.config.ts ./
COPY public/ ./public/
COPY src/ ./src/

# Build do frontend (gera pasta dist/)
RUN pnpm run build

# ============================================
# STAGE 2: Build Backend
# ============================================
FROM node:20-alpine AS backend-builder

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

WORKDIR /app

# Copia arquivos do workspace pnpm
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY server/package.json server/tsconfig.json ./server/

# Instala dependências
RUN pnpm install --frozen-lockfile

# Copia código fonte do backend
COPY server/src/ ./server/src/

# Compila TypeScript para JavaScript (output: server/dist)
RUN pnpm --filter capacitor-production-backend build

# ============================================
# STAGE 3: Runtime Production
# ============================================
FROM node:20-alpine

# Metadados da imagem
LABEL maintainer="Bree"
LABEL description="Sistema MES - Controle de Produção de Capacitores"
LABEL version="1.0.0"

# Define timezone
ENV TZ=America/Sao_Paulo

# Instala timezone data
RUN apk add --no-cache tzdata

WORKDIR /app

# Copia package.json do backend e instala apenas deps de produção
COPY server/package.json ./
RUN npm install --omit=dev --ignore-scripts && npm cache clean --force

# Copia backend compilado
COPY --from=backend-builder /app/server/dist ./dist

# Copia frontend buildado
COPY --from=frontend-builder /app/dist ./public

# Cria diretório para migrations (caso necessário)
COPY server/migrations ./migrations

# Cria usuário não-root para segurança
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 && \
    chown -R nodejs:nodejs /app

# Muda para usuário não-root
USER nodejs

# Expõe porta
EXPOSE 7001

# Healthcheck
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:7001/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Comando de inicialização
CMD ["node", "dist/index.js"]
