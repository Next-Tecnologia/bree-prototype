/**
 * SERVIÇO DE MATERIAIS
 * 
 * Gerencia o acesso aos dados de materiais e componentes.
 * 
 * @module services/materialService
 */

import { supabase } from '../config/supabase.js';

/**
 * Busca materiais por categoria
 * 
 * @param category - Categoria do material (raw_material, fuse_link, braid, bushing)
 * @returns Lista de materiais
 */
export async function getMaterialsByCategory(category: string) {
  const { data, error } = await supabase
    .from('materials')
    .select('*')
    .eq('category', category)
    .order('name');
  
  if (error) {
    throw new Error(`Erro ao buscar materiais: ${error.message}`);
  }
  
  return data;
}

/**
 * Busca todos os materiais
 */
export async function getAllMaterials() {
  const { data, error } = await supabase
    .from('materials')
    .select('*')
    .order('category')
    .order('name');
    
  if (error) {
    throw new Error(`Erro ao listar materiais: ${error.message}`);
  }
  
  return data;
}
