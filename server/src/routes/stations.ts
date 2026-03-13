/**
 * ROTAS DE ESTAÇÕES
 * 
 * Define todas as rotas relacionadas às estações de trabalho.
 * Gerencia listagem, atualização e consultas de métricas.
 * 
 * @module routes/stations
 */

import { Router, Request, Response } from 'express';
import * as stationService from '../services/stationService.js';

const router: Router = Router();

/**
 * GET /api/stations
 * Lista todas as estações
 */
router.get('/', async (_req: Request, res: Response) => {
  try {
    const stations = await stationService.getAllStations();
    
    res.json({
      success: true,
      data: stations,
      count: stations.length
    });
  } catch (error: any) {
    console.error('Erro ao listar estações:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar estações'
    });
  }
});

/**
 * GET /api/stations/active
 * Lista apenas estações ativas
 */
router.get('/active', async (_req: Request, res: Response) => {
  try {
    const stations = await stationService.getActiveStations();
    
    res.json({
      success: true,
      data: stations,
      count: stations.length
    });
  } catch (error: any) {
    console.error('Erro ao listar estações ativas:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar estações ativas'
    });
  }
});

/**
 * GET /api/stations/:id
 * Busca uma estação específica por ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const station = await stationService.getStationById(id);
    
    res.json({
      success: true,
      data: station
    });
  } catch (error: any) {
    console.error('Erro ao buscar estação:', error);
    const statusCode = error.message.includes('não encontrada') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao buscar estação'
    });
  }
});

/**
 * GET /api/stations/:id/queue
 * Busca a fila de trabalho de uma estação
 * 
 * Query params:
 * - productionOrderId: string (UUID) - Filtra fila por OP
 */
router.get('/:id/queue', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const productionOrderId = req.query.productionOrderId as string | undefined;
    
    const queue = await stationService.getStationQueue(id, productionOrderId);
    
    res.json({
      success: true,
      data: queue,
      count: queue.length
    });
  } catch (error: any) {
    console.error('Erro ao buscar fila da estação:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar fila da estação'
    });
  }
});

/**
 * GET /api/stations/:id/metrics
 * Calcula métricas de uma estação
 * 
 * Query params:
 * - startDate: string (ISO date)
 * - endDate: string (ISO date)
 */
router.get('/:id/metrics', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    
    const metrics = await stationService.getStationMetrics(id, startDate, endDate);
    
    res.json({
      success: true,
      data: metrics
    });
  } catch (error: any) {
    console.error('Erro ao calcular métricas:', error);
    const statusCode = error.message.includes('não encontrada') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao calcular métricas'
    });
  }
});

/**
 * PUT /api/stations/:id
 * Atualiza uma estação
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const data = req.body;
    
    const station = await stationService.updateStation(id, data);
    
    res.json({
      success: true,
      data: station,
      message: 'Estação atualizada com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao atualizar estação:', error);
    const statusCode = error.message.includes('não encontrada') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao atualizar estação'
    });
  }
});

/**
 * PUT /api/stations/:id/status
 * Atualiza apenas o status de uma estação
 */
router.put('/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const { status } = req.body;
    
    if (!status) {
      return res.status(400).json({
        success: false,
        error: 'Campo obrigatório: status'
      });
    }
    
    if (!['active', 'idle', 'waiting', 'maintenance'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Status inválido. Use: active, idle, waiting ou maintenance'
      });
    }
    
    const station = await stationService.updateStationStatus(id, status);
    
    res.json({
      success: true,
      data: station,
      message: 'Status atualizado com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao atualizar status:', error);
    const statusCode = error.message.includes('não encontrada') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao atualizar status'
    });
    return;
  }
});

/**
 * POST /api/stations/reset-daily
 * Reseta contadores diários de todas as estações
 */
router.post('/reset-daily', async (_req: Request, res: Response) => {
  try {
    await stationService.resetDailyCounters();
    
    res.json({
      success: true,
      message: 'Contadores diários resetados com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao resetar contadores:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao resetar contadores'
    });
  }
});

export default router;
