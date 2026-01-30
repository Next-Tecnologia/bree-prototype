
import { 
  Project, 
  CreateProjectDTO, 
  MachineConfiguration, 
  AutoclaveSlotItem,
  RailAllocation,
  WindingSpecs,
  AutoclaveCycleType,
  AutoclaveSlot,
  Machine,
  CartAllocation,
  AutoclaveCart
} from '../types/index.js';
import { supabase } from '../config/supabase.js';
import * as autoclaveCartService from './autoclaveCartService.js';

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
  piecesPerCart: number; // ✅ Adicionado: peças por carrinho (calculado)
  totalCapacitors: number; // ✅ Adicionado: total de capacitores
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
  
  console.log('🔍 [CARGA AUTOCLAVE] Iniciando cálculo de carga:');
  console.log('  - Quantidade de peças:', quantityPieces);
  
  if (!specs || !specs.technicalFeatures) {
    console.warn('⚠️ Missing winding specs for load calculation. Defaulting to worst case.');
    return { carts: 1, heightGroup: 'G8', maxHeight: 2500, piecesPerCart: 10, totalCapacitors: quantityPieces };
  }

  const boxDepthStr = specs.technicalFeatures.boxDepth || '0';
  const boxHeightStr = specs.technicalFeatures.boxHeight || '0';
  
  console.log('  - boxDepth (string):', boxDepthStr);
  console.log('  - boxHeight (string):', boxHeightStr);
  
  const boxDepth = parseFloat(boxDepthStr);
  const boxHeight = parseFloat(boxHeightStr);
  
  console.log('  - boxDepth (parsed):', boxDepth);
  console.log('  - boxHeight (parsed):', boxHeight);

  if (isNaN(boxDepth) || isNaN(boxHeight) || boxDepth === 0) {
    console.warn('⚠️ Dimensões inválidas. Usando fallback.');
    return { carts: Math.ceil(quantityPieces / 10), heightGroup: 'G8', maxHeight: 2500, piecesPerCart: 10, totalCapacitors: quantityPieces };
  }

  const piecesPerRow = Math.floor(CART_LENGTH / boxDepth);
  const piecesPerCart = Math.max(1, piecesPerRow * 2);

  const totalCarts = Math.ceil(quantityPieces / piecesPerCart);

  let group = HEIGHT_GROUPS.find(g => boxHeight <= g.maxHeight);
  if (!group) group = HEIGHT_GROUPS[HEIGHT_GROUPS.length - 1];
  
  const safeGroup = group || { name: 'G8', maxHeight: 2500 };
  
  console.log('  - Peças por fileira:', piecesPerRow);
  console.log('  - Peças por carrinho:', piecesPerCart);
  console.log('  - Total de carrinhos:', totalCarts);
  console.log('  - Grupo de altura:', safeGroup.name);
  console.log('  - Altura máxima:', Math.max(boxHeight, safeGroup.maxHeight));

  return {
    carts: totalCarts,
    heightGroup: safeGroup.name,
    maxHeight: Math.max(boxHeight, safeGroup.maxHeight),
    piecesPerCart: piecesPerCart,
    totalCapacitors: quantityPieces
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
  
  // ✅ Altura máxima da autoclave (do teto)
  const maxAutoclaveHeight = config.height || 2500;

  // Ordenar por altura DECRESCENTE (carrinhos mais altos primeiro = melhor tetris)
  const sortedItems = [...items].sort((a, b) => b.cartHeight - a.cartHeight);

  // Grid: [trilho][posição_no_trilho] = célula
  // Cada célula rastreia ocupação E a altura do topo do carrinho
  const grid: SlotCell[][] = Array(railPositions.length).fill(null).map(() => 
    Array(CARTS_PER_RAIL).fill(null).map(() => ({ occupied: false, blocked: false, cartHeight: 0 }))
  );

  const finalAllocations: { railIndex: number, carts: number, itemId: string }[] = [];

  for (const item of sortedItems) {
    let cartsRemaining = item.quantityCarts;
    
    console.log(`🔧 [TETRIS] Item ${item.id}: alocando ${item.quantityCarts} carrinhos de ${item.cartHeight}mm`);
    
    while (cartsRemaining > 0) {
      let bestMove: { r: number, d: number, waste: number } | null = null;
      let minWaste = Number.MAX_VALUE;

      for (let r = 0; r < railPositions.length; r++) {
        const railHeight = railPositions[r] || 0;
        const cartTop = railHeight + item.cartHeight;
        
        // ✅ VALIDAÇÃO 1: Carrinho NÃO pode ultrapassar teto da autoclave
        if (cartTop > maxAutoclaveHeight) {
          continue; // Trilho muito alto para este carrinho
        }
        
        // Calcular desperdício (espaço perdido até o próximo trilho acima)
        let nextRailHeight = maxAutoclaveHeight; // Se não houver trilho acima, usar teto
        for (let j = r + 1; j < railPositions.length; j++) {
          const rh = railPositions[j];
          if (rh !== undefined && rh >= cartTop) {
            nextRailHeight = rh;
            break;
          }
        }
        const waste = nextRailHeight - cartTop;
        
        for (let d = 0; d < CARTS_PER_RAIL; d++) {
          const row = grid[r];
          if (!row) continue;
          const cell = row[d];
          if (!cell) continue;
          
          if (cell.occupied || cell.blocked) continue;
          
          // ✅ VALIDAÇÃO 2: Verificar colisão com carrinhos JÁ ALOCADOS na mesma coluna
          let hasCollision = false;
          
          // Verificar carrinhos em trilhos ABAIXO (se o topo deles invade nosso espaço)
          for (let k = r - 1; k >= 0; k--) {
            const kRow = grid[k];
            if (!kRow) continue;
            const kCell = kRow[d];
            if (!kCell || !kCell.occupied) continue;
            
            const lowerRailHeight = railPositions[k] || 0;
            const lowerCartTop = lowerRailHeight + kCell.cartHeight;
            
            // Se o topo do carrinho de baixo está ACIMA do nosso trilho = colisão
            if (lowerCartTop > railHeight) {
              hasCollision = true;
              break;
            }
          }
          
          // Verificar carrinhos em trilhos ACIMA (se nosso topo invade o espaço deles)
          if (!hasCollision) {
            for (let k = r + 1; k < railPositions.length; k++) {
              const kRow = grid[k];
              if (!kRow) continue;
              const kCell = kRow[d];
              if (!kCell || !kCell.occupied) continue;
              
              const upperRailHeight = railPositions[k] || 0;
              
              // Se nosso topo está ACIMA do trilho superior que tem carrinho = colisão
              if (cartTop > upperRailHeight) {
                hasCollision = true;
                break;
              }
            }
          }
          
          if (!hasCollision && waste < minWaste) {
            minWaste = waste;
            bestMove = { r, d, waste };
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
        
        // ✅ MARCAR BLOQUEIO: Trilhos que estão DENTRO do espaço do carrinho
        const cartTop = (railPositions[r] || 0) + item.cartHeight;
        for (let k = r + 1; k < railPositions.length; k++) {
          const upperRailHeight = railPositions[k] || 0;
          // ✅ CORREÇÃO: Só bloqueia se o trilho está ABAIXO do topo do carrinho
          // (ou seja, está DENTRO do espaço ocupado pelo carrinho)
          if (upperRailHeight < cartTop) {
             const blockRow = grid[k];
             if (blockRow) {
                 const blockCell = blockRow[d];
                 if (blockCell && !blockCell.occupied) {
                     blockCell.blocked = true;
                 }
             }
          }
        }
        
        finalAllocations.push({ railIndex: r, carts: 1, itemId: item.id });
        cartsRemaining--;
        
        console.log(`  ✅ Carrinho alocado: trilho ${r} (${railPositions[r]}mm), coluna ${d}, topo em ${(railPositions[r] || 0) + item.cartHeight}mm`);
      } else {
        console.log(`  ❌ Não há espaço para mais carrinhos de ${item.cartHeight}mm`);
        return null;
      }
    }
  }

  console.log(`🎯 [TETRIS] Alocação concluída: ${finalAllocations.length} carrinhos`);
  return finalAllocations;
}

/**
 * Tenta alocar o máximo possível de carrinhos em uma máquina
 * Retorna quantos carrinhos cabem (pode ser parcial)
 */
export function tryPartialFit(
  machineConfig: MachineConfiguration | undefined,
  quantityCarts: number,
  cartHeight: number,
  productionOrderId: string
): number {
  if (!machineConfig) return 0;
  
  // Tentar do máximo até 1 carrinho
  for (let tryCarts = quantityCarts; tryCarts >= 1; tryCarts--) {
    const testFit = optimizeSlot(
      machineConfig,
      [{ id: productionOrderId, quantityCarts: tryCarts, cartHeight }]
    );
    
    if (testFit !== null) {
      return tryCarts; // Máximo que cabe
    }
  }
  
  return 0; // Nada cabe
}

// ============================================
// SLOT MANAGER (CP 2.2)
// ============================================

export interface QuotaAllocation {
  slotId: string;
  startTime: string;
  endTime: string;
  machineId: string;
  machineName: string;
  quantity: number; // Quantidade de peças alocadas neste slot
  carts: number; // Número de carrinhos alocados
  isNewSlot: boolean;
  railAllocation?: any;
}

export interface ScheduleResult {
  allocations: QuotaAllocation[]; // Múltiplas alocações (sistema de cotas)
  totalAllocated: number;
}

/**
 * Finds the best slot for a given load requirement (Just-in-Time + Batching)
 */
export async function findBestSlot(
  load: LoadRequirement,
  cycleType: AutoclaveCycleType,
  targetDate: Date,
  productionOrderId: string,
  earliestStart: Date = new Date(),
  excludedMachineIds: Set<string> = new Set()
): Promise<ScheduleResult> {
  
  const { data: machinesData } = await supabase
    .from('machines')
    .select('*')
    .ilike('type', '%autoclave%')
    .eq('status', 'available');

  if (!machinesData || machinesData.length === 0) {
    console.error('❌ Nenhuma autoclave encontrada! Verifique se existem máquinas com "autoclave" no tipo.');
    throw new Error('No autoclaves available');
  }
  
  console.log(`✅ ${machinesData.length} autoclave(s) encontrada(s):`, machinesData.map(m => m.name));
  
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
      if (excludedMachineIds.has(slot.machine_id)) continue;
      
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
        // Filter fit for THIS item
        const myAllocation = fit.filter(f => f.itemId === productionOrderId);

        // TODO: Calcular quantas peças cabem neste slot existente
        return {
          allocations: [{
            slotId: slot.id,
            startTime: slot.start_time,
            endTime: slot.end_time,
            machineId: slot.machine_id,
            machineName: machine.name,
            quantity: load.carts * 10, // Simplificado: assumir 10 peças/carrinho
            carts: load.carts,
            isNewSlot: false,
            railAllocation: myAllocation
          }],
          totalAllocated: load.carts * 10
        };
      }
    }
  }

  // Create New Slot (Preferir Máquinas Vazias > Best Fit + Compaction)
  let bestMachineId = '';
  let bestScore = -1;
  
  // ✅ Filtrar máquinas excluídas (para splitting)
  const validMachines = machines.filter(m => {
      if (excludedMachineIds.has(m.id)) return false; // Excluir máquinas já usadas
      const config = m.configuration;
      if (!config) return false;
      const railPositions = config.railPositions || [];
      return railPositions.some((_: number, r: number) => checkFitOnRail(r, load.maxHeight, railPositions) !== -1);
  });

  // ✅ CORREÇÃO MULTI-CICLO (BACKWARD): Se todas as máquinas foram usadas no mesmo ciclo,
  // criar NOVO CICLO em data ANTERIOR (para garantir que termine no prazo!)
  // REGRA: Pode produzir ANTES (adiantar), mas NUNCA pode atrasar!
  if (validMachines.length === 0) {
    if (excludedMachineIds.size > 0) {
      console.log(`🔄 [MULTI-CICLO BACKWARD] Todas as ${excludedMachineIds.size} máquinas usadas no ciclo atual`);
      console.log(`🔄 [MULTI-CICLO BACKWARD] Criando CICLO ANTERIOR para ${load.carts} carrinhos restantes...`);
      
      // Buscar quando o ciclo atual COMEÇA (primeiro slot das máquinas excluídas)
      const { data: firstSlots } = await supabase
        .from('autoclave_slots')
        .select('start_time')
        .in('machine_id', Array.from(excludedMachineIds))
        .order('start_time', { ascending: true })
        .limit(1);
      
      const firstSlotStartStr = firstSlots && firstSlots.length > 0 ? firstSlots[0].start_time : null;
      const previousCycleEnd = firstSlotStartStr ? new Date(firstSlotStartStr) : new Date();
      
      console.log(`📅 [MULTI-CICLO BACKWARD] Ciclo anterior deve TERMINAR antes de: ${previousCycleEnd.toISOString()}`);
      
      // Chamar recursivamente SEM excluir máquinas (novo ciclo!)
      // MAS com targetDate ajustado para ANTES do ciclo atual
      return await findBestSlot(
        load,
        cycleType,
        previousCycleEnd,  // Novo targetDate: ANTES do ciclo atual (JIT reverso)
        productionOrderId,
        new Date(0),       // Sem limite mínimo (pode começar o quanto antes for necessário)
        new Set()          // Limpar máquinas excluídas (novo ciclo)
      );
    } else {
      // Nenhuma máquina excluída e nenhuma cabe -> erro real
      throw new Error('No machine fits this load (too tall?)');
    }
  }

  // Verificar quais máquinas estão vazias
  const { data: allSlots } = await supabase
    .from('autoclave_slots')
    .select('machine_id')
    .in('machine_id', validMachines.map(m => m.id))
    .in('status', ['planned', 'in-progress']);
  
  const occupiedMachineIds = new Set((allSlots || []).map(s => s.machine_id));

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
    
    // Score: Máquinas vazias têm score muito alto, depois best fit
    const isEmpty = !occupiedMachineIds.has(machine.id);
    const score = isEmpty 
      ? 1000000 - machineMinWaste  // Máquina vazia: score altíssimo
      : 1000 - machineMinWaste;     // Máquina ocupada: score baseado em desperdício
    
    console.log(`🔍 [SELEÇÃO] ${machine.name}: vazia=${isEmpty}, desperdício=${machineMinWaste}, score=${score}`);
    
    if (score > bestScore) {
      bestScore = score;
      bestMachineId = machine.id;
    }
  }
  
  const bestMachine = machines.find(m => m.id === bestMachineId);
  if (!bestMachine) throw new Error('Failed to find best machine');
  
  // ✅ VALIDAR CAPACIDADE REAL usando optimizeSlot
  console.log(`🔍 [VALIDAÇÃO] Testando se ${load.carts} carrinhos cabem em ${bestMachine.name}...`);
  
  const testFit = optimizeSlot(
    bestMachine.configuration,
    [{ id: productionOrderId, quantityCarts: load.carts, cartHeight: load.maxHeight }]
  );
  
  let fittedCarts: number;
  
  let partialAllocation: any = null;

  if (testFit === null) {
    console.warn(`⚠️ [VALIDAÇÃO] ${load.carts} carrinhos NÃO CABEM todos juntos em ${bestMachine.name}`);
    console.log(`🔍 [VALIDAÇÃO] Calculando fit parcial...`);
    
    // Tentar fit parcial (Loop manual para capturar alocação)
    fittedCarts = 0;
    
    for (let tryCarts = load.carts - 1; tryCarts >= 1; tryCarts--) {
       const fit = optimizeSlot(
         bestMachine.configuration, 
         [{ id: productionOrderId, quantityCarts: tryCarts, cartHeight: load.maxHeight }]
       );
       if (fit) {
           fittedCarts = tryCarts;
           partialAllocation = fit;
           break;
       }
    }
    
    if (fittedCarts === 0) {
      console.error(`❌ [VALIDAÇÃO] NENHUM carrinho cabe em ${bestMachine.name}!`);
      throw new Error(`Load height ${load.maxHeight}mm does not fit in any rail of ${bestMachine.name}`);
    }
    
    console.log(`✅ [VALIDAÇÃO] Fit parcial: cabem ${fittedCarts}/${load.carts} carrinhos em ${bestMachine.name}`);
  } else {
    fittedCarts = testFit.length;
    console.log(`✅ [VALIDAÇÃO] Cabem TODOS os ${fittedCarts} carrinhos em ${bestMachine.name}`);
  }
  
  // ✅ SPLITTING: Se não couber tudo, dividir entre múltiplas máquinas
  if (fittedCarts < load.carts) {
    console.warn(`🔀 [SPLITTING] Divisão necessária: ${fittedCarts}/${load.carts} carrinhos cabem em ${bestMachine.name}`);
    
    // Calcular peças por carrinho
    const piecesPerCart = 10; // Simplificado
    const fittedPieces = fittedCarts * piecesPerCart;
    const remainingCarts = load.carts - fittedCarts;
    const remainingPieces = remainingCarts * piecesPerCart;
    
    console.log(`📦 [SPLITTING] Alocando ${fittedPieces} peças (${fittedCarts} carrinhos) em ${bestMachine.name}`);
    console.log(`📦 [SPLITTING] Restam ${remainingPieces} peças (${remainingCarts} carrinhos) para alocar`);
    
    // Criar slot para a parte que cabe
    const config = bestMachine.configuration;
    const durationMinutes = cycleType === 'secagem' 
      ? (config?.standardTimeDrying || 240)
      : (config?.standardTimeImpregnation || 360);
    
    const bufferDays = config?.bufferDays || 2;
    const idealEnd = new Date(targetDate);
    idealEnd.setDate(idealEnd.getDate() - bufferDays);
    const idealStart = new Date(idealEnd.getTime() - durationMinutes * 60000);
    
    const { data: lastSlotsQuery1 } = await supabase
      .from('autoclave_slots')
      .select('end_time')
      .eq('machine_id', bestMachineId)
      .order('end_time', { ascending: false })
      .limit(1);
      
    const lastSlots1 = lastSlotsQuery1 || [];
    const lastSlotEndStr = lastSlots1.length > 0 ? lastSlots1[0]?.end_time : null;
    const machineFreeTime = lastSlotEndStr ? new Date(lastSlotEndStr) : new Date();
    const now = new Date();
    const absoluteMinStart = new Date(Math.max(machineFreeTime.getTime(), now.getTime(), earliestStart.getTime()));
    
    let finalStart: Date;
    let finalEnd: Date;
    
    if (idealStart >= absoluteMinStart) {
      finalStart = idealStart;
      finalEnd = idealEnd;
    } else {
      finalStart = absoluteMinStart;
      finalEnd = new Date(finalStart.getTime() + durationMinutes * 60000);
    }
    
    const { data: firstSlot, error: firstError } = await supabase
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
      
    if (firstError || !firstSlot) throw firstError;
    
    const firstAllocation: QuotaAllocation = {
      slotId: firstSlot.id,
      startTime: firstSlot.start_time,
      endTime: firstSlot.end_time,
      machineId: firstSlot.machine_id,
      machineName: bestMachine.name,
      quantity: fittedPieces,
      carts: fittedCarts,
      isNewSlot: true,
      railAllocation: partialAllocation // Passar alocação parcial
    };
    
    // Recursão: alocar o restante (excluir a máquina já usada)
    const remainingLoad: LoadRequirement = {
      carts: remainingCarts,
      heightGroup: load.heightGroup,
      maxHeight: load.maxHeight,
      piecesPerCart: load.piecesPerCart || 10,
      totalCapacitors: load.totalCapacitors || 0
    };
    
    console.log(`🔁 [SPLITTING] Recursão: buscando slot para ${remainingCarts} carrinhos restantes...`);
    
    // ✅ Criar novo Set com a máquina atual excluída
    const newExcludedMachines = new Set(excludedMachineIds);
    newExcludedMachines.add(bestMachineId);
    
    console.log(`🚫 [SPLITTING] Excluindo máquinas: ${Array.from(newExcludedMachines).map(id => machines.find(m => m.id === id)?.name || id).join(', ')}`);
    
    // Chamar recursivamente para o restante
    const restResult = await findBestSlot(
      remainingLoad,
      cycleType,
      targetDate,
      productionOrderId,
      earliestStart,
      newExcludedMachines
    );
    
    // Combinar alocações
    return {
      allocations: [firstAllocation, ...restResult.allocations],
      totalAllocated: fittedPieces + restResult.totalAllocated
    };
  }
  
  const config = bestMachine.configuration;
  const durationMinutes = cycleType === 'secagem' 
    ? (config?.standardTimeDrying || 240)
    : (config?.standardTimeImpregnation || 360);
  
  const bufferDays = config?.bufferDays || 2;
  
  // ✅ JIT REAL: Calcular data de início ideal baseada na targetDate
  // Trabalhar de trás para frente (Just-in-Time)
  const idealEnd = new Date(targetDate);
  idealEnd.setDate(idealEnd.getDate() - bufferDays); // Subtrair buffer
  const idealStart = new Date(idealEnd.getTime() - durationMinutes * 60000);
  
  console.log('📅 [JIT] Cálculo de data ideal:');
  console.log('  - Target Date (entrega):', targetDate.toISOString());
  console.log('  - Buffer (dias):', bufferDays);
  console.log('  - Duração ciclo (min):', durationMinutes);
  console.log('  - Início ideal:', idealStart.toISOString());
  console.log('  - Fim ideal:', idealEnd.toISOString());
  
  // Verificar disponibilidade da máquina
  const { data: lastSlotsQuery2 } = await supabase
    .from('autoclave_slots')
    .select('end_time')
    .eq('machine_id', bestMachineId)
    .order('end_time', { ascending: false })
    .limit(1);
    
  const lastSlots2 = lastSlotsQuery2 || [];
  const lastSlotEndStr2 = lastSlots2.length > 0 ? lastSlots2[0]?.end_time : null;
  const machineFreeTime = lastSlotEndStr2 ? new Date(lastSlotEndStr2) : new Date();
  
  const now = new Date();
  const absoluteMinStart = new Date(Math.max(machineFreeTime.getTime(), now.getTime(), earliestStart.getTime()));
  
  // Escolher entre JIT ideal e o mais cedo possível
  let finalStart: Date;
  let finalEnd: Date;
  
  if (idealStart >= absoluteMinStart) {
    // JIT: Pode começar na data ideal
    finalStart = idealStart;
    finalEnd = idealEnd;
    console.log('✅ [JIT] Usando data IDEAL (Just-in-Time)');
  } else {
    // Conflito: Data ideal já passou, usar o mais cedo possível
    finalStart = absoluteMinStart;
    finalEnd = new Date(finalStart.getTime() + durationMinutes * 60000);
    console.log('⚠️ [JIT] Data ideal indisponível, usando ASAP');
    console.log('  - Máquina livre em:', machineFreeTime.toISOString());
  }
  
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
  
  // ✅ CORRIGIDO: Retornar -1 como indicador para usar quantidade real da OP
  // O chamador deve substituir pelo valor correto
  return {
    allocations: [{
      slotId: newSlot.id,
      startTime: newSlot.start_time,
      endTime: newSlot.end_time,
      machineId: newSlot.machine_id,
      machineName: bestMachine.name,
      quantity: -1, // Será substituído pela quantidade real da OP
      carts: load.carts,
      isNewSlot: true,
      railAllocation: testFit // Passar alocação completa
    }],
    totalAllocated: -1 // Será substituído pela quantidade real da OP
  };
}

