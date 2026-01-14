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
  capacitorsAssembled: number; // ✅ NOVO: Capacitores montados (Solda Tampa)
  wipCount: number;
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
  
  // Total de produção (Saída da Pintura)
  let productionQuery = supabase
    .from('production_logs')
    .select('quantity', { count: 'exact' })
    .eq('station_id', 'pintura') // ✅ Apenas saída da pintura
    .eq('action', 'FINISH');
  
  if (startDate) productionQuery = productionQuery.gte('created_at', startDate);
  if (endDate) productionQuery = productionQuery.lte('created_at', endDate);
  
  const { data: productionData, error: productionError } = await productionQuery;
  
  if (productionError) {
    throw new Error(`Erro ao buscar produção: ${productionError.message}`);
  }
  
  const totalProduction = productionData?.reduce((sum, log: any) => sum + (log.quantity || 0), 0) || 0;

  // ✅ NOVO: Capacitores Montados (Saída da Solda Tampa)
  let capacitorsQuery = supabase
    .from('production_logs')
    .select('quantity', { count: 'exact' })
    .eq('station_id', 'solda-tampa') // ✅ Apenas saída da solda tampa
    .eq('action', 'FINISH');
  
  if (startDate) capacitorsQuery = capacitorsQuery.gte('created_at', startDate);
  if (endDate) capacitorsQuery = capacitorsQuery.lte('created_at', endDate);
  
  const { data: capacitorsData, error: capacitorsError } = await capacitorsQuery;
  
  if (capacitorsError) {
    throw new Error(`Erro ao buscar capacitores montados: ${capacitorsError.message}`);
  }
  
  const capacitorsAssembled = capacitorsData?.reduce((sum, log: any) => sum + (log.quantity || 0), 0) || 0;

  // Calcular WIP Ajustado
  const wipCount = await calculateAdjustedWIP(filters);
  
  // Total de defeitos
  let defectsQuery = supabase
    .from('quality_records')
    .select('*', { count: 'exact' })
    .eq('result', 'rejected');
  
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
    capacitorsAssembled, // ✅ NOVO
    wipCount,
    totalDefects: totalDefects || 0,
    averageOEE: oeeMetrics.oee,
    ftt: fttMetrics,
    activeProjects: activeProjects || 0,
    activeStations: activeStations || 0,
    topBottleneck
  };
}

/**
 * Calcula WIP Ajustado (Converte bobinas em capacitores)
 */
async function calculateAdjustedWIP(filters: MetricsFilters = {}): Promise<number> {
  const { projectId } = filters;

  // Buscar todos os work_items ativos
  let query = supabase
    .from('work_items')
    .select(`
      project_id,
      current_station_id,
      projects!inner (
        coils_per_capacitor
      )
    `)
    .in('status', ['in-progress', 'waiting']);

  if (projectId) {
    query = query.eq('project_id', projectId);
  }

  const { data: items, error } = await query;

  if (error) {
    console.error('Erro ao calcular WIP ajustado:', error);
    return 0;
  }

  const coilStations = ['bobinagem', 'solda-elo', 'montagem-nucleo'];
  
  // Agrupar bobinas por projeto
  const coilsByProject = new Map<string, { count: number; coilsPerCapacitor: number }>();
  let capacitorWIP = 0;

  items?.forEach((item: any) => {
    if (coilStations.includes(item.current_station_id)) {
      const projectId = item.project_id;
      if (!coilsByProject.has(projectId)) {
        coilsByProject.set(projectId, {
          count: 0,
          coilsPerCapacitor: item.projects?.coils_per_capacitor || 1,
        });
      }
      const projectGroup = coilsByProject.get(projectId)!;
      projectGroup.count++;
    } else {
      // É um capacitor ou núcleo, conta como 1
      capacitorWIP++;
    }
  });

  // Calcular WIP equivalente das bobinas
  let coilEquivalentWIP = 0;
  for (const [_projectId, group] of coilsByProject) {
    const coilsNeeded = group.coilsPerCapacitor > 0 ? group.coilsPerCapacitor : 1;
    coilEquivalentWIP += Math.floor(group.count / coilsNeeded);
  }

  return capacitorWIP + coilEquivalentWIP;
}

/**
 * Calcula OEE (Overall Equipment Effectiveness)
 * OEE = Disponibilidade × Performance × Qualidade
 */
