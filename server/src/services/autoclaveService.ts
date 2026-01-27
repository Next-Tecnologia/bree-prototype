
import { 
  Project, 
  CreateProjectDTO, 
  MachineConfiguration, 
  AutoclaveSlotItem,
  RailAllocation,
  WindingSpecs,
  AutoclaveCycleType,
  AutoclaveSlot,
  Machine
} from '../types/index.js';
import { supabase } from '../config/supabase.js';

// Constants from PRD
const CART_LENGTH = 1020; // mm
const CARTS_PER_RAIL = 3;

const HEIGHT_GROUPS = [
  { name: 'G1', maxHeight: 375 },
  { name: 'G2', maxHeight: 450 },
  { name: 'G3', maxHeight: 665 },
  { name: 'G4', maxHeight: 875 },
  { name: 'G5', maxHeight: 1085 },
  { name: 'G6', maxHeight: 1340 },
  { name: 'G7', maxHeight: 1555 },
  { name: 'G8', maxHeight: 2500 },
];

export interface LoadRequirement {
  carts: number;
  heightGroup: string;
  maxHeight: number;
}

/**
 * Calculates the number of carts and height group for a project
 */
export function calculateLoad(project: Project | CreateProjectDTO): LoadRequirement {
  let specs: WindingSpecs | undefined;
  let quantityPieces = 0;

  if ('piNumber' in project) {
    specs = project.windingSpecs;
    quantityPieces = project.quantityPieces || 0;
  } else {
    const dto = project as CreateProjectDTO;
    specs = dto.winding_specs;
    quantityPieces = dto.quantity_pieces || 0;
  }
  
  if (!specs || !specs.technicalFeatures) {
    console.warn('Missing winding specs for load calculation. Defaulting to worst case.');
    return { carts: 1, heightGroup: 'G8', maxHeight: 2500 };
  }

  const boxDepthStr = specs.technicalFeatures.boxDepth || '0';
  const boxHeightStr = specs.technicalFeatures.boxHeight || '0';
  
  const boxDepth = parseFloat(boxDepthStr);
  const boxHeight = parseFloat(boxHeightStr);

  if (isNaN(boxDepth) || isNaN(boxHeight) || boxDepth === 0) {
     return { carts: Math.ceil(quantityPieces / 10), heightGroup: 'G8', maxHeight: 2500 };
  }

  const piecesPerRow = Math.floor(CART_LENGTH / boxDepth);
  const piecesPerCart = Math.max(1, piecesPerRow * 2);

  const totalCarts = Math.ceil(quantityPieces / piecesPerCart);

  let group = HEIGHT_GROUPS.find(g => boxHeight <= g.maxHeight);
  if (!group) group = HEIGHT_GROUPS[HEIGHT_GROUPS.length - 1];
  
  const safeGroup = group || { name: 'G8', maxHeight: 2500 };

  return {
    carts: totalCarts,
    heightGroup: safeGroup.name,
    maxHeight: Math.max(boxHeight, safeGroup.maxHeight)
  };
}

function checkFitOnRail(
  railIndex: number, 
  cartHeight: number, 
  railPositions: number[]
): number {
  const railHeight = railPositions[railIndex];
  if (railHeight === undefined) return -1;

  const cartTop = railHeight + cartHeight;
  
  for (let j = railIndex + 1; j < railPositions.length; j++) {
    const nextRailHeight = railPositions[j];
    if (nextRailHeight !== undefined && nextRailHeight < cartTop) {
      return -1; 
    }
  }

  let nextRailHeight = Number.MAX_SAFE_INTEGER;
  for (let j = railIndex + 1; j < railPositions.length; j++) {
    const rh = railPositions[j];
    if (rh !== undefined && rh >= cartTop) {
      nextRailHeight = rh;
      break;
    }
  }
  
  if (nextRailHeight === Number.MAX_SAFE_INTEGER) {
      return 0; 
  }

  return nextRailHeight - cartTop;
}

interface SlotCell {
  occupied: boolean;
  blocked: boolean; 
  cartHeight: number;
}

