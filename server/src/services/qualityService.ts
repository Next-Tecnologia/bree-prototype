/**
 * SERVIÇO DE QUALIDADE
 * 
 * Contém toda a lógica de negócio relacionada ao controle de qualidade.
 * Gerencia testes, registros, análises de falhas e cálculo de FTT.
 * 
 * @module services/qualityService
 */

import { supabase } from '../config/supabase.js';
import {
  QualityRecord,
  QualityTestDTO,
  QualityResult
} from '../types/index.js';

/**
 * Registra um teste de qualidade
 * 
 * @param data - Dados do teste
 * @returns Registro de qualidade criado
 */
export async function registerTest(data: QualityTestDTO): Promise<QualityRecord> {
  // Validações
  if (!data.workItemId || !data.stationId || !data.operatorId) {
    throw new Error('Work Item, Estação e Operador são obrigatórios');
  }

  if (!data.result) {
    throw new Error('Resultado do teste é obrigatório');
  }

  // Se rejeitado, exigir tipo de falha e ação tomada
  if (data.result === 'rejected') {
    if (!data.failureType) {
      throw new Error('Tipo de falha é obrigatório para testes rejeitados');
    }
    if (!data.actionTaken) {
      throw new Error('Ação tomada é obrigatória para testes rejeitados');
    }
  }

  // Verificar se work_item existe
  const { data: workItem, error: workItemError } = await supabase
    .from('work_items')
    .select('id, status')
    .eq('id', data.workItemId)
    .single();

  if (workItemError || !workItem) {
    throw new Error('Work Item não encontrado');
  }

  // Criar registro de qualidade
  const { data: qualityRecord, error: qualityError } = await supabase
    .from('quality_records')
    .insert({
      work_item_id: data.workItemId,
      station_id: data.stationId,
      operator_id: data.operatorId,
      result: data.result,
      failure_type: data.failureType,
      severity: data.severity || 'medium',
      action_taken: data.actionTaken,
      can_recover: data.canRecover || false,
      test_data: data.testData,
      notes: data.notes
    })
    .select()
    .single();

  if (qualityError) {
    throw new Error(`Erro ao registrar teste: ${qualityError.message}`);
  }

  // Atualizar status do work_item baseado no resultado
  let newStatus = workItem.status;

  if (data.result === 'approved') {
    // Se aprovado, marcar como completo
    newStatus = 'completed';
  } else if (data.result === 'rejected') {
    // Se rejeitado, atualizar baseado na ação tomada
    if (data.actionTaken === 'scrap') {
      newStatus = 'failed';
    } else if (data.actionTaken === 'rework') {
      newStatus = 'in-progress'; // Volta para retrabalho
    }
    // Se 'concession', mantém status atual
  }

  // Atualizar work_item se necessário
  if (newStatus !== workItem.status) {
    const { error: updateError } = await supabase
      .from('work_items')
      .update({ status: newStatus })
      .eq('id', data.workItemId);

    if (updateError) {
      console.error('Erro ao atualizar work_item:', updateError);
    }
  }

  return qualityRecord as QualityRecord;
}

/**
 * Busca registros de qualidade com filtros
 * 
 * @param filters - Filtros opcionais
 * @returns Lista de registros de qualidade
 */
