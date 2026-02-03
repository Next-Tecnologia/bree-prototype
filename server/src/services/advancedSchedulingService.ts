/**
 * SERVIÇO DE SCHEDULING AVANÇADO
 * 
 * Implementa o sistema avançado de planejamento de produção com:
 * - Persistência de schedules no banco de dados
 * - Fluxo contínuo (pipeline) entre postos
 * - Controle de capacidade e ocupação diária
 * - SUPORTE A PROCESSOS MULTI-DIA
 * - Validação de conflitos
 */

import { supabase } from '../config/supabase.js';
import { calculateDailyCapacity } from './capacityService.js';
import * as autoclaveService from './autoclaveService.js';

// ============================================
// TIPOS E INTERFACES
// ============================================

export interface ProductionSchedule {
  id: string;
  productionOrderId: string;
  stationId: string;
  scheduledDate: string; // DATE
  plannedStart: string; // TIMESTAMPTZ
  plannedEnd: string; // TIMESTAMPTZ
  plannedQuantity: number;
  plannedDurationMinutes: number;
  capacityUsedPercent: number;
  sequenceOrder: number;
  status: 'planned' | 'in-progress' | 'completed' | 'delayed' | 'cancelled';
  actualStart?: string;
  actualEnd?: string;
  actualDurationMinutes?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyStationLoad {
  id: string;
  stationId: string;
  loadDate: string;
  totalCapacityMinutes: number;
  allocatedMinutes: number;
  availableMinutes: number;
  occupationPercent: number;
  projectsCount: number;
  ordersCount: number;
  updatedAt: string;
}

export interface ScheduleRequest {
  productionOrderId: string;
  startDate?: string;
  priority?: number;
}

export interface ScheduleResult {
  schedules: ProductionSchedule[];
  conflicts: ScheduleConflict[];
  warnings: string[];
}

export interface ScheduleConflict {
  stationId: string;
  stationName: string;
  date: string;
  reason: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  affectedOrders: string[];
}

interface StationConfig {
  id: string;
  name: string;
  order: number;
}

// ============================================
// CONFIGURAÇÃO DE ESTAÇÕES
// ============================================

const STATION_FLOW: StationConfig[] = [
  { id: 'bobinagem', name: 'Bobinagem', order: 0 },
  { id: 'solda-elo', name: 'Solda do Elo', order: 1 },
  { id: 'montagem-nucleo', name: 'Montagem Núcleo', order: 2 },
  { id: 'solda-aluminio', name: 'Solda Alumínio', order: 3 },
  { id: 'solda-componentes', name: 'Solda Componentes', order: 4 },
  { id: 'montagem-caixa', name: 'Montagem Caixa', order: 5 },
  { id: 'teste-seco', name: 'Teste a Seco', order: 6 },
  { id: 'solda-tampa', name: 'Solda Tampa', order: 7 },
  { id: 'autoclave', name: 'Autoclave', order: 8 },
  { id: 'maquina-impregnacao', name: 'Máquina de Impregnação', order: 9 },
  { id: 'estufa', name: 'Estufa', order: 10 },
  { id: 'laboratorio', name: 'Laboratório', order: 11 },
  { id: 'pintura', name: 'Pintura', order: 12 },
  { id: 'embalagem', name: 'Embalagem', order: 13 }
];

const BATCH_STATIONS = ['autoclave', 'maquina-impregnacao', 'estufa', 'laboratorio', 'pintura'];

// ============================================
// FUNÇÕES PRINCIPAIS
// ============================================

/**
 * CP 3.1: Cria planejamento completo usando AUTOCLAVE COMO PIVÔ
 * 
 * FLUXO:
 * 1. Aloca slot de autoclave (JIT baseado em due_date)
 * 2. Agenda postos PRÉ-AUTOCLAVE de forma REVERSA
 * 3. Agenda postos PÓS-AUTOCLAVE de forma FORWARD
 * 4. Respeita lógica de elo fusível e tipo de ciclo
 */
export async function scheduleProductionOrder(request: ScheduleRequest): Promise<ScheduleResult> {
  // Desestruturação removida para evitar warning de variáveis não usadas
  // Acesso direto via request.productionOrderId, request.startDate, request.priority
  const { productionOrderId } = request;

  // 1. Buscar dados da OP e projeto
  const { data: order, error: orderError } = await supabase
    .from('production_orders')
    .select(`
      *,
      projects (
        id,
        pi_number,
        item,
        model,
        station_times,
        coils_per_capacitor,
        autoclave_cycle_type,
        has_fuse_link,
        winding_specs
      )
    `)
    .eq('id', productionOrderId)
    .single();

  if (orderError) throw orderError;
  if (!order || !order.projects) throw new Error('Ordem de produção ou projeto não encontrado');

  const project = order.projects as any;
  
  // 🔥 CP 3.1: LOGS DE DEBUG
  console.log('📊 [DEBUG] Dados do Projeto para Agendamento:');
  console.log('  - PI:', project.pi_number, '-', project.item);
  console.log('  - autoclave_cycle_type:', project.autoclave_cycle_type);
  console.log('  - has_fuse_link:', project.has_fuse_link);
  
  // 🔥 CP 3.1: Se projeto tem autoclave_cycle_type, usar agendamento com pivô
  if (project.autoclave_cycle_type) {
    console.log('✅ [AGENDAMENTO] Usando fluxo com AUTOCLAVE COMO PIVÔ');
    return await scheduleWithAutoclaveAsPivot(order, project, request.startDate, request.priority || 0);
  }
  
  // Caso contrário, usar agendamento forward tradicional (fallback)
  console.log('⚠️ [AGENDAMENTO] Usando fluxo TRADICIONAL (fallback) - autoclave_cycle_type não definido');
  return await scheduleForwardTraditional(order, project, request.startDate, request.priority || 0);
}

/**
 * CP 3.1: NOVA FUNÇÃO - Agendamento com Autoclave como Pivô Central
 */
async function scheduleWithAutoclaveAsPivot(
  order: any,
  project: any,
  _startDate: string | undefined,
  _priority: number
): Promise<ScheduleResult> {
  const allSchedules: ProductionSchedule[] = [];
  const conflicts: ScheduleConflict[] = [];
  const warnings: string[] = [];
  
  // ✅ CORREÇÃO: Tracker interno para evitar ocupação >100%
  // Rastreia minutos já alocados neste agendamento (antes de salvar no banco)
  // key: `${stationId}-${date}`, value: minutos alocados
  const internalAllocationTracker: Map<string, number> = new Map();
  
  const productionOrderId = order.id;
  const quantityCapacitors = order.quantity_pieces;
  const coilsPerCapacitor = project.coils_per_capacitor || 6;
  const stationTimes = project.station_times || [];
  const hasFuseLink = project.has_fuse_link || false;
  const autoclaveCycleType = project.autoclave_cycle_type;
  
  // 1. CALCULAR CARGA DA AUTOCLAVE
  const projectForLoad = {
    ...project,
    quantity_pieces: quantityCapacitors,
    winding_specs: project.winding_specs
  };
  const loadRequirement = autoclaveService.calculateLoad(projectForLoad);
  
  console.log('🔥 CP 3.1: Calculando carga autoclave:', loadRequirement);
  
  // 2. CALCULAR JANELA DE DEADLINE
  const dueDate = order.due_date ? new Date(order.due_date) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const deadlineLatest = new Date(dueDate);
  deadlineLatest.setDate(deadlineLatest.getDate() - 5); // due_date - 5 dias
  const deadlineEarliest = new Date(deadlineLatest);
  deadlineEarliest.setDate(deadlineEarliest.getDate() - 15); // deadline_latest - 15 dias
  
  console.log('📅 [AUTOCLAVE] Janela de deadline calculada:');
  console.log(`   - Due Date: ${dueDate.toISOString()}`);
  console.log(`   - Deadline Earliest: ${deadlineEarliest.toISOString()}`);
  console.log(`   - Deadline Latest: ${deadlineLatest.toISOString()}`);
  
  // ✅ CORREÇÃO: allocateCapacitorsWithSharing é o ÚNICO responsável por:
  // - Buscar carrinhos incompletos e compartilhar
  // - Criar novos slots APENAS para o saldo
  // - Registrar em autoclave_slot_items
  // - Criar carrinhos em autoclave_carts
  
  console.log('🛒 [AUTOCLAVE] Iniciando alocação unificada (compartilhamento + slots)...');
  
  const cartResult = await autoclaveService.allocateCapacitorsWithSharing(
    productionOrderId,
    loadRequirement,
    autoclaveCycleType,
    deadlineEarliest,
    deadlineLatest,
    quantityCapacitors
  );
  
  console.log('✅ [AUTOCLAVE] Resultado da alocação:');
  console.log(`   - Carrinhos usados: ${cartResult.cartsUsed}`);
  console.log(`   - Compartilhados: ${cartResult.sharedCarts}`);
  console.log(`   - Novos: ${cartResult.newCarts}`);
  console.log(`   - Total alocado: ${cartResult.totalAllocated} capacitores`);
  
  // ✅ Construir autoclaveSlotResult a partir do cartResult para manter compatibilidade
  // Agrupar alocações por slotId para obter as datas dos slots
  const slotIds: string[] = [...new Set(
    cartResult.allocations
      .map(a => a.slotId)
      .filter((id): id is string => id !== undefined && id !== null)
  )];
  
  // Buscar informações dos slots
  const { data: slotsData } = await supabase
    .from('autoclave_slots')
    .select('id, machine_id, start_time, end_time')
    .in('id', slotIds.length > 0 ? slotIds : ['00000000-0000-0000-0000-000000000000']);
  
  const { data: machinesData } = await supabase
    .from('machines')
    .select('id, name')
    .ilike('type', '%autoclave%');
  
  const autoclaveSlotResult = {
    allocations: (slotsData || []).map(slot => {
      const machine = machinesData?.find((m: any) => m.id === slot.machine_id);
      const quantity = cartResult.allocations
        .filter(a => a.slotId === slot.id)
        .reduce((sum, a) => sum + a.quantity, 0);
      const carts = cartResult.allocations.filter(a => a.slotId === slot.id).length;
      
      return {
        slotId: slot.id,
        startTime: slot.start_time,
        endTime: slot.end_time,
        machineId: slot.machine_id,
        machineName: machine?.name || 'Autoclave',
        quantity,
        carts,
        isNewSlot: true,
        railAllocation: []
      };
    }),
    totalAllocated: cartResult.totalAllocated
  };
  
  console.log('🔥 CP 3.1: Slots de autoclave alocados:', autoclaveSlotResult);
  
  // 4. CRIAR FLUXO DE ESTAÇÕES (considerando elo fusível e tipo de ciclo)
  const fullFlow = buildStationFlow(hasFuseLink, autoclaveCycleType);
  const autoclaveIndex = fullFlow.findIndex(s => s.id === 'autoclave');
  
  if (autoclaveIndex === -1) {
    throw new Error('Autoclave não encontrada no fluxo');
  }
  
  const preAutoclaveStations = fullFlow.slice(0, autoclaveIndex); // Antes da autoclave
  const postAutoclaveStations = fullFlow.slice(autoclaveIndex + 1); // Depois da autoclave
  
  // 5. CRIAR SCHEDULES PARA AUTOCLAVE (uma para cada alocação)
  for (const allocation of autoclaveSlotResult.allocations) {
    const autoclaveStart = new Date(allocation.startTime);
    const autoclaveEnd = new Date(allocation.endTime);
    
    // Dividir em segmentos diários para evitar overflow no banco e permitir visualização correta
    const loopStart = new Date(autoclaveStart);
    loopStart.setHours(0,0,0,0);
    const loopEnd = new Date(autoclaveEnd);
    loopEnd.setHours(0,0,0,0);
    
    for (let d = new Date(loopStart); d <= loopEnd; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split('T')[0] as string;
        
        // Limites do dia atual
        const dayStart = new Date(d);
        dayStart.setHours(0,0,0,0);
        const dayEnd = new Date(d);
        dayEnd.setHours(23,59,59,999);
        
        // Calcular interseção (minutos neste dia)
        const effectiveStart = autoclaveStart > dayStart ? autoclaveStart : dayStart;
        const effectiveEnd = autoclaveEnd < dayEnd ? autoclaveEnd : dayEnd;
        
        const durationMillis = effectiveEnd.getTime() - effectiveStart.getTime();
        const durationMinutes = Math.max(0, Math.ceil(durationMillis / 60000));
        
        if (durationMinutes <= 0) continue;
        
        // Calcular % de ocupação (Base 24h = 1440 min)
        const capacityUsedPercent = Math.min(100, (durationMinutes / 1440) * 100);

        const schedule: ProductionSchedule = {
            id: '',
            productionOrderId,
            stationId: 'autoclave',
            notes: allocation.slotId, // Link com o slot físico
            scheduledDate: dateStr,
            plannedStart: effectiveStart.toISOString(),
            plannedEnd: effectiveEnd.toISOString(),
            plannedQuantity: allocation.quantity, // Repete a quantidade (referência)
            plannedDurationMinutes: durationMinutes,
            capacityUsedPercent: capacityUsedPercent,
            sequenceOrder: autoclaveIndex,
            status: 'planned',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        allSchedules.push(schedule);
    }
  }
  
  // ✅ ORDENAR alocações por startTime para processar em ordem cronológica
  const sortedAllocations = [...autoclaveSlotResult.allocations].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );
  
  if (sortedAllocations.length === 0) {
    throw new Error('Nenhuma alocação de autoclave encontrada');
  }
  
  // 6. AGENDAR PRÉ-AUTOCLAVE POR LOTE (cada lote termina antes do seu ciclo de autoclave)
  // ✅ CORREÇÃO PRINCIPAL: Iterar sobre CADA alocação de autoclave, não apenas a primeira!
  // Isso distribui a produção para que cada lote fique pronto próximo do seu ciclo
  
  console.log(`📦 [PRÉ-AUTOCLAVE] Distribuindo produção em ${sortedAllocations.length} lote(s)...`);
  
  for (let allocIndex = 0; allocIndex < sortedAllocations.length; allocIndex++) {
    const allocation = sortedAllocations[allocIndex];
    if (!allocation) continue;
    
    // Quantidade de peças DESTE LOTE (não total!)
    const batchQuantityCapacitors = allocation.quantity;
    const batchQuantityCoils = batchQuantityCapacitors * coilsPerCapacitor;
    
    // Data limite: início deste ciclo de autoclave
    const batchAutoclaveStart = new Date(allocation.startTime);
    
    console.log(`  📦 Lote ${allocIndex + 1}: ${batchQuantityCapacitors} capacitores (${batchQuantityCoils} bobinas) para autoclave em ${batchAutoclaveStart.toISOString()}`);
    
    // Ponto de partida para JIT reverso deste lote
    let currentEndTime = new Date(batchAutoclaveStart);
    
    // Loop reverso: Solda-Tampa → Montagem → Bobinagem (de trás para frente)
    for (let i = preAutoclaveStations.length - 1; i >= 0; i--) {
      const station = preAutoclaveStations[i];
      if (!station) continue;
      
      const stationTime = stationTimes.find((st: any) => st.stationId === station.id);
      const timePerUnit = stationTime?.timePerUnit || 10;
      const setupTime = stationTime?.setupTime || 0;
      const isBatchStation = BATCH_STATIONS.includes(station.id);
      
      // ✅ Quantidade DESTE LOTE (não total!)
      // Postos antes de montagem-núcleo trabalham com bobinas, depois com capacitores
      const montagemIndex = STATION_FLOW.findIndex(s => s.id === 'montagem-nucleo');
      let quantity = (station.order < montagemIndex) 
        ? batchQuantityCoils 
        : batchQuantityCapacitors;
      
      // Calcular duração para ESTE LOTE
      let totalDurationMinutes: number;
      if (isBatchStation) {
        totalDurationMinutes = setupTime + timePerUnit;
      } else {
        totalDurationMinutes = setupTime + (timePerUnit * quantity);
      }
      
      // Calcular capacidade diária
      const dailyCapacity = await calculateDailyCapacity(station.id);
      
      // Criar schedules de trás para frente (BACKWARD) para ESTE LOTE
      const stationSchedules = await createMultiDaySchedulesBackward(
        productionOrderId,
        station.id,
        currentEndTime, // targetEndDate - quando DEVE terminar (antes da autoclave deste lote)
        totalDurationMinutes,
        quantity,
        dailyCapacity,
        station.order,
        internalAllocationTracker // ✅ Passar tracker interno
      );
      
      allSchedules.push(...stationSchedules);
      
      // ✅ Atualizar tracker interno com os minutos alocados
      for (const sch of stationSchedules) {
        const trackerKey = `${sch.stationId}-${sch.scheduledDate}`;
        const current = internalAllocationTracker.get(trackerKey) || 0;
        internalAllocationTracker.set(trackerKey, current + sch.plannedDurationMinutes);
      }
      
      // Log para debug
      if (stationSchedules.length > 0) {
        const firstSch = stationSchedules[0];
        const lastSch = stationSchedules[stationSchedules.length - 1];
        console.log(`    → ${station.name}: ${quantity} unidades, ${firstSch?.scheduledDate} até ${lastSch?.scheduledDate}`);
      }
      
      // Atualizar para próxima iteração (reversa)
      // O próximo posto (mais à esquerda) deve terminar ANTES deste começar
      if (stationSchedules.length > 0 && stationSchedules[0]) {
        currentEndTime = new Date(stationSchedules[0].plannedStart);
      }
    }
  }
  
  console.log(`✅ [PRÉ-AUTOCLAVE] Produção distribuída em ${sortedAllocations.length} lotes!`);
  
  // 7. AGENDAR PÓS-AUTOCLAVE (FORWARD - EM LOTES POR CICLO DE AUTOCLAVE)
  // ✅ CORREÇÃO: Processar cada lote de autoclave separadamente
  // As peças só ficam disponíveis para pós-autoclave quando o ciclo respectivo TERMINA
  
  console.log(`📦 [PÓS-AUTOCLAVE] Processando ${sortedAllocations.length} lotes de autoclave...`);
  
  for (const allocation of sortedAllocations) {
    const batchEndTime = new Date(allocation.endTime); // Quando este lote sai da autoclave
    const batchQuantity = allocation.quantity; // Quantas peças saem neste lote
    
    console.log(`  📦 Lote: ${batchQuantity} peças disponíveis em ${batchEndTime.toISOString()}`);
    
    let currentStartTime = new Date(batchEndTime);
    
    for (let i = 0; i < postAutoclaveStations.length; i++) {
      const station = postAutoclaveStations[i];
      if (!station) continue;
      
      const stationTime = stationTimes.find((st: any) => st.stationId === station.id);
      const timePerUnit = stationTime?.timePerUnit || 10;
      const setupTime = stationTime?.setupTime || 0;
      const isBatchStation = BATCH_STATIONS.includes(station.id);
      
      // Quantidade = apenas este lote (não todas as peças!)
      const quantity = batchQuantity;
      
      // Calcular duração para este lote
      let totalDurationMinutes: number;
      if (isBatchStation) {
        totalDurationMinutes = setupTime + timePerUnit;
      } else {
        totalDurationMinutes = setupTime + (timePerUnit * quantity);
      }
      
      // Criar schedules multi-dia para este lote
      const dailyCapacity = await calculateDailyCapacity(station.id);
      const stationSchedules = await createMultiDaySchedules(
        productionOrderId,
        station.id,
        currentStartTime,
        totalDurationMinutes,
        quantity,
        dailyCapacity,
        autoclaveIndex + 1 + i,
        undefined, // maxDailyMinutes
        internalAllocationTracker // ✅ Passar tracker interno
      );
      
      allSchedules.push(...stationSchedules);
      
      // ✅ Atualizar tracker interno com os minutos alocados
      for (const sch of stationSchedules) {
        const trackerKey = `${sch.stationId}-${sch.scheduledDate}`;
        const current = internalAllocationTracker.get(trackerKey) || 0;
        internalAllocationTracker.set(trackerKey, current + sch.plannedDurationMinutes);
      }
      
      // Warnings para alta ocupação
      for (const sch of stationSchedules) {
        if (sch.capacityUsedPercent > 90) {
          warnings.push(`${station.name} (${sch.scheduledDate}): ocupação ${Math.round(sch.capacityUsedPercent)}%`);
        }
      }
      
      // Atualizar para próximo posto (dentro deste lote)
      const lastSchedule = stationSchedules[stationSchedules.length - 1];
      if (lastSchedule) {
        currentStartTime = new Date(lastSchedule.plannedEnd);
      }
    }
  }
  
  // 8. SALVAR SCHEDULES
  const savedSchedules = await saveSchedules(allSchedules);
  
  // 9. ATUALIZAR OP
  if (allSchedules.length > 0) {
    const sortedSchedules = [...allSchedules].sort((a, b) => 
      new Date(a.plannedStart).getTime() - new Date(b.plannedStart).getTime()
    );
    
    const firstSchedule = sortedSchedules[0];
    const lastSchedule = sortedSchedules[sortedSchedules.length - 1];
    
    if (firstSchedule && lastSchedule) {
      await supabase
        .from('production_orders')
        .update({
          is_scheduled: true,
          planned_start_date: firstSchedule.scheduledDate,
          planned_end_date: lastSchedule.scheduledDate
        })
        .eq('id', productionOrderId);
    }
  }
  
  return {
    schedules: savedSchedules,
    conflicts,
    warnings
  };
}

/**
 * CP 3.1: Constrói fluxo de estações considerando condições do projeto
 */
function buildStationFlow(hasFuseLink: boolean, autoclaveCycleType: string): StationConfig[] {
  const flow: StationConfig[] = [];
  
  // PRÉ-AUTOCLAVE
  flow.push({ id: 'bobinagem', name: 'Bobinagem', order: 0 });
  
  // Condicional: Solda do Elo (apenas se TEM elo fusível)
  if (hasFuseLink) {
    flow.push({ id: 'solda-elo', name: 'Solda do Elo', order: 1 });
  }
  
  flow.push({ id: 'montagem-nucleo', name: 'Montagem Núcleo', order: 2 });
  flow.push({ id: 'solda-aluminio', name: 'Solda Alumínio', order: 3 });
  flow.push({ id: 'solda-componentes', name: 'Solda Componentes', order: 4 });
  flow.push({ id: 'montagem-caixa', name: 'Montagem Caixa', order: 5 });
  flow.push({ id: 'teste-seco', name: 'Teste a Seco', order: 6 });
  flow.push({ id: 'solda-tampa', name: 'Solda Tampa', order: 7 });
  
  // PIVÔ
  flow.push({ id: 'autoclave', name: 'Autoclave', order: 8 });
  
  // PÓS-AUTOCLAVE
  // Condicional: Máquina de Impregnação (apenas se ciclo = 'secagem')
  if (autoclaveCycleType === 'secagem') {
    flow.push({ id: 'maquina-impregnacao', name: 'Máquina de Impregnação', order: 9 });
  }
  
  flow.push({ id: 'estufa', name: 'Estufa', order: 10 });
  flow.push({ id: 'laboratorio', name: 'Laboratório', order: 11 });
  flow.push({ id: 'pintura', name: 'Pintura', order: 12 });
  flow.push({ id: 'embalagem', name: 'Embalagem', order: 13 });
  
  // Reindexar orders
  return flow.map((s, idx) => ({ ...s, order: idx }));
}

/**
 * FALLBACK: Agendamento forward tradicional (para projetos sem autoclave_cycle_type)
 */
async function scheduleForwardTraditional(
  order: any,
  project: any,
  startDate: string | undefined,
  priority: number
): Promise<ScheduleResult> {
  const productionOrderId = order.id;
  const stationTimes = project.station_times || [];
  const coilsPerCapacitor = project.coils_per_capacitor || 6;
  const quantityCapacitors = order.quantity_pieces;
  const quantityCoils = quantityCapacitors * coilsPerCapacitor;

  // 2. Determinar data de início
  const baseStartTime = startDate ? new Date(startDate) : new Date();
  baseStartTime.setHours(8, 0, 0, 0);

  // 3. Calcular schedules para cada posto
  const allSchedules: ProductionSchedule[] = [];
  const conflicts: ScheduleConflict[] = [];
  const warnings: string[] = [];

  // Manter tracking do fim do posto anterior (para dependências)
  let previousStationEnd: Date = baseStartTime;
  let previousStationStart: Date = baseStartTime;

  for (let i = 0; i < STATION_FLOW.length; i++) {
    const station = STATION_FLOW[i];
    if (!station) continue;
    
    // Buscar tempo do projeto para este posto
    const stationTime = stationTimes.find((st: any) => st.stationId === station.id);
    const timePerUnit = stationTime?.timePerUnit || 10;
    const setupTime = stationTime?.setupTime || 0;
    const isBatchStation = BATCH_STATIONS.includes(station.id);

    // Buscar capacidade do posto (da configuração)
    const dailyCapacity = await calculateDailyCapacity(station.id);

    // Determinar quantidade para este posto
    let quantity = quantityCoils;
    if (station.order >= STATION_FLOW.findIndex(s => s.id === 'montagem-nucleo')) {
      quantity = quantityCapacitors;
    }

    // Calcular duração total (USANDO TEMPO DO PROJETO, não da capacidade!)
    let totalDurationMinutes: number;
    if (isBatchStation) {
      // Posto em lote: setup + tempo do lote (do projeto!)
      totalDurationMinutes = setupTime + timePerUnit;
    } else {
      // Posto unitário: setup + (tempo × quantidade)
      totalDurationMinutes = setupTime + (timePerUnit * quantity);
    }

    // Calcular hora de início baseado no posto anterior
    let stationStartTime: Date;
    let maxDailyMinutes: number | undefined = undefined;
    
    if (i === 0) {
      // Primeiro posto: começa na data base
      stationStartTime = new Date(baseStartTime);
    } else {
      const prevStation = STATION_FLOW[i - 1];
      if (!prevStation) continue;
      
      const prevIsBatch = BATCH_STATIONS.includes(prevStation.id);

      if (isBatchStation || prevIsBatch) {
        // Transição envolvendo lote: SEQUENCIAL
        stationStartTime = new Date(previousStationEnd);
      } else {
        // Transição unitário → unitário: PIPELINE (Fluxo Contínuo)
        
        const prevTimePerUnit = stationTimes.find((st: any) => st.stationId === prevStation.id)?.timePerUnit || 10;
        
        // Ratio de consumo (ex: 1 capacitor precisa de 6 bobinas)
        let ratio = 1;
        if (station.id === 'montagem-nucleo') {
          ratio = coilsPerCapacitor;
        }

        // 1. Momento mais cedo possível (após primeira peça)
        const lagMinutes = prevTimePerUnit * ratio;
        const startByFirstPiece = new Date(previousStationStart.getTime() + lagMinutes * 60 * 1000);

        // 2. Estratégia de Alisamento (Stretching)
        // Se o posto atual for mais rápido que o anterior, esticamos a produção (reduzindo a carga diária)
        // para começar cedo (baixo estoque) mas terminar junto com o anterior (fluxo contínuo).
        
        const effectiveDailyCapacity = dailyCapacity > 0 ? dailyCapacity : 480;
        const daysAtFullSpeed = Math.ceil(totalDurationMinutes / effectiveDailyCapacity);
        const tentativeEndMillis = startByFirstPiece.getTime() + (daysAtFullSpeed * 24 * 60 * 60 * 1000);
        
        if (tentativeEndMillis < previousStationEnd.getTime()) {
          // Posto mais rápido: calcular nova intensidade diária
          const availableTimeMillis = previousStationEnd.getTime() - startByFirstPiece.getTime();
          // Converter para dias (arredondando para cima para garantir cobertura)
          // Mínimo de 1 dia
          const availableDays = Math.max(1, Math.ceil(availableTimeMillis / (24 * 60 * 60 * 1000)));
          
          // Nova meta diária (minutos)
          maxDailyMinutes = Math.ceil(totalDurationMinutes / availableDays);
        }

        stationStartTime = startByFirstPiece;
      }
    }

    // ============================================
    // NOVA LÓGICA: DISTRIBUIR EM MÚLTIPLOS DIAS
    // ============================================
    
    const stationSchedules = await createMultiDaySchedules(
      productionOrderId,
      station.id,
      stationStartTime,
      totalDurationMinutes,
      quantity,
      dailyCapacity,
      priority || 0,
      maxDailyMinutes // Passar limite calculado
    );

    // Adicionar aos schedules
    allSchedules.push(...stationSchedules);

    // Calcular warnings para alta ocupação
    for (const sch of stationSchedules) {
      if (sch.capacityUsedPercent > 90) {
        warnings.push(`${station.name} (${sch.scheduledDate}): ocupação ${Math.round(sch.capacityUsedPercent)}%`);
      }
    }

    // Atualizar tracking para próximo posto
    if (stationSchedules.length > 0) {
      const lastSchedule = stationSchedules[stationSchedules.length - 1];
      const firstSchedule = stationSchedules[0];
      if (lastSchedule && firstSchedule) {
        previousStationEnd = new Date(lastSchedule.plannedEnd);
        previousStationStart = new Date(firstSchedule.plannedStart);
      }
    }
  }

  // 4. Salvar TODOS os schedules no banco
  const savedSchedules = await saveSchedules(allSchedules);

  // 5. Atualizar OP com datas
  if (allSchedules.length > 0) {
    const firstSchedule = allSchedules[0];
    const lastSchedule = allSchedules[allSchedules.length - 1];
    
    await supabase
      .from('production_orders')
      .update({
        is_scheduled: true,
        planned_start_date: firstSchedule?.scheduledDate || null,
        planned_end_date: lastSchedule?.scheduledDate || null
      })
      .eq('id', productionOrderId);
  }

  return {
    schedules: savedSchedules,
    conflicts,
    warnings
  };
}

/**
 * NOVA FUNÇÃO: Cria schedules distribuídos em múltiplos dias
 * 
 * Se o processo cabe em 1 dia → 1 schedule
 * Se o processo NÃO cabe → múltiplos schedules, um por dia
 */

/**
 * ✅ NOVA FUNÇÃO: Cria schedules de trás para frente (BACKWARD)
 * 
 * Para agendamento JIT reverso PRÉ-AUTOCLAVE:
 * - Recebe targetEndDate (quando DEVE terminar)
 * - Cria os dias de trás para frente
 * - Garante que o último dia termine exatamente na targetEndDate
 * 
 * ✅ CORREÇÃO: Usar while loop para evitar loop infinito quando dia está cheio
 */
async function createMultiDaySchedulesBackward(
  productionOrderId: string,
  stationId: string,
  targetEndDate: Date, // Quando DEVE terminar
  totalDurationMinutes: number,
  quantity: number,
  dailyCapacity: number,
  sequenceOrder: number,
  internalTracker?: Map<string, number> // ✅ NOVO: Tracker interno de alocações
): Promise<ProductionSchedule[]> {
  
  const schedules: ProductionSchedule[] = [];
  let remainingMinutes = totalDurationMinutes;
  let remainingQuantity = quantity;
  
  // Se não há capacidade configurada, usar 8h padrão
  const effectiveDailyCapacity = dailyCapacity > 0 ? dailyCapacity : 480;
  
  // ✅ CORREÇÃO: Usar while loop com data móvel (de trás para frente)
  // Começar do targetEndDate e ir voltando no tempo
  let currentDate = new Date(targetEndDate);
  currentDate.setHours(0, 0, 0, 0);
  
  let safetyCounter = 0;
  const MAX_ITERATIONS = 365;
  
  while (remainingMinutes > 0 && safetyCounter < MAX_ITERATIONS) {
    safetyCounter++;
    
    const dateStr = currentDate.toISOString().split('T')[0] as string;
    const trackerKey = `${stationId}-${dateStr}`;
    
    // Buscar minutos já alocados neste dia (do banco)
    const { data: existingSchedules } = await supabase
      .from('production_schedules')
      .select('planned_duration_minutes')
      .eq('station_id', stationId)
      .eq('scheduled_date', dateStr)
      .in('status', ['planned', 'in-progress']);

    const dbAllocatedMinutes = (existingSchedules || []).reduce(
      (sum, s) => sum + (s.planned_duration_minutes || 0), 
      0
    );
    
    // ✅ CORREÇÃO: Somar minutos do banco + minutos já alocados internamente
    const internalAllocated = internalTracker ? (internalTracker.get(trackerKey) || 0) : 0;
    const allocatedMinutes = dbAllocatedMinutes + internalAllocated;

    const availableMinutes = Math.max(0, effectiveDailyCapacity - allocatedMinutes);
    
    if (availableMinutes <= 0) {
      // Dia cheio, voltar mais um dia (para trás no tempo)
      console.log(`⚠️ [BACKWARD] ${stationId} dia ${dateStr} cheio (${allocatedMinutes}min), voltando...`);
      currentDate.setDate(currentDate.getDate() - 1);
      continue;
    }
    
    // Quanto usar neste dia
    const minutesToUse = Math.min(remainingMinutes, availableMinutes);
    
    if (minutesToUse <= 0) {
      currentDate.setDate(currentDate.getDate() - 1);
      continue;
    }
    
    // Calcular horários
    const dayStart = new Date(currentDate);
    dayStart.setHours(8, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + minutesToUse * 60 * 1000);
    
    // Calcular % de ocupação
    let capacityUsedPercent = effectiveDailyCapacity > 0 
      ? (minutesToUse / effectiveDailyCapacity) * 100 
      : 0;
    capacityUsedPercent = Math.min(100, capacityUsedPercent);
    
    // Calcular quantidade proporcional
    let dayQuantity = 0;
    if (remainingMinutes <= minutesToUse) {
      dayQuantity = remainingQuantity;
    } else {
      const proportion = minutesToUse / totalDurationMinutes;
      dayQuantity = Math.floor(quantity * proportion);
      dayQuantity = Math.min(dayQuantity, remainingQuantity);
    }

    // Criar schedule
    const schedule: ProductionSchedule = {
      id: '',
      productionOrderId,
      stationId,
      scheduledDate: dateStr,
      plannedStart: dayStart.toISOString(),
      plannedEnd: dayEnd.toISOString(),
      plannedQuantity: dayQuantity,
      plannedDurationMinutes: minutesToUse,
      capacityUsedPercent: Math.round(capacityUsedPercent * 100) / 100,
      sequenceOrder,
      status: 'planned',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    schedules.push(schedule);
    
    remainingMinutes -= minutesToUse;
    remainingQuantity -= dayQuantity;
    
    // Voltar mais um dia para continuar alocando (se necessário)
    currentDate.setDate(currentDate.getDate() - 1);
  }
  
  if (safetyCounter >= MAX_ITERATIONS) {
    console.error(`❌ [BACKWARD] Limite de ${MAX_ITERATIONS} iterações atingido para ${stationId}!`);
  }

  // Ordenar por data crescente para retornar na ordem correta
  schedules.sort((a, b) => 
    new Date(a.plannedStart).getTime() - new Date(b.plannedStart).getTime()
  );

  return schedules;
}

async function createMultiDaySchedules(
  productionOrderId: string,
  stationId: string,
  desiredStart: Date,
  totalDurationMinutes: number,
  quantity: number,
  dailyCapacity: number,
  sequenceOrder: number,
  maxDailyMinutes?: number,
  internalTracker?: Map<string, number> // ✅ NOVO: Tracker interno de alocações
): Promise<ProductionSchedule[]> {
  
  const schedules: ProductionSchedule[] = [];
  let remainingMinutes = totalDurationMinutes;
  let remainingQuantity = quantity; // Controlar saldo de peças
  
  let currentDate = new Date(desiredStart);
  currentDate.setHours(8, 0, 0, 0);
  
  // Se não há capacidade configurada, usar 8h padrão
  const effectiveDailyCapacity = dailyCapacity > 0 ? dailyCapacity : 480;
  
  let dayIndex = 0;
  
  while (remainingMinutes > 0) {
    const dateStr = currentDate.toISOString().split('T')[0] as string;
    const trackerKey = `${stationId}-${dateStr}`;
    
    // Buscar minutos já alocados neste dia (do banco)
    const { data: existingSchedules } = await supabase
      .from('production_schedules')
      .select('planned_duration_minutes')
      .eq('station_id', stationId)
      .eq('scheduled_date', dateStr)
      .in('status', ['planned', 'in-progress']);

    const dbAllocatedMinutes = (existingSchedules || []).reduce(
      (sum, s) => sum + (s.planned_duration_minutes || 0), 
      0
    );
    
    // ✅ CORREÇÃO: Somar minutos do banco + minutos já alocados internamente
    const internalAllocated = internalTracker ? (internalTracker.get(trackerKey) || 0) : 0;
    const allocatedMinutes = dbAllocatedMinutes + internalAllocated;

    const availableMinutes = Math.max(0, effectiveDailyCapacity - allocatedMinutes);
    
    if (availableMinutes <= 0) {
      // Dia cheio, pular para o próximo
      currentDate.setDate(currentDate.getDate() + 1);
      currentDate.setHours(8, 0, 0, 0);
      continue;
    }
    
    // Quanto usar neste dia (respeitando limite de alisamento se houver)
    let minutesToUse = Math.min(remainingMinutes, availableMinutes);
    
    if (maxDailyMinutes) {
      minutesToUse = Math.min(minutesToUse, maxDailyMinutes);
    }
    
    // Calcular horários
    const dayStart = new Date(currentDate);
    if (dayIndex === 0) {
      // Primeiro dia: usar hora desejada se não for antes de 8h
      const desiredHours = desiredStart.getHours();
      if (desiredHours >= 8) {
        dayStart.setHours(desiredHours, desiredStart.getMinutes(), 0, 0);
      }
    }
    
    const dayEnd = new Date(dayStart.getTime() + minutesToUse * 60 * 1000);
    
    // Calcular % de ocupação neste dia
    // ✅ LIMITAR A 100% para evitar overflow no banco (NUMERIC(5,2) max = 999.99)
    let capacityUsedPercent = effectiveDailyCapacity > 0 
      ? (minutesToUse / effectiveDailyCapacity) * 100 
      : 0;
    
    // Para processos multi-dia (como autoclave), cada dia deve ser 100%
    capacityUsedPercent = Math.min(100, capacityUsedPercent);
    
    // Calcular quantidade proporcional (COM CORREÇÃO DE SALDO)
    let dayQuantity = 0;
    if (remainingMinutes <= minutesToUse) {
      // Último bloco: usa tudo que sobrou
      dayQuantity = remainingQuantity;
    } else {
      // Bloco intermediário: usa proporção arredondada para baixo
      const proportion = minutesToUse / totalDurationMinutes;
      dayQuantity = Math.floor(quantity * proportion);
      // Proteção: não usar mais que o disponível
      dayQuantity = Math.min(dayQuantity, remainingQuantity);
    }

    // Criar schedule para este dia
    const schedule: ProductionSchedule = {
      id: '',
      productionOrderId,
      stationId,
      scheduledDate: dateStr,
      plannedStart: dayStart.toISOString(),
      plannedEnd: dayEnd.toISOString(),
      plannedQuantity: dayQuantity,
      plannedDurationMinutes: minutesToUse,
      capacityUsedPercent: Math.round(capacityUsedPercent * 100) / 100,
      sequenceOrder,
      status: 'planned',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    schedules.push(schedule);
    
    remainingMinutes -= minutesToUse;
    remainingQuantity -= dayQuantity;
    
    currentDate.setDate(currentDate.getDate() + 1);
    currentDate.setHours(8, 0, 0, 0);
    dayIndex++;
    
    // Limite de segurança: máximo 365 dias
    if (dayIndex > 365) {
      console.warn(`Limite de 365 dias atingido para ${stationId}`);
      break;
    }
  }

  return schedules;
}

/**
 * Salva múltiplos schedules no banco
 */
async function saveSchedules(schedules: ProductionSchedule[]): Promise<ProductionSchedule[]> {
  if (schedules.length === 0) return [];
  
  const dbData = schedules.map(mapScheduleToDB);

  const { data, error } = await supabase
    .from('production_schedules')
    .insert(dbData)
    .select();

  if (error) throw error;

  return (data || []).map(mapScheduleFromDB);
}

/**
 * Busca schedules de uma OP
 */
export async function getSchedulesByOrder(productionOrderId: string): Promise<ProductionSchedule[]> {
  const { data, error } = await supabase
    .from('production_schedules')
    .select('*')
    .eq('production_order_id', productionOrderId)
    .order('planned_start');

  if (error) throw error;

  const schedules = (data || []).map(mapScheduleFromDB);
  return await enrichAutoclaveSchedules(schedules);
}

/**
 * Busca TODOS os schedules de ordens ativas (para o Gantt geral)
 */
export async function getAllActiveSchedules(): Promise<ProductionSchedule[]> {
  // Buscar IDs de ordens ativas
  const { data: activeOrders } = await supabase
    .from('production_orders')
    .select('id')
    .in('status', ['planned', 'in-progress']);
    
  if (!activeOrders || activeOrders.length === 0) return [];
  
  const orderIds = activeOrders.map(o => o.id);
  
  const { data, error } = await supabase
    .from('production_schedules')
    .select('*')
    .in('production_order_id', orderIds)
    .in('status', ['planned', 'in-progress'])
    .order('planned_start');

  if (error) throw error;

  const schedules = (data || []).map(mapScheduleFromDB);
  return await enrichAutoclaveSchedules(schedules);
}

/**
 * Helper para enriquecer schedules de autoclave com o nome da máquina
 * Resolve o problema de visualização no Grid de Ocupação
 */
async function enrichAutoclaveSchedules(schedules: ProductionSchedule[]): Promise<ProductionSchedule[]> {
  const autoclaveSchedules = schedules.filter(s => s.stationId === 'autoclave');
  if (autoclaveSchedules.length === 0) return schedules;

  // Extract unique Slot IDs from notes
  const slotIds = [...new Set(
    autoclaveSchedules
      .map(s => s.notes)
      .filter(notes => notes && notes.length > 10) // Basic validation for UUID
  )];

  if (slotIds.length === 0) return schedules;

  // Fetch slots
  const { data: slots } = await supabase
    .from('autoclave_slots')
    .select('id, machine_id')
    .in('id', slotIds);

  if (!slots || slots.length === 0) return schedules;

  // Fetch machines
  const machineIds = [...new Set(slots.map(s => s.machine_id))];
  const { data: machines } = await supabase
    .from('machines')
    .select('id, name')
    .in('id', machineIds);

  if (!machines) return schedules;

  // Create lookup map: SlotID -> MachineName
  const slotMachineMap: Record<string, string> = {};
  slots.forEach(slot => {
    const machine = machines.find((m: any) => m.id === slot.machine_id);
    if (machine) {
      slotMachineMap[slot.id] = machine.name;
    }
  });

  // Update schedules
  return schedules.map(s => {
    if (s.stationId === 'autoclave' && s.notes && slotMachineMap[s.notes]) {
      return {
        ...s,
        stationId: `autoclave-${slotMachineMap[s.notes]}`
      };
    }
    return s;
  });
}

/**
 * Busca ocupação diária de um posto em um período
 */
export async function getDailyLoads(
  stationId?: string,
  startDate?: string,
  endDate?: string
): Promise<DailyStationLoad[]> {
  let query = supabase.from('daily_station_load').select('*');

  if (stationId) query = query.eq('station_id', stationId);
  if (startDate) query = query.gte('load_date', startDate);
  if (endDate) query = query.lte('load_date', endDate);

  const { data, error } = await query.order('load_date');

  if (error) throw error;

  return (data || []).map(mapLoadFromDB);
}

/**
 * Busca ocupação de todos os postos para um período (para o grid)
 * ESPECIAL: Para autoclaves, mostra ocupação por máquina individual
 */
export async function getOccupationGrid(startDate: string, endDate: string): Promise<{
  [stationId: string]: { [date: string]: DailyStationLoad };
}> {
  const loads = await getDailyLoads(undefined, startDate, endDate);

  const grid: { [stationId: string]: { [date: string]: DailyStationLoad } } = {};

  for (const load of loads) {
    if (!grid[load.stationId]) {
      grid[load.stationId] = {};
    }
    grid[load.stationId][load.loadDate] = load;
  }
  
  // ✅ ESPECIAL: Calcular ocupação por máquina individual para autoclaves
  const autoclaveLoads = await getAutoclaveOccupationByMachine(startDate, endDate);
  
  // Adicionar ao grid com chaves específicas (autoclave-AC1, autoclave-AC2, etc.)
  if (autoclaveLoads) {
    for (const [machineKey, dateLoads] of Object.entries(autoclaveLoads as any)) {
      if (dateLoads) {
        // @ts-ignore
        grid[machineKey] = dateLoads as { [date: string]: DailyStationLoad };
      }
    }
  }
  
  // Remover a linha agregada "autoclave" se existir (vamos mostrar as individuais)
  if (grid['autoclave']) {
    delete grid['autoclave'];
  }

  return grid;
}

/**
 * Calcula ocupação individual de cada autoclave
 */
async function getAutoclaveOccupationByMachine(
  startDate: string, 
  endDate: string
): Promise<{ [machineKey: string]: { [date: string]: DailyStationLoad } }> {
  
  // Buscar todas as autoclaves
  const { data: machines } = await supabase
    .from('machines')
    .select('id, name')
    .ilike('type', '%autoclave%')
    .eq('status', 'available');
    
  if (!machines || machines.length === 0) return {};
  
  // Buscar slots de autoclave no período com seus schedules
  const { data: slots } = await supabase
    .from('autoclave_slots')
    .select(`
      id,
      machine_id,
      start_time,
      end_time,
      items:autoclave_slot_items (
        production_order_id,
        planned_quantity
      )
    `)
    .lt('start_time', endDate)    // Slot COMEÇA antes do FIM do período
    .gt('end_time', startDate)    // Slot TERMINA depois do INÍCIO do período
    .in('status', ['planned', 'in-progress']);
    
  if (!slots || slots.length === 0) {
    console.log('⚠️ Nenhum slot de autoclave encontrado no período', startDate, 'até', endDate);
    return {};
  }
  
  console.log(`📊 ${slots.length} slot(s) de autoclave encontrados`);
  
  // Buscar schedules de autoclave relacionados aos slots
  const orderIds = slots.flatMap((slot: any) => 
    (slot.items || []).map((item: any) => item.production_order_id)
  ).filter(Boolean);
  
  let schedules: any[] = [];
  if (orderIds.length > 0) {
    const { data: schedulesData } = await supabase
      .from('production_schedules')
      .select('*')
      .eq('station_id', 'autoclave')
      .in('production_order_id', orderIds)
      .gte('scheduled_date', startDate)
      .lte('scheduled_date', endDate)
      .in('status', ['planned', 'in-progress']);
      
    schedules = schedulesData || [];
  }
  
  console.log(`📊 ${schedules.length} schedule(s) de autoclave encontrados`);
  
  const result: { [machineKey: string]: { [date: string]: DailyStationLoad } } = {};
  
  // Inicializar estrutura para cada autoclave
  for (const machine of machines) {
    const machineKey = `autoclave-${machine.name}`;
    result[machineKey] = {};
  }

  // Tracker para evitar somar o mesmo slot múltiplas vezes no mesmo dia
  const slotTracker: Record<string, Set<string>> = {};
  
  // Mapear cada schedule para sua máquina através dos slots
  for (const schedule of schedules) {
    let relatedSlot = null;

    // 1. Tentar encontrar pelo ID gravado nas notas (solução definitiva para duplicidade)
    if (schedule.notes && schedule.notes.length > 10) {
        relatedSlot = slots.find((s: any) => s.id === schedule.notes);
    }

    // 2. Fallback: Heurística de OP + Horário (para registros antigos)
    if (!relatedSlot) {
      relatedSlot = slots.find((slot: any) => {
        const hasOrder = (slot.items || []).some((item: any) => 
          item.production_order_id === schedule.production_order_id
        );
        
        if (!hasOrder) return false;
        
        // Comparar timestamps com pequena tolerância
        const slotStart = new Date(slot.start_time).getTime();
        const scheduleStart = new Date(schedule.planned_start).getTime();
        
        return Math.abs(slotStart - scheduleStart) < 1000;
      });
    }
    
    if (!relatedSlot) {
      console.warn(`⚠️ Slot não encontrado para schedule ${schedule.id}`);
      continue;
    }
    
    const machineId = relatedSlot.machine_id;
    const machine = machines.find(m => m.id === machineId);
    
    if (!machine) {
      console.warn(`⚠️ Máquina ${machineId} não encontrada`);
      continue;
    }
    
    const machineKey = `autoclave-${machine.name}`;
    
    // Como os schedules já são salvos quebrados por dia no banco,
    // podemos processar cada registro diretamente para a data correspondente.
    const date = schedule.scheduled_date;
    const durationMinutes = schedule.planned_duration_minutes || 0;

    // Garantir que a chave da máquina existe
    if (!result[machineKey]) {
      result[machineKey] = {};
    }
    
    // Criar entrada se não existir - verificar se machineKey existe primeiro
    if (result[machineKey]) {
      const machineEntry = result[machineKey];
      if (machineEntry && !machineEntry[date]) {
          machineEntry[date] = {
              id: `${machineKey}-${date}`,
            stationId: machineKey,
            loadDate: date,
            totalCapacityMinutes: 1440, // Capacidade diária total (24h) para Autoclave
            allocatedMinutes: 0,
            availableMinutes: 1440,
            occupationPercent: 0,
            projectsCount: 0,
            ordersCount: 0,
              updatedAt: new Date().toISOString()
          };
      }
    }
    
    // Acumular carga APENAS se este slot ainda não foi contabilizado neste dia
    const trackerKey = `${machineKey}-${date}`;
    if (!slotTracker[trackerKey]) slotTracker[trackerKey] = new Set();
    
    // ✅ Verificação de segurança para evitar erro "possibly undefined"
    const machineLoad = result[machineKey]?.[date];
    if (machineLoad && !slotTracker[trackerKey].has(relatedSlot.id)) {
        machineLoad.allocatedMinutes += durationMinutes;
        slotTracker[trackerKey].add(relatedSlot.id);
    }
    
    if (machineLoad) {
      machineLoad.ordersCount += 1;
    }
  }
  
  // Calcular percentuais
  for (const machineKey of Object.keys(result)) {
    const machineData = result[machineKey];
    if (!machineData) continue; // ✅ Guard clause para evitar erro "possibly undefined"
    
    for (const date of Object.keys(machineData)) {
      const load = machineData[date];
      if (load) {
        load.availableMinutes = load.totalCapacityMinutes - load.allocatedMinutes;
        load.occupationPercent = load.totalCapacityMinutes > 0
          ? (load.allocatedMinutes / load.totalCapacityMinutes) * 100
          : 0;
      }
    }
  }
  
  return result;
}

/**
 * Busca projetos planejados para um posto em um dia específico
 */
export async function getProjectsForStationDay(stationId: string, date: string): Promise<any[]> {
  const { data, error } = await supabase
    .from('production_schedules')
    .select(`
      *,
      production_orders (
        id,
        order_number,
        quantity_pieces,
        projects (
          pi_number,
          item,
          model,
          customer_name
        )
      )
    `)
    .eq('station_id', stationId)
    .eq('scheduled_date', date)
    .in('status', ['planned', 'in-progress'])
    .order('sequence_order');

  if (error) throw error;

  return (data || []).map((item: any) => {
    const order = item.production_orders;
    return {
      schedule: mapScheduleFromDB(item),
      order: order || null,
      project: (order && order.projects) ? order.projects : null
    };
  });
}

/**
 * Replaneja uma OP movendo a data de início
 */
export async function rescheduleOrder(
  productionOrderId: string,
  newStartDate: string
): Promise<ScheduleResult> {
  // 1. Deletar schedules antigos
  await supabase
    .from('production_schedules')
    .delete()
    .eq('production_order_id', productionOrderId);

  // 2. Criar novo planejamento
  return await scheduleProductionOrder({
    productionOrderId,
    startDate: newStartDate
  });
}

/**
 * Deleta planejamento de uma OP
 */
export async function deleteSchedule(productionOrderId: string): Promise<void> {
  const { error } = await supabase
    .from('production_schedules')
    .delete()
    .eq('production_order_id', productionOrderId);

  if (error) throw error;

  // Atualizar OP
  await supabase
    .from('production_orders')
    .update({
      is_scheduled: false,
      planned_start_date: null,
      planned_end_date: null
    })
    .eq('id', productionOrderId);
}

// ============================================
// FUNÇÕES AUXILIARES (MAPEAMENTO)
// ============================================

function mapScheduleFromDB(data: any): ProductionSchedule {
  return {
    id: data.id,
    productionOrderId: data.production_order_id,
    stationId: data.station_id,
    scheduledDate: data.scheduled_date,
    plannedStart: data.planned_start,
    plannedEnd: data.planned_end,
    plannedQuantity: data.planned_quantity,
    plannedDurationMinutes: data.planned_duration_minutes,
    capacityUsedPercent: parseFloat(data.capacity_used_percent),
    sequenceOrder: data.sequence_order,
    status: data.status,
    actualStart: data.actual_start,
    actualEnd: data.actual_end,
    actualDurationMinutes: data.actual_duration_minutes,
    notes: data.notes,
    createdAt: data.created_at,
    updatedAt: data.updated_at
  };
}

function mapScheduleToDB(schedule: ProductionSchedule): any {
  return {
    production_order_id: schedule.productionOrderId,
    station_id: schedule.stationId,
    scheduled_date: schedule.scheduledDate,
    planned_start: schedule.plannedStart,
    planned_end: schedule.plannedEnd,
    planned_quantity: schedule.plannedQuantity,
    planned_duration_minutes: schedule.plannedDurationMinutes,
    capacity_used_percent: schedule.capacityUsedPercent,
    sequence_order: schedule.sequenceOrder,
    status: schedule.status,
    actual_start: schedule.actualStart,
    actual_end: schedule.actualEnd,
    actual_duration_minutes: schedule.actualDurationMinutes,
    notes: schedule.notes
  };
}

function mapLoadFromDB(data: any): DailyStationLoad {
  return {
    id: data.id,
    stationId: data.station_id,
    loadDate: data.load_date,
    totalCapacityMinutes: data.total_capacity_minutes,
    allocatedMinutes: data.allocated_minutes,
    availableMinutes: data.available_minutes,
    occupationPercent: parseFloat(data.occupation_percent),
    projectsCount: data.projects_count,
    ordersCount: data.orders_count,
    updatedAt: data.updated_at
  };
}
