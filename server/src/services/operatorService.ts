/**
 * SERVIÇO DE OPERADORES
 * 
 * Contém toda a lógica de negócio relacionada aos operadores da linha de produção.
 * Gerencia CRUD completo e cálculo de performance.
 * 
 * @module services/operatorService
 */

import { supabase } from '../config/supabase.js';
import { Operator } from '../types/index.js';

/**
 * Lista todos os operadores
 * 
 * @param activeOnly - Se true, retorna apenas operadores ativos
 * @param stationId - Se fornecido, filtra operadores por estação
 * @returns Lista de operadores
 */
export async function getAllOperators(
  activeOnly: boolean = true,
  stationId?: string
): Promise<Operator[]> {
  let query = supabase
    .from('operators')
    .select('*')
    .order('name', { ascending: true });
  
  if (activeOnly) {
    query = query.eq('active', true);
  }
  
  const { data: operators, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar operadores: ${error.message}`);
  }
  
  // Se stationId foi fornecido, filtrar por estação
  if (stationId && operators) {
    const { data: operatorStations, error: osError } = await supabase
      .from('operator_stations')
      .select('operator_id')
      .eq('station_id', stationId);
    
    if (osError) {
      throw new Error(`Erro ao buscar operadores da estação: ${osError.message}`);
    }
    
    const operatorIds = new Set(operatorStations?.map(os => os.operator_id) || []);
    return operators.filter(op => operatorIds.has(op.id)) as Operator[];
  }
  
  return operators as Operator[];
}

/**
 * Busca um operador por ID
 * 
 * @param id - ID do operador
 * @returns Operador encontrado
 */
export async function getOperatorById(id: string): Promise<Operator> {
  const { data, error } = await supabase
    .from('operators')
    .select('*')
    .eq('id', id)
    .single();
  
  if (error) {
    throw new Error(`Erro ao buscar operador: ${error.message}`);
  }
  
  if (!data) {
    throw new Error('Operador não encontrado');
  }
  
  return data as Operator;
}

/**
 * Busca um operador por crachá
 * 
 * @param badge - Crachá do operador
 * @returns Operador encontrado
 */
export async function getOperatorByBadge(badge: string): Promise<Operator> {
  const { data, error } = await supabase
    .from('operators')
    .select('*')
    .eq('badge', badge)
    .single();
  
  if (error) {
    throw new Error(`Erro ao buscar operador: ${error.message}`);
  }
  
  if (!data) {
    throw new Error('Operador não encontrado');
  }
  
  return data as Operator;
}

/**
 * Cria um novo operador
 * 
 * @param data - Dados do operador
 * @returns Operador criado
 */
export async function createOperator(data: {
  name: string;
  badge: string;
}): Promise<Operator> {
  // Validações
  if (!data.name || data.name.trim().length === 0) {
    throw new Error('Nome é obrigatório');
  }
  
  if (!data.badge || data.badge.trim().length === 0) {
    throw new Error('Crachá é obrigatório');
  }
  
  // Verificar se já existe operador com mesmo crachá
  const { data: existing } = await supabase
    .from('operators')
    .select('id')
    .eq('badge', data.badge)
    .single();
  
  if (existing) {
    throw new Error(`Operador com crachá ${data.badge} já existe`);
  }
  
  // Criar operador
  const { data: operator, error } = await supabase
    .from('operators')
    .insert({
      name: data.name.trim(),
      badge: data.badge.trim(),
      active: true
    })
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao criar operador: ${error.message}`);
  }
  
  return operator as Operator;
}

/**
 * Atualiza um operador existente
 * 
 * @param id - ID do operador
 * @param data - Dados a atualizar
 * @returns Operador atualizado
 */
