# ============================================
# MULTI-STAGE DOCKERFILE - SISTEMA MES
# Container único: Backend Express + Frontend React
# ============================================

# ============================================
# STAGE 1: Build Frontend
# ============================================
FROM node:20-alpine AS frontend-builder

WORKDIR /app

# Copia package files do frontend
COPY package*.json ./

# Instala dependências (incluindo dev para build)
# --include=dev garante instalação das devDeps mesmo com NODE_ENV=production
RUN npm ci --include=dev --ignore-scripts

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
RUN npm run build

# ============================================
# STAGE 2: Build Backend
# ============================================
FROM node:20-alpine AS backend-builder

WORKDIR /app

# Copia package files do backend
COPY server/package*.json ./

# Instala dependências (incluindo dev para compilar TypeScript)
# --include=dev garante instalação das devDeps mesmo com NODE_ENV=production
RUN npm ci --include=dev --ignore-scripts

# Copia código fonte do backend
COPY server/tsconfig.json ./
COPY server/src/ ./src/

# Compila TypeScript para JavaScript
RUN npm run build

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

# Copia package files do backend
COPY server/package*.json ./

# Instala APENAS dependências de produção
RUN npm ci --only=production --ignore-scripts && \
    npm cache clean --force

# Copia backend compilado do stage anterior
COPY --from=backend-builder /app/dist ./dist

# Copia frontend buildado do stage anterior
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
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Comando de inicialização
CMD ["node", "dist/index.js"]