/**
 * Reserves quota in a slot for an OP
 */
export async function reserveQuota(
  slotId: string,
  productionOrderId: string,
  quantity: number,
  railAllocation: any = {}
): Promise<void> {
  await supabase
    .from('autoclave_slot_items')
    .insert({
      slot_id: slotId,
      production_order_id: productionOrderId,
      planned_quantity: quantity,
      rail_allocation: railAllocation 
    });
}

// ============================================
// SISTEMA DE CARRINHOS COMPARTILHADOS (CP 4)
// ============================================

export interface SharedAllocationResult {
  allocations: CartAllocation[];
  totalAllocated: number;
  cartsUsed: number;
  sharedCarts: number;
  newCarts: number;
}

/**
 * Aloca capacitores com suporte a compartilhamento de carrinhos
 * 
 * Fluxo:
 * 1. Buscar carrinhos INCOMPLETOS compatíveis (dentro da janela)
 * 2. Preencher carrinhos existentes (compartilhamento)
 * 3. Criar novos carrinhos para o saldo restante
 * 
 * @param productionOrderId - ID da OP
 * @param load - Requisitos de carga (carts, heightGroup, maxHeight)
 * @param cycleType - Tipo de ciclo (secagem/impregnacao)
 * @param deadlineEarliest - Limite mínimo (não pode terminar ANTES)
 * @param deadlineLatest - Limite máximo (não pode terminar DEPOIS)
 * @param totalCapacitors - Quantidade total de capacitores a alocar
 */
