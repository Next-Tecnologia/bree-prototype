/**
 * SERVIÇO DE EVOLUÇÃO DE MATERIAL
 * 
 * Gerencia o fluxo automático de work_items entre estações da linha de produção.
 * Implementa movimentação automática, validações de fluxo e atualização de filas.
 * 
 * @module services/materialFlowService
 */

import { supabase } from '../config/supabase.js';

/**
 * Interface para dados do projeto (usado para lógica condicional)
 */
interface ProjectData {
  has_fuse_link?: boolean;
  requires_drying?: boolean;
  autoclave_cycle_type?: 'secagem' | 'impregnacao';
  pi_number?: string;
  item?: string;
}

/**
 * Interface para work_item
 */
interface WorkItem {
  id: string;
  item_code: string;
  project_id: string;
  current_station_id: string | null;
  status: string;
}

/**
 * MAPEAMENTO DO FLUXO DE PRODUÇÃO
 * 
 * Define a sequência de estações por onde cada item passa.
 * Algumas transições são condicionais (baseadas no projeto).
 * 
 * CP 3.1 & CP 3.2: Lógica de Split Flow
 * - Bobinagem: Se TEM elo fusível → solda-elo, senão → montagem-nucleo
 * - Autoclave: Se ciclo = 'secagem' → maquina-impregnacao, senão → estufa
 */
const PRODUCTION_FLOW: Record<string, string | ((project: ProjectData) => string)> = {
  'bobinagem': 'teste-bobinas',
  
  'teste-bobinas': (project: ProjectData) => 
    project.has_fuse_link ? 'solda-elo' : 'montagem-nucleo',
  
  'solda-elo': 'montagem-nucleo',
  'montagem-nucleo': 'solda-aluminio',
  'solda-aluminio': 'solda-componentes',
  'solda-componentes': 'montagem-caixa',
  'montagem-caixa': 'teste-seco',
  'teste-seco': 'solda-tampa',
  'solda-tampa': 'autoclave',
  
  // CP 3.2: Split Flow baseado no tipo de ciclo da autoclave
  'autoclave': (project: ProjectData) => {
    // Nova lógica: usar autoclave_cycle_type
    if (project.autoclave_cycle_type === 'secagem') {
      return 'maquina-impregnacao'; // Ciclo de secagem → precisa impregnação
    }
    // Ciclo de impregnação ou legado (requires_drying) → pula impregnação
    return 'estufa';
  },
  
  'maquina-impregnacao': 'estufa',
  'estufa': 'laboratorio',
  'laboratorio': 'pintura',
  'uti': 'laboratorio',
  'pintura': 'embalagem',
  'embalagem': 'completed', // Estação final
};

/**
 * Determina a próxima estação no fluxo
 * 
 * @param currentStation - Estação atual
 * @param projectData - Dados do projeto (para lógica condicional)
 * @returns ID da próxima estação ou 'completed' se for final
 */
export function getNextStation(
  currentStation: string,
  projectData: ProjectData = {}
): string {
  const next = PRODUCTION_FLOW[currentStation];
  
  if (!next) {
    throw new Error(`Estação desconhecida no fluxo: ${currentStation}`);
  }
  
  // Se for função, executa a lógica condicional
  if (typeof next === 'function') {
    return next(projectData);
  }
  
  return next;
}

/**
 * Valida se um item pode prosseguir para determinada estação
 * 
 * @param workItemId - ID do work_item
 * @param expectedStation - Estação esperada
 * @returns true se item está na estação correta
 */
