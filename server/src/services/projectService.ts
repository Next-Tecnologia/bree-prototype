/**
 * SERVIÇO DE PROJETOS
 * 
 * Contém toda a lógica de negócio relacionada aos projetos de produção (PIs).
 * Gerencia CRUD completo e cálculo de progresso.
 * 
 * @module services/projectService
 */

import { supabase } from '../config/supabase.js';
import {
  Project as APIProject, // Alias para manter compatibilidade com o nome usado no arquivo
  CreateProjectDTO,
  UpdateProjectDTO,
  ProjectProgress
} from '../types/index.js';

/**
 * Transforma snake_case para camelCase
 */
function transformProjectToCamelCase(project: any): APIProject {
  return {
    id: project.id,
    piNumber: project.pi_number,
    item: project.item,
    customerName: project.customer_name,
    model: project.model,
    totalCoils: project.total_coils,
    producedCoils: project.produced_coils,
    coilsWithFuseLink: project.coils_with_fuse_link,
    specifications: {
      voltage: project.voltage,
      capacitance: project.capacitance,
      coilsPerCapacitor: project.coils_per_capacitor,
      hasFuseLink: project.has_fuse_link
    },
    startDate: new Date(project.start_date),
    targetDate: project.target_date ? new Date(project.target_date) : undefined,
    deliveryDate: project.delivery_date ? new Date(project.delivery_date) : undefined,
    quantityPieces: project.quantity_pieces,
    priority: project.priority,
    autoclaveCycleType: project.autoclave_cycle_type,
    status: project.status,
    windingSpecs: project.winding_specs,
    documents: project.documents,
    stationTimes: project.station_times
  };
}

/**
 * Lista todos os projetos
 * 
 * @param filters - Filtros opcionais (status, customer)
 * @returns Lista de projetos
 */
export async function getAllProjects(filters?: {
  status?: string;
  customerName?: string;
}): Promise<APIProject[]> {
  let query = supabase
    .from('projects')
    .select('*')
    .is('deleted_at', null) // Filtrar excluídos
    .order('created_at', { ascending: false});
  
  if (filters?.status) {
    query = query.eq('status', filters.status);
  }
  
  if (filters?.customerName) {
    query = query.ilike('customer_name', `%${filters.customerName}%`);
  }
  
  const { data, error } = await query;
  
  if (error) {
    throw new Error(`Erro ao buscar projetos: ${error.message}`);
  }
  
  return (data || []).map(transformProjectToCamelCase);
}

/**
 * Busca um projeto por ID
 * 
 * @param id - ID do projeto
 * @returns Projeto encontrado
 */
export async function getProjectById(id: string): Promise<APIProject> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null) // Filtrar excluídos
    .single();
  
  if (error) {
    throw new Error(`Erro ao buscar projeto: ${error.message}`);
  }
  
  if (!data) {
    throw new Error('Projeto não encontrado');
  }
  
  return transformProjectToCamelCase(data);
}

/**
 * Cria um novo projeto
 * 
 * @param data - Dados do projeto
 * @returns Projeto criado
 */
export async function createProject(data: CreateProjectDTO): Promise<APIProject> {
  // Validações
  if (!data.pi_number || !data.item) {
    throw new Error('PI e Item são obrigatórios');
  }
  
  if (!data.customer_name || !data.model) {
    throw new Error('Cliente e Modelo são obrigatórios');
  }
  
  // Validação relaxada para rascunhos
  if (data.status !== 'draft') {
    if (!data.total_coils || data.total_coils <= 0) {
      throw new Error('Total de bobinas deve ser maior que zero');
    }
  }
  
  // Verificar se já existe projeto com mesmo PI-Item (e não excluído)
  const { data: existing } = await supabase
    .from('projects')
    .select('id')
    .eq('pi_number', data.pi_number)
    .eq('item', data.item)
    .is('deleted_at', null)
    .single();
  
  if (existing) {
    throw new Error(`Projeto ${data.pi_number}-${data.item} já existe`);
  }
  
  // Criar projeto
  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      pi_number: data.pi_number,
      item: data.item,
      customer_name: data.customer_name,
      model: data.model,
      total_coils: data.total_coils || 0,
      quantity_pieces: data.quantity_pieces,
      produced_coils: 0,
      coils_with_fuse_link: 0,
      voltage: data.voltage,
      capacitance: data.capacitance,
      coils_per_capacitor: data.coils_per_capacitor || 6,
      has_fuse_link: data.has_fuse_link || false,
      autoclave_cycle_type: data.autoclave_cycle_type || null,
      start_date: data.start_date,
      target_date: data.target_date,
      status: data.status || 'planned',
      winding_specs: data.winding_specs,
      documents: data.documents,
      station_times: data.station_times
    })
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao criar projeto: ${error.message}`);
  }
  
  return transformProjectToCamelCase(project);
}

/**
 * Atualiza um projeto existente
 * 
 * @param id - ID do projeto
 * @param data - Dados a atualizar
 * @returns Projeto atualizado
 */
export async function updateProject(id: string, data: UpdateProjectDTO): Promise<APIProject> {
  // Verificar se projeto existe
  await getProjectById(id);

  // Validação relaxada para rascunhos
  if (data.status !== 'draft' && data.total_coils !== undefined) {
    if (data.total_coils <= 0) {
      throw new Error('Total de bobinas deve ser maior que zero');
    }
  }
  
  // Atualizar projeto
  const { data: project, error } = await supabase
    .from('projects')
    .update({
      customer_name: data.customer_name,
      model: data.model,
      total_coils: data.total_coils,
      quantity_pieces: data.quantity_pieces,
      voltage: data.voltage,
      capacitance: data.capacitance,
      coils_per_capacitor: data.coils_per_capacitor,
      has_fuse_link: data.has_fuse_link,
      autoclave_cycle_type: data.autoclave_cycle_type,
      target_date: data.target_date,
      status: data.status,
      winding_specs: data.winding_specs,
      documents: data.documents,
      station_times: data.station_times,
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao atualizar projeto: ${error.message}`);
  }
  
  return transformProjectToCamelCase(project);
}

