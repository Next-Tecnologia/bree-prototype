import express, { Router } from 'express';
import * as productionOrderService from '../services/productionOrderService.js';

const router: Router = express.Router();

/**
 * Cria uma nova Ordem de Produção
 * POST /api/production-orders
 */
router.post('/', async (req, res) => {
  try {
    const order = await productionOrderService.createOrder(req.body);
    res.status(201).json(order);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * Lista todas as Ordens de Produção
 * GET /api/production-orders
 */
router.get('/', async (_req, res) => {
  try {
    const orders = await productionOrderService.getAllOrders();
    res.json(orders);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * Lista OPs de um projeto específico
 * GET /api/production-orders/project/:projectId
 */
router.get('/project/:projectId', async (req, res) => {
  try {
    const { stationId } = req.query;
    const orders = await productionOrderService.getOrdersByProject(req.params.projectId, stationId as string);
    res.json(orders);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * Atualiza o status de uma OP
 * PATCH /api/production-orders/:id/status
 */
router.patch('/:id/status', async (req, res) => {
  try {
    const order = await productionOrderService.updateOrderStatus(req.params.id, req.body.status);
    res.json(order);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * Exclui logicamente uma OP
 * DELETE /api/production-orders/:id
 */
router.delete('/:id', async (req, res) => {
  try {
    await productionOrderService.softDeleteOrder(req.params.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
