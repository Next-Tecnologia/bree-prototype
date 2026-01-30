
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

// ============================================
// ESTRUTURAS DO GRID 3D PARA EMPILHAMENTO
// ============================================

interface GridCell {
  occupied: boolean;
  blocked: boolean;
  blockedBy: string | null;  // Identificador de qual carrinho bloqueou
  cartHeight: number;
  cartId: string | null;
}

interface AutoclaveGrid {
  railPositions: number[];
  maxHeight: number;
  columns: number;  // CARTS_PER_RAIL = 3
  cells: GridCell[][]; // [trilho][coluna]
}

/**
 * Cria um grid vazio para uma autoclave
 */
function createEmptyGrid(machineConfig: MachineConfiguration): AutoclaveGrid {
  const railPositions = machineConfig.railPositions || [];
  const maxHeight = machineConfig.height || 3515; // Altura máxima padrão
  
  const cells: GridCell[][] = [];
  for (let r = 0; r < railPositions.length; r++) {
    cells[r] = [];
    for (let c = 0; c < CARTS_PER_RAIL; c++) {
      cells[r][c] = {
        occupied: false,
        blocked: false,
        blockedBy: null,
        cartHeight: 0,
        cartId: null
      };
    }
  }
  
  return {
    railPositions,
    maxHeight,
    columns: CARTS_PER_RAIL,
    cells
  };
}

/**
 * Verifica se um carrinho de altura X cabe em um trilho específico de uma coluna
 * Considerando: teto, carrinhos existentes abaixo e acima
 */
function canPlaceCart(
  grid: AutoclaveGrid,
  column: number,
  railIndex: number,
  cartHeight: number
): boolean {
  const railHeight = grid.railPositions[railIndex];
  if (railHeight === undefined) return false;
  
  const cartTop = railHeight + cartHeight;
  
  // 1. Verificar se ultrapassa o teto
  if (cartTop > grid.maxHeight) {
    return false;
  }
  
  // 2. Verificar se a célula está ocupada ou bloqueada
  const cell = grid.cells[railIndex]?.[column];
  if (!cell || cell.occupied || cell.blocked) {
    return false;
  }
  
  // 3. Verificar colisão com carrinhos ABAIXO (se o topo deles invade nosso espaço)
  for (let k = railIndex - 1; k >= 0; k--) {
    const kCell = grid.cells[k]?.[column];
    if (!kCell || !kCell.occupied) continue;
    
    const lowerRailHeight = grid.railPositions[k] || 0;
    const lowerCartTop = lowerRailHeight + kCell.cartHeight;
    
    // Se o topo do carrinho de baixo está ACIMA do nosso trilho = colisão
    if (lowerCartTop > railHeight) {
      return false;
    }
  }
  
  // 4. Verificar colisão com carrinhos ACIMA (se nosso topo invade o espaço deles)
  for (let k = railIndex + 1; k < grid.railPositions.length; k++) {
    const kCell = grid.cells[k]?.[column];
    if (!kCell || !kCell.occupied) continue;
    
    const upperRailHeight = grid.railPositions[k] || 0;
    
    // Se nosso topo está ACIMA do trilho superior que tem carrinho = colisão
    if (cartTop > upperRailHeight) {
      return false;
    }
  }
  
  return true;
}

/**
 * Encontra o próximo trilho livre em uma coluna onde um carrinho de altura X cabe
 * Prioriza trilhos mais baixos (para maximizar empilhamento)
 */
function findNextFreeRail(
  grid: AutoclaveGrid,
  column: number,
  cartHeight: number
): number {
  // Começar do trilho mais baixo (0) e subir
  for (let r = 0; r < grid.railPositions.length; r++) {
    if (canPlaceCart(grid, column, r, cartHeight)) {
      return r;
    }
  }
  return -1; // Não encontrou
}

/**
 * Marca uma célula como ocupada e bloqueia trilhos intermediários
 */
