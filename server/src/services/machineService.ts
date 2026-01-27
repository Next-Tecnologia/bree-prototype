/**
 * SERVIÇO DE MÁQUINAS
 * 
 * Contém toda a lógica de negócio relacionada às máquinas e equipamentos.
 * Gerencia CRUD completo e histórico de uso.
 * 
 * @module services/machineService
 */

import { supabase } from '../config/supabase.js';
import { Machine } from '../types/index.js';

/**
 * Lista todas as máquinas
 * 
 * @param stationId - Filtrar por estação (opcional)
 * @returns Lista de máquinas
 */
export async function getAllMachines(stationId?: string): Promise<Machine[]> {
  let query = supabase
    .from('machines')
    .select('*')
    .order('name', { ascending: true });
  
  if (stationId) {
    query = query.eq('station_id', stationId);
  }
  
  const { data, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar máquinas: ${error.message}`);
  }
  
  return data as Machine[];
}

/**
 * Busca uma máquina por ID
 * 
 * @param id - ID da máquina
 * @returns Máquina encontrada
 */
export async function getMachineById(id: string): Promise<Machine> {
  const { data, error } = await supabase
    .from('machines')
    .select('*')
    .eq('id', id)
    .single();
  
  if (error) {
    throw new Error(`Erro ao buscar máquina: ${error.message}`);
  }
  
  if (!data) {
    throw new Error('Máquina não encontrada');
  }
  
  return data as Machine;
}

/**
 * Cria uma nova máquina
 * 
 * @param data - Dados da máquina
 * @returns Máquina criada
 */
export async function createMachine(data: {
  name: string;
  type?: string;
  station_id?: string;
}): Promise<Machine> {
  // Validações
  if (!data.name || data.name.trim().length === 0) {
    throw new Error('Nome é obrigatório');
  }
  
  // Criar máquina
  const { data: machine, error } = await supabase
    .from('machines')
    .insert({
      name: data.name.trim(),
      type: data.type?.trim(),
      station_id: data.station_id,
      status: 'available'
    })
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao criar máquina: ${error.message}`);
  }
  
  return machine as Machine;
}

/**
 * Atualiza uma máquina existente
 * 
 * @param id - ID da máquina
 * @param data - Dados a atualizar
 * @returns Máquina atualizada
 */
export async function updateMachine(id: string, data: {
  name?: string;
  type?: string;
  station_id?: string;
  status?: 'available' | 'in-use' | 'maintenance';
  configuration?: any;
}): Promise<Machine> {
  // Verificar se máquina existe
  await getMachineById(id);
  
  // Preparar objeto de atualização
  const updateData: any = {
    updated_at: new Date().toISOString()
  };
  
  if (data.name !== undefined) updateData.name = data.name.trim();
  if (data.type !== undefined) updateData.type = data.type.trim();
  if (data.station_id !== undefined) updateData.station_id = data.station_id;
  if (data.status !== undefined) updateData.status = data.status;
  
  // Para JSONB, o Supabase precisa receber o objeto diretamente
  if (data.configuration !== undefined) {
    updateData.configuration = JSON.parse(JSON.stringify(data.configuration));
  }
  
  console.log('Atualizando máquina com dados:', JSON.stringify(updateData, null, 2));
  
  // Atualizar máquina
  const { data: machine, error } = await supabase
    .from('machines')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    console.error('Erro do Supabase:', error);
    throw new Error(`Erro ao atualizar máquina: ${error.message}`);
  }
  
  console.log('Máquina atualizada:', JSON.stringify(machine, null, 2));
  
  return machine as Machine;
}

/**
 * Atualiza apenas o status de uma máquina
 * 
 * @param id - ID da máquina
 * @param status - Novo status
 * @returns Máquina atualizada
 */
