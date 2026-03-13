/**
 * ROTAS DE ALERTAS
 * 
 * Define todas as rotas relacionadas aos alertas do sistema.
 * Gerencia criação, listagem e reconhecimento de alertas.
 * 
 * @module routes/alerts
 */

import { Router, Request, Response } from 'express';
import * as alertService from '../services/alertService.js';

const router: Router = Router();

/**
 * GET /api/alerts
 * Lista todos os alertas
 * 
 * Query params:
 * - stationId: string
 * - acknowledged: boolean
 * - limit: number
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string,
      acknowledged: req.query.acknowledged === 'true' ? true : req.query.acknowledged === 'false' ? false : undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
    };
    
    const alerts = await alertService.getAllAlerts(filters);
    
    res.json({
      success: true,
      data: alerts,
      count: alerts.length
    });
  } catch (error: any) {
    console.error('Erro ao listar alertas:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar alertas'
    });
  }
});

/**
 * GET /api/alerts/active
 * Lista apenas alertas ativos (não reconhecidos)
 * 
 * Query params:
 * - stationId: string
 * - severity: string
 * - type: string
 */
router.get('/active', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string,
      severity: req.query.severity as string,
      type: req.query.type as string
    };
    
    const alerts = await alertService.getActiveAlerts(filters);
    
    res.json({
      success: true,
      data: alerts,
      count: alerts.length
    });
  } catch (error: any) {
    console.error('Erro ao listar alertas ativos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar alertas ativos'
    });
  }
});

/**
 * POST /api/alerts
 * Cria um novo alerta manualmente
 * 
 * Body:
 * - type: 'bottleneck' | 'quality' | 'batch_complete' | 'downtime' | 'custom'
 * - severity: 'low' | 'medium' | 'high' | 'critical'
 * - title: string
 * - message: string
 * - stationId?: string
 * - projectId?: string
 * - workItemId?: string
 * - batchId?: string
 * - metadata?: object
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { type, severity, title, message, stationId, projectId, workItemId, batchId, metadata } = req.body;
    
    // Validações
    if (!type || !severity || !title || !message) {
      res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: type, severity, title, message'
      });
      return;
    }
    
    const validTypes = ['bottleneck', 'quality', 'batch_complete', 'downtime', 'custom'];
    if (!validTypes.includes(type)) {
      res.status(400).json({
        success: false,
        error: `Tipo inválido. Use: ${validTypes.join(', ')}`
      });
      return;
    }
    
    const validSeverities = ['low', 'medium', 'high', 'critical'];
    if (!validSeverities.includes(severity)) {
      res.status(400).json({
        success: false,
        error: `Severidade inválida. Use: ${validSeverities.join(', ')}`
      });
      return;
    }
    
    const alert = await alertService.createAlert({
      type,
      severity,
      title,
      message,
      stationId,
      projectId,
      workItemId,
      batchId,
      metadata
    });
    
    res.status(201).json({
      success: true,
      data: alert
    });
  } catch (error: any) {
    console.error('Erro ao criar alerta:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao criar alerta'
    });
  }
});

/**
 * POST /api/alerts/:id/acknowledge
 * Reconhece um alerta
 * 
 * Body:
 * - operatorId: string
 */
router.post('/:id/acknowledge', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { operatorId } = req.body;
    
    if (!id) {
      res.status(400).json({
        success: false,
        error: 'ID do alerta é obrigatório'
      });
      return;
    }
    
    if (!operatorId) {
      res.status(400).json({
        success: false,
        error: 'ID do operador é obrigatório'
      });
      return;
    }
    
    const alert = await alertService.acknowledgeAlert(id, operatorId);
    
    res.json({
      success: true,
      data: alert
    });
  } catch (error: any) {
    console.error('Erro ao reconhecer alerta:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao reconhecer alerta'
    });
  }
});

/**
 * POST /api/alerts/auto-detect
 * Executa detecção automática de alertas
 * 
 * Detecta:
 * - Gargalos (fila > 10 itens)
 * - Problemas de qualidade (taxa de falha > 10%)
 * - Lotes concluídos (últimos 5 minutos)
 */
router.post('/auto-detect', async (_req: Request, res: Response) => {
  try {
    const results = await alertService.runAutoDetection();
    
    const totalCreated = 
      results.bottlenecks.length + 
      results.qualityIssues.length + 
      results.batchCompletions.length;
    
    res.json({
      success: true,
      data: results,
      summary: {
        totalCreated,
        bottlenecks: results.bottlenecks.length,
        qualityIssues: results.qualityIssues.length,
        batchCompletions: results.batchCompletions.length
      }
    });
  } catch (error: any) {
    console.error('Erro ao executar detecção automática:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao executar detecção automática'
    });
  }
});

/**
 * POST /api/alerts/detect-bottlenecks
 * Detecta apenas gargalos
 */
router.post('/detect-bottlenecks', async (_req: Request, res: Response) => {
  try {
    const alerts = await alertService.autoDetectBottlenecks();
    
    res.json({
      success: true,
      data: alerts,
      count: alerts.length
    });
  } catch (error: any) {
    console.error('Erro ao detectar gargalos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao detectar gargalos'
    });
  }
});

/**
 * POST /api/alerts/detect-quality
 * Detecta apenas problemas de qualidade
 */
router.post('/detect-quality', async (_req: Request, res: Response) => {
  try {
    const alerts = await alertService.autoDetectQualityIssues();
    
    res.json({
      success: true,
      data: alerts,
      count: alerts.length
    });
  } catch (error: any) {
    console.error('Erro ao detectar problemas de qualidade:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao detectar problemas de qualidade'
    });
  }
});

/**
 * POST /api/alerts/check-batches
 * Verifica lotes concluídos
 */
router.post('/check-batches', async (_req: Request, res: Response) => {
  try {
    const alerts = await alertService.checkBatchCompletions();
    
    res.json({
      success: true,
      data: alerts,
      count: alerts.length
    });
  } catch (error: any) {
    console.error('Erro ao verificar lotes:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao verificar lotes'
    });
  }
});

export default router;
