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
import * as materialFlowService from './materialFlowService.js';

/**
 * Atualiza o heartbeat de uma sessão ativa
 * Mantém a sessão marcada como 'active' enquanto recebe heartbeats
 */
export async function updateHeartbeat(sessionId: string) {
  const { error } = await supabase
    .from('production_sessions')
    .update({
      last_heartbeat: new Date().toISOString(),
      session_status: 'active'
    })
    .eq('session_id', sessionId);

  if (error) {
    console.error('Erro ao atualizar heartbeat:', error);
    throw new Error('Falha ao atualizar heartbeat');
  }

  return { success: true };
}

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
  
  // ✅ NOVO: Criar registro na tabela production_sessions
  const { error: sessionError } = await supabase
    .from('production_sessions')
    .insert({
      session_id: sessionId,
      operator_id: data.operatorId,
      station_id: data.stationId,
      machine_id: data.machineId,
      project_id: projectUuid,
      start_time: startTime,
      last_heartbeat: startTime,
      session_status: 'active'
    });
  
  if (sessionError) {
    throw new Error(`Erro ao criar sessão: ${sessionError.message}`);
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
  
  // ✅ LOGICA DE GERAÇÃO DE CÓDIGO (AUTO-INCREMENTO)
  // Se NÃO foi fornecido itemCode e é estação de Bobinagem, gerar sequência
  if (!data.itemCode && (data.stationId === 'bobinagem' || data.stationId.includes('bobinagem')) && data.projectId) {
    try {
      // Padrão: PI-ITEM/BOB-XXXX
      const prefix = `${data.projectId}/BOB`;
      const lastSeq = await getLastSequence(data.projectId, prefix);
      const nextSeq = lastSeq + 1;
      
      data.itemCode = `${prefix}-${String(nextSeq).padStart(4, '0')}`;
      console.log(`✅ Gerado novo código de bobina: ${data.itemCode}`);
    } catch (err) {
      console.error('Erro ao gerar sequência:', err);
      // Não bloqueia, tenta seguir sem código (vai criar log sem work_item)
    }
  }
  
  // ✅ CONSUMO FIFO: Se não tem itemCode e NÃO é Bobinagem, consumir item mais antigo
  if (!data.itemCode && data.stationId !== 'bobinagem' && !data.stationId.includes('bobinagem') && projectUuid) {
    try {
      const oldestItem = await getOldestItemInQueue(data.stationId, projectUuid);
      
      if (oldestItem) {
        data.itemCode = oldestItem.item_code;
        workItemId = oldestItem.id;
        console.log(`📦 Consumo FIFO automático: ${data.itemCode}`);
      } else {
        console.warn(`⚠️ Fila vazia em ${data.stationId}, registrando sem work_item`);
      }
    } catch (err) {
      console.error('Erro ao consumir FIFO:', err);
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
  
  // ✅ MOVIMENTAÇÃO AUTOMÁTICA: Se finalizado com sucesso, mover para próxima estação
  if (data.action === 'FINISH' && data.status === 'OK' && workItemId) {
    try {
      // Buscar dados do projeto para lógica condicional
      const projectData = await materialFlowService.getWorkItemProject(workItemId);
      
      if (projectData) {
        const nextStation = await materialFlowService.moveToNextStation(
          workItemId,
          data.stationId,
          projectData
        );
        
        if (nextStation) {
          console.log(`✅ Item ${data.itemCode} movido automaticamente para: ${nextStation}`);
        }
      }
    } catch (error) {
      console.error('⚠️ Erro ao mover item para próxima estação:', error);
      // Não bloqueia o fluxo, apenas loga o erro
    }
  }
  
  // ✅ Retornar log com itemCode para o frontend saber qual código foi gerado
  return {
    ...log,
    itemCode: data.itemCode
  } as unknown as ProductionLog;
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
  const endTime = new Date().toISOString();
  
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
  
  // ✅ NOVO: Marcar sessão como completed na tabela production_sessions
  const { error: sessionError } = await supabase
    .from('production_sessions')
    .update({
      end_time: endTime,
      session_status: 'completed'
    })
    .eq('session_id', data.sessionId);
  
  if (sessionError) {
    console.error('❌ Erro ao finalizar sessão:', sessionError.message);
  } else {
    console.log('✅ Sessão marcada como completed');
  }
  
  // Criar log de finalização com quantity e operator_id explicitamente null
  await supabase
    .from('production_logs')
    .insert({
      session_id: data.sessionId,
      station_id: data.stationId,
      operator_id: null,  // ✅ Explicitamente null para FINISH de sessão
      action: 'FINISH',
      quantity: null,  // ✅ Explicitamente null para diferenciar de FINISH de produção
      timestamp: endTime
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
 * ✅ NOVO: Busca direto da tabela production_sessions
 */
export async function getActiveSessions(operatorId: string) {
  // Buscar sessões que não estão completed
  const { data: sessions, error } = await supabase
    .from('production_sessions')
    .select(`
      session_id,
      operator_id,
      station_id,
      machine_id,
      project_id,
      start_time,
      last_heartbeat,
      session_status,
      stations(name),
      machines(name),
      projects(pi_number, item, model)
    `)
    .eq('operator_id', operatorId)
    .neq('session_status', 'completed')
    .order('start_time', { ascending: false });
  
  if (error) {
    throw new Error(`Erro ao buscar sessões: ${error.message}`);
  }
  
  if (!sessions || sessions.length === 0) {
    return [];
  }
  
  // Para cada sessão, buscar quantidade total produzida
  const sessionsWithProduction = await Promise.all(
    sessions.map(async (session) => {
      // Buscar quantidade total produzida nesta sessão
      // ✅ CORRIGIDO: Usar .gt('quantity', 0) para excluir decrementos
      const { data: productionLogs } = await supabase
        .from('production_logs')
        .select('quantity')
        .eq('session_id', session.session_id)
        .eq('action', 'FINISH')
        .gt('quantity', 0);  // Apenas produções positivas (exclui 0 e negativos)
      
      const totalProduced = productionLogs?.reduce((sum, log) => sum + (log.quantity || 0), 0) || 0;
      
      return {
        ...session,
        timestamp: session.start_time, // Usar start_time como timestamp
        totalProduced
      };
    })
  );
  
  return sessionsWithProduction;
}

/**
 * Busca o item mais antigo na fila de uma estação (FIFO)
 * Usado para consumo automático quando NS não é escaneado
 * 
 * @param stationId - ID da estação
 * @param projectId - UUID do projeto
 * @returns Work item mais antigo ou null
 */
async function getOldestItemInQueue(
  stationId: string,
  projectId: string
): Promise<{ id: string; item_code: string } | null> {
  try {
    const { data, error } = await supabase
      .from('work_items')
      .select('id, item_code')
      .eq('current_station_id', stationId)
      .eq('project_id', projectId)
      .eq('status', 'in-progress')
      .order('created_at', { ascending: true })
      .limit(1)
      .single();
    
    if (error || !data) {
      console.log(`ℹ️ Nenhum item encontrado na fila de ${stationId}`);
      return null;
    }
    
    console.log(`✅ Consumo FIFO: ${data.item_code}`);
    return data;
  } catch (error) {
    console.error('❌ Erro ao buscar item mais antigo:', error);
    return null;
  }
}

/**
 * Busca a última sequência de um padrão de item
 * Ex: Se último item é "BOB-0059", retorna 59
 */
export async function getLastSequence(projectId: string, prefix: string): Promise<number> {
  try {
    // Extrair piNumber e item do formato "12345-01"
    const [piNumber, item] = projectId.split('-');
    
    if (!piNumber || !item) {
      console.warn(`⚠️ Formato inválido de projectId: ${projectId}`);
      return 0;
    }
    
    // Buscar UUID do projeto
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id')
      .eq('pi_number', piNumber)
      .eq('item', item)
      .single();
    
    if (projectError || !project) {
      console.warn(`⚠️ Projeto ${projectId} não encontrado`);
      return 0;
    }
    
    // Buscar todos os work_items deste projeto com o padrão do prefix
    // Ex: prefix="BOB" busca items como "BOB-0001", "BOB-0059", etc
    const pattern = `${prefix}-%`;
    
    const { data: items, error: itemsError } = await supabase
      .from('work_items')
      .select('item_code')
      .eq('project_id', project.id)
      .like('item_code', pattern)
      .order('created_at', { ascending: false });
    
    if (itemsError) {
      console.error('Erro ao buscar work_items:', itemsError);
      return 0;
    }
    
    if (!items || items.length === 0) {
      console.log(`ℹ️ Nenhum item encontrado com padrão ${pattern} para projeto ${projectId}`);
      return 0;
    }
    
    // Extrair números de sequência de cada item
    // Ex: "BOB-0059" -> 59, "BOB-0100" -> 100
    const numbers = items
      .map(item => {
        // Extrair último bloco de dígitos do item_code
        const match = item.item_code.match(/(\d+)$/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => !isNaN(n) && n > 0);
    
    const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
    
    console.log(`✅ Última sequência para ${projectId}/${prefix}: ${maxNumber}`);
    return maxNumber;
  } catch (error) {
    console.error('Erro em getLastSequence:', error);
    return 0;
  }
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
  // ✅ CORRIGIDO: Converter projectId de "piNumber-item" para UUID
  let projectUuid: string | null = null;
  
  if (filters.projectId) {
    const [piNumber, item] = filters.projectId.split('-');
    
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
        console.warn(`⚠️ Projeto ${filters.projectId} não encontrado no banco`);
        // Se projeto não existe, retorna array vazio
        return [];
      }
    }
  }
  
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
  
  if (projectUuid) {
    query = query.eq('project_id', projectUuid);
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
