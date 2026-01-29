/**
 * SERVIÇO DE CARRINHOS DE AUTOCLAVE
 * 
 * Gerencia carrinhos compartilhados entre múltiplas OPs.
 * Implementa lógica de compatibilidade de grupos e janelas de produção.
 * 
 * @module services/autoclaveCartService
 */

import { supabase } from '../config/supabase.js';
import {
  AutoclaveCart,
  AutoclaveCartItem,
  AutoclaveCartStatus,
  CartAllocation,
  CartSearchFilters
} from '../types/index.js';

// ============================================
// CONSTANTES
// ============================================

/**
 * Ordem dos grupos de altura (G1 = menor, G8 = maior)
 * Capacitor Gx pode entrar em Carrinho Gy se Gy >= Gx
 */
const HEIGHT_GROUP_ORDER = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'];

/**
 * Capacidade padrão de um carrinho (capacitores)
 */
const DEFAULT_CART_CAPACITY = 6;

// ============================================
// FUNÇÕES DE COMPATIBILIDADE
// ============================================

/**
 * Verifica se um capacitor pode entrar em um carrinho
 * 
 * Regra: Carrinho deve ser >= Capacitor
 * - Capacitor G6 pode entrar em G6, G7, G8
 * - Capacitor G1 pode entrar em qualquer (G1-G8)
 * - Capacitor G8 só pode entrar em G8
 * 
 * @param capacitorGroup - Grupo de altura do capacitor
 * @param cartGroup - Grupo de altura do carrinho
 * @returns true se compatível
 */
export function canFitInCart(capacitorGroup: string, cartGroup: string): boolean {
  const capIndex = HEIGHT_GROUP_ORDER.indexOf(capacitorGroup);
  const cartIndex = HEIGHT_GROUP_ORDER.indexOf(cartGroup);
  
  if (capIndex === -1 || cartIndex === -1) {
    console.error(`❌ Grupo de altura inválido: capacitor=${capacitorGroup}, carrinho=${cartGroup}`);
    return false;
  }
  
  // Carrinho deve ser maior ou igual ao capacitor
  return cartIndex >= capIndex;
}

/**
 * Verifica se um carrinho está bloqueado para uma OP específica
 * 
 * Regras de bloqueio:
 * 1. Carrinho fora da janela de produção da OP
 * 2. Carrinho já está cheio (complete)
 * 3. Carrinho explicitamente bloqueado
 * 
 * @param cart - Carrinho a verificar
 * @param deadlineEarliest - Limite mínimo da OP (não pode terminar ANTES)
 * @param deadlineLatest - Limite máximo da OP (não pode terminar DEPOIS)
 * @param slotEndTime - Horário de término do slot do carrinho
 * @returns true se bloqueado
 */
export function isCartBlocked(
  cart: AutoclaveCart,
  deadlineEarliest: Date | null,
  deadlineLatest: Date | null,
  slotEndTime: Date
): boolean {
  // 1. Carrinho explicitamente bloqueado
  if (cart.status === 'blocked') {
    return true;
  }
  
  // 2. Carrinho já está cheio
  if (cart.status === 'complete' || cart.currentOccupancy >= cart.maxCapacity) {
    return true;
  }
  
  // 3. Verificar janela de produção (se fornecida)
  if (deadlineEarliest && deadlineLatest) {
    const slotEnd = slotEndTime.getTime();
    const earliest = deadlineEarliest.getTime();
    const latest = deadlineLatest.getTime();
    
    // Slot termina antes do deadline_earliest (muito cedo)
    if (slotEnd < earliest) {
      console.log(`🚫 Carrinho ${cart.id} bloqueado: slot termina ANTES da janela`);
      return true;
    }
    
    // Slot termina depois do deadline_latest (muito tarde)
    if (slotEnd > latest) {
      console.log(`🚫 Carrinho ${cart.id} bloqueado: slot termina DEPOIS da janela`);
      return true;
    }
  }
  
  return false;
}

