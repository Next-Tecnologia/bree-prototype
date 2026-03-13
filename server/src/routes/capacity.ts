/**
 * ROTAS API - CAPACIDADE
 * 
 * Endpoints para gerenciamento de capacidade dos postos de trabalho
 */

import { Router } from 'express';
import * as capacityService from '../services/capacityService.js';

const router: Router = Router();

/**
 * GET /api/capacity
 * Busca todas as configurações de capacidade
 */
router.get('/', async (_req, res) => {
  try {
    const capacities = await capacityService.getAllCapacities();
    res.json({ data: capacities });
  } catch (error: any) {
    console.error('Erro ao buscar capacidades:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/capacity/calculations
 * Calcula capacidade de todos os postos com detalhes
 */
router.get('/calculations', async (_req, res) => {
  try {
    const calculations = await capacityService.calculateAllCapacities();
    res.json({ data: calculations });
  } catch (error: any) {
    console.error('Erro ao calcular capacidades:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/capacity/:stationId
 * Busca configuração de capacidade de um posto específico
 */
router.get('/:stationId', async (req, res) => {
  try {
    const { stationId } = req.params;
    const capacity = await capacityService.getCapacityByStation(stationId);
    
    if (!capacity) {
      res.status(404).json({ error: 'Configuração de capacidade não encontrada' });
      return;
    }
    
    res.json({ data: capacity });
  } catch (error: any) {
    console.error('Erro ao buscar capacidade:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/capacity/:stationId/calculate
 * Calcula capacidade diária de um posto (em minutos)
 */
router.get('/:stationId/calculate', async (req, res) => {
  try {
    const { stationId } = req.params;
    const dailyCapacity = await capacityService.calculateDailyCapacity(stationId);
    res.json({ data: { dailyCapacityMinutes: dailyCapacity, dailyCapacityHours: dailyCapacity / 60 } });
  } catch (error: any) {
    console.error('Erro ao calcular capacidade:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/capacity
 * Cria ou atualiza configuração de capacidade de um posto
 */
router.post('/', async (req, res) => {
  try {
    const capacityData = req.body;
    
    // Validar dados
    const validation = capacityService.validateCapacity(capacityData);
    if (!validation.valid) {
      res.status(400).json({ error: 'Dados inválidos', details: validation.errors });
      return;
    }
    
    const capacity = await capacityService.upsertCapacity(capacityData);
    res.json({ data: capacity });
  } catch (error: any) {
    console.error('Erro ao salvar capacidade:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/capacity/bulk
 * Atualiza múltiplas configurações de capacidade
 */
router.post('/bulk', async (req, res) => {
  try {
    const capacities = req.body;
    
    if (!Array.isArray(capacities)) {
      res.status(400).json({ error: 'Esperado um array de capacidades' });
      return;
    }
    
    // Validar todas
    const errors: string[] = [];
    capacities.forEach((cap, index) => {
      const validation = capacityService.validateCapacity(cap);
      if (!validation.valid) {
        errors.push(`Índice ${index}: ${validation.errors.join(', ')}`);
      }
    });
    
    if (errors.length > 0) {
      res.status(400).json({ error: 'Dados inválidos', details: errors });
      return;
    }
    
    const updatedCapacities = await capacityService.bulkUpdateCapacities(capacities);
    res.json({ data: updatedCapacities });
  } catch (error: any) {
    console.error('Erro ao atualizar capacidades em lote:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/capacity/:stationId
 * Atualiza configuração de capacidade de um posto
 */
router.put('/:stationId', async (req, res) => {
  try {
    const { stationId } = req.params;
    const capacityData = { ...req.body, stationId };
    
    // Validar dados
    const validation = capacityService.validateCapacity(capacityData);
    if (!validation.valid) {
      res.status(400).json({ error: 'Dados inválidos', details: validation.errors });
      return;
    }
    
    const capacity = await capacityService.upsertCapacity(capacityData);
    res.json({ data: capacity });
  } catch (error: any) {
    console.error('Erro ao atualizar capacidade:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/capacity/:stationId
 * Remove configuração de capacidade de um posto
 */
router.delete('/:stationId', async (req, res) => {
  try {
    const { stationId } = req.params;
    await capacityService.deleteCapacity(stationId);
    res.json({ success: true });
  } catch (error: any) {
    console.error('Erro ao deletar capacidade:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