export async function updateOperator(id: string, data: {
  name?: string;
  badge?: string;
}): Promise<Operator> {
  // Verificar se operador existe
  await getOperatorById(id);
  
  // Se está atualizando o crachá, verificar se não existe outro operador com o mesmo
  if (data.badge) {
    const { data: existing } = await supabase
      .from('operators')
      .select('id')
      .eq('badge', data.badge)
      .neq('id', id)
      .single();
    
    if (existing) {
      throw new Error(`Operador com crachá ${data.badge} já existe`);
    }
  }
  
  // Atualizar operador
  const { data: operator, error } = await supabase
    .from('operators')
    .update({
      name: data.name?.trim(),
      badge: data.badge?.trim()
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao atualizar operador: ${error.message}`);
  }
  
  return operator as Operator;
}

/**
 * Desativa um operador (soft delete)
 * 
 * @param id - ID do operador
 */
export async function deactivateOperator(id: string): Promise<void> {
  // Verificar se operador existe
  await getOperatorById(id);
  
  // Desativar operador
  const { error } = await supabase
    .from('operators')
    .update({ active: false })
    .eq('id', id);
  
  if (error) {
    throw new Error(`Erro ao desativar operador: ${error.message}`);
  }
}

/**
 * Reativa um operador
 * 
 * @param id - ID do operador
 */
export async function reactivateOperator(id: string): Promise<Operator> {
  const { data, error } = await supabase
    .from('operators')
    .update({ active: true })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao reativar operador: ${error.message}`);
  }
  
  return data as Operator;
}

/**
 * Calcula a performance de um operador
 * 
 * @param id - ID do operador
 * @param startDate - Data inicial (opcional)
 * @param endDate - Data final (opcional)
 * @returns Estatísticas de performance
 */
export async function getOperatorPerformance(
  id: string,
  startDate?: string,
  endDate?: string
): Promise<{
  operator: Operator;
  totalSessions: number;
  totalProduction: number;
  averageProductionPerSession: number;
  totalWorkingHours: number;
  productionRate: number;
  stationsWorked: string[];
}> {
  const operator = await getOperatorById(id);
  
  // Buscar logs de produção do operador
  let query = supabase
    .from('production_logs')
    .select('*')
    .eq('operator_id', id);
  
  if (startDate) {
    query = query.gte('timestamp', startDate);
  }
  
  if (endDate) {
    query = query.lte('timestamp', endDate);
  }
  
  const { data: logs, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar logs de produção: ${error.message}`);
  }
  
  // Calcular estatísticas
  const sessions = new Set(logs?.map(log => log.session_id).filter(Boolean));
  const totalSessions = sessions.size;
  
  const totalProduction = logs
    ?.filter(log => log.action === 'FINISH')
    .reduce((sum, log) => sum + (log.quantity || 0), 0) || 0;
  
  const averageProductionPerSession = totalSessions > 0
    ? Math.round(totalProduction / totalSessions)
    : 0;
  
  // Calcular horas trabalhadas
  const sessionTimes = new Map<string, { start: Date; end?: Date }>();
  
  logs?.forEach(log => {
    if (!log.session_id) return;
    
    const timestamp = new Date(log.timestamp);
    
    if (log.action === 'START') {
      sessionTimes.set(log.session_id, { start: timestamp });
    } else if (log.action === 'FINISH' && sessionTimes.has(log.session_id)) {
      const session = sessionTimes.get(log.session_id);
      if (session) {
        session.end = timestamp;
      }
    }
  });
  
  let totalWorkingSeconds = 0;
  sessionTimes.forEach(session => {
    if (session.end) {
      totalWorkingSeconds += (session.end.getTime() - session.start.getTime()) / 1000;
    }
  });
  
  const totalWorkingHours = Math.round((totalWorkingSeconds / 3600) * 10) / 10;
  
  const productionRate = totalWorkingHours > 0
    ? Math.round((totalProduction / totalWorkingHours) * 10) / 10
    : 0;
  
  // Estações trabalhadas
  const stationsWorked = Array.from(
    new Set(logs?.map(log => log.station_id).filter(Boolean))
  ) as string[];
  
  return {
    operator,
    totalSessions,
    totalProduction,
    averageProductionPerSession,
    totalWorkingHours,
    productionRate,
    stationsWorked
  };
}
