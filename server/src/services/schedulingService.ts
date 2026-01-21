import { supabase } from '../config/supabase.js';

// ============================================
// TIPOS E INTERFACES
// ============================================

export interface StationSchedule {
  stationId: string;
  stationName: string;
  orderNumber: string;
  projectId: string;
  projectName: string;
  quantityPieces: number;
  startTime: number; // timestamp
  endTime: number; // timestamp
  durationMinutes: number;
  color?: string;
}

export interface ScheduleConflict {
  stationId: string;
  stationName: string;
  conflictingOrders: string[];
  overlapStart: number;
  overlapEnd: number;
  severity: 'warning' | 'critical';
}

interface StationConfig {
  id: string;
  name: string;
  type: 'unit' | 'batch';
  requiresFullBatch: boolean;
  color: string;
}

// ============================================
// CONFIGURAÇÃO DE ESTAÇÕES
// ============================================

const STATION_FLOW: StationConfig[] = [
  { id: 'bobinagem', name: 'Bobinagem', type: 'unit', requiresFullBatch: false, color: 'bg-blue-500' },
  { id: 'solda-elo', name: 'Solda do Elo', type: 'unit', requiresFullBatch: false, color: 'bg-indigo-500' },
  { id: 'montagem-nucleo', name: 'Montagem Núcleo', type: 'unit', requiresFullBatch: false, color: 'bg-purple-500' },
  { id: 'solda-aluminio', name: 'Solda Alumínio', type: 'unit', requiresFullBatch: false, color: 'bg-pink-500' },
  { id: 'solda-componentes', name: 'Solda Componentes', type: 'unit', requiresFullBatch: false, color: 'bg-red-500' },
  { id: 'montagem-caixa', name: 'Montagem Caixa', type: 'unit', requiresFullBatch: false, color: 'bg-rose-500' },
  { id: 'teste-seco', name: 'Teste a Seco', type: 'unit', requiresFullBatch: false, color: 'bg-orange-500' },
  { id: 'solda-tampa', name: 'Solda Tampa', type: 'unit', requiresFullBatch: false, color: 'bg-amber-500' },
  { id: 'autoclave', name: 'Autoclave', type: 'batch', requiresFullBatch: true, color: 'bg-yellow-500' },
  { id: 'maquina-impregnacao', name: 'Máquina de Impregnação', type: 'batch', requiresFullBatch: true, color: 'bg-lime-500' },
  { id: 'estufa', name: 'Estufa', type: 'batch', requiresFullBatch: true, color: 'bg-green-500' },
  { id: 'laboratorio', name: 'Laboratório', type: 'batch', requiresFullBatch: true, color: 'bg-emerald-500' },
  { id: 'pintura', name: 'Pintura', type: 'batch', requiresFullBatch: true, color: 'bg-teal-500' },
  { id: 'embalagem', name: 'Embalagem', type: 'unit', requiresFullBatch: true, color: 'bg-cyan-500' }
];

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

/**
 * Busca tempo de setup e ciclo de uma estação para um projeto
 */
function getStationTime(stationId: string, stationTimes: any[]): { setupTime: number; cycleTime: number } {
  const stationTime = stationTimes.find((st: any) => st.stationId === stationId);
  return {
    setupTime: stationTime?.setupTime || 0,
    cycleTime: stationTime?.timePerUnit || 10 // Fallback 10 min
  };
}

/**
 * Calcula a duração de um posto
 */
function calculateDuration(
  stationConfig: StationConfig,
  setupTime: number,
  cycleTime: number,
  quantity: number
): number {
  if (stationConfig.type === 'batch') {
    // Postos em lote: tempo fixo (setup + 1 ciclo)
    return setupTime + cycleTime;
  } else {
    // Postos unitários: setup + (ciclo * quantidade)
    return setupTime + (cycleTime * quantity);
  }
}

/**
 * Verifica se há sobreposição entre dois intervalos de tempo
 */
function hasOverlap(start1: number, end1: number, start2: number, end2: number): boolean {
  return start1 < end2 && start2 < end1;
}

/**
 * Encontra o próximo slot disponível para uma estação
 */
