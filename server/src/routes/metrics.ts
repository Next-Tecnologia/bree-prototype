/**
 * ROTAS DE MÉTRICAS E KPIs
 * 
 * Define todas as rotas relacionadas a métricas e indicadores de desempenho.
 * Fornece endpoints para OEE, FTT, Takt Time, gargalos e tendências.
 * 
 * @module routes/metrics
 */

import { Router, Request, Response } from 'express';
import * as metricsService from '../services/metricsService.js';

const router: Router = Router();

/**
 * GET /api/metrics/dashboard
 * Retorna métricas gerais para o dashboard
 * 
 * Query params:
 * - startDate: string (ISO date)
 * - endDate: string (ISO date)
 */
router.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const filters = {
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string
    };
    
    const metrics = await metricsService.getDashboardMetrics(filters);
    
    res.json({
      success: true,
      data: metrics
    });
  } catch (error: any) {
    console.error('Erro ao buscar métricas do dashboard:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar métricas do dashboard'
    });
  }
});

/**
 * GET /api/metrics/oee
 * Calcula OEE (Overall Equipment Effectiveness)
 * 
 * Query params:
 * - startDate: string (ISO date)
 * - endDate: string (ISO date)
 * - stationId: string
 */
router.get('/oee', async (req: Request, res: Response) => {
  try {
    const filters = {
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      stationId: req.query.stationId as string
    };
    
    const oee = await metricsService.calculateOEE(filters);
    
    res.json({
      success: true,
      data: oee
    });
  } catch (error: any) {
    console.error('Erro ao calcular OEE:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao calcular OEE'
    });
  }
});

/**
 * GET /api/metrics/ftt
 * Calcula FTT (First Time Through)
 * 
 * Query params:
 * - startDate: string (ISO date)
 * - endDate: string (ISO date)
 * - stationId: string
 * - projectId: string
 */
router.get('/ftt', async (req: Request, res: Response) => {
  try {
    const filters = {
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      stationId: req.query.stationId as string,
      projectId: req.query.projectId as string
    };
    
    const ftt = await metricsService.calculateFTT(filters);
    
    res.json({
      success: true,
      data: {
        ftt,
        unit: '%'
      }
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
 * GET /api/metrics/takt-time
 * Calcula Takt Time
 * 
 * Query params:
 * - startDate: string (ISO date)
 * - endDate: string (ISO date)
 * - projectId: string
 */
router.get('/takt-time', async (req: Request, res: Response) => {
  try {
    const filters = {
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      projectId: req.query.projectId as string
    };
    
    const taktTime = await metricsService.calculateTaktTime(filters);
    
    res.json({
      success: true,
      data: taktTime
    });
  } catch (error: any) {
    console.error('Erro ao calcular Takt Time:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao calcular Takt Time'
    });
  }
});

/**
 * GET /api/metrics/bottlenecks
 * Detecta gargalos na linha de produção
 */
router.get('/bottlenecks', async (_req: Request, res: Response) => {
  try {
    const bottlenecks = await metricsService.detectBottlenecks();
    
    res.json({
      success: true,
      data: bottlenecks,
      count: bottlenecks.length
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
 * GET /api/metrics/trend
 * Retorna tendência de produção ao longo do tempo
 * 
 * Query params:
 * - period: 'day' | 'week' | 'month' (default: 'week')
 */
router.get('/trend', async (req: Request, res: Response) => {
  try {
    const period = (req.query.period as 'day' | 'week' | 'month') || 'week';
    
    // Validar período
    if (!['day', 'week', 'month'].includes(period)) {
      res.status(400).json({
        success: false,
        error: 'Período inválido. Use: day, week ou month'
      });
      return;
    }
    
    const trend = await metricsService.getProductionTrend(period);
    
    res.json({
      success: true,
      data: trend,
      count: trend.length,
      period
    });
  } catch (error: any) {
    console.error('Erro ao buscar tendência de produção:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar tendência de produção'
    });
  }
});

export default router;