export async function allocateCapacitorsWithSharing(
  productionOrderId: string,
  load: LoadRequirement,
  cycleType: AutoclaveCycleType,
  deadlineEarliest: Date | null,
  deadlineLatest: Date | null,
  totalCapacitors: number
): Promise<SharedAllocationResult> {
  console.log('🚀 [SHARED] Iniciando alocação com compartilhamento:');
  console.log(`  - OP: ${productionOrderId}`);
  console.log(`  - Capacitores: ${totalCapacitors}`);
  console.log(`  - Grupo: ${load.heightGroup}`);
  console.log(`  - Janela: ${deadlineEarliest?.toISOString()} → ${deadlineLatest?.toISOString()}`);
  
  let remainingCapacitors = totalCapacitors;
  const allocations: CartAllocation[] = [];
  
  // PASSO 1: Buscar carrinhos INCOMPLETOS compatíveis
  console.log('🔍 [SHARED] Passo 1: Buscando carrinhos incompletos...');
  
  const incompleteCarts = await autoclaveCartService.findIncompleteCarts({
    minHeightGroup: load.heightGroup,
    status: 'incomplete',
    deadlineEarliest: deadlineEarliest || undefined,
    deadlineLatest: deadlineLatest || undefined,
    excludeBlocked: true
  });
  
  console.log(`  ✅ Encontrados ${incompleteCarts.length} carrinhos compatíveis`);
  
  // PASSO 2: Preencher carrinhos existentes
  console.log('🔍 [SHARED] Passo 2: Preenchendo carrinhos existentes...');
  
  // ✅ Rastrear slots usados para compartilhamento (para vincular a nova OP)
  const sharedSlotIds = new Set<string>();
  
  for (const cart of incompleteCarts) {
    if (remainingCapacitors <= 0) break;
    
    const availableSpace = cart.maxCapacity - cart.currentOccupancy;
    const toAllocate = Math.min(availableSpace, remainingCapacitors);
    
    if (toAllocate > 0) {
      console.log(`  ➕ Alocando ${toAllocate} capacitores no carrinho ${cart.id} (ocupação: ${cart.currentOccupancy}/${cart.maxCapacity})`);
      console.log(`    📍 Slot do carrinho: ${cart.slotId} (${cart.slot?.startTime} → ${cart.slot?.endTime})`);
      
      try {
        await autoclaveCartService.addCapacitorsToCart(
          cart.id,
          productionOrderId,
          toAllocate,
          load.heightGroup
        );
        
        remainingCapacitors -= toAllocate;
        
        // ✅ Registrar o slot compartilhado
        if (cart.slotId) {
          sharedSlotIds.add(cart.slotId);
        }
        
        allocations.push({
          cartId: cart.id,
          quantity: toAllocate,
          isNew: false,
          isShared: true,
          slotId: cart.slotId,
          slotEndTime: cart.slot?.endTime
        });
        
        console.log(`  ✅ Compartilhamento realizado! Restam ${remainingCapacitors} capacitores`);
      } catch (err) {
        console.error(`  ❌ Erro ao alocar no carrinho ${cart.id}:`, err);
        // Continuar para próximo carrinho
      }
    }
  }
  
  // ✅ CORREÇÃO: Registrar a nova OP nos slots compartilhados (autoclave_slot_items)
  // Isso garante que a OP seja processada no mesmo ciclo de autoclave
  for (const slotId of sharedSlotIds) {
    const quantityInSlot = allocations
      .filter(a => a.slotId === slotId && a.isShared)
      .reduce((sum, a) => sum + a.quantity, 0);
    
    if (quantityInSlot > 0) {
      console.log(`  📝 Registrando OP ${productionOrderId} no slot ${slotId} (${quantityInSlot} capacitores)`);
      
      // Verificar se já existe registro para esta OP neste slot
      const { data: existing } = await supabase
        .from('autoclave_slot_items')
        .select('id, planned_quantity')
        .eq('slot_id', slotId)
        .eq('production_order_id', productionOrderId)
        .single();
      
      if (existing) {
        // Atualizar quantidade existente
        await supabase
          .from('autoclave_slot_items')
          .update({ planned_quantity: existing.planned_quantity + quantityInSlot })
          .eq('id', existing.id);
        console.log(`    ✅ Atualizado registro existente`);
      } else {
        // Criar novo registro
        await supabase
          .from('autoclave_slot_items')
          .insert({
            slot_id: slotId,
            production_order_id: productionOrderId,
            planned_quantity: quantityInSlot,
            rail_allocation: []
          });
        console.log(`    ✅ Criado novo registro no slot`);
      }
    }
  }
  
  // PASSO 3: Tentar encaixar em slots EXISTENTES (empilhamento vertical)
  if (remainingCapacitors > 0) {
    console.log(`🔍 [SHARED] Passo 3: Tentando encaixar ${remainingCapacitors} capacitores em slots existentes...`);
    
    // ✅ SINCRONIZADO: Usar piecesPerCart do load (calculado baseado em boxDepth)
    const capacitorsPerCart = load.piecesPerCart || 10;
    console.log(`  📐 Usando ${capacitorsPerCart} capacitores por carrinho (sincronizado com calculateLoad)`);
    const newCartsNeeded = Math.ceil(remainingCapacitors / capacitorsPerCart);
    
    // Buscar slot disponível dentro da janela
    const targetDate = deadlineLatest || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const earliestStart = deadlineEarliest || new Date();
    
    // ✅ NOVO: Buscar slots existentes com espaço vertical disponível
    const { data: existingSlots } = await supabase
      .from('autoclave_slots')
      .select(`
        *,
        items:autoclave_slot_items(production_order_id, planned_quantity)
      `)
      .eq('cycle_type', cycleType)
      .eq('status', 'planned')
      .gte('end_time', earliestStart.toISOString())
      .lte('end_time', targetDate.toISOString())
      .order('end_time', { ascending: false });
    
    console.log(`  📊 Encontrados ${existingSlots?.length || 0} slots existentes no período`);
    
    let slotsUsed: { slotId: string; cartsAllocated: number; endTime: string }[] = [];
    let cartsToAllocate = newCartsNeeded;
    
    if (existingSlots && existingSlots.length > 0) {
      // Buscar máquinas
      const { data: machinesData } = await supabase
        .from('machines')
        .select('*')
        .ilike('type', '%autoclave%')
        .eq('status', 'available');
      
      const machines = machinesData as any[] || [];
      
      for (const slot of existingSlots) {
        if (cartsToAllocate <= 0) break;
        
        const machine = machines.find(m => m.id === slot.machine_id);
        if (!machine || !machine.configuration) continue;
        
        // Montar lista de itens já alocados no slot
        const currentItems: { id: string, quantityCarts: number, cartHeight: number }[] = [];
        
        if (slot.items && slot.items.length > 0) {
          const itemIds = slot.items.map((i: any) => i.production_order_id);
          
          const { data: orders } = await supabase
            .from('production_orders')
            .select(`id, quantity_pieces, projects (winding_specs)`)
            .in('id', itemIds);
          
          if (orders) {
            for (const order of orders) {
              const projectData: any = order.projects;
              const projectObj = Array.isArray(projectData) ? projectData[0] : projectData;
              
              const mockProject: CreateProjectDTO = {
                pi_number: 'mock', item: 'mock', customer_name: 'mock',
                model: 'mock', total_coils: 0, start_date: '',
                winding_specs: projectObj?.winding_specs,
                quantity_pieces: order.quantity_pieces
              };
              
              const l = calculateLoad(mockProject);
              const existingItem = slot.items.find((i: any) => i.production_order_id === order.id);
              if (!existingItem) continue;
              
              const piecesPerCart = l.piecesPerCart || 10;
              const itemCarts = Math.ceil(existingItem.planned_quantity / piecesPerCart);
              
              currentItems.push({ id: order.id, quantityCarts: itemCarts, cartHeight: l.maxHeight });
            }
          }
        }
        
        // Tentar adicionar os novos carrinhos ao slot existente
        currentItems.push({
          id: productionOrderId,
          quantityCarts: cartsToAllocate,
          cartHeight: load.maxHeight
        });
        
        const fit = optimizeSlot(machine.configuration, currentItems);
        
        if (fit) {
          // Contar quantos carrinhos da nova OP cabem
          const myFit = fit.filter(f => f.itemId === productionOrderId);
          const cartsFitted = myFit.length;
          
          if (cartsFitted > 0) {
            console.log(`  ✅ Encaixam ${cartsFitted} carrinhos no slot existente ${slot.id} (${machine.name})`);
            slotsUsed.push({
              slotId: slot.id,
              cartsAllocated: cartsFitted,
              endTime: slot.end_time
            });
            cartsToAllocate -= cartsFitted;
          }
        }
      }
    }
    
    // Se ainda sobrarem carrinhos, criar novo slot
    let slotResult: any = null;
    
    if (cartsToAllocate > 0) {
      console.log(`🔍 [SHARED] Passo 4: Criando novo slot para ${cartsToAllocate} carrinhos restantes...`);
      
    try {
      slotResult = await findBestSlot(
        { ...load, carts: cartsToAllocate },
        cycleType,
        targetDate,
        productionOrderId,
        earliestStart
      );
      
      // Criar carrinhos nos slots alocados
      // ✅ Rastrear slots usados para novos carrinhos (para registrar em autoclave_slot_items)
      const newSlotQuantities: Map<string, number> = new Map();
      
      for (const slotAlloc of slotResult.allocations) {
        const cartsInThisSlot = slotAlloc.carts;
        let capacitorsInSlot = Math.min(remainingCapacitors, cartsInThisSlot * capacitorsPerCart);
        let slotQuantityAllocated = 0;
        
        // Criar cada carrinho
        for (let i = 0; i < cartsInThisSlot && remainingCapacitors > 0; i++) {
          const capacitorsInCart = Math.min(capacitorsPerCart, remainingCapacitors);
          
          // Criar carrinho
          const newCart = await autoclaveCartService.createNewCart(
            slotAlloc.slotId,
            load.heightGroup,
            capacitorsPerCart,
            i, // railPosition
            0  // cartPosition
          );
          
          // Adicionar capacitores ao carrinho
          await autoclaveCartService.addCapacitorsToCart(
            newCart.id,
            productionOrderId,
            capacitorsInCart,
            load.heightGroup
          );
          
          remainingCapacitors -= capacitorsInCart;
          slotQuantityAllocated += capacitorsInCart;
          
          allocations.push({
            cartId: newCart.id,
            quantity: capacitorsInCart,
            isNew: true,
            isShared: false,
            slotId: slotAlloc.slotId,
            slotEndTime: slotAlloc.endTime
          });
          
          console.log(`  ✅ Novo carrinho criado: ${newCart.id} com ${capacitorsInCart} capacitores`);
        }
        
        // Acumular quantidade por slot
        if (slotQuantityAllocated > 0) {
          const current = newSlotQuantities.get(slotAlloc.slotId) || 0;
          newSlotQuantities.set(slotAlloc.slotId, current + slotQuantityAllocated);
        }
      }
      
      // ✅ CORREÇÃO: Registrar a OP em autoclave_slot_items para os NOVOS carrinhos
      // Isso garante que a OP apareça no grid de ocupação
      for (const [slotId, quantity] of newSlotQuantities) {
        console.log(`  📝 Registrando OP ${productionOrderId} no slot ${slotId} (${quantity} capacitores - novos carrinhos)`);
        
        // Verificar se já existe registro para esta OP neste slot
        const { data: existing } = await supabase
          .from('autoclave_slot_items')
          .select('id, planned_quantity')
          .eq('slot_id', slotId)
          .eq('production_order_id', productionOrderId)
          .single();
        
        if (existing) {
          // Atualizar quantidade existente
          await supabase
            .from('autoclave_slot_items')
            .update({ planned_quantity: existing.planned_quantity + quantity })
            .eq('id', existing.id);
          console.log(`    ✅ Atualizado registro existente no slot`);
        } else {
          // Criar novo registro
          await supabase
            .from('autoclave_slot_items')
            .insert({
              slot_id: slotId,
              production_order_id: productionOrderId,
              planned_quantity: quantity,
              rail_allocation: []
            });
          console.log(`    ✅ Criado novo registro no slot`);
        }
      }
    } catch (err) {
      console.error('❌ [SHARED] Erro ao criar novos carrinhos:', err);
      throw err;
    }
    } // fim do if (cartsToAllocate > 0)
    
    // ✅ Criar carrinhos nos slots EXISTENTES que encaixaram
    for (const slotUsed of slotsUsed) {
      const capacitorsInSlot = Math.min(remainingCapacitors, slotUsed.cartsAllocated * capacitorsPerCart);
      
      for (let i = 0; i < slotUsed.cartsAllocated && remainingCapacitors > 0; i++) {
        const capacitorsInCart = Math.min(capacitorsPerCart, remainingCapacitors);
        
        // Criar carrinho no slot existente
        const newCart = await autoclaveCartService.createNewCart(
          slotUsed.slotId,
          load.heightGroup,
          capacitorsPerCart,
          i,
          0
        );
        
        await autoclaveCartService.addCapacitorsToCart(
          newCart.id,
          productionOrderId,
          capacitorsInCart,
          load.heightGroup
        );
        
        remainingCapacitors -= capacitorsInCart;
        
        allocations.push({
          cartId: newCart.id,
          quantity: capacitorsInCart,
          isNew: true,
          isShared: false,
          slotId: slotUsed.slotId,
          slotEndTime: slotUsed.endTime
        });
        
        console.log(`  ✅ Carrinho empilhado em slot existente: ${newCart.id} com ${capacitorsInCart} capacitores`);
      }
      
      // Registrar em autoclave_slot_items
      const quantityInSlot = allocations
        .filter(a => a.slotId === slotUsed.slotId && a.isNew)
        .reduce((sum, a) => sum + a.quantity, 0);
      
      if (quantityInSlot > 0) {
        const { data: existing } = await supabase
          .from('autoclave_slot_items')
          .select('id, planned_quantity')
          .eq('slot_id', slotUsed.slotId)
          .eq('production_order_id', productionOrderId)
          .single();
        
        if (existing) {
          await supabase
            .from('autoclave_slot_items')
            .update({ planned_quantity: existing.planned_quantity + quantityInSlot })
            .eq('id', existing.id);
        } else {
          await supabase
            .from('autoclave_slot_items')
            .insert({
              slot_id: slotUsed.slotId,
              production_order_id: productionOrderId,
              planned_quantity: quantityInSlot,
              rail_allocation: []
            });
        }
        console.log(`  📝 Registrado em slot existente ${slotUsed.slotId}: ${quantityInSlot} capacitores`);
      }
    }
  } // fim do if (remainingCapacitors > 0)
  
  // Calcular estatísticas
  const cartsUsed = allocations.length;
  const sharedCarts = allocations.filter(a => a.isShared).length;
  const newCarts = allocations.filter(a => a.isNew).length;
  
  console.log('📊 [SHARED] Resultado da alocação:');
  console.log(`  - Total alocado: ${totalCapacitors - remainingCapacitors} capacitores`);
  console.log(`  - Carrinhos usados: ${cartsUsed}`);
  console.log(`  - Carrinhos compartilhados: ${sharedCarts}`);
  console.log(`  - Carrinhos novos: ${newCarts}`);
  
  if (remainingCapacitors > 0) {
    console.warn(`  ⚠️ ${remainingCapacitors} capacitores NÃO foram alocados!`);
  }
  
  return {
    allocations,
    totalAllocated: totalCapacitors - remainingCapacitors,
    cartsUsed,
    sharedCarts,
    newCarts
  };
}

