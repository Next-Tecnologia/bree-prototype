/**
 * SERVIÇO DE ALERTAS
 * 
 * Implementa gerenciamento de alertas e notificações:
 * - Criação manual de alertas
 * - Detecção automática de gargalos
 * - Detecção automática de problemas de qualidade
 * - Alertas de conclusão de operações em lote
 * - Listagem e reconhecimento de alertas
 * 
 * @module services/alertService
 */

import { supabase } from '../config/supabase.js';

/**
 * Interface para criação de alerta
 */
interface CreateAlertData {
  type: 'bottleneck' | 'quality' | 'batch_complete' | 'downtime' | 'custom';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  stationId?: string;
  projectId?: string;
  workItemId?: string;
  batchId?: string;
  metadata?: Record<string, any>;
}

/**
 * Interface para alerta
 */
interface Alert {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  station_id?: string;
  project_id?: string;
  work_item_id?: string;
  batch_id?: string;
  metadata?: Record<string, any>;
  acknowledged: boolean;
  acknowledged_by?: string;
  acknowledged_at?: string;
  created_at: string;
}

/**
 * Cria um novo alerta
 */
export async function createAlert(data: CreateAlertData): Promise<Alert> {
  const { data: alert, error } = await supabase
    .from('alerts')
    .insert({
      type: data.type,
      severity: data.severity,
      title: data.title,
      message: data.message,
      station_id: data.stationId,
      project_id: data.projectId,
      work_item_id: data.workItemId,
      batch_id: data.batchId,
      metadata: data.metadata,
      acknowledged: false
    })
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao criar alerta: ${error.message}`);
  }
  
  return alert;
}

/**
 * Lista alertas ativos (não reconhecidos)
 */
export async function getActiveAlerts(filters: {
  stationId?: string;
  severity?: string;
  type?: string;
} = {}): Promise<Alert[]> {
  let query = supabase
    .from('alerts')
    .select('*')
    .eq('acknowledged', false)
    .order('created_at', { ascending: false });
  
  if (filters.stationId) {
    query = query.eq('station_id', filters.stationId);
  }
  
  if (filters.severity) {
    query = query.eq('severity', filters.severity);
  }
  
  if (filters.type) {
    query = query.eq('type', filters.type);
  }
  
  const { data: alerts, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar alertas ativos: ${error.message}`);
  }
  
  return alerts || [];
}

/**
 * Lista todos os alertas (incluindo reconhecidos)
 */
export async function getAllAlerts(filters: {
  stationId?: string;
  acknowledged?: boolean;
  limit?: number;
} = {}): Promise<Alert[]> {
  let query = supabase
    .from('alerts')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (filters.stationId) {
    query = query.eq('station_id', filters.stationId);
  }
  
  if (filters.acknowledged !== undefined) {
    query = query.eq('acknowledged', filters.acknowledged);
  }
  
  if (filters.limit) {
    query = query.limit(filters.limit);
  }
  
  const { data: alerts, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar alertas: ${error.message}`);
  }
  
  return alerts || [];
}

/**
 * Reconhece um alerta
 */
export async function acknowledgeAlert(alertId: string, operatorId: string): Promise<Alert> {
  const { data: alert, error } = await supabase
    .from('alerts')
    .update({
      acknowledged: true,
      acknowledged_by: operatorId,
      acknowledged_at: new Date().toISOString()
    })
    .eq('id', alertId)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao reconhecer alerta: ${error.message}`);
  }
  
  return alert;
}

/**
 * Detecta gargalos automaticamente e cria alertas
 */
export async function autoDetectBottlenecks(): Promise<Alert[]> {
  // Buscar todas as estações ativas
  const { data: stations, error: stationsError } = await supabase
    .from('stations')
    .select('id, name')
    .eq('status', 'active');
  
  if (stationsError || !stations) {
    throw new Error(`Erro ao buscar estações: ${stationsError?.message}`);
  }
  
  const createdAlerts: Alert[] = [];
  
  for (const station of stations) {
    // Contar work_items aguardando
    const { count: queueSize, error: queueError } = await supabase
      .from('work_items')
      .select('*', { count: 'exact' })
      .eq('current_station_id', station.id)
      .eq('status', 'waiting');
    
    if (queueError) continue;
    
    // Se fila > 10, criar alerta de gargalo
    if (queueSize && queueSize > 10) {
      // Verificar se já existe alerta ativo para esta estação
      const { data: existingAlerts } = await supabase
        .from('alerts')
        .select('id')
        .eq('type', 'bottleneck')
        .eq('station_id', station.id)
        .eq('acknowledged', false)
        .limit(1);
      
      // Se não existe alerta ativo, criar um novo
      if (!existingAlerts || existingAlerts.length === 0) {
        const severity = queueSize > 20 ? 'critical' : queueSize > 15 ? 'high' : 'medium';
        
        const alert = await createAlert({
          type: 'bottleneck',
          severity,
          title: `Gargalo detectado: ${station.name}`,
          message: `A estação ${station.name} possui ${queueSize} itens aguardando processamento.`,
          stationId: station.id,
          metadata: {
            queueSize,
            detectedAt: new Date().toISOString()
          }
        });
        
        createdAlerts.push(alert);
      }
    }
  }
  
  return createdAlerts;
}

