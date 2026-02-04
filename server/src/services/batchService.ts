/**
 * SERVIÇO DE OPERAÇÕES EM LOTE
 * 
 * Contém toda a lógica de negócio relacionada a operações em lote.
 * Gerencia processos como Estufa e Autoclave que processam múltiplos itens.
 * 
 * @module services/batchService
 */

import { supabase } from '../config/supabase.js';
import {
  BatchOperation,
  StartBatchDTO,
  FinishBatchDTO
} from '../types/index.js';
import * as materialFlowService from './materialFlowService.js';

/**
 * Inicia uma operação em lote
 * 
 * @param data - Dados da operação em lote
 * @returns Operação em lote criada
 */
export async function startBatch(data: StartBatchDTO): Promise<BatchOperation> {
  // Validações
  if (!data.stationId) {
    throw new Error('Estação é obrigatória');
  }

  if (!data.workItemIds || data.workItemIds.length === 0) {
    throw new Error('Pelo menos um work item deve ser fornecido');
  }

  // Verificar se todos os work_items existem
  const { data: workItems, error: workItemsError } = await supabase
    .from('work_items')
    .select('id, status')
    .in('id', data.workItemIds);

  if (workItemsError) {
    throw new Error(`Erro ao verificar work items: ${workItemsError.message}`);
  }

  if (!workItems || workItems.length !== data.workItemIds.length) {
    throw new Error('Um ou mais work items não foram encontrados');
  }

  // Verificar se algum work_item já está em outro lote ativo
  const { data: existingBatches, error: activeBatchesError } = await supabase
    .from('batch_operations')
    .select('work_item_ids')
    .eq('status', 'in-progress');

  if (activeBatchesError) {
    throw new Error(`Erro ao verificar lotes ativos: ${activeBatchesError.message}`);
  }

  if (existingBatches && existingBatches.length > 0) {
    const activeWorkItemIds = existingBatches.flatMap((batch: any) => batch.work_item_ids || []);
    const duplicates = data.workItemIds.filter(id => activeWorkItemIds.includes(id));
    
    if (duplicates.length > 0) {
      throw new Error(`Work items já estão em outro lote ativo: ${duplicates.join(', ')}`);
    }
  }

  // Determinar countdown baseado na estação
  let countdownSeconds = data.countdownSeconds;
  
  if (!countdownSeconds) {
    // Valores padrão por estação
    if (data.stationId === 'estufa') {
      countdownSeconds = 14400; // 4 horas
    } else if (data.stationId === 'autoclave') {
      countdownSeconds = 7200; // 2 horas
    } else {
      countdownSeconds = 3600; // 1 hora (padrão)
    }
  }

  // Criar operação em lote
  const { data: batchOperation, error: batchError } = await supabase
    .from('batch_operations')
    .insert({
      station_id: data.stationId,
      operator_id: data.operatorId || null, // Permitir operador nulo
      machine_id: data.machineId,
      start_time: new Date().toISOString(),
      countdown_duration_seconds: countdownSeconds,
      status: 'in-progress',
      work_item_ids: data.workItemIds
    })
    .select()
    .single();

  if (batchError) {
    throw new Error(`Erro ao criar operação em lote: ${batchError.message}`);
  }

  // Atualizar status dos work_items para indicar que estão em processamento
  const { error: updateError } = await supabase
    .from('work_items')
    .update({ 
      current_station_id: data.stationId,
      updated_at: new Date().toISOString()
    })
    .in('id', data.workItemIds);

  if (updateError) {
    console.error('Erro ao atualizar work_items:', updateError);
  }

  // Atualizar rótulo da estação com TODOS os lotes ativos (para suportar múltiplas máquinas)
  const activeBatches = await getActiveBatches(data.stationId);
  const labels: string[] = [];

  for (const batch of activeBatches) {
    const { data: items } = await supabase
      .from('work_items')
      .select('item_code')
      .in('id', batch.work_item_ids || []);
    
    if (items && items.length > 0) {
      // Tentar pegar o nome da máquina se disponível
      let machineLabel = '';
      if (batch.machine_id) {
        const { data: machine } = await supabase.from('machines').select('name').eq('id', batch.machine_id).single();
        if (machine) machineLabel = `${machine.name}: `;
      }
      
      // Simplificar lista se for muito longa
      const codes = items.map(i => i.item_code).join(', ');
      labels.push(`${machineLabel}${items.length} itens (${codes})`);
    }
  }

  const currentProductLabel = labels.length > 0 ? labels.join(' | ') : 'Processando...';

  // Atualizar status da estação para active e definir produto atual
  await supabase
    .from('stations')
    .update({ 
      status: 'active',
      current_product: currentProductLabel,
      updated_at: new Date().toISOString()
    })
    .eq('id', data.stationId);

  return batchOperation as BatchOperation;
}

/**
 * Finaliza uma operação em lote
 * 
 * @param data - Dados para finalização
 * @returns Operação em lote atualizada
 */
