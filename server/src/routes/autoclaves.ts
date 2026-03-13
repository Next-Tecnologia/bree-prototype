/**
 * ROTAS DE AUTOCLAVES
 * 
 * Gerencia slots de autoclave e scanner do operador
 */

import express, { Router } from 'express';
import { supabase } from '../config/supabase.js';

const router: Router = express.Router();

/**
 * GET /api/machines/:machineId/autoclave-slots
 * Busca slots de autoclave para uma máquina específica
 */
router.get('/machines/:machineId/autoclave-slots', async (req, res) => {
  try {
    const { machineId } = req.params;

    // Buscar slots da máquina
    const { data: slots, error: slotsError } = await supabase
      .from('autoclave_slots')
      .select('*')
      .eq('machine_id', machineId)
      .in('status', ['planned', 'active', 'completed'])
      .order('start_time', { ascending: true });

    if (slotsError) throw slotsError;

    if (!slots || slots.length === 0) {
      return res.json([]);
    }

    // Buscar items de cada slot
    const slotIds = slots.map(s => s.id);
    const { data: items, error: itemsError } = await supabase
      .from('autoclave_slot_items')
      .select(`
        *,
        production_orders (
          order_number,
          quantity_pieces,
          projects (
            pi_number,
            item,
            model
          )
        )
      `)
      .in('slot_id', slotIds);

    if (itemsError) throw itemsError;

    // Montar resposta com items agrupados por slot
    const slotsWithItems = slots.map(slot => {
      const slotItems = (items || [])
        .filter(item => item.slot_id === slot.id)
        .map(item => ({
          id: item.id,
          slotId: item.slot_id,
          productionOrderId: item.production_order_id,
          plannedQuantity: item.planned_quantity,
          scannedQuantity: item.scanned_quantity || 0,
          railAllocation: item.rail_allocation,
          order: item.production_orders ? {
            orderNumber: item.production_orders.order_number,
            quantityPieces: item.production_orders.quantity_pieces,
            project: item.production_orders.projects ? {
              piNumber: item.production_orders.projects.pi_number,
              item: item.production_orders.projects.item,
              model: item.production_orders.projects.model
            } : undefined
          } : undefined
        }));

      return {
        id: slot.id,
        machineId: slot.machine_id,
        startTime: slot.start_time,
        endTime: slot.end_time,
        cycleType: slot.cycle_type,
        status: slot.status,
        items: slotItems
      };
    });

    res.json(slotsWithItems);
  } catch (error) {
    console.error('Erro ao buscar slots:', error);
    res.status(500).json({ error: 'Erro ao buscar slots de autoclave' });
  }
});

/**
 * POST /api/autoclave-slots/:slotId/scan
 * Registra escaneamento de peça em um slot
 */
router.post('/autoclave-slots/:slotId/scan', async (req, res) => {
  try {
    const { slotId } = req.params;
    const { itemId, quantity = 1 } = req.body;

    if (!itemId) {
      return res.status(400).json({ error: 'itemId é obrigatório' });
    }

    // Buscar item atual
    const { data: currentItem, error: fetchError } = await supabase
      .from('autoclave_slot_items')
      .select('*')
      .eq('id', itemId)
      .eq('slot_id', slotId)
      .single();

    if (fetchError) throw fetchError;
    if (!currentItem) {
      return res.status(404).json({ error: 'Item não encontrado no slot' });
    }

    // Calcular novo valor
    const newScannedQuantity = (currentItem.scanned_quantity || 0) + quantity;

    // Validar cota
    if (newScannedQuantity > currentItem.planned_quantity) {
      return res.status(400).json({ 
        error: 'Quantidade escaneada excederia a cota planejada',
        currentQuantity: currentItem.scanned_quantity,
        plannedQuantity: currentItem.planned_quantity
      });
    }

    // Atualizar quantidade escaneada
    const { data: updatedItem, error: updateError } = await supabase
      .from('autoclave_slot_items')
      .update({
        scanned_quantity: newScannedQuantity,
        updated_at: new Date().toISOString()
      })
      .eq('id', itemId)
      .select()
      .single();

    if (updateError) throw updateError;

    // Verificar se todos os items do slot foram completados
    const { data: allItems } = await supabase
      .from('autoclave_slot_items')
      .select('planned_quantity, scanned_quantity')
      .eq('slot_id', slotId);

    const allComplete = allItems?.every(i => 
      (i.scanned_quantity || 0) >= i.planned_quantity
    );

    // Se todos completos, atualizar status do slot para 'active' (pronto para iniciar ciclo)
    if (allComplete) {
      await supabase
        .from('autoclave_slots')
        .update({ 
          status: 'active',
          updated_at: new Date().toISOString()
        })
        .eq('id', slotId);
    }

    res.json({
      id: updatedItem.id,
      scannedQuantity: updatedItem.scanned_quantity,
      plannedQuantity: updatedItem.planned_quantity,
      slotComplete: allComplete
    });

  } catch (error) {
    console.error('Erro ao registrar scan:', error);
    res.status(500).json({ error: 'Erro ao registrar escaneamento' });
  }
});

/**
 * POST /api/autoclave-slots/:slotId/start
 * Inicia um ciclo de autoclave
 */