export async function getQualityRecords(filters?: {
  stationId?: string;
  result?: QualityResult;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Promise<QualityRecord[]> {
  let query = supabase
    .from('quality_records')
    .select('*')
    .order('timestamp', { ascending: false });

  if (filters?.stationId) {
    query = query.eq('station_id', filters.stationId);
  }

  if (filters?.result) {
    query = query.eq('result', filters.result);
  }

  if (filters?.startDate) {
    query = query.gte('timestamp', filters.startDate);
  }

  if (filters?.endDate) {
    query = query.lte('timestamp', filters.endDate);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Erro ao buscar registros: ${error.message}`);
  }

  return data as QualityRecord[];
}

/**
 * Análise de falhas (para gráfico de Pareto)
 * 
 * @param filters - Filtros opcionais
 * @returns Falhas agrupadas por tipo com contagem
 */
export async function getFailureAnalysis(filters?: {
  stationId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<Array<{ failureType: string; count: number; percentage: number }>> {
  let query = supabase
    .from('quality_records')
    .select('failure_type')
    .eq('result', 'rejected')
    .not('failure_type', 'is', null);

  if (filters?.stationId) {
    query = query.eq('station_id', filters.stationId);
  }

  if (filters?.startDate) {
    query = query.gte('timestamp', filters.startDate);
  }

  if (filters?.endDate) {
    query = query.lte('timestamp', filters.endDate);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Erro ao analisar falhas: ${error.message}`);
  }

  if (!data || data.length === 0) {
    return [];
  }

  // Agrupar e contar falhas
  const failureCounts = data.reduce((acc: Record<string, number>, record: any) => {
    const type = record.failure_type || 'Não especificado';
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {});

  // Calcular total
  const total = data.length;

  // Converter para array e calcular percentuais
  const analysis = Object.entries(failureCounts)
    .map(([failureType, count]) => ({
      failureType,
      count: count as number,
      percentage: Math.round(((count as number) / total) * 100)
    }))
    .sort((a, b) => b.count - a.count); // Ordenar por contagem (Pareto)

  return analysis;
}

/**
 * Calcula First Time Through (FTT)
 * 
 * @param filters - Filtros opcionais
 * @returns Percentual de aprovação na primeira vez
 */
export async function calculateFTT(filters?: {
  stationId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<{
  ftt: number;
  approved: number;
  rejected: number;
  total: number;
}> {
  let query = supabase
    .from('quality_records')
    .select('result, work_item_id');

  if (filters?.stationId) {
    query = query.eq('station_id', filters.stationId);
  }

  if (filters?.startDate) {
    query = query.gte('timestamp', filters.startDate);
  }

  if (filters?.endDate) {
    query = query.lte('timestamp', filters.endDate);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Erro ao calcular FTT: ${error.message}`);
  }

  if (!data || data.length === 0) {
    return { ftt: 0, approved: 0, rejected: 0, total: 0 };
  }

  // Agrupar por work_item_id para pegar apenas o primeiro teste
  const firstTests = new Map<string, QualityResult>();
  
  data.forEach((record: any) => {
    if (record.work_item_id && !firstTests.has(record.work_item_id)) {
      firstTests.set(record.work_item_id, record.result);
    }
  });

  // Contar aprovados e rejeitados na primeira vez
  let approved = 0;
  let rejected = 0;

  firstTests.forEach((result) => {
    if (result === 'approved') {
      approved++;
    } else {
      rejected++;
    }
  });

  const total = approved + rejected;
  const ftt = total > 0 ? Math.round((approved / total) * 100) : 0;

  return { ftt, approved, rejected, total };
}

/**
 * Busca defeitos agrupados por tipo
 * 
 * @param filters - Filtros opcionais
 * @returns Estatísticas de defeitos
 */
export async function getDefectsByType(filters?: {
  stationId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<Array<{
  failureType: string;
  count: number;
  severity: { low: number; medium: number; high: number; critical: number };
  actions: { scrap: number; rework: number; concession: number };
}>> {
  let query = supabase
    .from('quality_records')
    .select('failure_type, severity, action_taken')
    .eq('result', 'rejected')
    .not('failure_type', 'is', null);

  if (filters?.stationId) {
    query = query.eq('station_id', filters.stationId);
  }

  if (filters?.startDate) {
    query = query.gte('timestamp', filters.startDate);
  }

  if (filters?.endDate) {
    query = query.lte('timestamp', filters.endDate);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Erro ao buscar defeitos: ${error.message}`);
  }

  if (!data || data.length === 0) {
    return [];
  }

  // Agrupar por tipo de falha
  const defectGroups = data.reduce((acc: Record<string, any>, record: any) => {
    const type = record.failure_type || 'Não especificado';
    
    if (!acc[type]) {
      acc[type] = {
        failureType: type,
        count: 0,
        severity: { low: 0, medium: 0, high: 0, critical: 0 },
        actions: { scrap: 0, rework: 0, concession: 0 }
      };
    }

    acc[type].count++;

    // Contar severidade
    if (record.severity) {
      acc[type].severity[record.severity]++;
    }

    // Contar ações
    if (record.action_taken) {
      acc[type].actions[record.action_taken]++;
    }

    return acc;
  }, {});

  return Object.values(defectGroups);
}

/**
 * Busca histórico de testes de um work_item específico
 * 
 * @param workItemId - ID do work_item
 * @returns Lista de testes realizados
 */
export async function getWorkItemTestHistory(workItemId: string): Promise<QualityRecord[]> {
  const { data, error } = await supabase
    .from('quality_records')
    .select('*')
    .eq('work_item_id', workItemId)
    .order('timestamp', { ascending: true });

  if (error) {
    throw new Error(`Erro ao buscar histórico: ${error.message}`);
  }

  return data as QualityRecord[];
}

/**
 * Busca estatísticas gerais de qualidade
 * 
 * @param filters - Filtros opcionais
 * @returns Estatísticas gerais
 */
export async function getQualityStats(filters?: {
  stationId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<{
  totalTests: number;
  approved: number;
  rejected: number;
  approvalRate: number;
  ftt: number;
  topFailures: Array<{ type: string; count: number }>;
}> {
  // Buscar todos os registros
  const records = await getQualityRecords(filters);

  // Calcular FTT
  const fttData = await calculateFTT(filters);

  // Contar aprovados e rejeitados
  const approved = records.filter(r => r.result === 'approved').length;
  const rejected = records.filter(r => r.result === 'rejected').length;
  const totalTests = records.length;
  const approvalRate = totalTests > 0 ? Math.round((approved / totalTests) * 100) : 0;

  // Top 5 falhas
  const failureAnalysis = await getFailureAnalysis(filters);
  const topFailures = failureAnalysis.slice(0, 5).map(f => ({
    type: f.failureType,
    count: f.count
  }));

  return {
    totalTests,
    approved,
    rejected,
    approvalRate,
    ftt: fttData.ftt,
    topFailures
  };
}
