/**
 * ROTAS DE OPERADORES
 * 
 * Define todas as rotas relacionadas aos operadores da linha de produção.
 * Gerencia CRUD completo e consultas de performance.
 * 
 * @module routes/operators
 */

import { Router, Request, Response } from 'express';
import * as operatorService from '../services/operatorService.js';

const router: Router = Router();

/**
 * GET /api/operators
 * Lista todos os operadores
 * 
 * Query params:
 * - activeOnly: boolean (default: true)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const activeOnly = req.query.activeOnly !== 'false';
    const operators = await operatorService.getAllOperators(activeOnly);
    
    res.json({
      success: true,
      data: operators,
      count: operators.length
    });
  } catch (error: any) {
    console.error('Erro ao listar operadores:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar operadores'
    });
  }
});

/**
 * GET /api/operators/active
 * Lista operadores ativos
 * 
 * Query params:
 * - stationId: string (opcional) - Filtra operadores por estação
 */
router.get('/active', async (req: Request, res: Response) => {
  try {
    const stationId = req.query.stationId as string | undefined;
    const operators = await operatorService.getAllOperators(true, stationId);
    
    res.json({
      success: true,
      data: operators,
      count: operators.length
    });
  } catch (error: any) {
    console.error('Erro ao listar operadores ativos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar operadores ativos'
    });
  }
});

/**
 * GET /api/operators/:id
 * Busca um operador específico por ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const operator = await operatorService.getOperatorById(id);
    
    res.json({
      success: true,
      data: operator
    });
  } catch (error: any) {
    console.error('Erro ao buscar operador:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao buscar operador'
    });
  }
});

/**
 * GET /api/operators/badge/:badge
 * Busca um operador por crachá
 */
router.get('/badge/:badge', async (req: Request, res: Response) => {
  try {
    const { badge } = req.params;
    if (!badge) {
      res.status(400).json({ success: false, error: 'Badge é obrigatório' });
      return;
    }
    const operator = await operatorService.getOperatorByBadge(badge);
    
    res.json({
      success: true,
      data: operator
    });
  } catch (error: any) {
    console.error('Erro ao buscar operador por crachá:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao buscar operador'
    });
  }
});

/**
 * GET /api/operators/:id/performance
 * Calcula a performance de um operador
 * 
 * Query params:
 * - startDate: string (ISO date)
 * - endDate: string (ISO date)
 */
router.get('/:id/performance', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    
    const performance = await operatorService.getOperatorPerformance(id, startDate, endDate);
    
    res.json({
      success: true,
      data: performance
    });
  } catch (error: any) {
    console.error('Erro ao calcular performance:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao calcular performance'
    });
  }
});

/**
 * POST /api/operators
 * Cria um novo operador
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, badge } = req.body;
    
    // Validação básica
    if (!name || !badge) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: name, badge'
      });
    }
    
    const operator = await operatorService.createOperator({ name, badge });
    
    res.status(201).json({
      success: true,
      data: operator,
      message: 'Operador criado com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao criar operador:', error);
    const statusCode = error.message.includes('já existe') ? 409 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao criar operador'
    });
    return;
  }
});

/**
 * PUT /api/operators/:id
 * Atualiza um operador existente
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const { name, badge } = req.body;
    
    const operator = await operatorService.updateOperator(id, { name, badge });
    
    res.json({
      success: true,
      data: operator,
      message: 'Operador atualizado com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao atualizar operador:', error);
    let statusCode = 500;
    if (error.message.includes('não encontrado')) statusCode = 404;
    if (error.message.includes('já existe')) statusCode = 409;
    
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao atualizar operador'
    });
  }
});

/**
 * DELETE /api/operators/:id
 * Desativa um operador (soft delete)
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    
    await operatorService.deactivateOperator(id);
    
    res.json({
      success: true,
      message: 'Operador desativado com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao desativar operador:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao desativar operador'
    });
  }
});

/**
 * POST /api/operators/:id/reactivate
 * Reativa um operador desativado
 */
router.post('/:id/reactivate', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const operator = await operatorService.reactivateOperator(id);
    
    res.json({
      success: true,
      data: operator,
      message: 'Operador reativado com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao reativar operador:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao reativar operador'
    });
  }
});

export default router;