router.post('/autoclave-slots/:slotId/start', async (req, res) => {
  try {
    const { slotId } = req.params;

    // Atualizar status para 'active' e registrar início real
    const { data, error } = await supabase
      .from('autoclave_slots')
      .update({
        status: 'active',
        actual_start: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', slotId)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Erro ao iniciar slot:', error);
    res.status(500).json({ error: 'Erro ao iniciar ciclo de autoclave' });
  }
});

/**
 * GET /api/autoclave-slots/:slotId/carts
 * Busca carrinhos de um slot com seus itens e posições
 */
router.get('/autoclave-slots/:slotId/carts', async (req, res) => {
  try {
    const { slotId } = req.params;

    // Buscar carrinhos do slot com seus itens
    const { data: carts, error: cartsError } = await supabase
      .from('autoclave_carts')
      .select(`
        *,
        items:autoclave_cart_items (
          id,
          production_order_id,
          quantity,
          height_group
        )
      `)
      .eq('slot_id', slotId)
      .order('rail_position', { ascending: true })
      .order('cart_position', { ascending: true });

    if (cartsError) throw cartsError;

    if (!carts || carts.length === 0) {
      return res.json({ carts: [], summary: { totalCarts: 0, totalCapacitors: 0, orders: [] } });
    }

    // Buscar informações das OPs relacionadas
    const orderIds = [...new Set(
      carts.flatMap(c => (c.items || []).map((i: any) => i.production_order_id)).filter(Boolean)
    )];

    let ordersMap: Record<string, any> = {};
    if (orderIds.length > 0) {
      const { data: orders } = await supabase
        .from('production_orders')
        .select(`
          id,
          order_number,
          quantity_pieces,
          projects (
            pi_number,
            item,
            model
          )
        `)
        .in('id', orderIds);

      if (orders) {
        ordersMap = orders.reduce((acc, o) => {
          acc[o.id] = o;
          return acc;
        }, {} as Record<string, any>);
      }
    }

    // Gerar cores únicas para cada OP
    const orderColors: Record<string, string> = {};
    const colorPalette = [
      '#00ff88', '#ff6b6b', '#4ecdc4', '#ffe66d', '#a388ee',
      '#ff8b94', '#91e5a9', '#ffc93c', '#6eb5ff', '#ff9f43'
    ];
    orderIds.forEach((id, idx) => {
      orderColors[id] = colorPalette[idx % colorPalette.length] || '#888888';
    });

    // Mapear carrinhos com dados enriquecidos
    const enrichedCarts = carts.map(cart => {
      const items = (cart.items || []).map((item: any) => {
        const order = ordersMap[item.production_order_id];
        return {
          id: item.id,
          productionOrderId: item.production_order_id,
          quantity: item.quantity,
          heightGroup: item.height_group,
          orderNumber: order?.order_number || 'OP Desconhecida',
          piNumber: order?.projects?.pi_number || '?',
          itemCode: order?.projects?.item || '?',
          model: order?.projects?.model || 'Modelo ?',
          color: orderColors[item.production_order_id] || '#888888'
        };
      });

      return {
        id: cart.id,
        slotId: cart.slot_id,
        heightGroup: cart.height_group,
        railPosition: cart.rail_position,
        cartPosition: cart.cart_position,
        maxCapacity: cart.max_capacity,
        currentOccupancy: cart.current_occupancy,
        items,
        totalQuantity: items.reduce((sum: number, i: any) => sum + i.quantity, 0),
        primaryColor: items.length > 0 ? items[0].color : '#888888',
        primaryOrderNumber: items.length > 0 ? items[0].orderNumber : null
      };
    });

    // Calcular resumo
    const summary = {
      totalCarts: carts.length,
      totalCapacitors: enrichedCarts.reduce((sum, c) => sum + c.totalQuantity, 0),
      orders: orderIds.map(id => ({
        id,
        orderNumber: ordersMap[id]?.order_number || 'OP Desconhecida',
        piNumber: ordersMap[id]?.projects?.pi_number || '?',
        model: ordersMap[id]?.projects?.model || '?',
        color: orderColors[id],
        totalInSlot: enrichedCarts.reduce((sum, c) => 
          sum + c.items.filter((i: any) => i.productionOrderId === id).reduce((s: number, i: any) => s + i.quantity, 0)
        , 0)
      }))
    };

    res.json({ carts: enrichedCarts, summary });
  } catch (error) {
    console.error('Erro ao buscar carrinhos:', error);
    res.status(500).json({ error: 'Erro ao buscar carrinhos do slot' });
  }
});

/**
 * POST /api/autoclave-slots/:slotId/complete
 * Completa um ciclo de autoclave
 */
router.post('/autoclave-slots/:slotId/complete', async (req, res) => {
  try {
    const { slotId } = req.params;

    // Atualizar status para 'completed' e registrar fim real
    const { data, error } = await supabase
      .from('autoclave_slots')
      .update({
        status: 'completed',
        actual_end: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', slotId)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Erro ao completar slot:', error);
    res.status(500).json({ error: 'Erro ao completar ciclo de autoclave' });
  }
});

export default router;
