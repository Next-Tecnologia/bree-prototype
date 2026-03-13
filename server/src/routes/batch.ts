/**
 * ROTAS DE OPERAÇÕES EM LOTE
 * 
 * Define todas as rotas relacionadas a operações em lote.
 * Gerencia processos como Estufa e Autoclave.
 * 
 * @module routes/batch
 */

import { Router, Request, Response } from 'express';
import * as batchService from '../services/batchService.js';
import { StartBatchDTO, FinishBatchDTO } from '../types/index.js';

const router: Router = Router();

/**
 * POST /api/batch/start
 * Inicia uma operação em lote
 */
router.post('/start', async (req: Request, res: Response) => {
  try {
    const batchData: StartBatchDTO = req.body;
    const batch = await batchService.startBatch(batchData);
    
    res.status(201).json({
      success: true,
      data: batch,
      message: 'Operação em lote iniciada com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao iniciar lote:', error);
    res.status(400).json({
      success: false,
      error: error.message || 'Erro ao iniciar lote'
    });
  }
});

/**
 * POST /api/batch/:id/finish
 * Finaliza uma operação em lote
 */
router.post('/:id/finish', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      res.status(400).json({
        success: false,
        error: 'ID do lote é obrigatório'
      });
      return;
    }
    
    const finishData: FinishBatchDTO = { 
      batchId: id,
      ...req.body 
    };
    const batch = await batchService.finishBatch(finishData);
    
    res.json({
      success: true,
      data: batch,
      message: 'Operação em lote finalizada com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao finalizar lote:', error);
    res.status(400).json({
      success: false,
      error: error.message || 'Erro ao finalizar lote'
    });
  }
});

/**
 * POST /api/batch/:id/cancel
 * Cancela uma operação em lote
 */
router.post('/:id/cancel', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      res.status(400).json({
        success: false,
        error: 'ID do lote é obrigatório'
      });
      return;
    }
    
    const batch = await batchService.cancelBatch(id);
    
    res.json({
      success: true,
      data: batch,
      message: 'Operação em lote cancelada com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao cancelar lote:', error);
    res.status(400).json({
      success: false,
      error: error.message || 'Erro ao cancelar lote'
    });
  }
});

/**
 * GET /api/batch/active
 * Lista operações em lote ativas
 * 
 * Query params:
 * - stationId: string (opcional)
 */
router.get('/active', async (req: Request, res: Response) => {
  try {
    const stationId = req.query.stationId as string | undefined;
    const batches = await batchService.getActiveBatches(stationId);
    
    res.json({
      success: true,
      data: batches,
      count: batches.length
    });
  } catch (error: any) {
    console.error('Erro ao buscar lotes ativos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar lotes ativos'
    });
  }
});

/**
 * GET /api/batch/history
 * Busca histórico de operações em lote
 * 
 * Query params:
 * - stationId: string (opcional)
 * - status: 'in-progress' | 'completed' (opcional)
 * - startDate: string ISO (opcional)
 * - endDate: string ISO (opcional)
 * - limit: number (opcional)
 */
router.get('/history', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string | undefined,
      status: req.query.status as 'in-progress' | 'completed' | undefined,
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
    };

    const batches = await batchService.getBatchHistory(filters);
    
    res.json({
      success: true,
      data: batches,
      count: batches.length
    });
  } catch (error: any) {
    console.error('Erro ao buscar histórico:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar histórico'
    });
  }
});

/**
 * GET /api/batch/:id
 * Busca status de uma operação em lote
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      res.status(400).json({
        success: false,
        error: 'ID do lote é obrigatório'
      });
      return;
    }
    
    const status = await batchService.getBatchStatus(id);
    
    res.json({
      success: true,
      data: status
    });
  } catch (error: any) {
    console.error('Erro ao buscar status do lote:', error);
    res.status(404).json({
      success: false,
      error: error.message || 'Erro ao buscar status do lote'
    });
  }
});

/**
 * GET /api/batch/:id/work-items
 * Busca work_items de uma operação em lote
 */
router.get('/:id/work-items', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      res.status(400).json({
        success: false,
        error: 'ID do lote é obrigatório'
      });
      return;
    }
    
    const workItems = await batchService.getBatchWorkItems(id);
    
    res.json({
      success: true,
      data: workItems,
      count: workItems.length
    });
  } catch (error: any) {
    console.error('Erro ao buscar work items do lote:', error);
    res.status(404).json({
      success: false,
      error: error.message || 'Erro ao buscar work items do lote'
    });
  }
});

export default router;
