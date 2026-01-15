/**
 * SERVIÇO DE MÉTRICAS DE PROJETOS
 * 
 * Implementa cálculos específicos para métricas de projetos no dashboard:
 * - Progresso por estação
 * - Resumo do projeto (4 métricas principais)
 * - Rastreio de work items
 * 
 * @module services/projectMetricsService
 */

import { supabase } from '../config/supabase.js';
import { StationProgress, ProjectSummaryMetrics, WorkItemLocation } from '../types/index.js';

/**
 * Calcula o progresso de um projeto em cada estação
 * 
 * @param projectId - ID do projeto
 * @returns Array com progresso em cada estação
 */
export async function getProjectStationProgress(projectId: string): Promise<StationProgress[]> {
  // Buscar informações do projeto para obter total_coils e coils_per_capacitor
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('total_coils, coils_per_capacitor')
    .eq('id', projectId)
    .single();
  
  if (projectError) {
    throw new Error(`Erro ao buscar projeto: ${projectError.message}`);
  }
  
  if (!project) {
    throw new Error('Projeto não encontrado');
  }
  
  const totalCoils = project.total_coils || 0;
  const totalCapacitors = project.coils_per_capacitor > 0
    ? Math.floor(totalCoils / project.coils_per_capacitor)
    : 0;
  
  // Estações que trabalham com BOBINAS
  const coilStations = ['bobinagem', 'solda-elo'];
  
  // Estações que operam em LOTE (batch)
  const batchStations = ['autoclave', 'maquina-impregnacao', 'estufa', 'laboratorio', 'pintura'];
  
  // Função auxiliar para normalizar IDs (case-insensitive)
  const normalizeId = (id: string) => id.toLowerCase().trim();
  
  // Buscar todas as estações
  const { data: stations, error: stationsError } = await supabase
    .from('stations')
    .select('id, name')
    .order('id');
  
  if (stationsError) {
    throw new Error(`Erro ao buscar estações: ${stationsError.message}`);
  }
  
  if (!stations) {
    return [];
  }
  
  // Para cada estação, calcular progresso do projeto
  const progress: StationProgress[] = [];
  
  for (const station of stations) {
    try {
      // Determinar se esta estação trabalha com bobinas ou capacitores (case-insensitive)
      const normalizedStationId = normalizeId(station.id);
      const isCoilStation = coilStations.some(cs => normalizeId(cs) === normalizedStationId);
      const isBatchStation = batchStations.some(bs => normalizeId(bs) === normalizedStationId);
      const totalItems = isCoilStation ? totalCoils : totalCapacitors;
      
      let completedItems = 0;
      
      // Para estações BATCH, buscar em batch_operations
      if (isBatchStation) {
        const { data: batchOps, error: batchError } = await supabase
          .from('batch_operations')
          .select('work_item_ids')
          .eq('station_id', station.id)
          .eq('status', 'completed');
        
        if (batchError) {
          console.error(`Erro ao buscar batch operations da estação ${station.id}:`, batchError);
        } else if (batchOps && batchOps.length > 0) {
          // Filtrar apenas work_items do projeto atual
          const { data: projectWorkItems } = await supabase
            .from('work_items')
            .select('id')
            .eq('project_id', projectId);
          
          const projectItemIds = new Set((projectWorkItems || []).map(wi => wi.id));
          
          // Coletar todos work_item_ids dos batches e filtrar pelo projeto
          const allBatchItems = batchOps.flatMap(b => b.work_item_ids || []);
          const projectBatchItems = allBatchItems.filter(id => projectItemIds.has(id));
          completedItems = [...new Set(projectBatchItems)].length;
        }
      } else {
        // Para estações normais, buscar em production_logs
        const { data: logsData, error: logsError } = await supabase
          .from('production_logs')
          .select('work_item_id')
          .eq('project_id', projectId)
          .eq('station_id', station.id)
          .eq('action', 'FINISH');
        
        if (logsError) {
          console.error(`Erro ao buscar logs da estação ${station.id}:`, logsError);
          continue;
        }
        
        // Unique work_items que completaram esta estação
        const completedItemIds = [...new Set((logsData || []).map(l => l.work_item_id).filter(Boolean))];
        completedItems = completedItemIds.length;
      }
      
      // Contar work_items em progresso nesta estação
      const { count: inProgressCount, error: inProgressError } = await supabase
        .from('work_items')
        .select('*', { count: 'exact' })
        .eq('project_id', projectId)
        .eq('current_station_id', station.id)
        .in('status', ['in-progress', 'waiting']);
      
      if (inProgressError) {
        console.error(`Erro ao buscar work_items em progresso na estação ${station.id}:`, inProgressError);
        continue;
      }
      
      const inProgressItems = inProgressCount || 0;
      
      // Calcular percentual baseado no total correto (bobinas ou capacitores)
      const completionPercentage = totalItems > 0
        ? Math.round((completedItems / totalItems) * 100)
        : 0;
      
      progress.push({
        stationId: station.id,
        stationName: station.name,
        totalItems, // Total correto baseado no tipo de estação
        completedItems,
        inProgressItems,
        completionPercentage
      });
    } catch (err) {
      console.error(`Erro ao processar estação ${station.id}:`, err);
      // Continua com as outras estações
    }
  }
  
  return progress;
}

