/**
 * SERVIÇO DE CAPACIDADE
 * 
 * Gerencia a configuração de capacidade dos postos de trabalho,
 * incluindo máquinas, operadores, turnos, e configurações específicas
 * para postos em lote (autoclave, estufa, etc).
 */

import { supabase } from '../config/supabase.js';

// ============================================
// TIPOS E INTERFACES
// ============================================

export interface StationCapacity {
  id: string;
  stationId: string;
  
  // Postos unitários
  machinesCount: number;
  operatorsPerMachine: number;
  shiftsPerDay: number;
  hoursPerShift: number;
  efficiencyFactor: number;
  
  // Postos em lote
  isBatchStation: boolean;
  batchTimeMinutes?: number;
  batchCapacityType?: 'fixed' | 'variable';
  batchDefaultCapacity?: number;
  cyclesPerDay?: number;
  
  // Metadados
  createdAt: string;
  updatedAt: string;
}

export interface CapacityCalculation {
  stationId: string;
  stationName: string;
  dailyCapacityMinutes: number;
  dailyCapacityHours: number;
  isBatchStation: boolean;
  configuration: StationCapacity;
}

// ============================================
// FUNÇÕES PRINCIPAIS
// ============================================

/**
 * Busca todas as configurações de capacidade
 */
export async function getAllCapacities(): Promise<StationCapacity[]> {
  const { data, error } = await supabase
    .from('station_capacity')
    .select('*')
    .order('station_id');

  if (error) throw error;

  return data.map(mapCapacityFromDB);
}

/**
 * Busca configuração de capacidade de um posto específico
 */
export async function getCapacityByStation(stationId: string): Promise<StationCapacity | null> {
  const { data, error } = await supabase
    .from('station_capacity')
    .select('*')
    .eq('station_id', stationId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw error;
  }

  return mapCapacityFromDB(data);
}

/**
 * Cria ou atualiza configuração de capacidade de um posto
 */
export async function upsertCapacity(capacity: Partial<StationCapacity>): Promise<StationCapacity> {
  const dbData = mapCapacityToDB(capacity);

  const { data, error } = await supabase
    .from('station_capacity')
    .upsert(dbData, { onConflict: 'station_id' })
    .select()
    .single();

  if (error) throw error;

  return mapCapacityFromDB(data);
}

/**
 * Atualiza múltiplas configurações de capacidade
 */
export async function bulkUpdateCapacities(capacities: Partial<StationCapacity>[]): Promise<StationCapacity[]> {
  const dbData = capacities.map(mapCapacityToDB);

  const { data, error } = await supabase
    .from('station_capacity')
    .upsert(dbData, { onConflict: 'station_id' })
    .select();

  if (error) throw error;

  return data.map(mapCapacityFromDB);
}

/**
 * Remove configuração de capacidade de um posto
 */
export async function deleteCapacity(stationId: string): Promise<void> {
  const { error } = await supabase
    .from('station_capacity')
    .delete()
    .eq('station_id', stationId);

  if (error) throw error;
}

/**
 * Calcula capacidade diária de um posto (em minutos)
 */
export async function calculateDailyCapacity(stationId: string): Promise<number> {
  const { data, error } = await supabase
    .rpc('calculate_daily_capacity', { p_station_id: stationId });

  if (error) throw error;

  return data || 480; // fallback 8h
}

/**
 * Calcula capacidade de todos os postos com detalhes
 */
