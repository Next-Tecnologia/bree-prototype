/**
 * SERVIÇO DE ESTAÇÕES
 * 
 * Contém toda a lógica de negócio relacionada às estações de trabalho.
 * Gerencia listagem, atualização de status e consultas de métricas.
 * 
 * @module services/stationService
 */

import { supabase } from '../config/supabase.js';
import { Station, WorkItem } from '../types/index.js';

/**
 * Lista todas as estações
 * 
 * @returns Lista de estações
 */
export async function getAllStations(): Promise<Station[]> {
  const { data, error } = await supabase
    .from('stations')
    .select('*');
  
  if (error) {
    throw new Error(`Erro ao buscar estações: ${error.message}`);
  }
  
  // Ordem correta da linha de produção
  const stationOrder = [
    'bobinagem',
    'solda-elo',
    'montagem-nucleo',
    'solda-aluminio',
    'solda-componentes',
    'montagem-caixa',
    'teste-seco',
    'solda-tampa',
    'autoclave',
    'maquina-impregnacao',
    'estufa',
    'laboratorio',
    'pintura',
    'embalagem'
  ];
  
  // Ordenar estações de acordo com o fluxo de produção
  const sortedData = (data || []).sort((a, b) => {
    const indexA = stationOrder.indexOf(a.id);
    const indexB = stationOrder.indexOf(b.id);
    
    // Se não encontrar no array, coloca no final
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    
    return indexA - indexB;
  });
  
  return sortedData as Station[];
}

/**
 * Busca uma estação por ID
 * 
 * @param id - ID da estação
 * @returns Estação encontrada
 */
export async function getStationById(id: string): Promise<Station> {
  const { data, error } = await supabase
    .from('stations')
    .select('*')
    .eq('id', id)
    .single();
  
  if (error) {
    throw new Error(`Erro ao buscar estação: ${error.message}`);
  }
  
  if (!data) {
    throw new Error('Estação não encontrada');
  }
  
  return data as Station;
}

/**
 * Atualiza o status de uma estação
 * 
 * @param id - ID da estação
 * @param status - Novo status
 * @returns Estação atualizada
 */
export async function updateStationStatus(
  id: string,
  status: 'active' | 'idle' | 'waiting' | 'maintenance'
): Promise<Station> {
  const { data, error } = await supabase
    .from('stations')
    .update({
      status,
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao atualizar status da estação: ${error.message}`);
  }
  
  return data as Station;
}

/**
 * Busca a fila de trabalho de uma estação
 * 
 * @param id - ID da estação
 * @param productionOrderId - ID da OP para filtrar (opcional)
 * @returns Itens aguardando processamento
 */
export async function getStationQueue(id: string, productionOrderId?: string): Promise<WorkItem[]> {
  let query = supabase
    .from('work_items')
    .select(`
      *,
      project:project_id (
        pi_number,
        item,
        model,
        customer_name,
        has_fuse_link,
        coils_per_capacitor
      )
    `)
    .eq('current_station_id', id)
    .eq('status', 'in-progress');
  
  // ✅ Filtrar por OP se fornecida
  if (productionOrderId) {
    query = query.eq('production_order_id', productionOrderId);
  }
  
  query = query.order('created_at', { ascending: true });
  
  const { data, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar fila da estação: ${error.message}`);
  }
  
  return data as WorkItem[];
}

/**
 * Calcula métricas de uma estação
 * 
 * @param id - ID da estação
 * @param startDate - Data inicial (opcional)
 * @param endDate - Data final (opcional)
 * @returns Métricas da estação
 */
