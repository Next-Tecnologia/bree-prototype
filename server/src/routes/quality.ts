/**
 * ROTAS DE QUALIDADE
 * 
 * Define todas as rotas relacionadas ao controle de qualidade.
 * Gerencia testes, registros e análises de falhas.
 * 
 * @module routes/quality
 */

import { Router, Request, Response } from 'express';
import * as qualityService from '../services/qualityService.js';
import { QualityTestDTO } from '../types/index.js';

const router: Router = Router();

/**
 * POST /api/quality/test
 * Registra um teste de qualidade
 */
router.post('/test', async (req: Request, res: Response) => {
  try {
    const testData: QualityTestDTO = req.body;
    const record = await qualityService.registerTest(testData);
    
    res.status(201).json({
      success: true,
      data: record,
      message: 'Teste registrado com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao registrar teste:', error);
    res.status(400).json({
      success: false,
      error: error.message || 'Erro ao registrar teste'
    });
  }
});

/**
 * GET /api/quality/records
 * Lista registros de qualidade com filtros opcionais
 * 
 * Query params:
 * - stationId: string (opcional)
 * - result: 'approved' | 'rejected' (opcional)
 * - startDate: string ISO (opcional)
 * - endDate: string ISO (opcional)
 * - limit: number (opcional)
 */
router.get('/records', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string | undefined,
      result: req.query.result as 'approved' | 'rejected' | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
    };

    const records = await qualityService.getQualityRecords(filters);
    
    res.json({
      success: true,
      data: records,
      count: records.length
    });
  } catch (error: any) {
    console.error('Erro ao listar registros:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar registros'
    });
  }
});

/**
 * GET /api/quality/failures
 * Análise de falhas (Pareto)
 * 
 * Query params:
 * - stationId: string (opcional)
 * - startDate: string ISO (opcional)
 * - endDate: string ISO (opcional)
 */
router.get('/failures', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined
    };

    const analysis = await qualityService.getFailureAnalysis(filters);
    
    res.json({
      success: true,
      data: analysis
    });
  } catch (error: any) {
    console.error('Erro ao analisar falhas:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao analisar falhas'
    });
  }
});

/**
 * GET /api/quality/ftt
 * Calcula First Time Through (FTT)
 * 
 * Query params:
 * - stationId: string (opcional)
 * - startDate: string ISO (opcional)
 * - endDate: string ISO (opcional)
 */
router.get('/ftt', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined
    };

    const fttData = await qualityService.calculateFTT(filters);
    
    res.json({
      success: true,
      data: fttData
    });
  } catch (error: any) {
    console.error('Erro ao calcular FTT:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao calcular FTT'
    });
  }
});

/**
 * GET /api/quality/defects
 * Busca defeitos agrupados por tipo
 * 
 * Query params:
 * - stationId: string (opcional)
 * - startDate: string ISO (opcional)
 * - endDate: string ISO (opcional)
 */
router.get('/defects', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined
    };

    const defects = await qualityService.getDefectsByType(filters);
    
    res.json({
      success: true,
      data: defects
    });
  } catch (error: any) {
    console.error('Erro ao buscar defeitos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar defeitos'
    });
  }
});

/**
 * GET /api/quality/stats
 * Estatísticas gerais de qualidade
 * 
 * Query params:
 * - stationId: string (opcional)
 * - startDate: string ISO (opcional)
 * - endDate: string ISO (opcional)
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined
    };

    const stats = await qualityService.getQualityStats(filters);
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error: any) {
    console.error('Erro ao buscar estatísticas:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar estatísticas'
    });
  }
});

/**
 * GET /api/quality/work-item/:id/history
 * Histórico de testes de um work_item específico
 */
router.get('/work-item/:id/history', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      res.status(400).json({
        success: false,
        error: 'ID do work item é obrigatório'
      });
      return;
    }
    
    const history = await qualityService.getWorkItemTestHistory(id);
    
    res.json({
      success: true,
      data: history
    });
  } catch (error: any) {
    console.error('Erro ao buscar histórico:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar histórico'
    });
  }
});

export default router;