/**
 * Busca o melhor slot DENTRO da janela de produção
 * Prioriza: 1. Dentro da janela, 2. JIT (mais perto do deadline_latest)
 */
export async function findBestSlotWithWindow(
  load: LoadRequirement,
  cycleType: AutoclaveCycleType,
  deadlineEarliest: Date,
  deadlineLatest: Date,
  productionOrderId: string
): Promise<ScheduleResult> {
  console.log('🎯 [WINDOW] Buscando slot dentro da janela:');
  console.log(`  - Janela: ${deadlineEarliest.toISOString()} → ${deadlineLatest.toISOString()}`);
  
  // Usar deadlineLatest como target (JIT)
  const result = await findBestSlot(
    load,
    cycleType,
    deadlineLatest,
    productionOrderId,
    deadlineEarliest
  );
  
  // Verificar se o slot está dentro da janela
  for (const alloc of result.allocations) {
    const slotEnd = new Date(alloc.endTime);
    
    if (slotEnd < deadlineEarliest) {
      console.warn(`⚠️ [WINDOW] Slot ${alloc.slotId} termina ANTES da janela!`);
    } else if (slotEnd > deadlineLatest) {
      console.warn(`⚠️ [WINDOW] Slot ${alloc.slotId} termina DEPOIS da janela!`);
    } else {
      console.log(`✅ [WINDOW] Slot ${alloc.slotId} está DENTRO da janela`);
    }
  }
  
  return result;
}
