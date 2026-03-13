/**
 * ROTAS DE PROJETOS
 * 
 * Define todas as rotas relacionadas aos projetos de produção (PIs).
 * Gerencia CRUD completo e consultas de progresso.
 * 
 * @module routes/projects
 */

import { Router, Request, Response } from 'express';
import * as projectService from '../services/projectService.js';
import { CreateProjectDTO, UpdateProjectDTO } from '../types/index.js';

const router: Router = Router();

/**
 * GET /api/projects
 * Lista todos os projetos com filtros opcionais
 * 
 * Query params:
 * - status: string (planned, in-progress, completed, paused)
 * - customerName: string
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const filters = {
      status: req.query.status as string,
      customerName: req.query.customerName as string
    };
    
    const projects = await projectService.getAllProjects(filters);
    
    res.json({
      success: true,
      data: projects,
      count: projects.length
    });
  } catch (error: any) {
    console.error('Erro ao listar projetos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar projetos'
    });
  }
});

/**
 * GET /api/projects/active
 * Lista apenas projetos ativos (in-progress)
 */
router.get('/active', async (_req: Request, res: Response) => {
  try {
    const projects = await projectService.getActiveProjects();
    
    res.json({
      success: true,
      data: projects,
      count: projects.length
    });
  } catch (error: any) {
    console.error('Erro ao listar projetos ativos:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao listar projetos ativos'
    });
  }
});

/**
 * GET /api/projects/:id
 * Busca um projeto específico por ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const project = await projectService.getProjectById(id);
    
    res.json({
      success: true,
      data: project
    });
  } catch (error: any) {
    console.error('Erro ao buscar projeto:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao buscar projeto'
    });
  }
});

/**
 * GET /api/projects/:id/progress
 * Calcula o progresso detalhado de um projeto
 */
router.get('/:id/progress', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const progress = await projectService.getProjectProgress(id);
    
    res.json({
      success: true,
      data: progress
    });
  } catch (error: any) {
    console.error('Erro ao calcular progresso:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao calcular progresso'
    });
  }
});

/**
 * GET /api/projects/:id/station-progress
 * Retorna o progresso do projeto em cada estação
 */
router.get('/:id/station-progress', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    
    const { getProjectStationProgress } = await import('../services/projectMetricsService.js');
    const progress = await getProjectStationProgress(id);
    
    res.json({
      success: true,
      data: progress
    });
  } catch (error: any) {
    console.error('Erro ao buscar progresso por estação:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Erro ao buscar progresso por estação'
    });
  }
});

/**
 * GET /api/projects/:id/summary-metrics
 * Retorna as métricas principais do projeto para o dashboard
 */
router.get('/:id/summary-metrics', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    
    const { getProjectSummaryMetrics } = await import('../services/projectMetricsService.js');
    const metrics = await getProjectSummaryMetrics(id);
    
    res.json({
      success: true,
      data: metrics
    });
  } catch (error: any) {
    console.error('Erro ao buscar métricas do projeto:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao buscar métricas do projeto'
    });
  }
});

/**
 * POST /api/projects
 * Cria um novo projeto
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const data: CreateProjectDTO = req.body;
    
    // Validação básica
    if (!data.pi_number || !data.item) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: pi_number, item'
      });
    }
    
    if (!data.customer_name || !data.model) {
      return res.status(400).json({
        success: false,
        error: 'Campos obrigatórios: customer_name, model'
      });
    }
    
    if (!data.total_coils || data.total_coils <= 0) {
      return res.status(400).json({
        success: false,
        error: 'total_coils deve ser maior que zero'
      });
    }
    
    if (!data.start_date) {
      return res.status(400).json({
        success: false,
        error: 'Campo obrigatório: start_date'
      });
    }
    
    const project = await projectService.createProject(data);
    
    res.status(201).json({
      success: true,
      data: project,
      message: 'Projeto criado com sucesso'
    });
    return;
  } catch (error: any) {
    console.error('Erro ao criar projeto:', error);
    const statusCode = error.message.includes('já existe') ? 409 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao criar projeto'
    });
    return;
  }
});

/**
 * PUT /api/projects/:id
 * Atualiza um projeto existente
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const data: UpdateProjectDTO = req.body;
    
    const project = await projectService.updateProject(id, data);
    
    res.json({
      success: true,
      data: project,
      message: 'Projeto atualizado com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao atualizar projeto:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao atualizar projeto'
    });
  }
});

/**
 * DELETE /api/projects/:id
 * Remove um projeto
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    
    await projectService.deleteProject(id);
    
    res.json({
      success: true,
      message: 'Projeto removido com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao remover projeto:', error);
    let statusCode = 500;
    if (error.message.includes('não encontrado')) statusCode = 404;
    if (error.message.includes('produção registrada')) statusCode = 409;
    
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao remover projeto'
    });
  }
});

/**
 * POST /api/projects/:id/start
 * Inicia um projeto (muda status para in-progress)
 */
router.post('/:id/start', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const project = await projectService.startProject(id);
    
    res.json({
      success: true,
      data: project,
      message: 'Projeto iniciado com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao iniciar projeto:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao iniciar projeto'
    });
  }
});

/**
 * POST /api/projects/:id/complete
 * Finaliza um projeto (muda status para completed)
 */
router.post('/:id/complete', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ success: false, error: 'ID é obrigatório' });
      return;
    }
    const project = await projectService.completeProject(id);
    
    res.json({
      success: true,
      data: project,
      message: 'Projeto finalizado com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao finalizar projeto:', error);
    const statusCode = error.message.includes('não encontrado') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Erro ao finalizar projeto'
    });
  }
});

export default router;