export async function calculateAllCapacities(): Promise<CapacityCalculation[]> {
  // Buscar todos os postos
  const { data: stations, error: stationsError } = await supabase
    .from('stations')
    .select('id, name')
    .order('id');

  if (stationsError) throw stationsError;

  // Buscar capacidades
  const capacities = await getAllCapacities();
  const capacityMap = new Map(capacities.map(c => [c.stationId, c]));

  // Calcular para cada posto
  const results: CapacityCalculation[] = [];

  for (const station of stations) {
    const capacity = capacityMap.get(station.id);
    
    if (!capacity) {
      // Se não tem configuração, usa padrão
      results.push({
        stationId: station.id,
        stationName: station.name,
        dailyCapacityMinutes: 480, // 8h
        dailyCapacityHours: 8,
        isBatchStation: false,
        configuration: {
          id: '',
          stationId: station.id,
          machinesCount: 1,
          operatorsPerMachine: 1,
          shiftsPerDay: 1,
          hoursPerShift: 8,
          efficiencyFactor: 0.85,
          isBatchStation: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      });
      continue;
    }

    // Calcular capacidade
    let dailyMinutes: number;

    if (capacity.isBatchStation) {
      // Posto em lote: capacidade = turnos × horas × 60
      dailyMinutes = capacity.shiftsPerDay * capacity.hoursPerShift * 60;
    } else {
      // Posto unitário: máquinas × operadores × turnos × horas × eficiência × 60
      dailyMinutes = Math.round(
        capacity.machinesCount *
        capacity.operatorsPerMachine *
        capacity.shiftsPerDay *
        capacity.hoursPerShift *
        capacity.efficiencyFactor *
        60
      );
    }

    results.push({
      stationId: station.id,
      stationName: station.name,
      dailyCapacityMinutes: dailyMinutes,
      dailyCapacityHours: dailyMinutes / 60,
      isBatchStation: capacity.isBatchStation,
      configuration: capacity
    });
  }

  return results;
}

/**
 * Valida configuração de capacidade
 */
export function validateCapacity(capacity: Partial<StationCapacity>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!capacity.stationId) {
    errors.push('stationId é obrigatório');
  }

  if (capacity.machinesCount !== undefined && capacity.machinesCount < 1) {
    errors.push('machinesCount deve ser >= 1');
  }

  if (capacity.operatorsPerMachine !== undefined && capacity.operatorsPerMachine < 1) {
    errors.push('operatorsPerMachine deve ser >= 1');
  }

  if (capacity.shiftsPerDay !== undefined && (capacity.shiftsPerDay < 1 || capacity.shiftsPerDay > 3)) {
    errors.push('shiftsPerDay deve estar entre 1 e 3');
  }

  if (capacity.hoursPerShift !== undefined && (capacity.hoursPerShift <= 0 || capacity.hoursPerShift > 24)) {
    errors.push('hoursPerShift deve estar entre 0 e 24');
  }

  if (capacity.efficiencyFactor !== undefined && (capacity.efficiencyFactor <= 0 || capacity.efficiencyFactor > 1)) {
    errors.push('efficiencyFactor deve estar entre 0 e 1');
  }

  if (capacity.isBatchStation) {
    if (!capacity.batchTimeMinutes || capacity.batchTimeMinutes <= 0) {
      errors.push('batchTimeMinutes é obrigatório para postos em lote');
    }

    if (!capacity.batchCapacityType || !['fixed', 'variable'].includes(capacity.batchCapacityType)) {
      errors.push('batchCapacityType deve ser "fixed" ou "variable"');
    }

    if (capacity.batchCapacityType === 'fixed' && (!capacity.batchDefaultCapacity || capacity.batchDefaultCapacity <= 0)) {
      errors.push('batchDefaultCapacity é obrigatório para postos com capacidade fixa');
    }

    if (!capacity.cyclesPerDay || capacity.cyclesPerDay < 1) {
      errors.push('cyclesPerDay deve ser >= 1');
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// ============================================
// FUNÇÕES AUXILIARES (MAPEAMENTO)
// ============================================

function mapCapacityFromDB(data: any): StationCapacity {
  return {
    id: data.id,
    stationId: data.station_id,
    machinesCount: data.machines_count,
    operatorsPerMachine: data.operators_per_machine,
    shiftsPerDay: data.shifts_per_day,
    hoursPerShift: parseFloat(data.hours_per_shift),
    efficiencyFactor: parseFloat(data.efficiency_factor),
    isBatchStation: data.is_batch_station,
    batchTimeMinutes: data.batch_time_minutes,
    batchCapacityType: data.batch_capacity_type,
    batchDefaultCapacity: data.batch_default_capacity,
    cyclesPerDay: data.cycles_per_day,
    createdAt: data.created_at,
    updatedAt: data.updated_at
  };
}

function mapCapacityToDB(capacity: Partial<StationCapacity>): any {
  return {
    station_id: capacity.stationId,
    machines_count: capacity.machinesCount,
    operators_per_machine: capacity.operatorsPerMachine,
    shifts_per_day: capacity.shiftsPerDay,
    hours_per_shift: capacity.hoursPerShift,
    efficiency_factor: capacity.efficiencyFactor,
    is_batch_station: capacity.isBatchStation,
    batch_time_minutes: capacity.batchTimeMinutes,
    batch_capacity_type: capacity.batchCapacityType,
    batch_default_capacity: capacity.batchDefaultCapacity,
    cycles_per_day: capacity.cyclesPerDay
  };
}
