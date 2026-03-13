/**
 * ROTAS DE PRODUTOS
 * 
 * Gerencia a consulta de dados mestres de produtos.
 */

import { Router, Request, Response } from 'express';
import * as productService from '../services/productService.js';

const router: Router = Router();

/**
 * GET /api/products/:code
 * Busca um produto pelo código
 */
router.get('/:code', async (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    if (!code) {
      res.status(400).json({ success: false, error: 'Código é obrigatório' });
      return;
    }
    
    const product = await productService.getProductByCode(code);
    
    if (!product) {
      res.status(404).json({ success: false, error: 'Produto não encontrado' });
      return;
    }
    
    res.json({
      success: true,
      data: product
    });
  } catch (error: any) {
    console.error('Erro ao buscar produto:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar produto'
    });
  }
});

/**
 * GET /api/products
 * Lista produtos (resumo)
 */
router.get('/', async (_req: Request, res: Response) => {
  try {
    const products = await productService.getAllProducts();
    
    res.json({
      success: true,
      data: products
    });
  } catch (error: any) {
    console.error('Erro ao listar produtos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar produtos'
    });
  }
});

export default router;
