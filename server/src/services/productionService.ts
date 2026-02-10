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
  AssembleDTO,
  PauseOperationDTO,
  ResumeOperationDTO,
  FinishSessionDTO,
  SessionResponse,
  ProductionLog,
  DowntimeEvent
} from '../types/index.js';
import * as materialFlowService from './materialFlowService.js';
import * as qualityService from './qualityService.js';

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
    
    if (!piNumber || !item) {
      throw new Error(`Formato inválido de projectId: ${data.projectId}. Formato esperado: PI_NUMBER-ITEM (ex: 99999-01)`);
    }
    
    console.log(`🔍 Buscando projeto ${piNumber}-${item} no banco de dados...`);
    
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, pi_number, item, model')
      .eq('pi_number', piNumber)
      .eq('item', item)
      .single();
    
    if (projectError || !project) {
      console.error(`❌ Projeto ${data.projectId} não encontrado:`, projectError);
      throw new Error(`Projeto ${data.projectId} não encontrado no banco de dados. Por favor, verifique se o projeto foi cadastrado corretamente.`);
    }
    
    projectUuid = project.id;
    console.log(`✅ Projeto encontrado: ${project.pi_number}-${project.item} (${project.model})`);
  }

  // ✅ Atualizar status da OP para in-progress se estiver planned
  if (data.productionOrderId) {
    const { error: opError } = await supabase
      .from('production_orders')
      .update({ 
        status: 'in-progress', 
        start_date: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', data.productionOrderId)
      .eq('status', 'planned'); // Apenas se estiver planned
      
    if (opError) {
       console.warn('Aviso: Não foi possível atualizar status da OP:', opError.message);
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
      production_order_id: data.productionOrderId,
      start_time: startTime,
      last_heartbeat: startTime,
      session_status: 'active'
    });
  
  if (sessionError) {
    throw new Error(`Erro ao criar sessão: ${sessionError.message}`);
  }
  
  // Criar log de START
  const { error: logError } = await supabase
    .from('production_logs')
    .insert({
      session_id: sessionId,
      station_id: data.stationId,
      operator_id: data.operatorId,
      machine_id: data.machineId,
      project_id: projectUuid,
      production_order_id: data.productionOrderId,
      action: 'START',
      timestamp: startTime
    });
  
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
    stationId: data.stationId,
    operatorId: data.operatorId,
    projectId: data.projectId,
    startTime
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
  // ✅ CORRIGIDO: Agora passa productionOrderId para respeitar OP da sessão
  if (!data.itemCode && data.stationId !== 'bobinagem' && !data.stationId.includes('bobinagem') && projectUuid) {
    try {
      const oldestItem = await getOldestItemInQueue(data.stationId, projectUuid, data.productionOrderId);
      
      if (oldestItem) {
        data.itemCode = oldestItem.item_code;
        workItemId = oldestItem.id;
        console.log(`📦 Consumo FIFO automático: ${data.itemCode}`);
      } else {
        console.warn(`⚠️ Fila vazia em ${data.stationId}${data.productionOrderId ? ` para OP ${data.productionOrderId}` : ''}, registrando sem work_item`);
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
        .eq('status', 'OK') // ✅ Permitir reteste se foi reprovado (NOK)
        .gte('quantity', 0) // Apenas apontamentos positivos (ignora descontos/scraps)
        .limit(1)
        .single();
      
      if (globalLog) {
        // ✅ EXCEÇÃO: UTI/Retrabalho permite múltiplos apontamentos (ciclos de reparo)
        if (data.stationId === 'uti') {
          console.log(`ℹ️ Item ${data.itemCode} reentrando na UTI (Ciclo de Retrabalho)`);
        } else if (globalLog.session_id === data.sessionId) {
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
          production_order_id: data.productionOrderId,  // ✅ VINCULAR À OP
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
      production_order_id: data.productionOrderId,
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
  
  // Se a ação for FINISH, incrementar contador do projeto e da estação
  if (data.action === 'FINISH') {
    // ✅ CORREÇÃO: Incrementar contador do projeto APENAS no Teste de Bobinas
    // O progresso do projeto é definido pela quantidade de bobinas TESTADAS
    if (projectUuid && data.stationId === 'teste-bobinas') {
      const { error: rpcError } = await supabase.rpc('increment_produced_coils', {
        project_id: projectUuid,
        increment: data.quantity || 1
      });
      
      if (rpcError) {
        console.warn('Aviso: Não foi possível incrementar contador do projeto:', rpcError.message);
      }
    }

    // Incrementar contador da estação (apenas se OK e se não for para pular efeitos colaterais)
    if (data.status === 'OK' && !data.skipSideEffects) {
      // Buscar valor atual para incrementar (race condition possível, mas aceitável para MVP)
      // Idealmente seria RPC 'increment_station_production'
      const { data: station } = await supabase
        .from('stations')
        .select('products_processed_today')
        .eq('id', data.stationId)
        .single();
      
      if (station) {
        await supabase
          .from('stations')
          .update({ 
            products_processed_today: (station.products_processed_today || 0) + (data.quantity || 1),
            updated_at: new Date().toISOString()
          })
          .eq('id', data.stationId);
      }
    }
  }
  
  // Atualizar status da estação para active sempre que houver um log (garante status correto para scanners)
  if (data.action === 'FINISH' || data.action === 'START') {
     await supabase
        .from('stations')
        .update({ 
          status: 'active',
          updated_at: new Date().toISOString()
        })
        .eq('id', data.stationId);
  }
  
  // ✅ REGISTRAR QUALITY_RECORD: Se é estação de teste, criar registro de qualidade
  const testStations = ['teste-seco', 'laboratorio', 'teste-bobinas'];
  if (data.action === 'FINISH' && testStations.includes(data.stationId) && workItemId && data.operatorId) {
    try {
      console.log(`📊 Criando registro de qualidade para ${data.itemCode}...`);
      
      await qualityService.registerTest({
        workItemId,
        stationId: data.stationId,
        operatorId: data.operatorId,
        result: data.status === 'OK' ? 'approved' : 'rejected',
        failureType: data.status === 'NOK' ? (data.notes || 'Não especificado') : undefined,
        severity: data.status === 'NOK' ? 'medium' : undefined,
      actionTaken: data.status === 'NOK' ? 'rework' : undefined,
      canRecover: data.status === 'NOK' ? true : undefined,
      notes: data.notes,
      testData: data.testData
    });
      
      console.log(`✅ Registro de qualidade criado: ${data.status === 'OK' ? 'APROVADO' : 'REPROVADO'}`);
    } catch (qualityError: any) {
      console.error('⚠️ Erro ao criar registro de qualidade:', qualityError);
      // Não bloqueia o fluxo - apenas loga o erro
    }
  }
  
  // ✅ FLUXO DE RETRABALHO (UTI): Se Laboratório reprovar, mover para UTI
  if (data.action === 'FINISH' && data.status === 'NOK' && data.stationId === 'laboratorio' && workItemId && !data.skipSideEffects) {
    try {
      console.log(`⚠️ Item ${data.itemCode} reprovado no Laboratório. Movendo para UTI...`);
      const targetStation = await materialFlowService.moveToStation(workItemId, data.stationId, 'uti');
      if (targetStation) {
        console.log(`✅ Item ${data.itemCode} movido para UTI`);
      }
    } catch (error) {
      console.error('⚠️ Erro ao mover item para UTI:', error);
    }
  }

  // ✅ FLUXO DE DESCARTE (Teste de Bobinas): Se reprovado, marcar como failed (sucata) e não mover
  if (data.action === 'FINISH' && data.status === 'NOK' && data.stationId === 'teste-bobinas' && workItemId && !data.skipSideEffects) {
    try {
      console.log(`⚠️ Item ${data.itemCode} reprovado no Teste de Bobinas. Marcando como FALHA/SUCATA...`);
      
      const { error: failError } = await supabase
        .from('work_items')
        .update({
          status: 'failed',
          updated_at: new Date().toISOString()
        })
        .eq('id', workItemId);

      if (failError) {
        console.error('❌ Erro ao marcar item como failed:', failError);
      } else {
        console.log(`✅ Item ${data.itemCode} descartado com sucesso`);
        // Atualizar fila da estação (remover da contagem)
        await supabase.rpc('update_station_queue_count', { station_id: data.stationId });
      }
    } catch (error) {
      console.error('⚠️ Erro ao descartar item:', error);
    }
  }

  // ✅ MOVIMENTAÇÃO AUTOMÁTICA: Se finalizado com sucesso, mover para próxima estação (se não for para pular)
  if (data.action === 'FINISH' && data.status === 'OK' && workItemId && !data.skipSideEffects) {
    try {
      // Buscar dados do projeto para lógica condicional
      const projectData = await materialFlowService.getWorkItemProject(workItemId);
      
      if (projectData) {
        let nextStation: string | null = null;
        let skipTest = false;

        // ✅ LÓGICA DE TESTE INTEGRADO (Bobinagem)
        // Se a máquina tiver teste integrado, pular a etapa de teste e ir direto para o próximo passo
        if (data.stationId === 'bobinagem' || data.stationId.includes('bobinagem')) {
          let machineId = data.machineId;

          // Se não veio no DTO, buscar na sessão
          if (!machineId && data.sessionId) {
            const { data: session } = await supabase
              .from('production_sessions')
              .select('machine_id')
              .eq('session_id', data.sessionId)
              .single();
            
            if (session) machineId = session.machine_id;
          }

          if (machineId) {
            const { data: machine } = await supabase
              .from('machines')
              .select('configuration')
              .eq('id', machineId)
              .single();
            
            // Verificar configuração JSONB
            if (machine?.configuration && (machine.configuration as any).integrated_test === true) {
              console.log(`ℹ️ Máquina com teste integrado detectada. Pulando teste de bobinas.`);
              skipTest = true;
            }
          }
        }

        if (skipTest) {
          // Determinar destino (simulando a saída do Teste de Bobinas)
          // Se tem elo -> solda-elo, senão -> montagem-nucleo
          const targetStation = projectData.has_fuse_link ? 'solda-elo' : 'montagem-nucleo';
          
          console.log(`🔀 Redirecionando fluxo (Teste Integrado): Bobinagem -> ${targetStation}`);
          nextStation = await materialFlowService.moveToStation(
            workItemId, 
            data.stationId, 
            targetStation
          );
        } else {
          // Fluxo normal
          nextStation = await materialFlowService.moveToNextStation(
            workItemId,
            data.stationId,
            projectData
          );
        }
        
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
 * Busca múltiplos itens mais antigos na fila de uma estação (FIFO)
 * ✅ CORRIGIDO: Agora filtra por production_order_id para respeitar OP da sessão
 */
async function getOldestItemsInQueue(
  stationId: string,
  projectId: string,
  limit: number,
  productionOrderId?: string
): Promise<{ id: string; item_code: string }[]> {
  try {
    let query = supabase
      .from('work_items')
      .select('id, item_code')
      .eq('current_station_id', stationId)
      .eq('project_id', projectId)
      .eq('status', 'in-progress');
    
    // ✅ Filtrar por OP se fornecida
    if (productionOrderId) {
      query = query.eq('production_order_id', productionOrderId);
    }
    
    query = query
      .order('created_at', { ascending: true })
      .limit(limit);
    
    const { data, error } = await query;
    
    if (error) return [];
    return data || [];
  } catch {
    return [];
  }
}

/**
 * Registra uma operação de montagem
 */
export async function registerAssembly(data: AssembleDTO): Promise<ProductionLog> {
  const quantity = data.quantity || 1;
  const childItemCodes = data.childItemCodes || [];
  
  // 1. Resolver Projeto
  let projectUuid: string | null = null;
  
  if (data.projectId) {
    const parts = data.projectId.split('-');
    const piNumber = parts[0];
    const item = parts[1];
    
    if (piNumber && item) {
      const { data: project } = await supabase
        .from('projects')
        .select('id, coils_per_capacitor')
        .eq('pi_number', piNumber)
        .eq('item', item)
        .single();
      
      if (project) {
        projectUuid = project.id;
        // Calcular quantidade necessária de filhos
        const itemsPerCore = project.coils_per_capacitor || 6;
        const totalItemsNeeded = itemsPerCore * quantity;
        
        // 2. Resolver Filhos (FIFO se necessário)
        let childItemsToConsume: { id: string; item_code: string }[] = [];
        
        if (childItemCodes.length > 0) {
            // Validar itens fornecidos
            const { data: items } = await supabase
                .from('work_items')
                .select('id, item_code')
                .in('item_code', childItemCodes)
                .eq('project_id', project.id);
            
            if (items) childItemsToConsume = items;
        } else {
            // ✅ FIFO CORRIGIDO: Agora passa productionOrderId para respeitar OP da sessão
            childItemsToConsume = await getOldestItemsInQueue(data.stationId, project.id, totalItemsNeeded, data.productionOrderId);
        }
        
        if (childItemsToConsume.length < totalItemsNeeded) {
             const opInfo = data.productionOrderId ? ` da OP selecionada` : '';
             throw new Error(
               `❌ Quantidade insuficiente de bobinas${opInfo}.\n\n` +
               `Necessário: ${totalItemsNeeded} bobinas\n` +
               `Disponível: ${childItemsToConsume.length} bobina(s)${opInfo ? `\n\n💡 Verifique se há bobinas de outras OPs na fila` : ''}`
             );
        }

        // 3. Validar OP única nas bobinas
        const { data: childItems } = await supabase
          .from('work_items')
          .select('id, item_code, production_order_id')
          .in('id', childItemsToConsume.map(i => i.id));

        if (childItems && childItems.length > 0) {
          const uniqueOPs = new Set(childItems.map(i => i.production_order_id).filter(Boolean));

          if (uniqueOPs.size > 1) {
            throw new Error('❌ ERRO: As bobinas selecionadas pertencem a OPs diferentes. Todas devem ser da mesma OP.');
          }

          if (uniqueOPs.size === 0) {
            throw new Error('❌ ERRO: As bobinas não estão vinculadas a nenhuma OP.');
          }

          // ✅ OP validada - todas as bobinas são da mesma OP
          const sharedOP = Array.from(uniqueOPs)[0] as string;
          
          // Guardar OP para vincular ao núcleo
          data.productionOrderId = sharedOP;
        }
        
        // 4. Consumir Filhos
        const childIds = childItemsToConsume.map(i => i.id);
        
        // Marcar filhos como completed (consumidos)
        await supabase
            .from('work_items')
            .update({ 
                status: 'completed',
                updated_at: new Date().toISOString()
            })
            .in('id', childIds);
        
        // 5. Criar Núcleo(s)
        const prefix = `${data.projectId}`;
        const lastSeq = await getLastSequence(data.projectId, prefix, '/');
        let nextSeq = lastSeq + 1;
        
        let lastLog: any = null;
        
        for (let i = 0; i < quantity; i++) {
            const newItemCode = `${prefix}/${String(nextSeq).padStart(4, '0')}`;  // ✅ Usar / ao invés de -
            nextSeq++;
            
            // Criar work_item do Núcleo
            const { data: newItem } = await supabase
                .from('work_items')
                .insert({
                    item_code: newItemCode,
                    project_id: projectUuid,
                    production_order_id: data.productionOrderId,  // ✅ VINCULAR À OP
                    current_station_id: data.stationId,
                    status: 'in-progress'
                })
                .select()
                .single();
                
            if (newItem) {
                // Criar relacionamentos
                const myChildren = childItemsToConsume.slice(i * itemsPerCore, (i + 1) * itemsPerCore);
                
                const relations = myChildren.map(child => ({
                    parent_item_id: newItem.id,
                    child_item_id: child.id
                }));
                
                if (relations.length > 0) {
                     await supabase.from('assembly_components').insert(relations);
                }
                
                // Log de Produção FINISH para o Núcleo
                 const { data: log } = await supabase
                    .from('production_logs')
                    .insert({
                    session_id: data.sessionId,
                    station_id: data.stationId,
                    project_id: projectUuid,
                    production_order_id: data.productionOrderId,  // ✅ VINCULAR À OP
                    work_item_id: newItem.id,
                    action: 'FINISH',
                    quantity: 1,
                    status: 'OK',
                    timestamp: new Date().toISOString()
                    })
                    .select()
                    .single();
                
                 // ✅ Incrementar contador de produção da estação
                 if (data.stationId) {
                    const { data: station } = await supabase
                        .from('stations')
                        .select('products_processed_today')
                        .eq('id', data.stationId)
                        .single();
                    
                    if (station) {
                        await supabase
                        .from('stations')
                        .update({ 
                            products_processed_today: (station.products_processed_today || 0) + 1,
                            updated_at: new Date().toISOString()
                        })
                        .eq('id', data.stationId);
                    }
                 }

                 lastLog = log;
                 
                 // Mover para próxima estação
                 const projectData = await materialFlowService.getWorkItemProject(newItem.id);
                 if (projectData) {
                    await materialFlowService.moveToNextStation(newItem.id, data.stationId, projectData);
                 }
            }
        }
        
        return {
            ...lastLog,
            itemCode: `${prefix}/${String(nextSeq - 1).padStart(4, '0')}`  // ✅ Usar / ao invés de -
        } as unknown as ProductionLog;

      }
    }
  }
  
  throw new Error('Projeto não encontrado ou dados inválidos');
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
      production_order_id,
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
 * ✅ CORRIGIDO: Agora filtra por production_order_id para respeitar OP da sessão
 * 
 * @param stationId - ID da estação
 * @param projectId - UUID do projeto
 * @param productionOrderId - ID da OP para filtrar (opcional)
 * @returns Work item mais antigo ou null
 */
async function getOldestItemInQueue(
  stationId: string,
  projectId: string,
  productionOrderId?: string
): Promise<{ id: string; item_code: string } | null> {
  try {
    let query = supabase
      .from('work_items')
      .select('id, item_code')
      .eq('current_station_id', stationId)
      .eq('project_id', projectId)
      .eq('status', 'in-progress');
    
    // ✅ Filtrar por OP se fornecida
    if (productionOrderId) {
      query = query.eq('production_order_id', productionOrderId);
    }
    
    query = query
      .order('created_at', { ascending: true })
      .limit(1);
    
    const { data, error } = await query.single();
    
    if (error || !data) {
      console.log(`ℹ️ Nenhum item encontrado na fila de ${stationId}${productionOrderId ? ` (OP: ${productionOrderId})` : ''}`);
      return null;
    }
    
    console.log(`✅ Consumo FIFO: ${data.item_code}${productionOrderId ? ` (OP: ${productionOrderId})` : ''}`);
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
export async function getLastSequence(projectId: string, prefix: string, separator: string = '-'): Promise<number> {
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
    const pattern = `${prefix}${separator}%`;
    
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
    const searchStr = `${prefix}${separator}`;
    
    const numbers = items
      .map(item => {
        // Verificar se começa com o prefixo exato
        if (!item.item_code.startsWith(searchStr)) return 0;
        
        // Pegar o restante da string
        const remainder = item.item_code.slice(searchStr.length);
        
        // Validar se o restante é estritamente numérico (ignora BOB-XXXX se estiver buscando apenas /XXXX)
        if (!/^\d+$/.test(remainder)) return 0;
        
        return parseInt(remainder, 10);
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

/**
 * Valida se um item pertence ao projeto especificado
 * Busca no banco de dados e verifica a existência e projeto
 * 
 * @param itemCode - Código do item a validar
 * @param projectId - ID do projeto no formato "piNumber-item"
 * @returns Objeto com validação e dados do item
 */
export async function validateItemForProject(itemCode: string, projectId: string, stationId?: string) {
  try {
    // 1. Buscar UUID do projeto
    const [piNumber, item] = projectId.split('-');
    
    if (!piNumber || !item) {
      return {
        isValid: false,
        message: 'Formato de projeto inválido'
      };
    }
    
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, pi_number, item')
      .eq('pi_number', piNumber)
      .eq('item', item)
      .single();
    
    if (projectError || !project) {
      return {
        isValid: false,
        message: 'Projeto não encontrado'
      };
    }
    
    // 2. Buscar work_item pelo código
    const { data: workItem, error: itemError } = await supabase
      .from('work_items')
      .select('id, item_code, project_id, current_station_id, status')
      .eq('item_code', itemCode)
      .single();
    
    if (itemError || !workItem) {
      return {
        isValid: false,
        message: 'Item não encontrado no banco de dados'
      };
    }
    
    // 3. Verificar se pertence ao projeto
    if (workItem.project_id !== project.id) {
      return {
        isValid: false,
        message: `Item pertence a outro projeto`
      };
    }

    // 4. Se stationId fornecido, validar estação atual e verificar duplicidade
    if (stationId) {
      // Verificar se o item está na estação correta
      if (workItem.current_station_id !== stationId) {
        // Buscar nome da estação atual para mensagem amigável
        const { data: currentStation } = await supabase
          .from('stations')
          .select('name')
          .eq('id', workItem.current_station_id)
          .single();
          
        const currentStationName = currentStation?.name || workItem.current_station_id;
        
        return {
          isValid: false,
          message: `Item incorreto para este posto.\n\nLocal atual: ${currentStationName}`
        };
      }

      // ✅ EXCEÇÃO: UTI permite reprocessamento, então pulamos verificação de duplicidade
      if (stationId !== 'uti') {
        const { data: existingLog } = await supabase
          .from('production_logs')
          .select('id')
          .eq('work_item_id', workItem.id)
          .eq('station_id', stationId)
          .eq('action', 'FINISH')
          .eq('status', 'OK') // Apenas se aprovado anteriormente
          .limit(1)
          .single();
        
        if (existingLog) {
          return {
            isValid: false,
            message: `Este item já foi processado nesta estação`
          };
        }
      }
    }
    
    // 5. Validação bem-sucedida
    return {
      isValid: true,
      message: 'Item válido',
      item: workItem
    };
  } catch (error: any) {
    console.error('Erro ao validar item:', error);
    return {
      isValid: false,
      message: 'Erro ao validar item: ' + error.message
    };
  }
}