// ============================================
// FUNÇÕES DE BUSCA
// ============================================

/**
 * Busca carrinhos incompletos que podem receber capacitores
 * 
 * @param filters - Filtros de busca
 * @returns Lista de carrinhos compatíveis ordenados por ocupação DESC
 */
export async function findIncompleteCarts(filters: CartSearchFilters): Promise<AutoclaveCart[]> {
  console.log('🔍 [CART] Buscando carrinhos incompletos:', filters);
  
  let query = supabase
    .from('autoclave_carts')
    .select(`
      *,
      slot:autoclave_slots (
        id,
        machine_id,
        start_time,
        end_time,
        cycle_type,
        status
      )
    `)
    .eq('status', 'incomplete');
  
  // Filtrar por grupo de altura exato
  if (filters.heightGroup) {
    query = query.eq('height_group', filters.heightGroup);
  }
  
  const { data, error } = await query;
  
  if (error) {
    console.error('❌ Erro ao buscar carrinhos:', error);
    throw new Error(`Erro ao buscar carrinhos: ${error.message}`);
  }
  
  if (!data || data.length === 0) {
    console.log('📭 Nenhum carrinho incompleto encontrado');
    return [];
  }
  
  // Transformar e filtrar por compatibilidade e janela
  const carts: AutoclaveCart[] = [];
  const now = new Date();
  
  for (const cart of data) {
    const transformedCart = transformCart(cart);
    
    // ✅ VALIDAÇÃO TEMPORAL: Slot ainda não pode ter começado
    // Não podemos adicionar capacitores a um carrinho cujo ciclo já começou/terminou
    if (cart.slot?.start_time) {
      const slotStartTime = new Date(cart.slot.start_time);
      if (slotStartTime <= now) {
        console.log(`🚫 Carrinho ${cart.id} ignorado: slot já começou em ${cart.slot.start_time}`);
        continue;
      }
    }
    
    // Verificar compatibilidade de grupo (se minHeightGroup fornecido)
    if (filters.minHeightGroup) {
      if (!canFitInCart(filters.minHeightGroup, transformedCart.heightGroup)) {
        continue;
      }
    }
    
    // Verificar janela de produção
    if (filters.deadlineEarliest && filters.deadlineLatest && cart.slot?.end_time) {
      const slotEndTime = new Date(cart.slot.end_time);
      if (isCartBlocked(transformedCart, filters.deadlineEarliest, filters.deadlineLatest, slotEndTime)) {
        continue;
      }
    }
    
    // Excluir bloqueados explicitamente
    if (filters.excludeBlocked && transformedCart.status === 'blocked') {
      continue;
    }
    
    carts.push(transformedCart);
  }
  
  // Ordenar por ocupação descendente (preencher os mais cheios primeiro)
  carts.sort((a, b) => b.currentOccupancy - a.currentOccupancy);
  
  console.log(`✅ Encontrados ${carts.length} carrinhos compatíveis`);
  return carts;
}

/**
 * Busca um carrinho por ID
 */
export async function getCartById(cartId: string): Promise<AutoclaveCart | null> {
  const { data, error } = await supabase
    .from('autoclave_carts')
    .select(`
      *,
      slot:autoclave_slots (
        id,
        machine_id,
        start_time,
        end_time,
        cycle_type,
        status
      ),
      items:autoclave_cart_items (
        id,
        production_order_id,
        quantity,
        position_start,
        position_end,
        height_group,
        allocated_at
      )
    `)
    .eq('id', cartId)
    .single();
  
  if (error || !data) {
    return null;
  }
  
  return transformCart(data);
}

// ============================================
// FUNÇÕES DE MANIPULAÇÃO
// ============================================

/**
 * Adiciona capacitores de uma OP a um carrinho existente
 * 
 * @param cartId - ID do carrinho
 * @param productionOrderId - ID da OP
 * @param quantity - Quantidade a adicionar
 * @param heightGroup - Grupo de altura dos capacitores
 * @returns Item criado
 */
