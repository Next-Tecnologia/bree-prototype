import express, { Router } from 'express';
import { calculateGanttSchedule, validateNewOrder } from '../services/schedulingService.js';

const router: Router = express.Router();

/**
 * GET /api/scheduling/gantt
 * Retorna o cronograma completo do Gantt com todas as OPs ativas
 */
router.get('/gantt', async (req, res) => {
  try {
    const result = await calculateGanttSchedule();
    res.json(result);
  } catch (error) {
    console.error('Erro ao calcular Gantt:', error);
    res.status(500).json({ 
      error: 'Erro ao calcular cronograma do Gantt',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
});

/**
 * POST /api/scheduling/validate
 * Valida se uma nova OP causaria conflitos
 * Body: { projectId, quantityPieces, startDate? }
 */
router.post('/validate', async (req, res) => {
  try {
    const { projectId, quantityPieces, startDate } = req.body;

    // Validação de entrada
    if (!projectId || !quantityPieces) {
      return res.status(400).json({ 
        error: 'projectId e quantityPieces são obrigatórios' 
      });
    }

    if (typeof quantityPieces !== 'number' || quantityPieces <= 0) {
      return res.status(400).json({ 
        error: 'quantityPieces deve ser um número positivo' 
      });
    }

    const result = await validateNewOrder(projectId, quantityPieces, startDate);
    res.json(result);
  } catch (error) {
    console.error('Erro ao validar nova OP:', error);
    res.status(500).json({ 
      error: 'Erro ao validar ordem de produção',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
});

export default router;
