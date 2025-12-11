/**
 * SERVIÇO DE MÉTRICAS E KPIs
 * 
 * Implementa cálculos de indicadores de desempenho:
 * - OEE (Overall Equipment Effectiveness)
 * - FTT (First Time Through)
 * - Takt Time
 * - Detecção de gargalos
 * - Tendências de produção
 * 
 * @module services/metricsService
 */

import { supabase } from '../config/supabase.js';

/**
 * Interface para filtros de métricas
 */
interface MetricsFilters {
  startDate?: string;
  endDate?: string;
  stationId?: string;
  projectId?: string;
}

/**
 * Interface para métricas do dashboard
 */
interface DashboardMetrics {
  totalProduction: number;
  totalDefects: number;
  averageOEE: number;
  ftt: number;
  activeProjects: number;
  activeStations: number;
  topBottleneck: {
    stationId: string;
    stationName: string;
    queueSize: number;
  } | null;
}

/**
 * Interface para OEE
 */
interface OEEMetrics {
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  details: {
    plannedTime: number;
    downtime: number;
    actualProduction: number;
    targetProduction: number;
    goodUnits: number;
    totalUnits: number;
  };
}

/**
 * Interface para gargalo
 */
interface Bottleneck {
  stationId: string;
  stationName: string;
  queueSize: number;
  averageWaitTime: number;
  utilizationRate: number;
}

/**
 * Interface para tendência de produção
 */
interface ProductionTrend {
  date: string;
  production: number;
  defects: number;
  oee: number;
}

/**
 * Busca métricas gerais para o dashboard
 */
export async function getDashboardMetrics(filters: MetricsFilters = {}): Promise<DashboardMetrics> {
  const { startDate, endDate } = filters;
  
  // Total de produção
  let productionQuery = supabase
    .from('production_logs')
    .select('quantity', { count: 'exact' });
  
  if (startDate) productionQuery = productionQuery.gte('created_at', startDate);
  if (endDate) productionQuery = productionQuery.lte('created_at', endDate);
  
  const { data: productionData, error: productionError } = await productionQuery;
  
  if (productionError) {
    throw new Error(`Erro ao buscar produção: ${productionError.message}`);
  }
  
  const totalProduction = productionData?.reduce((sum, log: any) => sum + (log.quantity || 0), 0) || 0;
  
  // Total de defeitos
  let defectsQuery = supabase
    .from('quality_records')
    .select('*', { count: 'exact' })
    .eq('result', 'failed');
  
  if (startDate) defectsQuery = defectsQuery.gte('created_at', startDate);
  if (endDate) defectsQuery = defectsQuery.lte('created_at', endDate);
  
  const { count: totalDefects, error: defectsError } = await defectsQuery;
  
  if (defectsError) {
    throw new Error(`Erro ao buscar defeitos: ${defectsError.message}`);
  }
  
  // Calcular OEE médio
  const oeeMetrics = await calculateOEE(filters);
  
  // Calcular FTT
  const fttMetrics = await calculateFTT(filters);
  
  // Projetos ativos
  const { count: activeProjects, error: projectsError } = await supabase
    .from('projects')
    .select('*', { count: 'exact' })
    .eq('status', 'in-progress');
  
  if (projectsError) {
    throw new Error(`Erro ao buscar projetos ativos: ${projectsError.message}`);
  }
  
  // Estações ativas
  const { count: activeStations, error: stationsError } = await supabase
    .from('stations')
    .select('*', { count: 'exact' })
    .eq('status', 'active');
  
  if (stationsError) {
    throw new Error(`Erro ao buscar estações ativas: ${stationsError.message}`);
  }
  
  // Detectar gargalo principal
  const bottlenecks = await detectBottlenecks();
  const topBottleneck = (bottlenecks && bottlenecks.length > 0) ? {
    stationId: bottlenecks[0]!.stationId,
    stationName: bottlenecks[0]!.stationName,
    queueSize: bottlenecks[0]!.queueSize
  } : null;
  
  return {
    totalProduction,
    totalDefects: totalDefects || 0,
    averageOEE: oeeMetrics.oee,
    ftt: fttMetrics,
    activeProjects: activeProjects || 0,
    activeStations: activeStations || 0,
    topBottleneck
  };
}

