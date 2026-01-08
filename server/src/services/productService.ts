/**
 * SERVIÇO DE PRODUTOS
 * 
 * Gerencia o acesso aos dados mestres de produtos (Capacitores).
 * 
 * @module services/productService
 */

import { supabase } from '../config/supabase.js';

/**
 * Busca um produto pelo código único
 * 
 * @param code - Código do capacitor
 * @returns Produto encontrado ou null
 */
export async function getProductByCode(code: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('code', code)
    .single();
  
  if (error) {
    // If not found, return null instead of throwing
    if (error.code === 'PGRST116') {
      return null;
    }
    throw new Error(`Erro ao buscar produto: ${error.message}`);
  }
  
  return data;
}

/**
 * Busca todos os produtos (para autocomplete)
 */
export async function getAllProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('id, code, description')
    .order('code');
    
  if (error) {
    throw new Error(`Erro ao listar produtos: ${error.message}`);
  }
  
  return data;
}