export async function finishBatch(data: FinishBatchDTO): Promise<BatchOperation> {
  // Validações
  if (!data.batchId) {
    throw new Error('ID do lote é obrigatório');
  }

  // Buscar operação em lote
  const { data: batch, error: batchError } = await supabase
    .from('batch_operations')
    .select('*')
    .eq('id', data.batchId)
    .single();

  if (batchError || !batch) {
    throw new Error('Operação em lote não encontrada');
  }

  if (batch.status === 'completed') {
    throw new Error('Operação em lote já foi finalizada');
  }

  // Calcular duração
  const startTime = new Date(batch.start_time);
  const endTime = new Date();
  const durationSeconds = Math.floor((endTime.getTime() - startTime.getTime()) / 1000);

  // Atualizar operação em lote
  const { data: updatedBatch, error: updateError } = await supabase
    .from('batch_operations')
    .update({
      end_time: endTime.toISOString(),
      duration_seconds: durationSeconds,
      status: 'completed',
      updated_at: new Date().toISOString()
    })
    .eq('id', data.batchId)
    .select()
    .single();

  if (updateError) {
    throw new Error(`Erro ao finalizar lote: ${updateError.message}`);
  }

  // Atualizar status dos work_items (marcar como completos nesta estação)
  if (batch.work_item_ids && batch.work_item_ids.length > 0) {
    const { error: workItemsError } = await supabase
      .from('work_items')
      .update({ 
        updated_at: new Date().toISOString()
      })
      .in('id', batch.work_item_ids);

    if (workItemsError) {
      console.error('Erro ao atualizar work_items:', workItemsError);
    }
    
    // ✅ MOVIMENTAÇÃO AUTOMÁTICA: Mover todos os items do lote para próxima estação
    try {
      // Buscar dados do projeto do primeiro work_item (todos devem ser do mesmo projeto)
      const firstItemId = batch.work_item_ids[0];
      const dbProjectData = await materialFlowService.getWorkItemProject(firstItemId);
      
      // Injetar dados de operação (se fornecidos) para controle de fluxo condicional
      const projectData = {
        ...dbProjectData,
        // ✅ Mapear seleção manual para autoclave_cycle_type (controla o fluxo)
        autoclave_cycle_type: data.operationType === 'Secagem' ? 'secagem' : 
                              data.operationType === 'Impregnação' ? 'impregnacao' : 
                              dbProjectData?.autoclave_cycle_type,
        requires_drying: data.operationType === 'Secagem' // Sobrescreve/Define requires_drying baseado na operação
      };
      
      if (projectData) {
        const nextStation = await materialFlowService.moveBatchToNextStation(
          batch.work_item_ids,
          batch.station_id,
          projectData
        );
        
        if (nextStation) {
          console.log(`✅ Lote de ${batch.work_item_ids.length} items movido automaticamente para: ${nextStation}`);
        }
      }
    } catch (error) {
      console.error('⚠️ Erro ao mover lote para próxima estação:', error);
      // Não bloqueia o fluxo, apenas loga o erro
    }
  }

  // Verificar se há outros lotes ativos na estação
  const { count } = await supabase
    .from('batch_operations')
    .select('id', { count: 'exact', head: true })
    .eq('station_id', batch.station_id)
    .eq('status', 'in-progress')
    .neq('id', batch.id);
  
  // Se não houver outros lotes, voltar para idle
  if (count === 0) {
    await supabase
      .from('stations')
      .update({ 
        status: 'idle',
        updated_at: new Date().toISOString()
      })
      .eq('id', batch.station_id);
  } else {
    // Se ainda há lotes, atualizar o label com os restantes
    const remainingBatches = await getActiveBatches(batch.station_id);
    const labels: string[] = [];
    
    for (const b of remainingBatches) {
        const { data: items } = await supabase
            .from('work_items')
            .select('item_code')
            .in('id', b.work_item_ids || []);
        
        if (items && items.length > 0) {
            let machineLabel = '';
            if (b.machine_id) {
                const { data: machine } = await supabase.from('machines').select('name').eq('id', b.machine_id).single();
                if (machine) machineLabel = `${machine.name}: `;
            }
            
            const codes = items.map(i => i.item_code).join(', ');
            labels.push(`${machineLabel}${items.length} itens (${codes})`);
        }
    }
    const currentProductLabel = labels.length > 0 ? labels.join(' | ') : 'Processando...';
    
    await supabase.from('stations').update({ current_product: currentProductLabel }).eq('id', batch.station_id);
  }

  // Incrementar produção diária da estação (se não for para pular)
  if (batch.work_item_ids && batch.work_item_ids.length > 0 && !data.skipStationUpdate) {
    const { data: station } = await supabase
      .from('stations')
      .select('products_processed_today')
      .eq('id', batch.station_id)
      .single();
    
    if (station) {
      await supabase
        .from('stations')
        .update({ 
          products_processed_today: (station.products_processed_today || 0) + batch.work_item_ids.length,
          updated_at: new Date().toISOString()
        })
        .eq('id', batch.station_id);
    }
  }

  return updatedBatch as BatchOperation;
}