function findNextAvailableSlot(
  stationId: string,
  desiredStart: number,
  duration: number,
  existingSchedules: StationSchedule[]
): number {
  // Filtrar schedules dessa estação
  const stationSchedules = existingSchedules
    .filter(s => s.stationId === stationId)
    .sort((a, b) => a.startTime - b.startTime);

  if (stationSchedules.length === 0) {
    return desiredStart;
  }

  let candidateStart = desiredStart;
  const durationMs = duration * 60 * 1000;

  for (const schedule of stationSchedules) {
    const candidateEnd = candidateStart + durationMs;

    // Se não há overlap com este schedule, verificar próximo
    if (candidateEnd <= schedule.startTime) {
      continue;
    }

    // Se há overlap, mover para depois deste schedule
    if (hasOverlap(candidateStart, candidateEnd, schedule.startTime, schedule.endTime)) {
      candidateStart = schedule.endTime;
    }
  }

  return candidateStart;
}

// ============================================
// CÁLCULO DE SCHEDULE
// ============================================

/**
 * Calcula o schedule completo para uma ordem de produção
 */
export function calculateOrderSchedule(
  order: any,
  project: any,
  existingSchedules: StationSchedule[]
): StationSchedule[] {
  const schedules: StationSchedule[] = [];
  const stationTimes = project.station_times || [];
  const quantityBobinas = order.quantityPieces * (project.coils_per_capacitor || 6);
  const quantityPieces = order.quantityPieces;

  // Data de início base (data de início da OP ou hoje)
  let baseStartTime: number;
  if (order.start_date) {
    baseStartTime = new Date(order.start_date).getTime();
  } else if (order.status === 'in-progress') {
    baseStartTime = new Date(order.created_at).getTime();
  } else {
    baseStartTime = Date.now();
  }

  let previousSchedule: StationSchedule | null = null;

  // Percorrer fluxo de estações
  for (let i = 0; i < STATION_FLOW.length; i++) {
    const stationConfig = STATION_FLOW[i];
    if (!stationConfig) continue; // Safety check

    const { setupTime, cycleTime } = getStationTime(stationConfig.id, stationTimes);

    // Determinar quantidade para esta estação
    let quantity = quantityBobinas;
    if (stationConfig.id === 'montagem-nucleo' || i >= STATION_FLOW.findIndex(s => s.id === 'montagem-nucleo')) {
      quantity = quantityPieces; // Após montagem do núcleo, trabalhamos com capacitores
    }

    // Calcular duração
    const durationMinutes = calculateDuration(stationConfig, setupTime, cycleTime, quantity);
    const durationMs = durationMinutes * 60 * 1000;

    // Calcular data de início
    let startTime: number;

    if (i === 0) {
      // BOBINAGEM (Primeiro posto)
      startTime = baseStartTime;
    } else if (stationConfig.type === 'batch' || stationConfig.requiresFullBatch) {
      // POSTOS EM LOTE: Esperam o posto anterior terminar completamente
      if (!previousSchedule) continue; // Safety check
      startTime = previousSchedule.endTime;
    } else {
      // POSTOS SEQUENCIAIS UNITÁRIOS: Começam após a primeira peça do posto anterior
      if (!previousSchedule) continue; // Safety check
      const previousStation = STATION_FLOW[i - 1];
      if (!previousStation) continue; // Safety check
      
      const { cycleTime: prevCycleTime } = getStationTime(previousStation.id, stationTimes);
      
      // Tempo para produzir a primeira peça no posto anterior
      const timeForFirstPiece = prevCycleTime * 60 * 1000;
      startTime = previousSchedule.startTime + timeForFirstPiece;
      
      // CONSTRAINT: Não pode terminar antes do posto anterior terminar
      const tentativeEnd = startTime + durationMs;
      if (tentativeEnd < previousSchedule.endTime) {
        // Ajustar início para terminar junto ou depois
        startTime = previousSchedule.endTime - durationMs;
      }
    }

    // Verificar conflitos e ajustar se necessário
    startTime = findNextAvailableSlot(stationConfig.id, startTime, durationMinutes, existingSchedules);
    const endTime = startTime + durationMs;

    // Criar schedule
    const schedule: StationSchedule = {
      stationId: stationConfig.id,
      stationName: stationConfig.name,
      orderNumber: order.order_number,
      projectId: order.project_id,
      projectName: project.model || 'Desconhecido',
      quantityPieces: order.quantity_pieces,
      startTime,
      endTime,
      durationMinutes,
      color: stationConfig.color
    };

    schedules.push(schedule);
    previousSchedule = schedule;
  }

  return schedules;
}