export async function getStationMetrics(
  id: string,
  startDate?: string,
  endDate?: string
): Promise<{
  station: Station;
  totalProduction: number;
  averageCycleTime: number;
  efficiency: number;
  downtimeHours: number;
  qualityRate: number;
}> {
  const station = await getStationById(id);
  
  // Buscar logs de produção
  let productionQuery = supabase
    .from('production_logs')
    .select('*')
    .eq('station_id', id)
    .eq('action', 'FINISH');
  
  if (startDate) {
    productionQuery = productionQuery.gte('timestamp', startDate);
  }
  
  if (endDate) {
    productionQuery = productionQuery.lte('timestamp', endDate);
  }
  
  const { data: productionLogs, error: prodError } = await productionQuery;
  
  if (prodError) {
    throw new Error(`Erro ao buscar logs de produção: ${prodError.message}`);
  }
  
  // Calcular produção total
  const totalProduction = productionLogs?.reduce(
    (sum, log) => sum + (log.quantity || 0),
    0
  ) || 0;
  
  // Calcular tempo médio de ciclo
  const sessions = new Map<string, { start?: Date; end?: Date }>();
  
  const { data: allLogs } = await supabase
    .from('production_logs')
    .select('*')
    .eq('station_id', id)
    .order('timestamp', { ascending: true });
  
  allLogs?.forEach(log => {
    if (!log.session_id) return;
    
    if (!sessions.has(log.session_id)) {
      sessions.set(log.session_id, {});
    }
    
    const session = sessions.get(log.session_id)!;
    const timestamp = new Date(log.timestamp);
    
    if (log.action === 'START') {
      session.start = timestamp;
    } else if (log.action === 'FINISH') {
      session.end = timestamp;
    }
  });
  
  let totalCycleSeconds = 0;
  let completedSessions = 0;
  
  sessions.forEach(session => {
    if (session.start && session.end) {
      totalCycleSeconds += (session.end.getTime() - session.start.getTime()) / 1000;
      completedSessions++;
    }
  });
  
  const averageCycleTime = completedSessions > 0
    ? Math.round(totalCycleSeconds / completedSessions)
    : 0;
  
  // Buscar downtimes
  let downtimeQuery = supabase
    .from('downtime_events')
    .select('duration_seconds')
    .eq('station_id', id)
    .not('duration_seconds', 'is', null);
  
  if (startDate) {
    downtimeQuery = downtimeQuery.gte('start_time', startDate);
  }
  
  if (endDate) {
    downtimeQuery = downtimeQuery.lte('start_time', endDate);
  }
  
  const { data: downtimes } = await downtimeQuery;
  
  const totalDowntimeSeconds = downtimes?.reduce(
    (sum, dt) => sum + (dt.duration_seconds || 0),
    0
  ) || 0;
  
  const downtimeHours = Math.round((totalDowntimeSeconds / 3600) * 10) / 10;
  
  // Buscar registros de qualidade
  let qualityQuery = supabase
    .from('quality_records')
    .select('result')
    .eq('station_id', id);
  
  if (startDate) {
    qualityQuery = qualityQuery.gte('timestamp', startDate);
  }
  
  if (endDate) {
    qualityQuery = qualityQuery.lte('timestamp', endDate);
  }
  
  const { data: qualityRecords } = await qualityQuery;
  
  const totalTests = qualityRecords?.length || 0;
  const approvedTests = qualityRecords?.filter(r => r.result === 'approved').length || 0;
  const qualityRate = totalTests > 0
    ? Math.round((approvedTests / totalTests) * 100)
    : 100;
  
  // Calcular eficiência (simplificado)
  const efficiency = (station as any).efficiency_percentage || 0;
  
  return {
    station,
    totalProduction,
    averageCycleTime,
    efficiency,
    downtimeHours,
    qualityRate
  };
}

/**
 * Busca estações ativas
 * 
 * @returns Lista de estações ativas
 */
export async function getActiveStations(): Promise<Station[]> {
  const { data, error } = await supabase
    .from('stations')
    .select('*')
    .eq('status', 'active')
    .order('name', { ascending: true });
  
  if (error) {
    throw new Error(`Erro ao buscar estações ativas: ${error.message}`);
  }
  
  return data as Station[];
}

/**
 * Atualiza múltiplos campos de uma estação
 * 
 * @param id - ID da estação
 * @param data - Dados a atualizar
 * @returns Estação atualizada
 */
export async function updateStation(id: string, data: {
  status?: 'active' | 'idle' | 'waiting' | 'maintenance';
  current_product?: string | null;
  products_processed_today?: number;
  average_time_seconds?: number;
  efficiency_percentage?: number;
  is_bottleneck?: boolean;
  queue_count?: number;
}): Promise<Station> {
  const { data: station, error } = await supabase
    .from('stations')
    .update({
      ...data,
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao atualizar estação: ${error.message}`);
  }
  
  return station as Station;
}

/**
 * Reseta contadores diários de todas as estações
 * (Deve ser executado no início de cada dia)
 */
export async function resetDailyCounters(): Promise<void> {
  const { error } = await supabase
    .from('stations')
    .update({
      products_processed_today: 0,
      updated_at: new Date().toISOString()
    })
    .neq('id', '');
  
  if (error) {
    throw new Error(`Erro ao resetar contadores: ${error.message}`);
  }
}