/**
 * Calcula OEE (Overall Equipment Effectiveness)
 * OEE = Disponibilidade × Performance × Qualidade
 */
export async function calculateOEE(filters: MetricsFilters = {}): Promise<OEEMetrics> {
  const { startDate, endDate, stationId } = filters;
  
  // Definir período padrão (últimas 24 horas)
  const end = endDate ? new Date(endDate) : new Date();
  const start = startDate ? new Date(startDate) : new Date(end.getTime() - 24 * 60 * 60 * 1000);
  
  const plannedTime = (end.getTime() - start.getTime()) / (1000 * 60); // em minutos
  
  // 1. DISPONIBILIDADE = (Tempo Planejado - Tempo de Parada) / Tempo Planejado
  let downtimeQuery = supabase
    .from('downtime_events')
    .select('duration_minutes')
    .gte('start_time', start.toISOString())
    .lte('start_time', end.toISOString());
  
  if (stationId) downtimeQuery = downtimeQuery.eq('station_id', stationId);
  
  const { data: downtimeData, error: downtimeError } = await downtimeQuery;
  
  if (downtimeError) {
    throw new Error(`Erro ao calcular downtime: ${downtimeError.message}`);
  }
  
  const downtime = downtimeData?.reduce((sum: number, event: any) => sum + (event.duration_minutes || 0), 0) || 0;
  const availability = plannedTime > 0 ? ((plannedTime - downtime) / plannedTime) * 100 : 0;
  
  // 2. PERFORMANCE = Produção Real / Produção Planejada
  let productionQuery = supabase
    .from('production_logs')
    .select('quantity')
    .gte('created_at', start.toISOString())
    .lte('created_at', end.toISOString());
  
  if (stationId) productionQuery = productionQuery.eq('station_id', stationId);
  
  const { data: productionData, error: productionError } = await productionQuery;
  
  if (productionError) {
    throw new Error(`Erro ao calcular produção: ${productionError.message}`);
  }
  
  const actualProduction = productionData?.reduce((sum: number, log: any) => sum + (log.quantity || 0), 0) || 0;
  
  // Buscar meta de produção (assumindo 60 unidades/hora como padrão)
  const targetProductionRate = 60; // unidades por hora
  const targetProduction = (plannedTime / 60) * targetProductionRate;
  
  const performance = targetProduction > 0 ? (actualProduction / targetProduction) * 100 : 0;
  
  // 3. QUALIDADE = Unidades Boas / Total de Unidades
  let qualityQuery = supabase
    .from('quality_records')
    .select('result')
    .gte('created_at', start.toISOString())
    .lte('created_at', end.toISOString());
  
  if (stationId) qualityQuery = qualityQuery.eq('station_id', stationId);
  
  const { data: qualityData, error: qualityError } = await qualityQuery;
  
  if (qualityError) {
    throw new Error(`Erro ao calcular qualidade: ${qualityError.message}`);
  }
  
  const totalUnits = qualityData?.length || 0;
  const goodUnits = qualityData?.filter((record: any) => record.result === 'passed').length || 0;
  const quality = totalUnits > 0 ? (goodUnits / totalUnits) * 100 : 100;
  
  // Calcular OEE final
  const oee = (availability / 100) * (performance / 100) * (quality / 100) * 100;
  
  return {
    availability: Math.round(availability * 100) / 100,
    performance: Math.round(performance * 100) / 100,
    quality: Math.round(quality * 100) / 100,
    oee: Math.round(oee * 100) / 100,
    details: {
      plannedTime: Math.round(plannedTime),
      downtime: Math.round(downtime),
      actualProduction,
      targetProduction: Math.round(targetProduction),
      goodUnits,
      totalUnits
    }
  };
}

