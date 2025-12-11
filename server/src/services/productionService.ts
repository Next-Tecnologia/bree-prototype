/**
 * SERVIÇO DE PRODUÇÃO
 * 
 * Contém toda a lógica de negócio relacionada aos apontamentos de produção.
 * Gerencia sessões, logs, pausas e finalizações.
 * 
 * @module services/productionService
 */

import { supabase } from '../config/supabase.js';
import { v4 as uuidv4 } from 'uuid';
import {
  StartSessionDTO,
  LogProductionDTO,
  PauseOperationDTO,
  ResumeOperationDTO,
  FinishSessionDTO,
  SessionResponse,
  ProductionLog,
  DowntimeEvent
} from '../types/index.js';

/**
 * Inicia uma nova sessão de trabalho
 */
export async function startSession(data: StartSessionDTO): Promise<SessionResponse> {
  const sessionId = uuidv4();
  const startTime = new Date().toISOString();
  
  // Buscar o UUID do projeto a partir de piNumber-item
  let projectUuid: string | null = null;
  
  if (data.projectId) {
    // Extrair piNumber e item do formato "12345-01"
    const [piNumber, item] = data.projectId.split('-');
    
    if (piNumber && item) {
      const { data: project, error: projectError } = await supabase
        .from('projects')
        .select('id')
        .eq('pi_number', piNumber)
        .eq('item', item)
        .single();
      
      if (!projectError && project) {
        projectUuid = project.id;
      } else {
        console.warn(`⚠️ Projeto ${data.projectId} não encontrado no banco`);
      }
    }
  }
  
  // Criar log de START
  const { data: log, error: logError } = await supabase
    .from('production_logs')
    .insert({
      session_id: sessionId,
      station_id: data.stationId,
      operator_id: data.operatorId,
      machine_id: data.machineId,
      project_id: projectUuid,
      action: 'START',
      timestamp: startTime
    })
    .select()
    .single();
  
  if (logError) {
    throw new Error(`Erro ao criar log de início: ${logError.message}`);
  }
  
  // Atualizar status da estação
  const { error: stationError } = await supabase
    .from('stations')
    .update({ 
      status: 'active',
      current_product: `${data.projectId}`,
      updated_at: new Date().toISOString()
    })
    .eq('id', data.stationId);
  
  if (stationError) {
    console.warn('Aviso: Não foi possível atualizar status da estação:', stationError.message);
  }
  
  // Atualizar status da máquina (se fornecida)
  if (data.machineId) {
    const { error: machineError } = await supabase
      .from('machines')
      .update({ 
        status: 'in-use',
        updated_at: new Date().toISOString()
      })
      .eq('id', data.machineId);
    
    if (machineError) {
      console.warn('Aviso: Não foi possível atualizar status da máquina:', machineError.message);
    }
  }
  
  return {
    sessionId,
    startTime,
    log: log as ProductionLog
  };
}

/**
 * Registra um apontamento de produção
 */
export async function logProduction(data: LogProductionDTO): Promise<ProductionLog> {
  let workItemId: string | undefined;
  let projectUuid: string | null = null;
  
  // Buscar o UUID do projeto a partir de piNumber-item
  if (data.projectId) {
    const [piNumber, item] = data.projectId.split('-');
    
    if (piNumber && item) {
      const { data: project, error: projectError } = await supabase
        .from('projects')
        .select('id')
        .eq('pi_number', piNumber)
        .eq('item', item)
        .single();
      
      if (!projectError && project) {
        projectUuid = project.id;
      }
    }
  }
  
  // Se foi fornecido um código de item, criar/atualizar work_item
  if (data.itemCode) {
    const { data: existingItem } = await supabase
      .from('work_items')
      .select('id')
      .eq('item_code', data.itemCode)
      .single();
    
    if (existingItem) {
      workItemId = existingItem.id;
      
      // ✅ VERIFICAÇÃO GLOBAL: Verificar se o item já foi processado NESTA ESTAÇÃO (qualquer sessão)
      const { data: globalLog } = await supabase
        .from('production_logs')
        .select('id, session_id')
        .eq('work_item_id', workItemId)
        .eq('station_id', data.stationId)
        .eq('action', 'FINISH')
        .gte('quantity', 0) // Apenas apontamentos positivos (ignora descontos/scraps)
        .limit(1)
        .single();
      
      if (globalLog) {
        if (globalLog.session_id === data.sessionId) {
          throw new Error(`❌ Código duplicado! Este item já foi apontado nesta sessão.`);
        } else {
          throw new Error(`❌ Bloqueio de Segurança: Esta bobina já foi produzida anteriormente nesta estação.`);
        }
      }
      
      // Atualizar estação atual do item
      await supabase
        .from('work_items')
        .update({
          current_station_id: data.stationId,
          updated_at: new Date().toISOString()
        })
        .eq('id', workItemId);
    } else {
      // Criar novo work_item
      const { data: newItem, error: itemError } = await supabase
        .from('work_items')
        .insert({
          item_code: data.itemCode,
          project_id: projectUuid,
          current_station_id: data.stationId,
          status: 'in-progress'
        })
        .select()
        .single();
      
      if (itemError) {
        console.warn('Aviso: Não foi possível criar work_item:', itemError.message);
      } else {
        workItemId = newItem?.id;
      }
    }
  }
  
  // Criar log de produção
  const { data: log, error: logError } = await supabase
    .from('production_logs')
    .insert({
      session_id: data.sessionId,
      station_id: data.stationId,
      operator_id: data.operatorId,
      project_id: projectUuid,
      work_item_id: workItemId,
      action: data.action,
      quantity: data.quantity || 1,
      status: data.status || 'OK',
      notes: data.notes,
      timestamp: new Date().toISOString()
    })
    .select()
    .single();
  
  if (logError) {
    throw new Error(`Erro ao criar log de produção: ${logError.message}`);
  }
  
  // Se a ação for FINISH, incrementar contador do projeto
  if (data.action === 'FINISH' && projectUuid) {
    const { error: rpcError } = await supabase.rpc('increment_produced_coils', {
      project_id: projectUuid,
      increment: data.quantity || 1
    });
    
    if (rpcError) {
      console.warn('Aviso: Não foi possível incrementar contador do projeto:', rpcError.message);
    }
  }
  
  return log as ProductionLog;
}