export function optimizeSlot(
  machineConfig: MachineConfiguration | undefined,
  items: { id: string, quantityCarts: number, cartHeight: number }[]
): { railIndex: number, carts: number, itemId: string }[] | null {
  
  if (!machineConfig) return null;
  const config = machineConfig;
  const railPositions = config.railPositions || [];
  if (railPositions.length === 0) return null;

  const sortedItems = [...items].sort((a, b) => b.cartHeight - a.cartHeight);

  const grid: SlotCell[][] = Array(railPositions.length).fill(null).map(() => 
    Array(CARTS_PER_RAIL).fill(null).map(() => ({ occupied: false, blocked: false, cartHeight: 0 }))
  );

  const finalAllocations: { railIndex: number, carts: number, itemId: string }[] = [];

  for (const item of sortedItems) {
    let cartsRemaining = item.quantityCarts;
    
    while (cartsRemaining > 0) {
      let bestMove: { r: number, d: number, waste: number } | null = null;
      let minWaste = Number.MAX_VALUE;

      for (let r = 0; r < railPositions.length; r++) {
        const waste = checkFitOnRail(r, item.cartHeight, railPositions);
        if (waste === -1) continue;

        for (let d = 0; d < CARTS_PER_RAIL; d++) {
          const row = grid[r];
          if (!row) continue;
          const cell = row[d];
          if (!cell) continue;
          
          if (!cell.occupied && !cell.blocked) {
            const cartTop = (railPositions[r] || 0) + item.cartHeight;
            let collisionAbove = false;
            
            for (let k = r + 1; k < railPositions.length; k++) {
              if ((railPositions[k] || 0) < cartTop) {
                 const kRow = grid[k];
                 if (kRow && kRow[d] && kRow[d].occupied) {
                   collisionAbove = true; 
                   break;
                 }
              }
            }
            
            if (!collisionAbove) {
              if (waste < minWaste) {
                minWaste = waste;
                bestMove = { r, d, waste };
              }
            }
          }
        }
      }

      if (bestMove) {
        const { r, d } = bestMove;
        
        const targetRow = grid[r];
        if (targetRow) {
            const targetCell = targetRow[d];
            if (targetCell) {
                targetCell.occupied = true;
                targetCell.cartHeight = item.cartHeight;
            }
        }
        
        const cartTop = (railPositions[r] || 0) + item.cartHeight;
        for (let k = r + 1; k < railPositions.length; k++) {
          if ((railPositions[k] || 0) < cartTop) {
             const blockRow = grid[k];
             if (blockRow) {
                 const blockCell = blockRow[d];
                 if (blockCell) {
                     blockCell.blocked = true;
                 }
             }
          }
        }
        
        finalAllocations.push({ railIndex: r, carts: 1, itemId: item.id });
        cartsRemaining--;
      } else {
        return null;
      }
    }
  }

  return finalAllocations;
}

// ============================================
// SLOT MANAGER (CP 2.2)
// ============================================

export interface ScheduleResult {
  slotId: string;
  startTime: string;
  endTime: string;
  machineId: string;
  isNewSlot: boolean;
}

/**
 * Finds the best slot for a given load requirement (Just-in-Time + Batching)
 */
