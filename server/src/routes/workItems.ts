/**
 * ROTAS DE WORK ITEMS
 * 
 * Define rotas relacionadas aos work items (rastreio, etc).
 * 
 * @module routes/workItems
 */

import { Router, Request, Response } from 'express';

const router: Router = Router();

/**
 * GET /api/work-items/track/:itemCode
 * Rastreia um work item pelo código
 * 
 * Params:
 * - itemCode: string (ex: 12345-01/0001)
 */
router.get('/track/:itemCode', async (req: Request, res: Response) => {
  try {
    const { itemCode } = req.params;
    
    if (!itemCode) {
      res.status(400).json({
        success: false,
        error: 'Código do item é obrigatório'
      });
      return;
    }
    
    const { trackWorkItem } = await import('../services/projectMetricsService.js');
    const location = await trackWorkItem(itemCode);
    
    res.json({
      success: true,
      data: location
    });
  } catch (error: any) {
    console.error('Erro ao rastrear work item:', error);
    
    let statusCode = 500;
    if (error.message.includes('não encontrado')) {
      statusCode = 404;
    }
    
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao rastrear work item'
    });
  }
});

export default router;