export async function updateMachineStatus(
  id: string,
  status: 'available' | 'in-use' | 'maintenance'
): Promise<Machine> {
  const { data, error } = await supabase
    .from('machines')
    .update({
      status,
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao atualizar status da máquina: ${error.message}`);
  }
  
  return data as Machine;
}

/**
 * Remove uma máquina
 * 
 * @param id - ID da máquina
 */
export async function deleteMachine(id: string): Promise<void> {
  // Verificar se máquina existe
  await getMachineById(id);
  
  // Verificar se há produção registrada
  const { data: logs } = await supabase
    .from('production_logs')
    .select('id')
    .eq('machine_id', id)
    .limit(1);
  
  if (logs && logs.length > 0) {
    throw new Error('Não é possível excluir máquina com produção registrada');
  }
  
  // Remover máquina
  const { error } = await supabase
    .from('machines')
    .delete()
    .eq('id', id);
  
  if (error) {
    throw new Error(`Erro ao remover máquina: ${error.message}`);
  }
}

/**
 * Busca histórico de uso de uma máquina
 * 
 * @param id - ID da máquina
 * @param startDate - Data inicial (opcional)
 * @param endDate - Data final (opcional)
 * @returns Histórico de uso
 */
export async function getMachineHistory(
  id: string,
  startDate?: string,
  endDate?: string
): Promise<{
  machine: Machine;
  totalSessions: number;
  totalProduction: number;
  totalWorkingHours: number;
  utilizationRate: number;
  operators: Array<{ id: string; name: string; sessions: number }>;
}> {
  const machine = await getMachineById(id);
  
  // Buscar logs de produção da máquina
  let query = supabase
    .from('production_logs')
    .select(`
      *,
      operators(id, name)
    `)
    .eq('machine_id', id);
  
  if (startDate) {
    query = query.gte('timestamp', startDate);
  }
  
  if (endDate) {
    query = query.lte('timestamp', endDate);
  }
  
  const { data: logs, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar histórico: ${error.message}`);
  }
  
  // Calcular estatísticas
  const sessions = new Set(logs?.map(log => log.session_id).filter(Boolean));
  const totalSessions = sessions.size;
  
  const totalProduction = logs
    ?.filter(log => log.action === 'FINISH')
    .reduce((sum, log) => sum + (log.quantity || 0), 0) || 0;
  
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
  
  // Calcular taxa de utilização (simplificado - horas trabalhadas / horas disponíveis)
  // Assumindo 8 horas por dia útil
  const daysInPeriod = startDate && endDate
    ? Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24))
    : 1;
  
  const availableHours = daysInPeriod * 8;
  const utilizationRate = availableHours > 0
    ? Math.round((totalWorkingHours / availableHours) * 100)
    : 0;
  
  // Operadores que usaram a máquina
  const operatorMap = new Map<string, { id: string; name: string; sessions: Set<string> }>();
  
  logs?.forEach(log => {
    if (log.operators && log.session_id) {
      const opId = log.operators.id;
      if (!operatorMap.has(opId)) {
        operatorMap.set(opId, {
          id: opId,
          name: log.operators.name,
          sessions: new Set()
        });
      }
      operatorMap.get(opId)?.sessions.add(log.session_id);
    }
  });
  
  const operators = Array.from(operatorMap.values()).map(op => ({
    id: op.id,
    name: op.name,
    sessions: op.sessions.size
  }));
  
  return {
    machine,
    totalSessions,
    totalProduction,
    totalWorkingHours,
    utilizationRate,
    operators
  };
}

/**
 * Busca máquinas disponíveis
 * 
 * @param stationId - Filtrar por estação (opcional)
 * @returns Lista de máquinas disponíveis (inclui 'available' e 'in-use')
 */
export async function getAvailableMachines(stationId?: string): Promise<Machine[]> {
  let query = supabase
    .from('machines')
    .select('*')
    .in('status', ['available', 'in-use']) // ✅ CORRIGIDO: Inclui máquinas disponíveis E em uso
    .order('name', { ascending: true });
  
  if (stationId) {
    query = query.eq('station_id', stationId);
  }
  
  const { data, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar máquinas disponíveis: ${error.message}`);
  }
  
  return data as Machine[];
}
