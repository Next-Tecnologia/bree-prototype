/**
 * SERVIÇO DE ORDENS DE PRODUÇÃO
 * 
 * Gerencia o ciclo de vida das Ordens de Produção (OPs).
 * Permite criar, listar e atualizar status de OPs.
 * 
 * @module services/productionOrderService
 */

import { supabase } from '../config/supabase.js';
import { APIProductionOrder, CreateProductionOrderDTO, ProductionWindowConfig } from '../types/index.js';
import * as advancedSchedulingService from './advancedSchedulingService.js';

// ============================================
// CONFIGURAÇÃO DE JANELA DE PRODUÇÃO
// ============================================

/**
 * Busca a configuração global de janela de produção
 */
export async function getProductionWindowConfig(): Promise<ProductionWindowConfig> {
  const { data, error } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'production_window')
    .single();

  if (error || !data) {
    // Retorna valores padrão se não encontrar configuração
    console.warn('⚠️ Configuração production_window não encontrada, usando padrões');
    return {
      deadlineLatestDays: 5,
      deadlineEarliestDays: 20,
      windowDays: 15
    };
  }

  return data.value as ProductionWindowConfig;
}

/**
 * Calcula a janela de produção baseada na due_date
 * 
 * @param dueDateOp - Data acordada com cliente
 * @returns Objeto com deadline_earliest e deadline_latest
 */
export async function calculateProductionWindow(dueDateOp: Date): Promise<{
  deadlineEarliest: Date;
  deadlineLatest: Date;
}> {
  const config = await getProductionWindowConfig();
  
  const deadlineLatest = new Date(dueDateOp);
  deadlineLatest.setDate(deadlineLatest.getDate() - config.deadlineLatestDays);
  
  const deadlineEarliest = new Date(dueDateOp);
  deadlineEarliest.setDate(deadlineEarliest.getDate() - config.deadlineEarliestDays);
  
  console.log('📅 [JANELA] Cálculo de janela de produção:');
  console.log(`  - due_date_op: ${dueDateOp.toISOString()}`);
  console.log(`  - deadline_latest: ${deadlineLatest.toISOString()} (due_date - ${config.deadlineLatestDays} dias)`);
  console.log(`  - deadline_earliest: ${deadlineEarliest.toISOString()} (due_date - ${config.deadlineEarliestDays} dias)`);
  console.log(`  - Janela: ${config.windowDays} dias`);
  
  return { deadlineEarliest, deadlineLatest };
}

/**
 * Calcula a prioridade dinâmica de agendamento baseada no deadline
 * 
 * Fórmula:
 * - Base: 1000 - diasAtéDeadline
 * - +500 se < 5 dias (crítico)
 * - +1000 se < 2 dias (urgente)
 * - +2000 se < 0 dias (atrasado)
 * 
 * @param deadlineLatest - Data limite para término
 * @returns Prioridade numérica (maior = mais urgente)
 */
export function calculateSchedulingPriority(deadlineLatest: Date): number {
  const now = new Date();
  const daysToDeadline = Math.floor(
    (deadlineLatest.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
  );
  
  let priority = 1000 - daysToDeadline;
  
  if (daysToDeadline < 5) priority += 500;   // Crítico
  if (daysToDeadline < 2) priority += 1000;  // Urgente
  if (daysToDeadline < 0) priority += 2000;  // Atrasado!
  
  console.log(`📊 [PRIORIDADE] Dias até deadline: ${daysToDeadline}, Prioridade: ${priority}`);
  
  return Math.max(0, priority);
}

/**
 * Atualiza a prioridade de todas as OPs ativas
 * (Pode ser chamado periodicamente via cron)
 */
export async function updateAllPriorities(): Promise<number> {
  const { data: orders, error } = await supabase
    .from('production_orders')
    .select('id, deadline_latest')
    .in('status', ['planned', 'released', 'in-progress'])
    .not('deadline_latest', 'is', null);

  if (error || !orders) {
    console.error('Erro ao buscar OPs para atualização de prioridade:', error);
    return 0;
  }

  let updated = 0;
  for (const order of orders) {
    const priority = calculateSchedulingPriority(new Date(order.deadline_latest));
    
    await supabase
      .from('production_orders')
      .update({ scheduling_priority: priority })
      .eq('id', order.id);
    
    updated++;
  }

  console.log(`✅ Prioridades atualizadas para ${updated} OPs`);
  return updated;
}

/**
 * Transforma snake_case para camelCase
 */
function transformOrder(order: any): APIProductionOrder & {
  dueDateOp?: string;
  deadlineEarliest?: string;
  deadlineLatest?: string;
  schedulingPriority?: number;
} {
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
    // Novos campos de janela de produção
    dueDateOp: order.due_date_op,
    deadlineEarliest: order.deadline_earliest,
    deadlineLatest: order.deadline_latest,
    schedulingPriority: order.scheduling_priority,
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

  // 3. Calcular janela de produção se dueDate foi fornecida
  let dueDateOp: string | null = null;
  let deadlineEarliest: string | null = null;
  let deadlineLatest: string | null = null;
  let schedulingPriority = 0;

  if (data.dueDate) {
    const dueDate = new Date(data.dueDate);
    dueDateOp = dueDate.toISOString();
    
    const window = await calculateProductionWindow(dueDate);
    deadlineEarliest = window.deadlineEarliest.toISOString();
    deadlineLatest = window.deadlineLatest.toISOString();
    schedulingPriority = calculateSchedulingPriority(window.deadlineLatest);
    
    console.log(`📅 [OP ${orderNumber}] Janela de produção calculada:`);
    console.log(`  - due_date_op: ${dueDateOp}`);
    console.log(`  - deadline_earliest: ${deadlineEarliest}`);
    console.log(`  - deadline_latest: ${deadlineLatest}`);
    console.log(`  - scheduling_priority: ${schedulingPriority}`);
  }

  // 4. Criar a OP
  const { data: order, error } = await supabase
    .from('production_orders')
    .insert({
      project_id: data.projectId,
      order_number: orderNumber,
      quantity_pieces: data.quantityPieces,
      status: 'planned',
      due_date: data.dueDate,
      due_date_op: dueDateOp,
      deadline_earliest: deadlineEarliest,
      deadline_latest: deadlineLatest,
      scheduling_priority: schedulingPriority,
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
    .is('deleted_at', null)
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
    .is('deleted_at', null)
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

/**
 * Exclui logicamente uma OP e remove seus agendamentos
 */
export async function softDeleteOrder(id: string): Promise<void> {
  // 1. Remover agendamentos para liberar espaço
  await advancedSchedulingService.deleteSchedule(id);

  // 2. Realizar Soft Delete
  const { error } = await supabase
    .from('production_orders')
    .update({ 
      deleted_at: new Date().toISOString(),
      status: 'cancelled', // Opcional: marcar como cancelado visualmente
      updated_at: new Date().toISOString()
    })
    .eq('id', id);

  if (error) {
    throw new Error(`Erro ao excluir OP: ${error.message}`);
  }
}
