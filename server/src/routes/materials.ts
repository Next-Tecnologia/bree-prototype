/**
 * ROTAS DE MATERIAIS
 * 
 * Gerencia a consulta de materiais e componentes.
 */

import { Router, Request, Response } from 'express';
import * as materialService from '../services/materialService.js';

const router: Router = Router();

/**
 * GET /api/materials
 * Lista materiais, opcionalmente filtrados por categoria
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { category } = req.query;
    
    let materials;
    if (category) {
      materials = await materialService.getMaterialsByCategory(category as string);
    } else {
      materials = await materialService.getAllMaterials();
    }
    
    res.json({
      success: true,
      data: materials
    });
  } catch (error: any) {
    console.error('Erro ao listar materiais:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar materiais'
    });
  }
});

export default router;