/**
 * Calcula FTT (First Time Through)
 * FTT = (Unidades Aprovadas na Primeira Vez / Total de Unidades) × 100
 */
export async function calculateFTT(filters: MetricsFilters = {}): Promise<number> {
  const { startDate, endDate, stationId, projectId } = filters;
  
  // Buscar todos os work_items no período
  let workItemsQuery = supabase
    .from('work_items')
    .select('id, status');
  
  if (startDate) workItemsQuery = workItemsQuery.gte('created_at', startDate);
  if (endDate) workItemsQuery = workItemsQuery.lte('created_at', endDate);
  if (projectId) workItemsQuery = workItemsQuery.eq('project_id', projectId);
  
  const { data: workItems, error: workItemsError } = await workItemsQuery;
  
  if (workItemsError) {
    throw new Error(`Erro ao buscar work_items: ${workItemsError.message}`);
  }
  
  if (!workItems || workItems.length === 0) {
    return 100; // Se não há itens, FTT é 100%
  }
  
  // Para cada work_item, verificar se passou na primeira vez
  let firstTimePass = 0;
  
  for (const item of workItems) {
    // Buscar registros de qualidade para este item
    let qualityQuery = supabase
      .from('quality_records')
      .select('result, created_at')
      .eq('work_item_id', item.id)
      .order('created_at', { ascending: true });
    
    if (stationId) qualityQuery = qualityQuery.eq('station_id', stationId);
    
    const { data: qualityRecords, error: qualityError } = await qualityQuery;
    
    if (qualityError) continue;
    
    // Se o primeiro teste foi aprovado, conta como FTT
    if (qualityRecords && qualityRecords.length > 0 && qualityRecords[0]?.result === 'passed') {
      firstTimePass++;
    }
  }
  
  const ftt = (firstTimePass / workItems.length) * 100;
  return Math.round(ftt * 100) / 100;
}

/**
 * Calcula Takt Time
 * Takt Time = Tempo Disponível / Demanda do Cliente
 */
export async function calculateTaktTime(filters: MetricsFilters = {}): Promise<{
  taktTime: number;
  availableTime: number;
  customerDemand: number;
  unit: string;
}> {
  const { startDate, endDate, projectId } = filters;
  
  // Definir período (últimas 24 horas por padrão)
  const end = endDate ? new Date(endDate) : new Date();
  const start = startDate ? new Date(startDate) : new Date(end.getTime() - 24 * 60 * 60 * 1000);
  
  const availableTime = (end.getTime() - start.getTime()) / (1000 * 60); // em minutos
  
  // Buscar demanda do cliente (total de bobinas planejadas)
  let projectQuery = supabase
    .from('projects')
    .select('total_coils');
  
  if (projectId) {
    projectQuery = projectQuery.eq('id', projectId);
  } else {
    projectQuery = projectQuery.eq('status', 'in-progress');
  }
  
  const { data: projects, error: projectError } = await projectQuery;
  
  if (projectError) {
    throw new Error(`Erro ao buscar projetos: ${projectError.message}`);
  }
  
  const customerDemand = (projects && projects.length > 0) 
    ? projects.reduce((sum: number, project: any) => sum + (project.total_coils || 0), 0) 
    : 1;
  
  // Takt Time = Tempo Disponível / Demanda
  const taktTime = availableTime / customerDemand;
  
  return {
    taktTime: Math.round(taktTime * 100) / 100,
    availableTime: Math.round(availableTime),
    customerDemand,
    unit: 'minutos/unidade'
  };
}

/**
 * Detecta gargalos na linha de produção
 * Gargalo = estação com maior fila de trabalho e menor taxa de utilização
 */
