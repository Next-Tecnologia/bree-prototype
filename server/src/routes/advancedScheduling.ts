/**
 * ROTAS API - SCHEDULING AVANÇADO
 * 
 * Endpoints para planejamento de produção com persistência e controle de ocupação
 */

import { Router } from 'express';
import * as advancedSchedulingService from '../services/advancedSchedulingService.js';
import { supabase } from '../config/supabase.js';

const router: Router = Router();

/**
 * POST /api/advanced-scheduling/schedule
 * Cria planejamento completo para uma ordem de produção
 */
router.post('/schedule', async (req, res) => {
  try {
    const { productionOrderId, startDate, priority } = req.body;
    
    if (!productionOrderId) {
      res.status(400).json({ error: 'productionOrderId é obrigatório' });
      return;
    }
    
    const result = await advancedSchedulingService.scheduleProductionOrder({
      productionOrderId,
      startDate,
      priority
    });
    
    res.json({ data: result });
  } catch (error: any) {
    console.error('Erro ao criar planejamento:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/advanced-scheduling/order/:productionOrderId
 * Busca schedules de uma OP
 */
router.get('/order/:productionOrderId', async (req, res) => {
  try {
    const { productionOrderId } = req.params;
    const schedules = await advancedSchedulingService.getSchedulesByOrder(productionOrderId);
    res.json({ data: schedules });
  } catch (error: any) {
    console.error('Erro ao buscar schedules da OP:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/advanced-scheduling/schedules
 * Busca TODOS os schedules de ordens ativas
 */
router.get('/schedules', async (_req, res) => {
  try {
    const schedules = await advancedSchedulingService.getAllActiveSchedules();
    res.json({ data: schedules });
  } catch (error: any) {
    console.error('Erro ao buscar todos os schedules:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/advanced-scheduling/daily-loads
 * Busca ocupação diária de postos em um período
 * Query params: stationId, startDate, endDate
 */
router.get('/daily-loads', async (req, res) => {
  try {
    const { stationId, startDate, endDate } = req.query;
    
    const loads = await advancedSchedulingService.getDailyLoads(
      stationId as string | undefined,
      startDate as string | undefined,
      endDate as string | undefined
    );
    
    res.json({ data: loads });
  } catch (error: any) {
    console.error('Erro ao buscar ocupação diária:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/advanced-scheduling/occupation-grid
 * Busca grid de ocupação de todos os postos para um período
 * Query params: startDate (obrigatório), endDate (obrigatório)
 */
router.get('/occupation-grid', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
      res.status(400).json({ error: 'startDate e endDate são obrigatórios' });
      return;
    }
    
    const grid = await advancedSchedulingService.getOccupationGrid(
      startDate as string,
      endDate as string
    );
    
    res.json({ data: grid });
  } catch (error: any) {
    console.error('Erro ao buscar grid de ocupação:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/advanced-scheduling/station-day/:stationId/:date
 * Busca projetos planejados para um posto em um dia específico
 */
router.get('/station-day/:stationId/:date', async (req, res) => {
  try {
    const { stationId, date } = req.params;
    const projects = await advancedSchedulingService.getProjectsForStationDay(stationId, date);
    res.json({ data: projects });
  } catch (error: any) {
    console.error('Erro ao buscar projetos do dia:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/advanced-scheduling/reschedule
 * Replaneja uma OP movendo a data de início
 */
router.post('/reschedule', async (req, res) => {
  try {
    const { productionOrderId, newStartDate } = req.body;
    
    if (!productionOrderId || !newStartDate) {
      res.status(400).json({ error: 'productionOrderId e newStartDate são obrigatórios' });
      return;
    }
    
    const result = await advancedSchedulingService.rescheduleOrder(productionOrderId, newStartDate);
    res.json({ data: result });
  } catch (error: any) {
    console.error('Erro ao replanejar OP:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/advanced-scheduling/order/:productionOrderId
 * Deleta planejamento de uma OP
 */
router.delete('/order/:productionOrderId', async (req, res) => {
  try {
    const { productionOrderId } = req.params;
    await advancedSchedulingService.deleteSchedule(productionOrderId);
    res.json({ success: true });
  } catch (error: any) {
    console.error('Erro ao deletar planejamento:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/advanced-scheduling/schedule-all-unscheduled
 * Agenda todas as OPs que ainda não foram agendadas
 */
router.post('/schedule-all-unscheduled', async (_req, res) => {
  try {
    // Buscar OPs sem schedule
    const { data: orders, error } = await supabase
      .from('production_orders')
      .select('id, order_number, is_scheduled')
      .or('is_scheduled.is.null,is_scheduled.eq.false')
      .in('status', ['planned', 'in-progress']);

    if (error) throw error;

    const results: { orderId: string; orderNumber: string; success: boolean; error?: string }[] = [];

    for (const order of orders || []) {
      try {
        await advancedSchedulingService.scheduleProductionOrder({
          productionOrderId: order.id,
          startDate: new Date().toISOString()
        });
        results.push({ orderId: order.id, orderNumber: order.order_number, success: true });
      } catch (orderError: any) {
        results.push({ orderId: order.id, orderNumber: order.order_number, success: false, error: orderError.message });
      }
    }

    res.json({
      data: {
        total: orders?.length || 0,
        scheduled: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results
      }
    });
  } catch (error: any) {
    console.error('Erro ao agendar OPs em lote:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