export async function findBestSlot(
  load: LoadRequirement,
  cycleType: AutoclaveCycleType,
  targetDate: Date,
  productionOrderId: string,
  earliestStart: Date = new Date()
): Promise<ScheduleResult> {
  
  const { data: machinesData } = await supabase
    .from('machines')
    .select('*')
    .eq('type', 'autoclave')
    .eq('status', 'available');

  if (!machinesData || machinesData.length === 0) throw new Error('No autoclaves available');
  
  // Cast to ensure TS knows configuration is MachineConfiguration
  const machines = machinesData as unknown as Machine[];

  const { data: existingSlots } = await supabase
    .from('autoclave_slots')
    .select(`
      *,
      items:autoclave_slot_items(*)
    `)
    .eq('cycle_type', cycleType)
    .eq('status', 'planned')
    .lte('end_time', targetDate.toISOString())
    .order('end_time', { ascending: false });

  if (existingSlots) {
    for (const slot of existingSlots) {
      const machine = machines.find(m => m.id === slot.machine_id);
      if (!machine || !machine.configuration) continue;

      const currentItems: { id: string, quantityCarts: number, cartHeight: number }[] = [];
      
      const itemIds = slot.items.map((i: any) => i.production_order_id);
      if (itemIds.length > 0) {
        const { data: orders } = await supabase
          .from('production_orders')
          .select(`
            id, 
            quantity_pieces, 
            projects (
              winding_specs
            )
          `)
          .in('id', itemIds);
          
        if (orders) {
          for (const order of orders) {
             const projectData: any = order.projects;
             const projectObj = Array.isArray(projectData) ? projectData[0] : projectData;
             
             const mockProject: CreateProjectDTO = {
               pi_number: 'mock',
               item: 'mock',
               customer_name: 'mock',
               model: 'mock',
               total_coils: 0,
               start_date: '',
               winding_specs: projectObj?.winding_specs,
               quantity_pieces: order.quantity_pieces
             };

             const l = calculateLoad(mockProject);
             
             const existingItem = slot.items.find((i: any) => i.production_order_id === order.id);
             if (!existingItem) continue;

             const totalPieces = order.quantity_pieces || 1;
             const totalCarts = l.carts || 1;
             const piecesPerCart = totalPieces / totalCarts;
             
             const itemCarts = Math.ceil(existingItem.planned_quantity / piecesPerCart);
             
             currentItems.push({
               id: order.id,
               quantityCarts: itemCarts,
               cartHeight: l.maxHeight
             });
          }
        }
      }
      
      currentItems.push({
        id: productionOrderId,
        quantityCarts: load.carts,
        cartHeight: load.maxHeight
      });
      
      const fit = optimizeSlot(machine.configuration, currentItems);
      
      if (fit) {
        return {
          slotId: slot.id,
          startTime: slot.start_time,
          endTime: slot.end_time,
          machineId: slot.machine_id,
          isNewSlot: false
        };
      }
    }
  }

  // Create New Slot (Best Fit + Compaction)
  let bestMachineId = '';
  let minWaste = Number.MAX_VALUE;
  
  const validMachines = machines.filter(m => {
      const config = m.configuration;
      if (!config) return false;
      const railPositions = config.railPositions || [];
      return railPositions.some((_: number, r: number) => checkFitOnRail(r, load.maxHeight, railPositions) !== -1);
  });

  if (validMachines.length === 0) throw new Error('No machine fits this load (too tall?)');

  for (const machine of validMachines) {
    const config = machine.configuration;
    if (!config) continue;
    const railPositions = config!.railPositions || [];
    let machineMinWaste = Number.MAX_VALUE;
    
    for (let r = 0; r < railPositions.length; r++) {
      const w = checkFitOnRail(r, load.maxHeight, railPositions);
      if (w !== -1 && w < machineMinWaste) {
        machineMinWaste = w;
      }
    }
    
    if (machineMinWaste < minWaste) {
      minWaste = machineMinWaste;
      bestMachineId = machine.id;
    }
  }
  
  const bestMachine = machines.find(m => m.id === bestMachineId);
  if (!bestMachine) throw new Error('Failed to find best machine');
  
  const config = bestMachine.configuration;
  const durationMinutes = cycleType === 'secagem' 
    ? (config?.standardTimeDrying || 240)
    : (config?.standardTimeImpregnation || 360);
    
  // Smart Scheduling (Compaction)
  const { data: lastSlots } = await supabase
    .from('autoclave_slots')
    .select('end_time')
    .eq('machine_id', bestMachineId)
    .order('end_time', { ascending: false })
    .limit(1);
    
  const lastSlotEndStr = lastSlots && lastSlots.length > 0 ? lastSlots[0].end_time : null;
  const machineFreeTime = lastSlotEndStr ? new Date(lastSlotEndStr) : new Date();
  
  const now = new Date();
  const absoluteMinStart = new Date(Math.max(machineFreeTime.getTime(), now.getTime(), earliestStart.getTime()));
  
  // JIT vs Compaction
  // If we can start ASAP (compact to previous slot), we do it.
  const finalStart = absoluteMinStart;
  const finalEnd = new Date(finalStart.getTime() + durationMinutes * 60000);
  
  const { data: newSlot, error } = await supabase
    .from('autoclave_slots')
    .insert({
      machine_id: bestMachineId,
      start_time: finalStart.toISOString(),
      end_time: finalEnd.toISOString(),
      cycle_type: cycleType,
      status: 'planned'
    })
    .select()
    .single();
    
  if (error || !newSlot) throw error;
  
  return {
    slotId: newSlot.id,
    startTime: newSlot.start_time,
    endTime: newSlot.end_time,
    machineId: newSlot.machine_id,
    isNewSlot: true
  };
}

/**
 * Reserves quota in a slot for an OP
 */
export async function reserveQuota(
  slotId: string,
  productionOrderId: string,
  quantity: number
): Promise<void> {
  await supabase
    .from('autoclave_slot_items')
    .insert({
      slot_id: slotId,
      production_order_id: productionOrderId,
      planned_quantity: quantity,
      rail_allocation: {} 
    });
}
