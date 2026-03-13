/**
 * ROTAS DE MÁQUINAS
 * 
 * Define todas as rotas relacionadas às máquinas e equipamentos.
 * Gerencia CRUD completo e histórico de uso.
 * 
 * @module routes/machines
 */

import { Router, Request, Response } from 'express';
import * as machineService from '../services/machineService.js';

const router: Router = Router();

/**
 * GET /api/machines
 * Lista todas as máquinas
 * 
 * Query params:
 * - stationId: string (filtrar por estação)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const stationId = req.query.stationId as string | undefined;
    const machines = await machineService.getAllMachines(stationId);
    
    res.json({
      success: true,
      data: machines,
      count: machines.length
    });
  } catch (error: any) {
    console.error('Erro ao listar máquinas:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar máquinas'
    });
  }
});

/**
 * GET /api/machines/available
 * Lista apenas máquinas disponíveis
 * 
 * Query params:
 * - stationId: string (filtrar por estação)
 */
router.get('/available', async (req: Request, res: Response) => {
  try {
    const stationId = req.query.stationId as string | undefined;
    const machines = await machineService.getAvailableMachines(stationId);
    
    res.json({
      success: true,
      data: machines,
      count: machines.length
    });
  } catch (error: any) {
    console.error('Erro ao listar máquinas disponíveis:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar máquinas disponíveis'
    });
  }
});

/**
 * GET /api/machines/:id
 * Busca uma máquina específica por ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const machine = await machineService.getMachineById(id);
    
    res.json({
      success: true,
      data: machine
    });
  } catch (error: any) {
    console.error('Erro ao buscar máquina:', error);
    const statusCode = error.message.includes('não encontrada') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao buscar máquina'
    });
  }
});

/**
 * GET /api/machines/:id/history
 * Busca histórico de uso de uma máquina
 * 
 * Query params:
 * - startDate: string (ISO date)
 * - endDate: string (ISO date)
 */
router.get('/:id/history', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;
    
    const history = await machineService.getMachineHistory(id, startDate, endDate);
    
    res.json({
      success: true,
      data: history
    });
  } catch (error: any) {
    console.error('Erro ao buscar histórico:', error);
    const statusCode = error.message.includes('não encontrada') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao buscar histórico'
    });
  }
});

/**
 * POST /api/machines
 * Cria uma nova máquina
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, type, station_id } = req.body;
    
    // Validação básica
    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Campo obrigatório: name'
      });
    }
    
    const machine = await machineService.createMachine({ name, type, station_id });
    
    res.status(201).json({
      success: true,
      data: machine,
      message: 'Máquina criada com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao criar máquina:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao criar máquina'
    });
    return;
  }
});

/**
 * PUT /api/machines/:id
 * Atualiza uma máquina existente
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const { name, type, station_id, status, configuration } = req.body;
    
    const machine = await machineService.updateMachine(id, { name, type, station_id, status, configuration });
    
    res.json({
      success: true,
      data: machine,
      message: 'Máquina atualizada com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao atualizar máquina:', error);
    const statusCode = error.message.includes('não encontrada') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao atualizar máquina'
    });
  }
});

/**
 * PUT /api/machines/:id/status
 * Atualiza apenas o status de uma máquina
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
    
    if (!['available', 'in-use', 'maintenance'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Status inválido. Use: available, in-use ou maintenance'
      });
    }
    
    const machine = await machineService.updateMachineStatus(id, status);
    
    res.json({
      success: true,
      data: machine,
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
 * DELETE /api/machines/:id
 * Remove uma máquina
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    
    await machineService.deleteMachine(id);
    
    res.json({
      success: true,
      message: 'Máquina removida com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao remover máquina:', error);
    let statusCode = 500;
    if (error.message.includes('não encontrada')) statusCode = 404;
    if (error.message.includes('produção registrada')) statusCode = 409;
    
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao remover máquina'
    });
  }
});

export default router;