export async function validateItemInQueue(
  workItemId: string,
  expectedStation: string
): Promise<boolean> {
  try {
    const { data: workItem, error } = await supabase
      .from('work_items')
      .select('current_station_id, status')
      .eq('id', workItemId)
      .single();
    
    if (error || !workItem) {
      console.error('❌ Work item não encontrado:', workItemId);
      return false;
    }
    
    // Validar que item está na estação correta
    if (workItem.current_station_id !== expectedStation) {
      console.error('❌ Item não está na fila correta:', {
        expected: expectedStation,
        actual: workItem.current_station_id
      });
      return false;
    }
    
    // Validar que item não está completed ou failed
    if (['completed', 'failed', 'burned', 'consumed'].includes(workItem.status)) {
      console.error('❌ Item já foi processado:', workItem.status);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('❌ Erro ao validar item na fila:', error);
    return false;
  }
}

/**
 * Move um work_item para a próxima estação do fluxo
 * 
 * @param workItemId - ID do work_item a ser movido
 * @param currentStation - Estação atual do item
 * @param projectData - Dados do projeto (para lógica condicional)
 * @returns Próxima estação ou null em caso de erro
 */
export async function moveToNextStation(
  workItemId: string,
  currentStation: string,
  projectData: ProjectData = {}
): Promise<string | null> {
  try {
    console.log('📦 Movendo item para próxima estação:', {
      workItemId,
      currentStation,
      projectData
    });
    
    // Determinar próxima estação
    const nextStation = getNextStation(currentStation, projectData);
    
    return await moveToStation(workItemId, currentStation, nextStation);
    
  } catch (error) {
    console.error('❌ Erro ao mover item:', error);
    return null;
  }
}

/**
 * Move um work_item para uma estação específica (bypass de fluxo)
 * 
 * @param workItemId - ID do work_item
 * @param currentStation - Estação atual
 * @param targetStation - Estação de destino
 */
export async function moveToStation(
  workItemId: string,
  currentStation: string,
  targetStation: string
): Promise<string | null> {
  try {
    console.log(`📦 Movendo item de ${currentStation} para ${targetStation}`);
    
    // Atualizar work_item
    const { error: updateError } = await supabase
      .from('work_items')
      .update({
        current_station_id: targetStation === 'completed' ? null : targetStation,
        status: targetStation === 'completed' ? 'completed' : 'in-progress'
      })
      .eq('id', workItemId);
    
    if (updateError) {
      console.error('❌ Erro ao atualizar work_item:', updateError);
      return null;
    }
    
    // Atualizar contadores de fila das estações
    await updateQueueCounts(currentStation, targetStation);
    
    console.log(`✅ Item movido com sucesso para: ${targetStation}`);
    return targetStation;
  } catch (error) {
    console.error('❌ Erro ao mover item para estação específica:', error);
    return null;
  }
}

/**
 * Move múltiplos items para a próxima estação (usado em lotes)
 * 
 * @param workItemIds - Array de IDs dos work_items
 * @param currentStation - Estação atual
 * @param projectData - Dados do projeto
 * @returns Próxima estação ou null
 */
export async function moveBatchToNextStation(
  workItemIds: string[],
  currentStation: string,
  projectData: ProjectData = {}
): Promise<string | null> {
  try {
    console.log('📦 Movendo lote para próxima estação:', {
      count: workItemIds.length,
      currentStation
    });
    
    // Determinar próxima estação
    const nextStation = getNextStation(currentStation, projectData);
    
    // Atualizar todos os work_items do lote
    const { error: updateError } = await supabase
      .from('work_items')
      .update({
        current_station_id: nextStation === 'completed' ? null : nextStation,
        status: nextStation === 'completed' ? 'completed' : 'in-progress'
      })
      .in('id', workItemIds);
    
    if (updateError) {
      console.error('❌ Erro ao atualizar lote:', updateError);
      return null;
    }
    
    // Atualizar contadores
    await updateQueueCounts(currentStation, nextStation);
    
    console.log('✅ Lote movido com sucesso para:', nextStation);
    return nextStation;
    
  } catch (error) {
    console.error('❌ Erro ao mover lote:', error);
    return null;
  }
}

/**
 * Busca a fila de work_items de uma estação
 * 
 * @param stationId - ID da estação
 * @param limit - Limite de items retornados (padrão: 100)
 * @returns Array de work_items na fila
 */
export async function getStationQueue(
  stationId: string,
  limit: number = 100
) {
  try {
    const { data: workItems, error } = await supabase
      .from('work_items')
      .select(`
        *,
        project:project_id (
          pi_number,
          item,
          customer_name,
          model,
          has_fuse_link,
          coils_per_capacitor
        )
      `)
      .eq('current_station_id', stationId)
      .eq('status', 'in-progress')
      .order('created_at', { ascending: true })
      .limit(limit);
    
    if (error) {
      console.error('❌ Erro ao buscar fila:', error);
      return [];
    }
    
    return workItems || [];
    
  } catch (error) {
    console.error('❌ Erro ao buscar fila da estação:', error);
    return [];
  }
}

/**
 * Atualiza os contadores de fila das estações
 * 
 * @param fromStation - Estação de origem
 * @param toStation - Estação de destino
 */
async function updateQueueCounts(
  fromStation: string,
  toStation: string
): Promise<void> {
  try {
    // Atualizar contador da estação de origem
    if (fromStation && fromStation !== 'completed') {
      await updateStationQueueCount(fromStation);
    }
    
    // Atualizar contador da estação de destino
    if (toStation && toStation !== 'completed') {
      await updateStationQueueCount(toStation);
    }
  } catch (error) {
    console.error('❌ Erro ao atualizar contadores de fila:', error);
  }
}

/**
 * Recalcula e atualiza o contador de fila de uma estação específica
 * Implementa lógica personalizada para Montagem de Núcleo (Agrupa bobinas em núcleos)
 * 
 * @param stationId - ID da estação
 */
async function updateStationQueueCount(stationId: string): Promise<void> {
  try {
    // Caso especial: Montagem do Núcleo
    // Deve exibir quantidade de NÚCLEOS possíveis, não de bobinas
    if (stationId === 'montagem-nucleo') {
      const { data: items } = await supabase
        .from('work_items')
        .select(`
          id,
          project_id,
          project:project_id (
            coils_per_capacitor
          )
        `)
        .eq('current_station_id', stationId)
        .eq('status', 'in-progress');
      
      if (!items || items.length === 0) {
        await supabase
          .from('stations')
          .update({ queue_count: 0 })
          .eq('id', stationId);
        return;
      }
      
      // Agrupar por projeto
      const projectCounts = new Map<string, number>();
      const projectCoilsNeeded = new Map<string, number>();
      
      items.forEach((item: any) => {
        const projectId = item.project_id;
        if (!projectId) return;
        
        // Contar bobinas deste projeto
        const currentCount = projectCounts.get(projectId) || 0;
        projectCounts.set(projectId, currentCount + 1);
        
        // Armazenar coils_per_capacitor (assumindo que é constante por projeto)
        if (!projectCoilsNeeded.has(projectId) && item.project && item.project.coils_per_capacitor) {
          projectCoilsNeeded.set(projectId, item.project.coils_per_capacitor);
        }
      });
      
      // Calcular total de núcleos
      let totalNuclei = 0;
      
      projectCounts.forEach((count, projectId) => {
        const needed = projectCoilsNeeded.get(projectId) || 1; // Default 1 para evitar divisão por zero
        const nuclei = Math.floor(count / needed);
        totalNuclei += nuclei;
      });
      
      // Atualizar estação
      await supabase
        .from('stations')
        .update({ queue_count: totalNuclei })
        .eq('id', stationId);
        
    } else {
      // Comportamento padrão: contar itens
      const { count } = await supabase
        .from('work_items')
        .select('*', { count: 'exact', head: true })
        .eq('current_station_id', stationId)
        .eq('status', 'in-progress');
      
      await supabase
        .from('stations')
        .update({ queue_count: count || 0 })
        .eq('id', stationId);
    }
  } catch (error) {
    console.error(`❌ Erro ao atualizar fila da estação ${stationId}:`, error);
  }
}

/**
 * Valida se um item pode ser processado em uma estação
 * Verifica sequência, projeto e status
 * 
 * @param itemCode - Código do item (NS)
 * @param stationId - ID da estação
 * @param projectId - ID do projeto esperado
 * @returns Objeto com resultado da validação
 */
export async function validateItemForProcessing(
  itemCode: string,
  stationId: string,
  projectId: string
): Promise<{ valid: boolean; reason?: string; workItem?: WorkItem }> {
  try {
    // Buscar work_item
    const { data: workItem, error } = await supabase
      .from('work_items')
      .select('*')
      .eq('item_code', itemCode)
      .single();
    
    if (error || !workItem) {
      return {
        valid: false,
        reason: 'Item não encontrado no sistema'
      };
    }
    
    // Validar projeto
    if (workItem.project_id !== projectId) {
      return {
        valid: false,
        reason: `Item pertence a outro projeto`,
        workItem
      };
    }
    
    // Validar estação
    if (workItem.current_station_id !== stationId) {
      return {
        valid: false,
        reason: `Item não está na fila deste posto (atual: ${workItem.current_station_id || 'nenhum'})`,
        workItem
      };
    }
    
    // Validar status
    if (['completed', 'failed', 'burned', 'consumed'].includes(workItem.status)) {
      return {
        valid: false,
        reason: `Item já foi processado (status: ${workItem.status})`,
        workItem
      };
    }
    
    return {
      valid: true,
      workItem
    };
    
  } catch (error) {
    console.error('❌ Erro ao validar item:', error);
    return {
      valid: false,
      reason: 'Erro ao validar item'
    };
  }
}

/**
 * Busca dados do projeto de um work_item
 * 
 * CP 3.2: Inclui autoclave_cycle_type para lógica de split flow
 * 
 * @param workItemId - ID do work_item
 * @returns Dados do projeto ou null
 */
export async function getWorkItemProject(
  workItemId: string
): Promise<ProjectData | null> {
  try {
    const { data: workItem, error } = await supabase
      .from('work_items')
      .select('project_id')
      .eq('id', workItemId)
      .single();
    
    if (error || !workItem) {
      return null;
    }
    
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('has_fuse_link, autoclave_cycle_type, pi_number, item')
      .eq('id', workItem.project_id)
      .single();
    
    if (projectError || !project) {
      return null;
    }
    
    return project;
    
  } catch (error) {
    console.error('❌ Erro ao buscar projeto do work_item:', error);
    return null;
  }
}

export default {
  getNextStation,
  validateItemInQueue,
  moveToNextStation,
  moveBatchToNextStation,
  getStationQueue,
  validateItemForProcessing,
  getWorkItemProject,
  moveToStation,
};