/**
 * Detecta problemas de qualidade automaticamente e cria alertas
 */
export async function autoDetectQualityIssues(): Promise<Alert[]> {
  // Buscar testes de qualidade das últimas 24 horas
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  
  const { data: qualityRecords, error: qualityError } = await supabase
    .from('quality_records')
    .select('station_id, result, defect_type')
    .gte('created_at', yesterday);
  
  if (qualityError || !qualityRecords) {
    throw new Error(`Erro ao buscar registros de qualidade: ${qualityError?.message}`);
  }
  
  // Agrupar por estação
  const stationStats = new Map<string, { total: number; failed: number; defects: Map<string, number> }>();
  
  for (const record of qualityRecords) {
    if (!record.station_id) continue;
    
    const stats = stationStats.get(record.station_id) || {
      total: 0,
      failed: 0,
      defects: new Map()
    };
    
    stats.total++;
    
    if (record.result === 'rejected') {
      stats.failed++;
      
      if (record.defect_type) {
        const defectCount = stats.defects.get(record.defect_type) || 0;
        stats.defects.set(record.defect_type, defectCount + 1);
      }
    }
    
    stationStats.set(record.station_id, stats);
  }
  
  const createdAlerts: Alert[] = [];
  
  // Criar alertas para estações com taxa de falha > 10%
  for (const [stationId, stats] of stationStats.entries()) {
    const failureRate = (stats.failed / stats.total) * 100;
    
    if (failureRate > 10 && stats.total >= 10) {
      // Buscar nome da estação
      const { data: station } = await supabase
        .from('stations')
        .select('name')
        .eq('id', stationId)
        .single();
      
      // Verificar se já existe alerta ativo
      const { data: existingAlerts } = await supabase
        .from('alerts')
        .select('id')
        .eq('type', 'quality')
        .eq('station_id', stationId)
        .eq('acknowledged', false)
        .limit(1);
      
      if (!existingAlerts || existingAlerts.length === 0) {
        const severity = failureRate > 25 ? 'critical' : failureRate > 15 ? 'high' : 'medium';
        
        // Identificar defeito mais comum
        let topDefect = '';
        let topDefectCount = 0;
        
        for (const [defect, count] of stats.defects.entries()) {
          if (count > topDefectCount) {
            topDefect = defect;
            topDefectCount = count;
          }
        }
        
        const alert = await createAlert({
          type: 'quality',
          severity,
          title: `Problema de qualidade: ${station?.name || 'Estação'}`,
          message: `Taxa de falha de ${failureRate.toFixed(1)}% nas últimas 24h. Defeito mais comum: ${topDefect || 'N/A'}.`,
          stationId,
          metadata: {
            failureRate: Math.round(failureRate * 100) / 100,
            totalTests: stats.total,
            failedTests: stats.failed,
            topDefect,
            topDefectCount,
            detectedAt: new Date().toISOString()
          }
        });
        
        createdAlerts.push(alert);
      }
    }
  }
  
  return createdAlerts;
}

/**
 * Verifica lotes concluídos e cria alertas
 */
export async function checkBatchCompletions(): Promise<Alert[]> {
  // Buscar lotes que acabaram de ser concluídos (últimos 5 minutos)
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  
  const { data: completedBatches, error: batchError } = await supabase
    .from('batch_operations')
    .select('id, station_id, end_time')
    .eq('status', 'completed')
    .gte('end_time', fiveMinutesAgo)
    .is('end_time', 'not.null');
  
  if (batchError || !completedBatches) {
    return [];
  }
  
  const createdAlerts: Alert[] = [];
  
  for (const batch of completedBatches) {
    // Verificar se já existe alerta para este lote
    const { data: existingAlerts } = await supabase
      .from('alerts')
      .select('id')
      .eq('type', 'batch_complete')
      .eq('batch_id', batch.id)
      .limit(1);
    
    if (!existingAlerts || existingAlerts.length === 0) {
      // Buscar nome da estação
      const { data: station } = await supabase
        .from('stations')
        .select('name')
        .eq('id', batch.station_id)
        .single();
      
      const alert = await createAlert({
        type: 'batch_complete',
        severity: 'medium',
        title: `Lote concluído: ${station?.name || 'Estação'}`,
        message: `Operação em lote foi concluída. Itens prontos para próxima etapa.`,
        stationId: batch.station_id,
        batchId: batch.id,
        metadata: {
          completedAt: batch.end_time
        }
      });
      
      createdAlerts.push(alert);
    }
  }
  
  return createdAlerts;
}

/**
 * Executa todas as detecções automáticas
 */
export async function runAutoDetection(): Promise<{
  bottlenecks: Alert[];
  qualityIssues: Alert[];
  batchCompletions: Alert[];
}> {
  const [bottlenecks, qualityIssues, batchCompletions] = await Promise.all([
    autoDetectBottlenecks(),
    autoDetectQualityIssues(),
    checkBatchCompletions()
  ]);
  
  return {
    bottlenecks,
    qualityIssues,
    batchCompletions
  };
}
