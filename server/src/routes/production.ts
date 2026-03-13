/**
 * ROTAS DE PRODUÇÃO
 * 
 * Define todas as rotas relacionadas aos apontamentos de produção.
 * Gerencia sessões, logs, pausas e histórico.
 * 
 * @module routes/production
 */

import { Router, Request, Response } from 'express';
import * as productionService from '../services/productionService.js';
import {
  StartSessionDTO,
  LogProductionDTO,
  AssembleDTO,
  PauseOperationDTO,
  ResumeOperationDTO,
  FinishSessionDTO
} from '../types/index.js';

const router: Router = Router();

/**
 * POST /api/production/start-session
 * Inicia uma nova sessão de trabalho
 */
router.post('/start-session', async (req: Request, res: Response) => {
  try {
    const data: StartSessionDTO = req.body;
    
    // Validação básica
    if (!data.stationId || !data.operatorId || !data.projectId) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: stationId, operatorId, projectId'
      });
    }
    
    const result = await productionService.startSession(data);
    
    res.json({
      success: true,
      data: result,
      message: 'Sessão iniciada com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao iniciar sessão:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao iniciar sessão'
    });
    return;
  }
});

/**
 * POST /api/production/log
 * Registra um apontamento de produção
 */
router.post('/log', async (req: Request, res: Response) => {
  try {
    const data: LogProductionDTO = req.body;
    
    // Validação básica
    if (!data.stationId || !data.action) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: stationId, action'
      });
    }
    
    const result = await productionService.logProduction(data);
    
    res.json({
      success: true,
      data: result,
      message: 'Apontamento registrado com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao registrar apontamento:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao registrar apontamento'
    });
    return;
  }
});

/**
 * POST /api/production/pause
 * Pausa uma operação em andamento
 */
router.post('/pause', async (req: Request, res: Response) => {
  try {
    const data: PauseOperationDTO = req.body;
    
    // Validação básica
    if (!data.sessionId || !data.stationId) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: sessionId, stationId'
      });
    }
    
    const result = await productionService.pauseOperation(data);
    
    res.json({
      success: true,
      data: result,
      message: 'Operação pausada com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao pausar operação:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao pausar operação'
    });
    return;
  }
});

/**
 * POST /api/production/resume
 * Retoma uma operação pausada
 */
router.post('/resume', async (req: Request, res: Response) => {
  try {
    const data: ResumeOperationDTO = req.body;
    
    // Validação básica
    if (!data.sessionId || !data.downtimeEventId) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: sessionId, downtimeEventId'
      });
    }
    
    await productionService.resumeOperation(data);
    
    res.json({
      success: true,
      message: 'Operação retomada com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao retomar operação:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao retomar operação'
    });
    return;
  }
});

/**
 * POST /api/production/finish-session
 * Finaliza uma sessão de trabalho
 */
router.post('/finish-session', async (req: Request, res: Response) => {
  try {
    const data: FinishSessionDTO = req.body;
    
    // Validação básica
    if (!data.sessionId || !data.stationId) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: sessionId, stationId'
      });
    }
    
    await productionService.finishSession(data);
    
    res.json({
      success: true,
      message: 'Sessão finalizada com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao finalizar sessão:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao finalizar sessão'
    });
    return;
  }
});

/**
 * POST /api/production/assemble
 * Registra uma operação de montagem
 */
router.post('/assemble', async (req: Request, res: Response) => {
  try {
    const data: AssembleDTO = req.body;
    
    // Validação básica
    if (!data.sessionId || !data.stationId || !data.projectId) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: sessionId, stationId, projectId'
      });
    }
    
    const result = await productionService.registerAssembly(data);
    
    res.json({
      success: true,
      data: result,
      message: 'Montagem registrada com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao registrar montagem:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao registrar montagem'
    });
    return;
  }
});

/**
 * GET /api/production/active-sessions/:operatorId
 * Busca sessões ativas de um operador
 */
router.get('/active-sessions/:operatorId', async (req: Request, res: Response) => {
  try {
    const { operatorId } = req.params;
    
    if (!operatorId) {
      return res.status(400).json({
        success: false,
        error: 'operatorId é obrigatório'
      });
    }
    
    const result = await productionService.getActiveSessions(operatorId);
    
    res.json({
      success: true,
      data: result,
      count: result.length
    });
    return;
  } catch (error: any) {
    console.error('Erro ao buscar sessões ativas:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar sessões ativas'
    });
    return;
  }
});

/**
 * POST /api/production/heartbeat
 * Atualiza o heartbeat de uma sessão ativa
 * 
 * Body:
 * - sessionId: string
 */
router.post('/heartbeat', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'sessionId é obrigatório'
      });
    }
    
    await productionService.updateHeartbeat(sessionId);
    
    res.json({
      success: true,
      message: 'Heartbeat atualizado'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao atualizar heartbeat:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao atualizar heartbeat'
    });
    return;
  }
});

/**
 * GET /api/production/next-serial/:projectId
 * Busca o próximo número de série que será gerado
 * 
 * Params:
 * - projectId: string (formato: PI-ITEM, ex: 55123-01)
 */
router.get('/next-serial/:projectId', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    
    if (!projectId) {
      return res.status(400).json({
        success: false,
        error: 'projectId é obrigatório'
      });
    }
    
    // Buscar última sequência
    const prefix = projectId;
    // ✅ Usar / como separador para núcleos
    const lastSeq = await productionService.getLastSequence(projectId, prefix, '/');
    const nextSeq = lastSeq + 1;
    const nextSerial = `${prefix}/${String(nextSeq).padStart(4, '0')}`;
    
    res.json({
      success: true,
      data: {
        projectId,
        lastSequence: lastSeq,
        nextSequence: nextSeq,
        nextSerial
      }
    });
    return;
  } catch (error: any) {
    console.error('Erro ao buscar próximo serial:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar próximo serial'
    });
    return;
  }
});

/**
 * GET /api/production/history
 * Busca histórico de produção com filtros
 * 
 * Query params:
 * - stationId: string
 * - projectId: string
 * - operatorId: string
 * - startDate: string (ISO)
 * - endDate: string (ISO)
 * - limit: number
 */
router.get('/history', async (req: Request, res: Response) => {
  try {
    const filters = {
      stationId: req.query.stationId as string,
      projectId: req.query.projectId as string,
      operatorId: req.query.operatorId as string,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      limit: req.query.limit ? parseInt(req.query.limit as string) : 100
    };
    
    const result = await productionService.getProductionHistory(filters);
    
    res.json({
      success: true,
      data: result,
      count: result.length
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
 * GET /api/production/validate-item/:itemCode/:projectId
 * Valida se um item pertence ao projeto e está na estação correta
 * 
 * Params:
 * - itemCode: string (código do item a validar)
 * - projectId: string (formato: PI-ITEM, ex: 99999-01)
 */
router.get('/validate-item/:itemCode/:projectId', async (req: Request, res: Response) => {
  try {
    const { itemCode, projectId } = req.params;
    const { stationId } = req.query;
    
    if (!itemCode || !projectId) {
      return res.status(400).json({
        success: false,
        error: 'itemCode e projectId são obrigatórios'
      });
    }
    
    const result = await productionService.validateItemForProject(
      itemCode, 
      projectId,
      stationId as string
    );
    
    res.json({
      success: true,
      data: result
    });
    return;
  } catch (error: any) {
    console.error('Erro ao validar item:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao validar item'
    });
    return;
  }
});

export default router;
