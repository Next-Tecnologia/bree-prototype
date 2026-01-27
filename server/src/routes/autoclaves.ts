/**
 * ROTAS DE AUTOCLAVES
 * 
 * Gerencia slots de autoclave e scanner do operador
 */

import express from 'express';
import { supabase } from '../config/supabase.js';

const router = express.Router();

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