function markOccupied(
  grid: AutoclaveGrid,
  column: number,
  railIndex: number,
  cartHeight: number,
  cartId: string
): void {
  const cell = grid.cells[railIndex]?.[column];
  if (!cell) return;
  
  cell.occupied = true;
  cell.cartHeight = cartHeight;
  cell.cartId = cartId;
  
  const railHeight = grid.railPositions[railIndex] || 0;
  const cartTop = railHeight + cartHeight;
  
  // Bloquear trilhos que ficam DENTRO do espaço do carrinho
  for (let k = railIndex + 1; k < grid.railPositions.length; k++) {
    const upperRailHeight = grid.railPositions[k] || 0;
    
    // Só bloqueia se o trilho está ABAIXO do topo do carrinho
    if (upperRailHeight < cartTop) {
      const blockCell = grid.cells[k]?.[column];
      if (blockCell && !blockCell.occupied) {
        blockCell.blocked = true;
        blockCell.blockedBy = cartId;
      }
    } else {
      // Trilho está acima do carrinho, não bloqueia mais
      break;
    }
  }
}

/**
 * ✅ NOVO ALGORITMO: Column-First (Preenchimento por Colunas)
 * 
 * Estratégia:
 * 1. Ordenar grupos por altura DECRESCENTE (maiores primeiro)
 * 2. Para cada grupo, COMEÇAR da coluna 0
 * 3. Tentar preencher a coluna atual antes de avançar para a próxima
 * 4. Isso maximiza o empilhamento vertical em cada coluna
 * 
 * @returns Array de alocações ou null se não houver espaço suficiente
 */
export function optimizeSlot(
  machineConfig: MachineConfiguration | undefined,
  items: { id: string, quantityCarts: number, cartHeight: number }[]
): { railIndex: number, carts: number, itemId: string, column: number }[] | null {
  
  if (!machineConfig) return null;
  const railPositions = machineConfig.railPositions || [];
  if (railPositions.length === 0) return null;
  
  // Criar grid vazio
  const grid = createEmptyGrid(machineConfig);
  
  // Ordenar por altura DECRESCENTE (maiores primeiro)
  const sortedItems = [...items].sort((a, b) => b.cartHeight - a.cartHeight);
  
  const finalAllocations: { railIndex: number, carts: number, itemId: string, column: number }[] = [];
  
  console.log(`🏗️ [COLUMN-FIRST] Iniciando alocação com ${sortedItems.length} grupo(s) de itens`);
  console.log(`   Autoclave: ${railPositions.length} trilhos, altura máx: ${grid.maxHeight}mm`);
  
  // Para cada grupo (do maior para o menor)
  for (const item of sortedItems) {
    let remaining = item.quantityCarts;
    let currentColumn = 0;  // ✅ RESET para coluna 0 a cada novo grupo!
    
    console.log(`🔧 [COLUMN-FIRST] Grupo ${item.id}: ${item.quantityCarts} carrinhos de ${item.cartHeight}mm`);
    
    // Para cada carrinho do grupo
    while (remaining > 0 && currentColumn < CARTS_PER_RAIL) {
      // Tentar colocar na coluna atual
      const railIndex = findNextFreeRail(grid, currentColumn, item.cartHeight);
      
      if (railIndex !== -1) {
        // Cabe! Alocar aqui
        const cartId = `${item.id}_${item.quantityCarts - remaining}`;
        markOccupied(grid, currentColumn, railIndex, item.cartHeight, cartId);
        
        finalAllocations.push({
          railIndex,
          carts: 1,
          itemId: item.id,
          column: currentColumn
        });
        
        const railHeight = railPositions[railIndex] || 0;
        const cartTop = railHeight + item.cartHeight;
        console.log(`  ✅ Carrinho alocado: coluna ${currentColumn}, trilho ${railIndex} (${railHeight}mm), topo em ${cartTop}mm`);
        
        remaining--;
      } else {
        // Não cabe na coluna atual → Avança coluna
        console.log(`  ➡️ Coluna ${currentColumn} cheia para ${item.cartHeight}mm, avançando...`);
        currentColumn++;
        // Não decrementa remaining - vai tentar na próxima coluna
      }
    }
    
    if (remaining > 0) {
      console.log(`  ⚠️ ${remaining} carrinhos de ${item.cartHeight}mm NÃO COUBERAM`);
      // Retorna null apenas se nenhum carrinho foi alocado
      // Se alocou alguns, retorna alocação parcial
      if (finalAllocations.filter(a => a.itemId === item.id).length === 0) {
        return null;
      }
    }
  }
  
  // Resumo do grid final
  console.log(`🎯 [COLUMN-FIRST] Alocação concluída: ${finalAllocations.length} carrinhos`);
  printGridSummary(grid, railPositions);
  
  return finalAllocations;
}