/**
 * Calcula as métricas do resumo do projeto para o dashboard
 * 
 * @param projectId - ID do projeto
 * @returns Objeto com as 4 métricas principais
 */
export async function getProjectSummaryMetrics(projectId: string): Promise<ProjectSummaryMetrics> {
  // Buscar informações do projeto
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('pi_number, item, total_coils, coils_per_capacitor')
    .eq('id', projectId)
    .single();
  
  if (projectError) {
    throw new Error(`Erro ao buscar projeto: ${projectError.message}`);
  }
  
  if (!project) {
    throw new Error('Projeto não encontrado');
  }
  
  // Calcular total de capacitores do projeto
  const totalCapacitors = project.coils_per_capacitor > 0
    ? Math.floor(project.total_coils / project.coils_per_capacitor)
    : 0;
  
  // 1. % BOBINAS PRODUZIDAS
  // Contar production_logs FINISH na estação bobinagem
  const { data: bobinagemLogs, error: bobinagemError } = await supabase
    .from('production_logs')
    .select('quantity')
    .eq('project_id', projectId)
    .eq('station_id', 'bobinagem')
    .eq('action', 'FINISH');
  
  if (bobinagemError) {
    throw new Error(`Erro ao calcular bobinas produzidas: ${bobinagemError.message}`);
  }
  
  const bobinagemTotal = (bobinagemLogs || []).reduce((sum, log) => sum + (log.quantity || 0), 0);
  const coilsPercentage = project.total_coils > 0
    ? Math.round((bobinagemTotal / project.total_coils) * 100 * 100) / 100 // 2 casas decimais
    : 0;
  
  // 2. % CAPACITORES MONTADOS (finalizaram solda-tampa)
  const { data: soldaTampaLogs, error: soldaTampaError } = await supabase
    .from('production_logs')
    .select('work_item_id')
    .eq('project_id', projectId)
    .eq('station_id', 'solda-tampa')
    .eq('action', 'FINISH');
  
  if (soldaTampaError) {
    throw new Error(`Erro ao buscar capacitores montados: ${soldaTampaError.message}`);
  }
  
  const assembledCount = [...new Set((soldaTampaLogs || []).map(l => l.work_item_id).filter(Boolean))].length;
  const assembledPercentage = totalCapacitors > 0
    ? Math.round((assembledCount / totalCapacitors) * 100 * 100) / 100
    : 0;
  
  // 3. % CAPACITORES IMPREGNADOS (finalizaram estufa) - BATCH OPERATION
  let impregnatedCount = 0;
  
  // Buscar work_items do projeto
  const { data: projectWorkItems } = await supabase
    .from('work_items')
    .select('id')
    .eq('project_id', projectId);
  
  const projectItemIds = new Set((projectWorkItems || []).map(wi => wi.id));
  
  // Buscar batches da estufa
  const { data: estufaBatches, error: estufaError } = await supabase
    .from('batch_operations')
    .select('work_item_ids')
    .eq('station_id', 'estufa')
    .eq('status', 'completed');
  
  if (estufaError) {
    throw new Error(`Erro ao buscar capacitores impregnados: ${estufaError.message}`);
  }
  
  if (estufaBatches && estufaBatches.length > 0) {
    const allEstufaItems = estufaBatches.flatMap(b => b.work_item_ids || []);
    const projectEstufaItems = allEstufaItems.filter(id => projectItemIds.has(id));
    impregnatedCount = [...new Set(projectEstufaItems)].length;
  }
  
  const impregnatedPercentage = totalCapacitors > 0
    ? Math.round((impregnatedCount / totalCapacitors) * 100 * 100) / 100
    : 0;
  
  // 4. % CAPACITORES PRONTOS (finalizaram embalagem) - PRODUCTION LOG
  const { data: embalagemLogs, error: embalagemError } = await supabase
    .from('production_logs')
    .select('work_item_id')
    .eq('project_id', projectId)
    .eq('station_id', 'embalagem')
    .eq('action', 'FINISH');
  
  if (embalagemError) {
    throw new Error(`Erro ao buscar capacitores prontos: ${embalagemError.message}`);
  }
  
  const readyCount = [...new Set((embalagemLogs || []).map(l => l.work_item_id).filter(Boolean))].length;
  const readyPercentage = totalCapacitors > 0
    ? Math.round((readyCount / totalCapacitors) * 100 * 100) / 100
    : 0;
  
  // CALCULAR ESTIMATIVA DE ENTREGA
  let estimatedDeliveryDate: string | null = null;
  let daysRemaining: number | null = null;
  let productionRate = 0;
  
  try {
    // Capacitores restantes para completar
    const remainingCapacitors = totalCapacitors - readyCount;
    
    if (remainingCapacitors > 0) {
      // Buscar logs de produção dos últimos 7 dias para calcular ritmo
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      const { data: recentLogs } = await supabase
        .from('production_logs')
        .select('work_item_id, created_at')
        .eq('project_id', projectId)
        .eq('station_id', 'embalagem')
        .eq('action', 'FINISH')
        .gte('created_at', sevenDaysAgo.toISOString());
      
      if (recentLogs && recentLogs.length > 0) {
        // Contar capacitores únicos finalizados nos últimos 7 dias
        const recentCompletedCount = [...new Set(recentLogs.map(l => l.work_item_id).filter(Boolean))].length;
        
        if (recentCompletedCount > 0 && recentLogs.length > 0) {
          // Calcular dias decorridos desde o primeiro log
          const firstLog = recentLogs[recentLogs.length - 1];
          if (firstLog?.created_at) {
            const firstLogDate = new Date(firstLog.created_at);
            const daysSinceFirstLog = Math.max(1, Math.ceil((Date.now() - firstLogDate.getTime()) / (1000 * 60 * 60 * 24)));
            
            // Taxa de produção = capacitores / dia
            productionRate = Math.round((recentCompletedCount / daysSinceFirstLog) * 10) / 10;
            
            if (productionRate > 0) {
              // Dias restantes = capacitores restantes / taxa
              daysRemaining = Math.ceil(remainingCapacitors / productionRate);
              
              // Data estimada = hoje + dias restantes
              const estimatedDate = new Date();
              estimatedDate.setDate(estimatedDate.getDate() + daysRemaining);
              const dateStr = estimatedDate.toISOString().split('T')[0];
              estimatedDeliveryDate = dateStr || null;
            }
          }
        }
      }
    } else if (remainingCapacitors === 0) {
      // Projeto já concluído
      daysRemaining = 0;
      const dateStr = new Date().toISOString().split('T')[0];
      estimatedDeliveryDate = dateStr || null;
    }
  } catch (err) {
    console.error('Erro ao calcular estimativa de entrega:', err);
    // Continua sem estimativa
  }
  
  return {
    projectId,
    piNumber: project.pi_number,
    item: project.item,
    coilsPercentage,
    assembledPercentage,
    impregnatedPercentage,
    readyPercentage,
    estimatedDeliveryDate,
    daysRemaining,
    productionRate
  };
}

