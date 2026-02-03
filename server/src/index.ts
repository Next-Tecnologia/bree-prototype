/**
 * SERVIDOR EXPRESS - ENTRY POINT
 * 
 * Este é o ponto de entrada do servidor backend.
 * Configura o Express, middlewares, rotas e inicia o servidor.
 * 
 * @module index
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { testConnection } from './config/supabase.js';

// Para usar __dirname com ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================
// CONFIGURAÇÃO DE TIMEZONE
// ============================================
// Define o timezone do servidor para horário de Brasília (UTC-3)
// Isso garante que new Date() retorne o horário correto
process.env.TZ = 'America/Sao_Paulo';
console.log('🌍 Timezone configurado:', process.env.TZ);
console.log('⏰ Horário atual do servidor:', new Date().toString());

// Importar rotas
import projectsRouter from './routes/projects.js';
import stationsRouter from './routes/stations.js';
import operatorsRouter from './routes/operators.js';
import machinesRouter from './routes/machines.js';
import productionRouter from './routes/production.js';
import qualityRouter from './routes/quality.js';
import metricsRouter from './routes/metrics.js';
import alertsRouter from './routes/alerts.js';
import batchRouter from './routes/batch.js';
import documentsRouter from './routes/documents.js';
import productsRouter from './routes/products.js';
import materialsRouter from './routes/materials.js';
import productionOrdersRouter from './routes/productionOrders.js';
import workItemsRouter from './routes/workItems.js';
import schedulingRouter from './routes/scheduling.js';
import capacityRouter from './routes/capacity.js';
import advancedSchedulingRouter from './routes/advancedScheduling.js';
import autoclavesRouter from './routes/autoclaves.js';

// Carrega variáveis de ambiente
dotenv.config();

// Configurações
const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

// Cria aplicação Express
const app = express();

// ============================================
// MIDDLEWARES
// ============================================

// Segurança HTTP headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      "frame-ancestors": ["'self'", CORS_ORIGIN],
    },
  },
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// CORS - Permite requisições do frontend
app.use(cors({
  origin: CORS_ORIGIN,
  credentials: true
}));

// Parser de JSON
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logger de requisições (apenas em desenvolvimento)
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ============================================
// ROTAS
// ============================================

// Rota de health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// ============================================
// SERVIR FRONTEND ESTÁTICO (PRODUÇÃO)
// ============================================
// Em produção, serve os arquivos estáticos do frontend React
if (process.env.NODE_ENV === 'production') {
  const publicPath = path.join(__dirname, '..', 'public');
  console.log('📦 Servindo arquivos estáticos do frontend em:', publicPath);
  
  // Serve arquivos estáticos
  app.use(express.static(publicPath, {
    maxAge: '1d', // Cache por 1 dia
    etag: true,
    lastModified: true
  }));
}

// Rotas da API
app.use('/api/projects', projectsRouter);
app.use('/api/stations', stationsRouter);
app.use('/api/operators', operatorsRouter);
app.use('/api/machines', machinesRouter);
app.use('/api/production', productionRouter);
app.use('/api/quality', qualityRouter);
app.use('/api/batch', batchRouter);
app.use('/api/metrics', metricsRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/products', productsRouter);
app.use('/api/materials', materialsRouter);
app.use('/api/production-orders', productionOrdersRouter);
app.use('/api/work-items', workItemsRouter);
app.use('/api/scheduling', schedulingRouter);
app.use('/api/capacity', capacityRouter);
app.use('/api/advanced-scheduling', advancedSchedulingRouter);
app.use('/api', autoclavesRouter);

// ============================================
// FALLBACK PARA SPA (REACT ROUTER)
// ============================================
// Em produção, qualquer rota não-API retorna o index.html do React
// Isso permite que o React Router funcione corretamente
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req: Request, res: Response) => {
    const indexPath = path.join(__dirname, '..', 'public', 'index.html');
    res.sendFile(indexPath, (err) => {
      if (err) {
        console.error('❌ Erro ao enviar index.html:', err);
        res.status(500).json({
          success: false,
          error: 'Erro ao carregar frontend'
        });
      }
    });
  });
} else {
  // Em desenvolvimento, retorna 404 para rotas desconhecidas
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: 'Rota não encontrada',
      path: req.path
    });
  });
}

// ============================================
// TRATAMENTO DE ERROS GLOBAL
// ============================================

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('❌ Erro não tratado:', err);
  
  res.status(500).json({
    success: false,
    error: 'Erro interno do servidor',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// ============================================
// INICIALIZAÇÃO DO SERVIDOR
// ============================================

async function startServer() {
  try {
    // Testa conexão com o banco de dados
    console.log('🔌 Testando conexão com o banco de dados...');
    const isConnected = await testConnection();
    
    if (!isConnected) {
      console.error('❌ Falha ao conectar com o banco de dados!');
      console.error('Verifique as configurações no arquivo .env');
      process.exit(1);
    }
    
    // Inicia o servidor
    app.listen(PORT, () => {
      console.log('');
      console.log('╔════════════════════════════════════════════════════════╗');
      console.log('║                                                        ║');
      console.log('║   🚀 SERVIDOR BACKEND INICIADO COM SUCESSO!           ║');
      console.log('║                                                        ║');
      console.log('╚════════════════════════════════════════════════════════╝');
      console.log('');
      console.log(`📍 Servidor rodando em: http://localhost:${PORT}`);
      console.log(`🌍 Ambiente: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 CORS habilitado para: ${CORS_ORIGIN}`);
      console.log('');
      console.log('📚 Rotas disponíveis:');
      console.log(`   GET  /health                    - Health check`);
      console.log(`   GET  /api/projects              - Lista projetos`);
      console.log(`   GET  /api/stations              - Lista estações`);
      console.log(`   GET  /api/operators             - Lista operadores`);
      console.log(`   GET  /api/machines              - Lista máquinas`);
      console.log(`   POST /api/production/start-session - Inicia sessão`);
      console.log(`   POST /api/production/log        - Registra apontamento`);
      console.log(`   POST /api/quality/test          - Registra teste`);
      console.log(`   GET  /api/metrics/dashboard     - Métricas do dashboard`);
      console.log('');
      console.log('✨ Pronto para receber requisições!');
      console.log('');
    });
    
  } catch (error) {
    console.error('❌ Erro ao iniciar servidor:', error);
    process.exit(1);
  }
}

// Tratamento de erros não capturados
process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled Rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('👋 SIGTERM recebido. Encerrando servidor...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('👋 SIGINT recebido. Encerrando servidor...');
  process.exit(0);
});

// Inicia o servidor
startServer();