export async function addCapacitorsToCart(
  cartId: string,
  productionOrderId: string,
  quantity: number,
  heightGroup: string
): Promise<AutoclaveCartItem> {
  console.log(`➕ [CART] Adicionando ${quantity} capacitores ao carrinho ${cartId}`);
  
  // Buscar carrinho atual
  const cart = await getCartById(cartId);
  if (!cart) {
    throw new Error(`Carrinho ${cartId} não encontrado`);
  }
  
  // Verificar espaço disponível
  const availableSpace = cart.maxCapacity - cart.currentOccupancy;
  if (quantity > availableSpace) {
    throw new Error(`Espaço insuficiente: disponível ${availableSpace}, solicitado ${quantity}`);
  }
  
  // Verificar compatibilidade de grupo
  if (!canFitInCart(heightGroup, cart.heightGroup)) {
    throw new Error(`Incompatibilidade de grupo: capacitor ${heightGroup} não cabe em carrinho ${cart.heightGroup}`);
  }
  
  // Calcular posições
  const positionStart = cart.currentOccupancy + 1;
  const positionEnd = cart.currentOccupancy + quantity;
  
  // Inserir item
  const { data, error } = await supabase
    .from('autoclave_cart_items')
    .insert({
      cart_id: cartId,
      production_order_id: productionOrderId,
      quantity,
      position_start: positionStart,
      position_end: positionEnd,
      height_group: heightGroup
    })
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao adicionar capacitores: ${error.message}`);
  }
  
  console.log(`✅ Capacitores adicionados: posições ${positionStart}-${positionEnd}`);
  
  // O trigger no banco atualiza automaticamente o status do carrinho
  
  return transformCartItem(data);
}

/**
 * Cria um novo carrinho em um slot
 * 
 * @param slotId - ID do slot
 * @param heightGroup - Grupo de altura
 * @param maxCapacity - Capacidade máxima (opcional, default 6)
 * @param railPosition - Posição no trilho (opcional)
 * @param cartPosition - Posição horizontal (opcional)
 * @returns Carrinho criado
 */
export async function createNewCart(
  slotId: string,
  heightGroup: string,
  maxCapacity: number = DEFAULT_CART_CAPACITY,
  railPosition?: number,
  cartPosition?: number
): Promise<AutoclaveCart> {
  console.log(`🆕 [CART] Criando novo carrinho: slot=${slotId}, grupo=${heightGroup}`);
  
  const { data, error } = await supabase
    .from('autoclave_carts')
    .insert({
      slot_id: slotId,
      height_group: heightGroup,
      max_capacity: maxCapacity,
      current_occupancy: 0,
      status: 'incomplete',
      is_shared: false,
      rail_position: railPosition,
      cart_position: cartPosition
    })
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao criar carrinho: ${error.message}`);
  }
  
  console.log(`✅ Carrinho criado: ${data.id}`);
  return transformCart(data);
}

/**
 * Atualiza o status de um carrinho
 * 
 * @param cartId - ID do carrinho
 * @param status - Novo status
 */
export async function updateCartStatus(
  cartId: string,
  status: AutoclaveCartStatus
): Promise<void> {
  console.log(`🔄 [CART] Atualizando status do carrinho ${cartId} para ${status}`);
  
  const { error } = await supabase
    .from('autoclave_carts')
    .update({ status })
    .eq('id', cartId);
  
  if (error) {
    throw new Error(`Erro ao atualizar status: ${error.message}`);
  }
}

/**
 * Lista todos os carrinhos de um slot
 */