export async function detectBottlenecks(): Promise<Bottleneck[]> {
  // Buscar todas as estações ativas
  const { data: stations, error: stationsError } = await supabase
    .from('stations')
    .select('id, name, status')
    .eq('status', 'active');
  
  if (stationsError) {
    throw new Error(`Erro ao buscar estações: ${stationsError.message}`);
  }
  
  if (!stations || stations.length === 0) {
    return [];
  }
  
  const bottlenecks: Bottleneck[] = [];
  
  for (const station of stations) {
    // Contar work_items aguardando nesta estação
    const { count: queueSize, error: queueError } = await supabase
      .from('work_items')
      .select('*', { count: 'exact' })
      .eq('current_station_id', station.id)
      .eq('status', 'waiting');
    
    if (queueError) continue;
    
    // Calcular tempo médio de espera (últimas 24 horas)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const { data: completedItems, error: completedError } = await supabase
      .from('production_logs')
      .select('created_at')
      .eq('station_id', station.id)
      .gte('created_at', yesterday);
    
    if (completedError) continue;
    
    const itemsProcessed = completedItems?.length || 0;
    const averageWaitTime = queueSize && itemsProcessed > 0 ? (queueSize / itemsProcessed) * 60 : 0;
    
    // Taxa de utilização (itens processados vs capacidade)
    const capacity = 60; // assumindo 60 itens/hora como capacidade padrão
    const utilizationRate = capacity > 0 ? (itemsProcessed / capacity) * 100 : 0;
    
    if (queueSize && queueSize > 5) { // Considera gargalo se fila > 5
      bottlenecks.push({
        stationId: station.id,
        stationName: station.name,
        queueSize: queueSize || 0,
        averageWaitTime: Math.round(averageWaitTime * 100) / 100,
        utilizationRate: Math.round(utilizationRate * 100) / 100
      });
    }
  }
  
  // Ordenar por tamanho da fila (maior primeiro)
  bottlenecks.sort((a, b) => b.queueSize - a.queueSize);
  
  return bottlenecks;
}

/**
 * Busca tendência de produção ao longo do tempo
 */
export async function getProductionTrend(period: 'day' | 'week' | 'month' = 'week'): Promise<ProductionTrend[]> {
  const now = new Date();
  let startDate: Date;
  let groupBy: string;
  
  switch (period) {
    case 'day':
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      groupBy = 'hour';
      break;
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      groupBy = 'day';
      break;
    case 'month':
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      groupBy = 'day';
      break;
    default:
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      groupBy = 'day';
  }
  
  // Buscar produção por período
  const { data: productionData, error: productionError } = await supabase
    .from('production_logs')
    .select('created_at, quantity')
    .gte('created_at', startDate.toISOString())
    .order('created_at', { ascending: true });
  
  if (productionError) {
    throw new Error(`Erro ao buscar tendência de produção: ${productionError.message}`);
  }
  
  // Buscar defeitos por período
  const { data: defectsData, error: defectsError } = await supabase
    .from('quality_records')
    .select('created_at, result')
    .eq('result', 'failed')
    .gte('created_at', startDate.toISOString())
    .order('created_at', { ascending: true });
  
  if (defectsError) {
    throw new Error(`Erro ao buscar defeitos: ${defectsError.message}`);
  }
  
  // Agrupar dados por dia/hora
  const trendMap = new Map<string, { production: number; defects: number }>();
  
  if (productionData) {
    productionData.forEach((log: any) => {
    const date = new Date(log.created_at);
    const key = groupBy === 'hour' 
      ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:00`
      : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    
    const current = trendMap.get(key) || { production: 0, defects: 0 };
      current.production += log.quantity || 0;
      trendMap.set(key, current);
    });
  }
  
  if (defectsData) {
    defectsData.forEach((record: any) => {
    const date = new Date(record.created_at);
    const key = groupBy === 'hour'
      ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:00`
      : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    
    const current = trendMap.get(key) || { production: 0, defects: 0 };
      current.defects += 1;
      trendMap.set(key, current);
    });
  }
  
  // Converter para array e calcular OEE simplificado
  const trend: ProductionTrend[] = Array.from(trendMap.entries()).map(([date, data]) => {
    const oee = data.production > 0 ? ((data.production - data.defects) / data.production) * 100 : 0;
    return {
      date,
      production: data.production,
      defects: data.defects,
      oee: Math.round(oee * 100) / 100
    };
  });
  
  return trend;
}