/**
 * Busca status de uma operação em lote
 * 
 * @param batchId - ID da operação em lote
 * @returns Status da operação com tempo restante
 */
export async function getBatchStatus(batchId: string): Promise<{
  batch: BatchOperation;
  elapsedSeconds: number;
  remainingSeconds: number;
  progress: number;
  isComplete: boolean;
}> {
  // Buscar operação em lote
  const { data: batch, error } = await supabase
    .from('batch_operations')
    .select('*')
    .eq('id', batchId)
    .single();

  if (error || !batch) {
    throw new Error('Operação em lote não encontrada');
  }

  // Calcular tempo decorrido
  const startTime = new Date(batch.start_time);
  const now = new Date();
  const elapsedSeconds = Math.floor((now.getTime() - startTime.getTime()) / 1000);

  // Calcular tempo restante
  const countdownDuration = batch.countdown_duration_seconds || 0;
  const remainingSeconds = Math.max(0, countdownDuration - elapsedSeconds);

  // Calcular progresso (0-100%)
  const progress = countdownDuration > 0 
    ? Math.min(100, Math.round((elapsedSeconds / countdownDuration) * 100))
    : 100;

  // Verificar se está completo
  const isComplete = batch.status === 'completed' || remainingSeconds === 0;

  return {
    batch: batch as BatchOperation,
    elapsedSeconds,
    remainingSeconds,
    progress,
    isComplete
  };
}

/**
 * Busca operações em lote ativas
 * 
 * @param stationId - ID da estação (opcional)
 * @returns Lista de operações em lote ativas
 */
export async function getActiveBatches(stationId?: string): Promise<BatchOperation[]> {
  let query = supabase
    .from('batch_operations')
    .select('*')
    .eq('status', 'in-progress')
    .order('start_time', { ascending: false });

  if (stationId) {
    query = query.eq('station_id', stationId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Erro ao buscar lotes ativos: ${error.message}`);
  }

  return data as BatchOperation[];
}

/**
 * Busca histórico de operações em lote
 * 
 * @param filters - Filtros opcionais
 * @returns Lista de operações em lote
 */
export async function getBatchHistory(filters?: {
  stationId?: string;
  status?: 'in-progress' | 'completed';
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Promise<BatchOperation[]> {
  let query = supabase
    .from('batch_operations')
    .select('*')
    .order('start_time', { ascending: false });

  if (filters?.stationId) {
    query = query.eq('station_id', filters.stationId);
  }

  if (filters?.status) {
    query = query.eq('status', filters.status);
  }

  if (filters?.startDate) {
    query = query.gte('start_time', filters.startDate);
  }

  if (filters?.endDate) {
    query = query.lte('start_time', filters.endDate);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Erro ao buscar histórico: ${error.message}`);
  }

  return data as BatchOperation[];
}

/**
 * Cancela uma operação em lote (marca como completa sem processar)
 * 
 * @param batchId - ID da operação em lote
 * @returns Operação em lote cancelada
 */
export async function cancelBatch(batchId: string): Promise<BatchOperation> {
  // Buscar operação em lote
  const { data: batch, error: batchError } = await supabase
    .from('batch_operations')
    .select('*')
    .eq('id', batchId)
    .single();

  if (batchError || !batch) {
    throw new Error('Operação em lote não encontrada');
  }

  if (batch.status === 'completed') {
    throw new Error('Operação em lote já foi finalizada');
  }

  // Calcular duração
  const startTime = new Date(batch.start_time);
  const endTime = new Date();
  const durationSeconds = Math.floor((endTime.getTime() - startTime.getTime()) / 1000);

  // Atualizar operação em lote
  const { data: updatedBatch, error: updateError } = await supabase
    .from('batch_operations')
    .update({
      end_time: endTime.toISOString(),
      duration_seconds: durationSeconds,
      status: 'completed',
      updated_at: new Date().toISOString()
    })
    .eq('id', batchId)
    .select()
    .single();

  if (updateError) {
    throw new Error(`Erro ao cancelar lote: ${updateError.message}`);
  }

  return updatedBatch as BatchOperation;
}

/**
 * Busca work_items de uma operação em lote
 * 
 * @param batchId - ID da operação em lote
 * @returns Lista de work_items do lote
 */
export async function getBatchWorkItems(batchId: string): Promise<any[]> {
  // Buscar operação em lote
  const { data: batch, error: batchError } = await supabase
    .from('batch_operations')
    .select('work_item_ids')
    .eq('id', batchId)
    .single();

  if (batchError || !batch) {
    throw new Error('Operação em lote não encontrada');
  }

  if (!batch.work_item_ids || batch.work_item_ids.length === 0) {
    return [];
  }

  // Buscar work_items
  const { data: workItems, error: workItemsError } = await supabase
    .from('work_items')
    .select('*')
    .in('id', batch.work_item_ids);

  if (workItemsError) {
    throw new Error(`Erro ao buscar work items: ${workItemsError.message}`);
  }

  return workItems || [];
}