/**
 * Rastreia um work_item pelo código
 * 
 * @param itemCode - Código do work_item (ex: 12345-01/0001)
 * @returns Localização e informações do work_item
 */
export async function trackWorkItem(itemCode: string): Promise<WorkItemLocation> {
  // Buscar work_item pelo código
  const { data: workItem, error: workItemError } = await supabase
    .from('work_items')
    .select(`
      id,
      item_code,
      current_station_id,
      status,
      created_at,
      updated_at,
      project_id
    `)
    .eq('item_code', itemCode)
    .single();
  
  if (workItemError) {
    throw new Error(`Erro ao buscar work_item: ${workItemError.message}`);
  }
  
  if (!workItem) {
    throw new Error('Work item não encontrado');
  }
  
  // Buscar dados do projeto
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('id, pi_number, item, customer_name')
    .eq('id', workItem.project_id)
    .single();
  
  if (projectError) {
    throw new Error(`Erro ao buscar projeto: ${projectError.message}`);
  }
  
  // Buscar dados da estação atual
  const { data: station, error: stationError } = await supabase
    .from('stations')
    .select('id, name')
    .eq('id', workItem.current_station_id)
    .single();
  
  if (stationError) {
    console.error('Erro ao buscar estação:', stationError);
  }
  
  // Buscar estações já completadas (através dos production_logs)
  const { data: completedLogs, error: logsError } = await supabase
    .from('production_logs')
    .select('station_id')
    .eq('work_item_id', workItem.id)
    .eq('action', 'FINISH')
    .order('created_at', { ascending: true });
  
  if (logsError) {
    throw new Error(`Erro ao buscar histórico: ${logsError.message}`);
  }
  
  // Estações únicas completadas
  const completedStations = [...new Set((completedLogs || []).map(l => l.station_id))];
  
  return {
    itemCode: workItem.item_code,
    currentStation: {
      id: station?.id || workItem.current_station_id || 'unknown',
      name: station?.name || 'Desconhecida'
    },
    status: workItem.status,
    project: {
      id: project?.id || '',
      piNumber: project?.pi_number || '',
      item: project?.item || '',
      customerName: project?.customer_name || ''
    },
    completedStations,
    createdAt: workItem.created_at,
    updatedAt: workItem.updated_at
  };
}