export async function calculateOEE(filters: MetricsFilters = {}): Promise<OEEMetrics> {
  const { startDate, endDate, stationId } = filters;
  
  // Definir período padrão (início do dia atual)
  const end = endDate ? new Date(endDate) : new Date();
  const start = startDate ? new Date(startDate) : (() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return startOfDay;
  })();
  
  const plannedTime = (end.getTime() - start.getTime()) / (1000 * 60); // em minutos
  
  console.log('🔍 [OEE DEBUG] Período:', { start: start.toISOString(), end: end.toISOString(), plannedTime, stationId });
  
  // 1. DISPONIBILIDADE = (Tempo Planejado - Tempo de Parada) / Tempo Planejado
  let downtimeQuery = supabase
    .from('downtime_events')
    .select('duration_seconds')
    .gte('start_time', start.toISOString())
    .lte('start_time', end.toISOString());
  
  if (stationId) downtimeQuery = downtimeQuery.eq('station_id', stationId);
  
  const { data: downtimeData, error: downtimeError } = await downtimeQuery;
  
  if (downtimeError) {
    throw new Error(`Erro ao calcular downtime: ${downtimeError.message}`);
  }
  
  // Converter segundos para minutos
  const downtimeSeconds = downtimeData?.reduce((sum: number, event: any) => sum + (event.duration_seconds || 0), 0) || 0;
  const downtime = downtimeSeconds / 60;
  const availability = plannedTime > 0 ? ((plannedTime - downtime) / plannedTime) * 100 : 0;
  
  console.log('📊 [OEE DEBUG] Disponibilidade:', { downtimeEvents: downtimeData?.length || 0, downtime, availability });
  
  // 2. PERFORMANCE = Produção Real / Produção Planejada
  // ✅ FILTRAR APENAS NÚCLEOS: Excluir bobinas (item_code contém '/BOB')
  let productionQuery = supabase
    .from('production_logs')
    .select(`
      quantity,
      work_items!left(item_code)
    `)
    .eq('action', 'FINISH') // ✅ Apenas logs de finalização
    .gt('quantity', 0)      // ✅ Apenas quantidades positivas
    .gte('created_at', start.toISOString())
    .lte('created_at', end.toISOString());
  
  if (stationId) productionQuery = productionQuery.eq('station_id', stationId);
  
  const { data: productionDataRaw, error: productionError } = await productionQuery;
  
  if (productionError) {
    throw new Error(`Erro ao calcular produção: ${productionError.message}`);
  }
  
  // ✅ Filtrar apenas núcleos (excluir bobinas com '/BOB' no código)
  const productionData = productionDataRaw?.filter((log: any) => {
    // Se não tem work_item vinculado, considerar (pode ser produção sem rastreamento)
    if (!log.work_items || !log.work_items.item_code) return true;
    
    // Se tem work_item, verificar se NÃO é bobina
    return !log.work_items.item_code.includes('/BOB');
  }) || [];
  
  const actualProduction = productionData.reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
  
  // ✅ NOVO: Buscar meta de produção dinâmica baseada em OPs ativas e tempos de processo
  let targetProduction = 0;
  
  // Buscar OPs com status in-progress
  const { data: activeOPs, error: opsError } = await supabase
    .from('production_orders')
    .select(`
      quantity_pieces,
      projects!inner (
        station_times
      )
    `)
    .eq('status', 'in-progress');
  
  if (!opsError && activeOPs && activeOPs.length > 0) {
    console.log('📋 [OEE DEBUG] OPs ativas encontradas:', activeOPs.length);
    
    // Para cada OP, calcular meta baseada em tempos de processo
    activeOPs.forEach((op: any) => {
      const stationTimes = op.projects?.station_times;
      
      if (stationTimes && Array.isArray(stationTimes)) {
        // Se foi especificada uma estação, buscar apenas o tempo dela
        let relevantTime = null;
        
        if (stationId) {
          const stationConfig = stationTimes.find((st: any) => st.station_id === stationId || st.stationId === stationId);
          relevantTime = stationConfig?.time_per_unit || stationConfig?.timePerUnit;
        } else {
          // Se não especificou estação, usar média de tempos (ou o gargalo)
          const times = stationTimes
            .filter((st: any) => (st.time_per_unit || st.timePerUnit) && (st.time_per_unit || st.timePerUnit) > 0)
            .map((st: any) => st.time_per_unit || st.timePerUnit);
          
          if (times.length > 0) {
            // Usar o maior tempo (gargalo) como referência
            relevantTime = Math.max(...times);
          }
        }
        
        if (relevantTime && relevantTime > 0) {
          // Calcular unidades por hora: 60 minutos / tempo_por_unidade
          const unitsPerHour = 60 / relevantTime;
          // Calcular meta para o período: (tempo_planejado_em_horas) * unidades_por_hora
          const targetForThisOP = (plannedTime / 60) * unitsPerHour;
          targetProduction += targetForThisOP;
          
          console.log(`  OP: ${op.quantity_pieces} peças, tempo/unidade: ${relevantTime}min, meta: ${targetForThisOP.toFixed(2)}`);
        }
      }
    });
  }
  
  // Se não conseguiu calcular meta dinâmica, usar meta padrão (fallback)
  if (targetProduction === 0) {
    console.log('⚠️ [OEE DEBUG] Sem station_times configurados, usando meta padrão de 60 un/h');
    const targetProductionRate = 60; // unidades por hora (fallback)
    targetProduction = (plannedTime / 60) * targetProductionRate;
  }
  
  const performance = targetProduction > 0 ? (actualProduction / targetProduction) * 100 : 100; // Se não há meta, performance é 100%
  
  console.log('⚡ [OEE DEBUG] Performance:', { 
    totalLogs: productionDataRaw?.length || 0, 
    nucleusLogs: productionData.length, 
    actualProduction, 
    targetProduction: Math.round(targetProduction), 
    performance,
    usedDynamicTarget: targetProduction > 0 && activeOPs && activeOPs.length > 0
  });
  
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
  const goodUnits = qualityData?.filter((record: any) => record.result === 'approved').length || 0;
  
  // Se não houver registros de qualidade, assumir 100% para não zerar o OEE
  const quality = totalUnits > 0 ? (goodUnits / totalUnits) * 100 : 100;
  
  console.log('✅ [OEE DEBUG] Qualidade:', { qualityRecords: totalUnits, goodUnits, quality });
  
  // Calcular OEE final
  const oee = (availability / 100) * (performance / 100) * (quality / 100) * 100;
  
  console.log('🎯 [OEE DEBUG] RESULTADO FINAL:', { availability, performance, quality, oee });
  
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
  const { startDate, endDate } = filters;

  // Estações de teste (apenas núcleos)
  const testStations = ['teste-seco', 'laboratorio'];

  // 1. Encontrar todos os work_items que foram testados nessas estações
  let testedItemsQuery = supabase
    .from('quality_records')
    .select('work_item_id')
    .in('station_id', testStations);

  if (startDate) testedItemsQuery = testedItemsQuery.gte('created_at', startDate);
  if (endDate) testedItemsQuery = testedItemsQuery.lte('created_at', endDate);

  const { data: testedRecords, error: testedItemsError } = await testedItemsQuery;

  if (testedItemsError) {
    throw new Error(`Erro ao buscar itens testados: ${testedItemsError.message}`);
  }

  // Criar um conjunto de IDs únicos de itens que foram testados
  const testedItemIds = [...new Set((testedRecords || []).map(r => r.work_item_id))];

  console.log('🔍 [FTT DEBUG] Itens testados:', { totalRecords: testedRecords?.length || 0, uniqueItems: testedItemIds.length });

  if (testedItemIds.length === 0) {
    console.log('⚠️ [FTT DEBUG] Nenhum item testado - retornando 100%');
    return 100; // Se nenhum item foi testado, não há falhas
  }

  // 2. Para cada item testado, verificar se passou no primeiro teste
  let firstTimePass = 0;

  for (const itemId of testedItemIds) {
    if (!itemId) continue;

    let firstTestQuery = supabase
      .from('quality_records')
      .select('result')
      .eq('work_item_id', itemId)
      .in('station_id', testStations)
      .order('created_at', { ascending: true })
      .limit(1);

    const { data: firstTest, error: firstTestError } = await firstTestQuery;

    if (firstTestError) {
      console.error(`Erro ao buscar primeiro teste para o item ${itemId}:`, firstTestError);
      continue; // Pula para o próximo item em caso de erro
    }

    // Se o primeiro teste (que existe) foi aprovado, conta como FTT
    if (firstTest && firstTest.length > 0 && firstTest[0]?.result === 'approved') {
      firstTimePass++;
    }
  }

  // 3. Calcular FTT
  const ftt = (firstTimePass / testedItemIds.length) * 100;
  
  console.log('🎯 [FTT DEBUG] RESULTADO FINAL:', { firstTimePass, totalTested: testedItemIds.length, ftt });
  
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
    
    // Calcular itens processados (início do dia)
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    
    const { count: itemsProcessed, error: completedError} = await supabase
      .from('production_logs')
      .select('*', { count: 'exact' })
      .eq('station_id', station.id)
      .eq('action', 'FINISH')
      .gte('created_at', startOfDay.toISOString());
    
    if (completedError) continue;
    
    const processedCount = itemsProcessed || 0;
    
    // Taxa de utilização (itens processados por hora vs capacidade)
    const hoursInPeriod = 24;
    const itemsPerHour = processedCount / hoursInPeriod;
    const capacityPerHour = 60; // assumindo 60 itens/hora como capacidade padrão
    const utilizationRate = capacityPerHour > 0 ? (itemsPerHour / capacityPerHour) * 100 : 0;
    
    // Estimar tempo médio de espera baseado em fila e taxa de processamento
    const averageWaitTime = itemsPerHour > 0 ? ((queueSize || 0) / itemsPerHour) * 60 : 0;
    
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
    .eq('result', 'rejected')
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