/**
 * Remove um projeto (Soft Delete)
 * 
 * @param id - ID do projeto
 */
export async function deleteProject(id: string): Promise<void> {
  // Verificar se projeto existe
  await getProjectById(id);
  
  // Verificar se há produção registrada
  const { data: logs } = await supabase
    .from('production_logs')
    .select('id')
    .eq('project_id', id)
    .limit(1);
  
  if (logs && logs.length > 0) {
    // Se tiver produção, apenas arquiva (se desejado) ou impede.
    // Aqui vamos permitir o soft delete, mas com aviso se fosse UI interativa
    // throw new Error('Não é possível excluir projeto com produção registrada');
    // Para soft delete, geralmente é OK "excluir" da visão principal.
  }
  
  // Soft delete
  const { error } = await supabase
    .from('projects')
    .update({ 
      deleted_at: new Date().toISOString(),
      status: 'paused' // Opcional: mudar status para evitar que apareça em filtros antigos
    })
    .eq('id', id);
  
  if (error) {
    throw new Error(`Erro ao remover projeto: ${error.message}`);
  }
}

/**
 * Calcula o progresso detalhado de um projeto
 * 
 * @param id - ID do projeto
 * @returns Progresso do projeto
 */
export async function getProjectProgress(id: string): Promise<ProjectProgress> {
  const project = await getProjectById(id);
  
  // Calcular percentual de conclusão
  const completionPercentage = project.totalCoils > 0
    ? Math.round((project.producedCoils / project.totalCoils) * 100)
    : 0;
  
  // Calcular bobinas restantes
  const coilsRemaining = project.totalCoils - project.producedCoils;
  
  // Calcular capacitores completos
  const coilsPerCapacitor = project.specifications.coilsPerCapacitor || 6;
  const capacitorsCompleted = Math.floor(project.producedCoils / coilsPerCapacitor);
  const capacitorsTotal = Math.floor(project.totalCoils / coilsPerCapacitor);
  
  // Estimar data de conclusão baseado na taxa de produção
  let estimatedCompletionDate: string | undefined;
  let isOnSchedule = true;
  
  if (project.producedCoils > 0 && coilsRemaining > 0) {
    // Buscar logs de produção para calcular taxa
    const { data: logs } = await supabase
      .from('production_logs')
      .select('timestamp, quantity')
      .eq('project_id', id)
      .eq('action', 'FINISH')
      .order('timestamp', { ascending: true });
    
    if (logs && logs.length > 1) {
      // Calcular tempo decorrido
      const firstLog = new Date(logs[0]?.timestamp || '');
      const lastLog = new Date(logs[logs.length - 1]?.timestamp || '');
      const elapsedHours = (lastLog.getTime() - firstLog.getTime()) / (1000 * 60 * 60);
      
      if (elapsedHours > 0) {
        // Calcular taxa de produção (bobinas por hora)
        const productionRate = project.producedCoils / elapsedHours;
        
        // Estimar horas restantes
        const hoursRemaining = coilsRemaining / productionRate;
        
        // Calcular data estimada
        const estimatedDate = new Date();
        estimatedDate.setHours(estimatedDate.getHours() + hoursRemaining);
        estimatedCompletionDate = estimatedDate.toISOString();
        
        // Verificar se está no prazo
        if (project.targetDate) {
          const targetDate = new Date(project.targetDate);
          isOnSchedule = estimatedDate <= targetDate;
        }
      }
    }
  }
  
  return {
    project,
    completionPercentage,
    coilsRemaining,
    capacitorsCompleted,
    capacitorsTotal,
    estimatedCompletionDate,
    isOnSchedule
  };
}

/**
 * Busca projetos ativos (in-progress)
 * 
 * @returns Lista de projetos ativos
 */
export async function getActiveProjects(): Promise<APIProject[]> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('status', 'in-progress')
    .is('deleted_at', null)
    .order('start_date', { ascending: false });
  
  if (error) {
    throw new Error(`Erro ao buscar projetos ativos: ${error.message}`);
  }
  
  return (data || []).map(transformProjectToCamelCase);
}

/**
 * Inicia um projeto (muda status para in-progress)
 * 
 * @param id - ID do projeto
 * @returns Projeto atualizado
 */
export async function startProject(id: string): Promise<APIProject> {
  const { data, error } = await supabase
    .from('projects')
    .update({
      status: 'in-progress',
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao iniciar projeto: ${error.message}`);
  }
  
  return transformProjectToCamelCase(data);
}

/**
 * Finaliza um projeto (muda status para completed)
 * 
 * @param id - ID do projeto
 * @returns Projeto atualizado
 */
export async function completeProject(id: string): Promise<APIProject> {
  const { data, error } = await supabase
    .from('projects')
    .update({
      status: 'completed',
      updated_at: new Date().toISOString()
    })
    .eq('id', id)
    .select()
    .single();
  
  if (error) {
    throw new Error(`Erro ao finalizar projeto: ${error.message}`);
  }
  
  return transformProjectToCamelCase(data);
}
