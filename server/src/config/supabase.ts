/**
 * CONFIGURAÇÃO DO SUPABASE
 * 
 * Este arquivo configura a conexão com o Supabase (PostgreSQL + APIs).
 * 
 * DESENVOLVIMENTO: Usa Supabase Cloud (gratuito)
 * PRODUÇÃO: Usa Supabase Self-hosted (Docker no servidor local)
 * 
 * @module config/supabase
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Carrega variáveis de ambiente
dotenv.config();

// Validação das variáveis de ambiente obrigatórias
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    '❌ ERRO: Variáveis de ambiente SUPABASE_URL e SUPABASE_SERVICE_KEY são obrigatórias!\n' +
    'Copie o arquivo .env.example para .env e configure as credenciais.'
  );
}

/**
 * Cliente Supabase configurado
 * 
 * Usa a SERVICE_KEY para ter acesso total ao banco de dados,
 * ignorando as políticas de RLS (Row Level Security).
 * 
 * IMPORTANTE: Nunca exponha a SERVICE_KEY no frontend!
 */
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  },
  db: {
    schema: 'public'
  }
});

/**
 * Testa a conexão com o banco de dados
 * 
 * @returns Promise<boolean> - true se conectado, false caso contrário
 */
export async function testConnection(): Promise<boolean> {
  try {
    const { error } = await supabase.from('stations').select('count', { count: 'exact', head: true });
    
    if (error) {
      console.error('❌ Erro ao conectar com Supabase:', error.message);
      return false;
    }
    
    console.log('✅ Conexão com Supabase estabelecida com sucesso!');
    return true;
  } catch (error) {
    console.error('❌ Erro ao testar conexão:', error);
    return false;
  }
}

/**
 * Informações sobre o ambiente atual
 */
export const dbInfo = {
  url: supabaseUrl,
  environment: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production'
};

console.log(`🔌 Supabase configurado: ${dbInfo.environment} - ${dbInfo.url}`);