/**
 * Pausa uma operação em andamento
 */
export async function pauseOperation(data: PauseOperationDTO): Promise<DowntimeEvent> {
  const startTime = new Date().toISOString();
  
  // Criar log de PAUSE
  await supabase
    .from('production_logs')
    .insert({
      session_id: data.sessionId,
      station_id: data.stationId,
      operator_id: data.operatorId,
      action: 'PAUSE',
      notes: data.reason,
      timestamp: startTime
    });
  
  // Criar evento de downtime
  const { data: downtimeEvent, error } = await supabase
    .from('downtime_events')
    .insert({
      station_id: data.stationId,
      operator_id: data.operatorId,
      start_time: startTime,
      category: data.category || 'Other',
      comment: data.reason
    })
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao criar evento de parada: ${error.message}`);
  }
  
  // Atualizar status da estação
  await supabase
    .from('stations')
    .update({ 
      status: 'waiting',
      updated_at: new Date().toISOString()
    })
    .eq('id', data.stationId);
  
  return downtimeEvent as DowntimeEvent;
}

/**
 * Retoma uma operação pausada
 */
export async function resumeOperation(data: ResumeOperationDTO): Promise<void> {
  const endTime = new Date().toISOString();
  
  // Buscar o evento de downtime
  const { data: downtimeEvent, error: fetchError } = await supabase
    .from('downtime_events')
    .select('*')
    .eq('id', data.downtimeEventId)
    .single();
  
  if (fetchError || !downtimeEvent) {
    throw new Error('Evento de parada não encontrado');
  }
  
  // Calcular duração
  const startTime = new Date(downtimeEvent.start_time);
  const endTimeDate = new Date(endTime);
  const durationSeconds = Math.floor((endTimeDate.getTime() - startTime.getTime()) / 1000);
  
  // Atualizar evento de downtime
  const { error: updateError } = await supabase
    .from('downtime_events')
    .update({
      end_time: endTime,
      duration_seconds: durationSeconds,
      updated_at: new Date().toISOString()
    })
    .eq('id', data.downtimeEventId);
  
  if (updateError) {
    throw new Error(`Erro ao finalizar evento de parada: ${updateError.message}`);
  }
  
  // Criar log de RESUME
  await supabase
    .from('production_logs')
    .insert({
      session_id: data.sessionId,
      action: 'RESUME',
      timestamp: endTime
    });
  
  // Atualizar status da estação
  if (downtimeEvent.station_id) {
    await supabase
      .from('stations')
      .update({ 
        status: 'active',
        updated_at: new Date().toISOString()
      })
      .eq('id', downtimeEvent.station_id);
  }
}

/**
 * Finaliza uma sessão de trabalho
 */
export async function finishSession(data: FinishSessionDTO): Promise<void> {
  // Buscar máquina associada à sessão ANTES de criar o log de finalização
  const { data: sessionLogs } = await supabase
    .from('production_logs')
    .select('machine_id')
    .eq('session_id', data.sessionId)
    .not('machine_id', 'is', null)
    .order('timestamp', { ascending: false })
    .limit(1)
    .single();
  
  console.log('🔍 Buscando máquina da sessão:', data.sessionId);
  console.log('📋 Machine ID encontrado:', sessionLogs?.machine_id);
  
  // Criar log de finalização com quantity e operator_id explicitamente null
  await supabase
    .from('production_logs')
    .insert({
      session_id: data.sessionId,
      station_id: data.stationId,
      operator_id: null,  // ✅ Explicitamente null para FINISH de sessão
      action: 'FINISH',
      quantity: null,  // ✅ Explicitamente null para diferenciar de FINISH de produção
      timestamp: new Date().toISOString()
    });
  
  console.log('✅ Log de FINISH de sessão criado com quantity=null');
  
  // Atualizar status da estação
  await supabase
    .from('stations')
    .update({ 
      status: 'idle',
      current_product: null,
      updated_at: new Date().toISOString()
    })
    .eq('id', data.stationId);
  
  // Liberar máquina
  if (sessionLogs?.machine_id) {
    const { error: machineError } = await supabase
      .from('machines')
      .update({ 
        status: 'available',
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionLogs.machine_id);
    
    if (machineError) {
      console.error('❌ Erro ao liberar máquina:', machineError.message);
    } else {
      console.log('✅ Máquina liberada:', sessionLogs.machine_id);
    }
  } else {
    console.warn('⚠️ Nenhuma máquina encontrada para liberar');
  }
}

/**
 * Busca sessões ativas de um operador
 */
export async function getActiveSessions(operatorId: string) {
  // Buscar todas as sessões START deste operador
  const { data: startLogs, error: startError } = await supabase
    .from('production_logs')
    .select(`
      session_id,
      station_id,
      machine_id,
      project_id,
      timestamp,
      stations(name),
      machines(name),
      projects(pi_number, item, model)
    `)
    .eq('operator_id', operatorId)
    .eq('action', 'START')
    .order('timestamp', { ascending: false });
  
  if (startError) {
    throw new Error(`Erro ao buscar sessões: ${startError.message}`);
  }
  
  if (!startLogs || startLogs.length === 0) {
    return [];
  }
  
  // Filtrar apenas sessões sem FINISH de sessão (não confundir com FINISH de produção)
  const activeSessions = [];
  
  for (const session of startLogs) {
    // Buscar log de FINISH da SESSÃO (sem quantity indica fim de sessão)
    // FINISH de produção tem quantity > 0
    // FINISH de sessão tem quantity = null
    const { data: finishLog } = await supabase
      .from('production_logs')
      .select('id')
      .eq('session_id', session.session_id)
      .eq('action', 'FINISH')
      .is('quantity', null)  // Apenas FINISH de sessão, não de produção
      .single();
    
    // Se não encontrou log de FINISH de sessão, a sessão está ativa
    if (!finishLog) {
      // Buscar última produção (FINISH com quantity) nesta sessão
      const { data: lastProduction } = await supabase
        .from('production_logs')
        .select('timestamp, quantity')
        .eq('session_id', session.session_id)
        .eq('action', 'FINISH')
        .gte('quantity', 0)
        .order('timestamp', { ascending: false })
        .limit(1)
        .single();
      
      // Buscar quantidade total produzida nesta sessão
      const { data: productionLogs } = await supabase
        .from('production_logs')
        .select('quantity')
        .eq('session_id', session.session_id)
        .eq('action', 'FINISH')
        .gte('quantity', 0);
      
      const totalProduced = productionLogs?.reduce((sum, log) => sum + (log.quantity || 0), 0) || 0;
      
      // Usar timestamp da última produção se existir, senão usar timestamp do START
      const lastActivityTimestamp = lastProduction?.timestamp || session.timestamp;
      
      activeSessions.push({
        ...session,
        timestamp: lastActivityTimestamp, // Timestamp da última atividade
        totalProduced
      });
    }
  }
  
  return activeSessions;
}

/**
 * Busca histórico de produção com filtros
 */
export async function getProductionHistory(filters: {
  stationId?: string;
  projectId?: string;
  operatorId?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}) {
  let query = supabase
    .from('production_logs')
    .select(`
      *,
      stations(name),
      operators(name, badge),
      machines(name),
      projects(pi_number, item, model),
      work_items(item_code)
    `)
    .order('timestamp', { ascending: false });
  
  if (filters.stationId) {
    query = query.eq('station_id', filters.stationId);
  }
  
  if (filters.projectId) {
    query = query.eq('project_id', filters.projectId);
  }
  
  if (filters.operatorId) {
    query = query.eq('operator_id', filters.operatorId);
  }
  
  if (filters.startDate) {
    query = query.gte('timestamp', filters.startDate);
  }
  
  if (filters.endDate) {
    query = query.lte('timestamp', filters.endDate);
  }
  
  if (filters.limit) {
    query = query.limit(filters.limit);
  }
  
  const { data, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar histórico: ${error.message}`);
  }
  
  return data;
}