/**
 * Imprime um resumo visual do grid para debug
 */
function printGridSummary(grid: AutoclaveGrid, railPositions: number[]): void {
  console.log('   Grid final:');
  for (let r = railPositions.length - 1; r >= 0; r--) {
    let row = `   T${r} (${String(railPositions[r]).padStart(4)}mm): `;
    for (let c = 0; c < CARTS_PER_RAIL; c++) {
      const cell = grid.cells[r]?.[c];
      if (!cell) {
        row += '[???] ';
      } else if (cell.occupied) {
        row += `[${String(cell.cartHeight).padStart(4)}] `;
      } else if (cell.blocked) {
        row += '[BLCK] ';
      } else {
        row += '[    ] ';
      }
    }
    console.log(row);
  }
  console.log('              Col0   Col1   Col2');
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
/**
 * ✅ NOVA FUNÇÃO: Encontra gaps de disponibilidade em uma máquina
 * 
 * Analisa slots existentes e retorna períodos livres entre eles
 * que podem ser usados para novos agendamentos.
 */
interface AvailableGap {
  start: Date;
  end: Date;
  durationMinutes: number;
}

async function findAvailableGaps(
  machineId: string,
  windowStart: Date,
  windowEnd: Date
): Promise<AvailableGap[]> {
  // Buscar todos os slots da máquina que intersectam com a janela
  const { data: existingSlots } = await supabase
    .from('autoclave_slots')
    .select('start_time, end_time')
    .eq('machine_id', machineId)
    .in('status', ['planned', 'in-progress'])
    .or(`start_time.lte.${windowEnd.toISOString()},end_time.gte.${windowStart.toISOString()}`)
    .order('start_time', { ascending: true });
  
  const gaps: AvailableGap[] = [];
  
  // Se não há slots, toda a janela está disponível
  if (!existingSlots || existingSlots.length === 0) {
    const durationMinutes = (windowEnd.getTime() - windowStart.getTime()) / 60000;
    gaps.push({
      start: windowStart,
      end: windowEnd,
      durationMinutes
    });
    return gaps;
  }
  
  // Verificar gap ANTES do primeiro slot
  const firstSlot = existingSlots[0];
  if (!firstSlot) return gaps;
  
  const firstSlotStart = new Date(firstSlot.start_time);
  if (firstSlotStart > windowStart) {
    const gapEnd = firstSlotStart < windowEnd ? firstSlotStart : windowEnd;
    const durationMinutes = (gapEnd.getTime() - windowStart.getTime()) / 60000;
    if (durationMinutes > 0) {
      gaps.push({
        start: windowStart,
        end: gapEnd,
        durationMinutes
      });
    }
  }
  
  // Verificar gaps ENTRE os slots
  for (let i = 0; i < existingSlots.length - 1; i++) {
    const currentSlot = existingSlots[i];
    const nextSlot = existingSlots[i + 1];
    if (!currentSlot || !nextSlot) continue;
    
    const currentSlotEnd = new Date(currentSlot.end_time);
    const nextSlotStart = new Date(nextSlot.start_time);
    
    // Ajustar para a janela
    const gapStart = currentSlotEnd > windowStart ? currentSlotEnd : windowStart;
    const gapEnd = nextSlotStart < windowEnd ? nextSlotStart : windowEnd;
    
    if (gapStart < gapEnd) {
      const durationMinutes = (gapEnd.getTime() - gapStart.getTime()) / 60000;
      if (durationMinutes > 0) {
        gaps.push({
          start: gapStart,
          end: gapEnd,
          durationMinutes
        });
      }
    }
  }
  
  // Verificar gap DEPOIS do último slot
  const lastSlot = existingSlots[existingSlots.length - 1];
  if (!lastSlot) return gaps;
  
  const lastSlotEnd = new Date(lastSlot.end_time);
  if (lastSlotEnd < windowEnd) {
    const gapStart = lastSlotEnd > windowStart ? lastSlotEnd : windowStart;
    const durationMinutes = (windowEnd.getTime() - gapStart.getTime()) / 60000;
    if (durationMinutes > 0) {
      gaps.push({
        start: gapStart,
        end: windowEnd,
        durationMinutes
      });
    }
  }
  
  return gaps;
}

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
      
      const firstSlotStartStr = firstSlots && firstSlots.length > 0 && firstSlots[0] ? firstSlots[0].start_time : null;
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

  // ✅ CORREÇÃO: Calcular duração do ciclo para verificar se cabe no gap
  const sampleConfig = validMachines[0]?.configuration;
  const cycleDuration = cycleType === 'secagem' 
    ? (sampleConfig?.standardTimeDrying || 240)
    : (sampleConfig?.standardTimeImpregnation || 360);
  
  // ✅ NOVA LÓGICA: Verificar gaps DENTRO da janela para CADA máquina
  // Priorizar máquinas que podem agendar dentro da janela!
  const nowForSelection = new Date();
  const windowStartForSelection = new Date(Math.max(nowForSelection.getTime(), earliestStart.getTime()));
  const windowEndForSelection = new Date(targetDate); // targetDate é o deadline_latest
  
  console.log(`🔍 [SELEÇÃO-GAP] Verificando gaps dentro da janela:`);
  console.log(`   Janela: ${windowStartForSelection.toISOString()} → ${windowEndForSelection.toISOString()}`);
  console.log(`   Duração ciclo: ${cycleDuration}min`);

  // Avaliar TODAS as máquinas e seus gaps
  interface MachineScore {
    machineId: string;
    machineName: string;
    hasGapInWindow: boolean;
    gapDuration: number;
    isEmpty: boolean;
    waste: number;
    score: number;
    freeDate: Date;  // ✅ NOVO: Data que a máquina fica livre (para balanceamento)
  }
  
  const machineScores: MachineScore[] = [];
  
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
    
    const isEmpty = !occupiedMachineIds.has(machine.id);
    
    // ✅ NOVO: Verificar gaps disponíveis DENTRO da janela para esta máquina
    const gaps = await findAvailableGaps(machine.id, windowStartForSelection, windowEndForSelection);
    const validGap = gaps.find(g => g.durationMinutes >= cycleDuration);
    const hasGapInWindow = validGap !== undefined;
    const gapDuration = validGap?.durationMinutes || 0;
    
    // ✅ NOVO: Buscar data que a máquina fica livre (para balanceamento)
    const { data: lastSlotQuery } = await supabase
      .from('autoclave_slots')
      .select('end_time')
      .eq('machine_id', machine.id)
      .in('status', ['planned', 'in-progress'])
      .order('end_time', { ascending: false })
      .limit(1);
    
    const lastSlotEndStr = lastSlotQuery && lastSlotQuery.length > 0 ? lastSlotQuery[0]?.end_time : null;
    const freeDate = lastSlotEndStr ? new Date(lastSlotEndStr) : new Date(0); // Se nunca teve slot, data mínima
    
    // ✅ NOVA PRIORIDADE:
    // 1. Máquina com gap DENTRO da janela → Score MUITO ALTO (2.000.000+)
    // 2. Máquina vazia (sem slots) → Score ALTO (1.000.000+)
    // 3. Máquina ocupada sem gap na janela → Score BAIXO (1.000-)
    let score: number;
    if (hasGapInWindow) {
      // Prioridade máxima: tem gap na janela
      // Bonus extra para gaps maiores (mais flexibilidade)
      score = 2000000 + gapDuration - machineMinWaste;
    } else if (isEmpty) {
      // Máquina vazia mas provavelmente fora da janela
      score = 1000000 - machineMinWaste;
    } else {
      // Máquina ocupada SEM gap na janela = vai agendar FORA da deadline
      score = 1000 - machineMinWaste;
    }
    
    machineScores.push({
      machineId: machine.id,
      machineName: machine.name,
      hasGapInWindow,
      gapDuration,
      isEmpty,
      waste: machineMinWaste,
      score,
      freeDate  // ✅ NOVO
    });
    
    const gapInfo = hasGapInWindow ? `gap=${Math.round(gapDuration)}min` : 'SEM GAP na janela';
    const freeInfo = freeDate.getTime() > 0 ? freeDate.toISOString().split('T')[0] : 'AGORA';
    console.log(`🔍 [SELEÇÃO] ${machine.name}: ${gapInfo}, vazia=${isEmpty}, livre=${freeInfo}, desperdício=${machineMinWaste}, score=${score}`);
  }
  
  // ✅ BALANCEAMENTO: Ordenar por score DESC, depois por freeDate ASC (fica livre antes = melhor)
  // Isso distribui a carga entre as máquinas quando têm score igual
  machineScores.sort((a, b) => {
    // 1. Primeiro por score (maior primeiro)
    if (b.score !== a.score) return b.score - a.score;
    
    // 2. Desempate: máquina que fica livre MAIS CEDO ganha (balanceamento)
    return a.freeDate.getTime() - b.freeDate.getTime();
  });
  
  // Log da ordem final após balanceamento
  console.log(`📊 [BALANCEAMENTO] Ordem final das máquinas:`);
  machineScores.forEach((m, i) => {
    const freeInfo = m.freeDate.getTime() > 0 ? m.freeDate.toISOString().split('T')[0] : 'AGORA';
    console.log(`   ${i + 1}. ${m.machineName}: score=${m.score}, livre=${freeInfo}`);
  });
  
  // Usar a melhor máquina
  const bestMachineScore = machineScores[0];
  if (bestMachineScore) {
    bestMachineId = bestMachineScore.machineId;
    bestScore = bestMachineScore.score;
    
    console.log(`✅ [SELEÇÃO] Escolhida: ${bestMachineScore.machineName} (balanceamento aplicado)`);
    
    if (!bestMachineScore.hasGapInWindow && !bestMachineScore.isEmpty) {
      console.warn(`⚠️ [SELEÇÃO] ATENÇÃO: Nenhuma máquina tem gap na janela! Slot será agendado FORA da deadline.`);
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
      railAllocation: testFit || partialAllocation // ✅ CORREÇÃO: Usar testFit se disponível, senão partialAllocation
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
  
  // ✅ NOVA LÓGICA: Buscar GAPS de disponibilidade na máquina
  // Isso permite agendar ANTES de slots existentes, não só depois!
  const now = new Date();
  const windowStart = new Date(Math.max(now.getTime(), earliestStart.getTime()));
  const windowEnd = new Date(targetDate); // Usar targetDate como limite máximo
  
  console.log('🔍 [GAPS] Buscando gaps de disponibilidade:');
  console.log(`  - Janela: ${windowStart.toISOString()} → ${windowEnd.toISOString()}`);
  
  const availableGaps = await findAvailableGaps(bestMachineId, windowStart, windowEnd);
  
  console.log(`  - Encontrados ${availableGaps.length} gap(s):`);
  for (const gap of availableGaps) {
    console.log(`    📍 ${gap.start.toISOString()} → ${gap.end.toISOString()} (${Math.round(gap.durationMinutes)}min)`);
  }
  
  // Escolher entre JIT ideal e o mais cedo possível
  let finalStart: Date;
  let finalEnd: Date;
  
  // ✅ PRIORIDADE 1: Encontrar gap que permite JIT ideal (fim antes do deadline)
  const validGap = availableGaps.find(gap => {
    // O gap precisa caber o ciclo completo
    if (gap.durationMinutes < durationMinutes) return false;
    
    // Calcular quando o ciclo terminaria se começasse no final do gap (JIT)
    const jitStart = new Date(gap.end.getTime() - durationMinutes * 60000);
    const jitEnd = gap.end;
    
    // JIT start deve estar dentro do gap
    return jitStart >= gap.start;
  });
  
  if (validGap) {
    // ✅ COLADO NO FINAL: Posicionar slot no FINAL do gap (próximo ao slot existente)
    // Isso maximiza o uso da autoclave evitando tempo ocioso entre ciclos
    finalEnd = validGap.end;  // Sempre cola no slot existente
    finalStart = new Date(finalEnd.getTime() - durationMinutes * 60000);
    
    // Garantir que finalStart não é antes do início do gap
    if (finalStart < validGap.start) {
      finalStart = validGap.start;
      finalEnd = new Date(finalStart.getTime() + durationMinutes * 60000);
    }
    
    console.log('✅ [GAP-COLADO] Posicionando slot no FINAL do gap (colado no próximo slot)');
    console.log(`  - Gap usado: ${validGap.start.toISOString()} → ${validGap.end.toISOString()}`);
    console.log(`  - Slot final: ${finalStart.toISOString()} → ${finalEnd.toISOString()}`);
  } else if (availableGaps.length > 0) {
    // ✅ PRIORIDADE 2: Usar primeiro gap disponível (ASAP, mas dentro da janela!)
    // Ordenar por fim mais próximo do deadline (JIT)
    const sortedGaps = [...availableGaps].sort((a, b) => b.end.getTime() - a.end.getTime());
    const bestGap = sortedGaps.find(g => g.durationMinutes >= durationMinutes);
    
    if (bestGap) {
      // JIT dentro do gap: começar o mais tarde possível
      finalEnd = bestGap.end;
      finalStart = new Date(finalEnd.getTime() - durationMinutes * 60000);
      
      if (finalStart < bestGap.start) {
        finalStart = bestGap.start;
        finalEnd = new Date(finalStart.getTime() + durationMinutes * 60000);
      }
      
      console.log('⚠️ [ASAP-GAP] Usando melhor gap disponível:');
      console.log(`  - Gap: ${bestGap.start.toISOString()} → ${bestGap.end.toISOString()}`);
      console.log(`  - Slot final: ${finalStart.toISOString()} → ${finalEnd.toISOString()}`);
    } else {
      // Nenhum gap cabe o ciclo - FALLBACK para lógica antiga (depois do último slot)
      console.warn('⚠️ [GAPS] Nenhum gap cabe o ciclo! Usando fallback ASAP...');
      
      const { data: lastSlotsQuery2 } = await supabase
        .from('autoclave_slots')
        .select('end_time')
        .eq('machine_id', bestMachineId)
        .order('end_time', { ascending: false })
        .limit(1);
        
      const lastSlots2 = lastSlotsQuery2 || [];
      const lastSlotEndStr2 = lastSlots2.length > 0 ? lastSlots2[0]?.end_time : null;
      const machineFreeTime = lastSlotEndStr2 ? new Date(lastSlotEndStr2) : new Date();
      
      finalStart = new Date(Math.max(machineFreeTime.getTime(), now.getTime(), earliestStart.getTime()));
      finalEnd = new Date(finalStart.getTime() + durationMinutes * 60000);
      
      console.log('⚠️ [FALLBACK] Slot agendado DEPOIS do deadline!');
      console.log(`  - Máquina livre em: ${machineFreeTime.toISOString()}`);
      console.log(`  - Slot final: ${finalStart.toISOString()} → ${finalEnd.toISOString()}`);
    }
  } else {
    // ✅ PRIORIDADE 3: Não há gaps na janela - verificar se a máquina está completamente livre
    const { data: lastSlotsQuery2 } = await supabase
      .from('autoclave_slots')
      .select('end_time')
      .eq('machine_id', bestMachineId)
      .order('end_time', { ascending: false })
      .limit(1);
      
    const lastSlots2 = lastSlotsQuery2 || [];
    const lastSlotEndStr2 = lastSlots2.length > 0 ? lastSlots2[0]?.end_time : null;
    const machineFreeTime = lastSlotEndStr2 ? new Date(lastSlotEndStr2) : windowStart;
    
    const absoluteMinStart = new Date(Math.max(machineFreeTime.getTime(), now.getTime(), earliestStart.getTime()));
    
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
        
        // ✅ CORREÇÃO TETRIS: Usar railAllocation do algoritmo de otimização
        // O railAllocation contém a posição real de cada carrinho calculada pelo Tetris
        const railAllocation = slotAlloc.railAllocation as { railIndex: number, carts: number, itemId: string, column: number }[] | null;
        
        // ✅ CORREÇÃO: Limitar pelo tamanho REAL do railAllocation, não pelo cartsInThisSlot
        const actualCartsToCreate = railAllocation?.length || 0;
        console.log(`  📦 [FIX-NEW] Carrinhos planejados: ${cartsInThisSlot}, disponíveis no Tetris: ${actualCartsToCreate}`);
        
        let cartIndex = 0;
        for (let i = 0; i < actualCartsToCreate && remainingCapacitors > 0; i++) {
          const capacitorsInCart = Math.min(capacitorsPerCart, remainingCapacitors);
          
          // ✅ Usar posição do trilho E COLUNA do algoritmo Tetris
          if (!railAllocation) {
            console.warn(`⚠️ [TETRIS-NEW] railAllocation é null, pulando slot ${slotAlloc.slotId}...`);
            break;
          }
          const tetrisAlloc = railAllocation[cartIndex];
          
          if (!tetrisAlloc) {
            console.warn(`⚠️ [TETRIS-NEW] Índice ${cartIndex} não encontrado, pulando...`);
            cartIndex++;
            continue;
          }
          
          const railPosition = tetrisAlloc.railIndex;
          const cartPosition = tetrisAlloc.column;  // ✅ USAR DIRETAMENTE DO TETRIS
          console.log(`  🎯 [TETRIS] Usando posição calculada: trilho=${railPosition}, coluna=${cartPosition}`);
          cartIndex++;
          
          // Criar carrinho com posição correta do Tetris
          const newCart = await autoclaveCartService.createNewCart(
            slotAlloc.slotId,
            load.heightGroup,
            capacitorsPerCart,
            railPosition, // ✅ Posição real do trilho
            cartPosition  // ✅ Posição na coluna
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
            slotEndTime: slotAlloc.endTime,
            railPosition: railPosition,  // ✅ Rastrear posição do trilho
            cartPosition: cartPosition   // ✅ Rastrear posição na coluna
          });
          
          console.log(`  ✅ Novo carrinho criado: ${newCart.id} com ${capacitorsInCart} capacitores (trilho=${railPosition}, coluna=${cartPosition})`);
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
      
      // ✅ CORREÇÃO TETRIS: Buscar carrinhos EXISTENTES no slot antes de calcular alocação
      const { data: slotData } = await supabase
        .from('autoclave_slots')
        .select('machine_id')
        .eq('id', slotUsed.slotId)
        .single();
      
      const { data: machinesData } = await supabase
        .from('machines')
        .select('*')
        .eq('id', slotData?.machine_id || '')
        .single();
      
      const machineConfig = (machinesData as any)?.configuration;
      
      // ✅ FIX: Buscar carrinhos EXISTENTES no slot para incluir no cálculo Tetris
      const { data: existingCartsData } = await supabase
        .from('autoclave_carts')
        .select('id, height_group, rail_position, cart_position, current_occupancy')
        .eq('slot_id', slotUsed.slotId);
      
      // Construir lista de itens incluindo os existentes
      const allItems: { id: string, quantityCarts: number, cartHeight: number }[] = [];
      
      // Adicionar carrinhos existentes (1 "item" por carrinho existente)
      if (existingCartsData && existingCartsData.length > 0) {
        for (const cart of existingCartsData) {
          const cartHeightGroup = cart.height_group;
          const cartMaxHeight = HEIGHT_GROUPS.find(g => g.name === cartHeightGroup)?.maxHeight || 2500;
          allItems.push({
            id: `existing_${cart.id}`,
            quantityCarts: 1,
            cartHeight: cartMaxHeight
          });
        }
        console.log(`  📦 [FIX] Incluindo ${existingCartsData.length} carrinhos existentes no cálculo Tetris`);
      }
      
      // Adicionar os novos carrinhos que queremos criar
      allItems.push({
        id: productionOrderId,
        quantityCarts: slotUsed.cartsAllocated,
        cartHeight: load.maxHeight
      });
      
      // Calcular alocação Tetris com TODOS os carrinhos (existentes + novos)
      let existingTetrisAlloc: { railIndex: number, carts: number, itemId: string, column: number }[] | null = null;
      if (machineConfig) {
        const fullAlloc = optimizeSlot(machineConfig, allItems);
        // Filtrar apenas os novos (não os existentes)
        existingTetrisAlloc = fullAlloc?.filter(a => a.itemId === productionOrderId) || null;
        console.log(`  🎯 [FIX] Alocação Tetris para novos carrinhos:`, existingTetrisAlloc);
      }
      
      // ✅ CORREÇÃO: Limitar pelo tamanho REAL do existingTetrisAlloc, não pelo cartsAllocated
      const actualCartsToCreate = existingTetrisAlloc?.length || 0;
      console.log(`  📦 [FIX] Carrinhos planejados: ${slotUsed.cartsAllocated}, disponíveis no Tetris: ${actualCartsToCreate}`);
      
      for (let i = 0; i < actualCartsToCreate && remainingCapacitors > 0; i++) {
        const capacitorsInCart = Math.min(capacitorsPerCart, remainingCapacitors);
        
        // ✅ Usar posição do trilho E COLUNA do algoritmo Tetris
        if (!existingTetrisAlloc) {
          console.warn(`⚠️ [TETRIS-EXISTING] existingTetrisAlloc é null, pulando slot ${slotUsed.slotId}...`);
          break;
        }
        const tetrisAlloc = existingTetrisAlloc[i];
        
        if (!tetrisAlloc) {
          console.warn(`⚠️ [TETRIS-EXISTING] Índice ${i} não encontrado, pulando...`);
          continue;
        }
        
        const railPosition = tetrisAlloc.railIndex;
        const cartPosition = tetrisAlloc.column;  // ✅ USAR DIRETAMENTE DO TETRIS
        console.log(`  🎯 [TETRIS-EXISTING] Usando posição calculada: trilho=${railPosition}, coluna=${cartPosition}`);
        
        // Criar carrinho no slot existente com posição Tetris
        const newCart = await autoclaveCartService.createNewCart(
          slotUsed.slotId,
          load.heightGroup,
          capacitorsPerCart,
          railPosition,
          cartPosition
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
          slotEndTime: slotUsed.endTime,
          railPosition: railPosition,
          cartPosition: cartPosition
        });
        
        console.log(`  ✅ Carrinho empilhado em slot existente: ${newCart.id} com ${capacitorsInCart} capacitores (trilho=${railPosition}, coluna=${cartPosition})`);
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