/**
 * Detecta conflitos entre schedules
 */
export function detectConflicts(schedules: StationSchedule[]): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const stationGroups: { [stationId: string]: StationSchedule[] } = {};

  // Agrupar por estação
  schedules.forEach(schedule => {
    if (!stationGroups[schedule.stationId]) {
      stationGroups[schedule.stationId] = [];
    }
    stationGroups[schedule.stationId].push(schedule);
  });

  // Verificar overlaps em cada estação
  Object.entries(stationGroups).forEach(([stationId, stationSchedules]) => {
    if (!stationSchedules) return; // Safety check
    
    for (let i = 0; i < stationSchedules.length; i++) {
      for (let j = i + 1; j < stationSchedules.length; j++) {
        const s1 = stationSchedules[i];
        const s2 = stationSchedules[j];
        
        if (!s1 || !s2) continue; // Safety check

        if (hasOverlap(s1.startTime, s1.endTime, s2.startTime, s2.endTime)) {
          conflicts.push({
            stationId,
            stationName: s1.stationName,
            conflictingOrders: [s1.orderNumber, s2.orderNumber],
            overlapStart: Math.max(s1.startTime, s2.startTime),
            overlapEnd: Math.min(s1.endTime, s2.endTime),
            severity: 'critical'
          });
        }
      }
    }
  });

  return conflicts;
}

// ============================================
// SERVIÇO PRINCIPAL
// ============================================

/**
 * Calcula o Gantt completo para todas as ordens de produção
 */
export async function calculateGanttSchedule(): Promise<{
  schedules: StationSchedule[];
  conflicts: ScheduleConflict[];
}> {
  try {
    // Buscar todas as OPs ativas (planned, released, in-progress)
    const { data: orders, error: ordersError } = await supabase
      .from('production_orders')
      .select(`
        *,
        projects (
          id,
          pi_number,
          item,
          model,
          customer_name,
          coils_per_capacitor,
          station_times
        )
      `)
      .in('status', ['planned', 'released', 'in-progress'])
      .order('created_at', { ascending: true });

    if (ordersError) throw ordersError;
    if (!orders || orders.length === 0) {
      return { schedules: [], conflicts: [] };
    }

    // Calcular schedules incrementalmente (considerando conflitos)
    const allSchedules: StationSchedule[] = [];

    for (const order of orders) {
      const project = order.projects;
      if (!project) continue;

      const orderSchedules = calculateOrderSchedule(order, project, allSchedules);
      allSchedules.push(...orderSchedules);
    }

    // Detectar conflitos
    const conflicts = detectConflicts(allSchedules);

    return { schedules: allSchedules, conflicts };
  } catch (error) {
    console.error('Erro ao calcular Gantt:', error);
    throw error;
  }
}

/**
 * Valida se uma nova OP causaria conflitos
 */
export async function validateNewOrder(
  projectId: string,
  quantityPieces: number,
  startDate?: string
): Promise<{
  isValid: boolean;
  conflicts: ScheduleConflict[];
  suggestedStartDate?: number;
}> {
  try {
    // Buscar projeto
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (projectError) throw projectError;

    // Buscar schedules existentes
    const { schedules: existingSchedules } = await calculateGanttSchedule();

    // Criar OP temporária
    const tempOrder = {
      order_number: 'TEMP-VALIDATION',
      project_id: projectId,
      quantity_pieces: quantityPieces,
      status: 'planned',
      start_date: startDate || new Date().toISOString(),
      created_at: new Date().toISOString()
    };

    // Calcular schedule da nova OP
    const newSchedules = calculateOrderSchedule(tempOrder, project, existingSchedules);

    // Detectar conflitos
    const allSchedules = [...existingSchedules, ...newSchedules];
    const conflicts = detectConflicts(allSchedules);

    // Filtrar apenas conflitos envolvendo a nova OP
    const relevantConflicts = conflicts.filter(c =>
      c.conflictingOrders.includes('TEMP-VALIDATION')
    );

    return {
      isValid: relevantConflicts.length === 0,
      conflicts: relevantConflicts,
      suggestedStartDate: relevantConflicts.length > 0 && newSchedules[0] ? newSchedules[0].startTime : undefined
    };
  } catch (error) {
    console.error('Erro ao validar nova OP:', error);
    throw error;
  }
}