export async function getCartsBySlot(slotId: string): Promise<AutoclaveCart[]> {
  const { data, error } = await supabase
    .from('autoclave_carts')
    .select(`
      *,
      items:autoclave_cart_items (
        id,
        production_order_id,
        quantity,
        position_start,
        position_end,
        height_group
      )
    `)
    .eq('slot_id', slotId)
    .order('rail_position', { ascending: true })
    .order('cart_position', { ascending: true });
  
  if (error) {
    throw new Error(`Erro ao buscar carrinhos do slot: ${error.message}`);
  }
  
  return (data || []).map(transformCart);
}

/**
 * Lista carrinhos que contêm itens de uma OP específica
 */
export async function getCartsByProductionOrder(productionOrderId: string): Promise<AutoclaveCart[]> {
  const { data: items, error: itemsError } = await supabase
    .from('autoclave_cart_items')
    .select('cart_id')
    .eq('production_order_id', productionOrderId);
  
  if (itemsError || !items || items.length === 0) {
    return [];
  }
  
  const cartIds = [...new Set(items.map(i => i.cart_id))];
  
  const { data, error } = await supabase
    .from('autoclave_carts')
    .select(`
      *,
      items:autoclave_cart_items (
        id,
        production_order_id,
        quantity,
        position_start,
        position_end,
        height_group
      )
    `)
    .in('id', cartIds);
  
  if (error) {
    throw new Error(`Erro ao buscar carrinhos da OP: ${error.message}`);
  }
  
  return (data || []).map(transformCart);
}

// ============================================
// FUNÇÕES DE TRANSFORMAÇÃO
// ============================================

/**
 * Transforma dados do banco para interface TypeScript
 */
function transformCart(data: any): AutoclaveCart {
  return {
    id: data.id,
    slotId: data.slot_id,
    heightGroup: data.height_group,
    maxCapacity: data.max_capacity,
    currentOccupancy: data.current_occupancy,
    status: data.status,
    isShared: data.is_shared,
    railPosition: data.rail_position,
    cartPosition: data.cart_position,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    slot: data.slot ? {
      id: data.slot.id,
      machineId: data.slot.machine_id,
      startTime: data.slot.start_time,
      endTime: data.slot.end_time,
      cycleType: data.slot.cycle_type,
      status: data.slot.status,
      createdAt: data.slot.created_at,
      updatedAt: data.slot.updated_at
    } : undefined,
    items: data.items?.map(transformCartItem)
  };
}

function transformCartItem(data: any): AutoclaveCartItem {
  return {
    id: data.id,
    cartId: data.cart_id,
    productionOrderId: data.production_order_id,
    quantity: data.quantity,
    positionStart: data.position_start,
    positionEnd: data.position_end,
    heightGroup: data.height_group,
    allocatedAt: data.allocated_at
  };
}

// ============================================
// ESTATÍSTICAS
// ============================================

/**
 * Retorna estatísticas de ocupação de carrinhos
 */
export async function getCartStatistics(): Promise<{
  totalCarts: number;
  completeCarts: number;
  incompleteCarts: number;
  sharedCarts: number;
  averageOccupancy: number;
}> {
  const { data, error } = await supabase
    .from('autoclave_carts')
    .select('status, is_shared, current_occupancy, max_capacity');
  
  if (error || !data) {
    return {
      totalCarts: 0,
      completeCarts: 0,
      incompleteCarts: 0,
      sharedCarts: 0,
      averageOccupancy: 0
    };
  }
  
  const totalCarts = data.length;
  const completeCarts = data.filter(c => c.status === 'complete').length;
  const incompleteCarts = data.filter(c => c.status === 'incomplete').length;
  const sharedCarts = data.filter(c => c.is_shared).length;
  
  const totalOccupancy = data.reduce((sum, c) => sum + (c.current_occupancy / c.max_capacity), 0);
  const averageOccupancy = totalCarts > 0 ? (totalOccupancy / totalCarts) * 100 : 0;
  
  return {
    totalCarts,
    completeCarts,
    incompleteCarts,
    sharedCarts,
    averageOccupancy: Math.round(averageOccupancy * 100) / 100
  };
}
