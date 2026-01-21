/**
 * SERVIÇO DE ORDENS DE PRODUÇÃO
 * 
 * Gerencia o ciclo de vida das Ordens de Produção (OPs).
 * Permite criar, listar e atualizar status de OPs.
 * 
 * @module services/productionOrderService
 */

import { supabase } from '../config/supabase.js';
import { APIProductionOrder, CreateProductionOrderDTO } from '../types/index.js';
import * as advancedSchedulingService from './advancedSchedulingService.js';

/**
 * Transforma snake_case para camelCase
 */
function transformOrder(order: any): APIProductionOrder {
  return {
    id: order.id,
    projectId: order.project_id,
    orderNumber: order.order_number,
    quantityPieces: order.quantity_pieces,
    producedQuantity: 0,
    status: order.status,
    startDate: order.start_date,
    dueDate: order.due_date,
    priority: order.priority,
    notes: order.notes,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    project: order.projects ? {
      piNumber: order.projects.pi_number,
      item: order.projects.item,
      model: order.projects.model,
      customerName: order.projects.customer_name
    } : undefined
  };
}

/**
 * Cria uma nova Ordem de Produção
 */
export async function createOrder(data: CreateProductionOrderDTO): Promise<APIProductionOrder> {
  // 1. Buscar dados do projeto para gerar o número da OP
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, pi_number, item')
    .eq('id', data.projectId)
    .single();

  if (projectError || !project) {
    throw new Error('Projeto não encontrado');
  }

  // 2. Contar quantas OPs já existem para este projeto para gerar sequência
  const { count, error: countError } = await supabase
    .from('production_orders')
    .select('*', { count: 'exact', head: true })
    .eq('project_id', data.projectId);

  if (countError) {
    throw new Error('Erro ao verificar sequencia de OPs');
  }

  const sequence = (count || 0) + 1;
  const orderNumber = `OP-${project.pi_number}-${project.item}-${String(sequence).padStart(2, '0')}`;

  // 3. Criar a OP
  const { data: order, error } = await supabase
    .from('production_orders')
    .insert({
      project_id: data.projectId,
      order_number: orderNumber,
      quantity_pieces: data.quantityPieces,
      status: 'planned',
      due_date: data.dueDate,
      priority: data.priority || 'medium',
      notes: data.notes
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Erro ao criar Ordem de Produção: ${error.message}`);
  }

  // ✅ Atualizar status do projeto para 'in-progress' se estiver 'planned'
  if (project.id && order) {
    const { data: currentProject } = await supabase
      .from('projects')
      .select('status')
      .eq('id', project.id)
      .single();
    
    if (currentProject && currentProject.status === 'planned') {
      await supabase
        .from('projects')
        .update({ 
          status: 'in-progress',
          updated_at: new Date().toISOString()
        })
        .eq('id', project.id);
    }
  }

  // ✅ AGENDAMENTO AUTOMÁTICO: Criar schedule para cada estação
  try {
    const priorityMap: Record<string, number> = { low: 1, medium: 2, high: 3 };
    await advancedSchedulingService.scheduleProductionOrder({
      productionOrderId: order.id,
      startDate: new Date().toISOString(),
      priority: priorityMap[data.priority || 'medium'] || 2
    });
    console.log(`✅ Agendamento automático criado para OP ${orderNumber}`);
  } catch (scheduleError) {
    console.error(`⚠️ Erro ao criar agendamento automático (OP ainda foi criada):`, scheduleError);
    // Não lançamos erro aqui para não impedir a criação da OP
  }

  return transformOrder(order);
}

/**
 * Lista OPs de um projeto
 */
export async function getOrdersByProject(projectId: string, stationId?: string): Promise<APIProductionOrder[]> {
  const { data, error } = await supabase
    .from('production_orders')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Erro ao buscar OPs: ${error.message}`);
  }

  if (!data || data.length === 0) return [];

  // Buscar logs de produção para calcular quantidades
  const orderIds = data.map(o => o.id);
  
  let logsQuery = supabase
    .from('production_logs')
    .select('production_order_id, quantity')
    .in('production_order_id', orderIds)
    .eq('action', 'FINISH');
    
  // ✅ Filtrar por estação se fornecida
  if (stationId) {
    logsQuery = logsQuery.eq('station_id', stationId);
  }

  const { data: logs } = await logsQuery;
    
  // Map counts
  const productionMap = new Map<string, number>();
  logs?.forEach(log => {
      if (log.production_order_id) {
        const current = productionMap.get(log.production_order_id) || 0;
        productionMap.set(log.production_order_id, current + (log.quantity || 0));
      }
  });

  return (data || []).map(order => ({
      ...transformOrder(order),
      producedQuantity: productionMap.get(order.id) || 0
  }));
}

/**
 * Lista todas as OPs (com dados do projeto)
 */
export async function getAllOrders(): Promise<APIProductionOrder[]> {
  const { data, error } = await supabase
    .from('production_orders')
    .select(`
      *,
      projects (
        pi_number,
        item,
        model,
        customer_name
      )
    `)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Erro ao buscar todas as OPs: ${error.message}`);
  }

  return (data || []).map(transformOrder);
}

/**
 * Atualiza o status de uma OP
 */
export async function updateOrderStatus(id: string, status: string): Promise<APIProductionOrder> {
  const updateData: any = { status, updated_at: new Date().toISOString() };
  
  if (status === 'in-progress') {
    updateData.start_date = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('production_orders')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw new Error(`Erro ao atualizar status da OP: ${error.message}`);
  }

  return transformOrder(data);
}
