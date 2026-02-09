/**
 * SERVIÇO DE API - CAMADA DE COMUNICAÇÃO COM BACKEND
 * 
 * Este arquivo centraliza todas as chamadas HTTP para o backend Express.
 * Fornece uma interface limpa e tipada para consumir as 71 rotas disponíveis.
 * 
 * @module services/api
 */

// URL base da API (configurável via variável de ambiente)
// Em produção, usa string vazia para chamadas relativas à mesma origem
// Em desenvolvimento, usa localhost:3001
const API_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:3001');

/**
 * Helper para realizar requisições HTTP com tratamento de erros
 */
async function fetchAPI<T = any>(
  url: string,
  options?: RequestInit
): Promise<T> {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });

    // Se for 204 No Content, retorna null
    if (response.status === 204) {
      return null as any;
    }

    // Tenta parsear a resposta como JSON
    const data = await response.json();

    // Se a resposta não for OK, lança erro
    if (!response.ok) {
      throw new Error(data.error || data.message || 'Erro na requisição');
    }

    // Retorna os dados (pode ser o objeto completo ou apenas data.data)
    return data.data !== undefined ? data.data : data;
  } catch (error) {
    console.error('❌ API Error:', error);
    throw error;
  }
}

/**
 * Helper para construir query params
 */
function buildQueryParams(params?: Record<string, any>): string {
  if (!params) return '';
  
  const filtered = Object.entries(params)
    .filter(([_, value]) => value !== undefined && value !== null && value !== '')
    .reduce((acc, [key, value]) => ({ ...acc, [key]: value }), {});
  
  const queryString = new URLSearchParams(filtered).toString();
  return queryString ? `?${queryString}` : '';
}

/**
 * API Service - Objeto principal com todos os módulos
 */
export const api = {
  /**
   * MÓDULO: PROJETOS
   * Gerenciamento de projetos/PIs
   */
  projects: {
    /**
     * Lista todos os projetos
     */
    getAll: () => 
      fetchAPI(`${API_URL}/api/projects`),

    /**
     * Busca projeto por ID
     */
    getById: (id: string) => 
      fetchAPI(`${API_URL}/api/projects/${id}`),

    /**
     * Cria novo projeto
     */
    create: (data: any) => 
      fetchAPI(`${API_URL}/api/projects`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Atualiza projeto existente
     */
    update: (id: string, data: any) => 
      fetchAPI(`${API_URL}/api/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),

    /**
     * Remove projeto
     */
    delete: (id: string) => 
      fetchAPI(`${API_URL}/api/projects/${id}`, {
        method: 'DELETE',
      }),

    /**
     * Busca progresso detalhado do projeto
     */
    getProgress: (id: string) => 
      fetchAPI(`${API_URL}/api/projects/${id}/progress`),

    /**
     * Busca projetos por status
     */
    getByStatus: (status: string) => 
      fetchAPI(`${API_URL}/api/projects/status/${status}`),

    /**
     * Busca projetos ativos
     */
    getActive: () => 
      fetchAPI(`${API_URL}/api/projects/active`),

    /**
     * Busca estatísticas do projeto
     */
    getStats: (id: string) => 
      fetchAPI(`${API_URL}/api/projects/${id}/stats`),

    /**
     * Atualiza status do projeto
     */
    updateStatus: (id: string, status: string) => 
      fetchAPI(`${API_URL}/api/projects/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),

    /**
     * Busca progresso do projeto em cada estação
     */
    getStationProgress: (id: string) => 
      fetchAPI(`${API_URL}/api/projects/${id}/station-progress`),

    /**
     * Busca métricas resumidas do projeto para o dashboard
     */
    getSummaryMetrics: (id: string) => 
      fetchAPI(`${API_URL}/api/projects/${id}/summary-metrics`),
  },

  /**
   * MÓDULO: ESTAÇÕES
   * Gerenciamento de estações de trabalho
   */
  stations: {
    /**
     * Lista todas as estações
     */
    getAll: () => 
      fetchAPI(`${API_URL}/api/stations`),

    /**
     * Busca estação por ID
     */
    getById: (id: string) => 
      fetchAPI(`${API_URL}/api/stations/${id}`),

    /**
     * Atualiza estação
     */
    update: (id: string, data: any) => 
      fetchAPI(`${API_URL}/api/stations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),

    /**
     * Busca fila de trabalho da estação
     */
    getQueue: (id: string, productionOrderId?: string) => {
      const params = productionOrderId ? `?productionOrderId=${productionOrderId}` : '';
      return fetchAPI(`${API_URL}/api/stations/${id}/queue${params}`);
    },

    /**
     * Busca métricas da estação
     */
    getMetrics: (id: string, filters?: any) => 
      fetchAPI(`${API_URL}/api/stations/${id}/metrics${buildQueryParams(filters)}`),

    /**
     * Atualiza status da estação
     */
    updateStatus: (id: string, status: string) => 
      fetchAPI(`${API_URL}/api/stations/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),

    /**
     * Busca estações ativas
     */
    getActive: () => 
      fetchAPI(`${API_URL}/api/stations/active`),

    /**
     * Busca histórico da estação
     */
    getHistory: (id: string, filters?: any) => 
      fetchAPI(`${API_URL}/api/stations/${id}/history${buildQueryParams(filters)}`),
  },

  /**
   * MÓDULO: OPERADORES
   * Gerenciamento de operadores
   */
  operators: {
    /**
     * Lista todos os operadores
     */
    getAll: () => 
      fetchAPI(`${API_URL}/api/operators`),

    /**
     * Busca operador por ID
     */
    getById: (id: string) => 
      fetchAPI(`${API_URL}/api/operators/${id}`),

    /**
     * Cria novo operador
     */
    create: (data: any) => 
      fetchAPI(`${API_URL}/api/operators`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Atualiza operador
     */
    update: (id: string, data: any) => 
      fetchAPI(`${API_URL}/api/operators/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),

    /**
     * Desativa operador
     */
    deactivate: (id: string) => 
      fetchAPI(`${API_URL}/api/operators/${id}`, {
        method: 'DELETE',
      }),

    /**
     * Busca performance do operador
     */
    getPerformance: (id: string, filters?: any) => 
      fetchAPI(`${API_URL}/api/operators/${id}/performance${buildQueryParams(filters)}`),

    /**
     * Busca operadores ativos
     */
    getActive: (stationId?: string) => 
      fetchAPI(`${API_URL}/api/operators/active${buildQueryParams({ stationId })}`),

    /**
     * Busca histórico do operador
     */
    getHistory: (id: string, filters?: any) => 
      fetchAPI(`${API_URL}/api/operators/${id}/history${buildQueryParams(filters)}`),
  },

  /**
   * MÓDULO: MÁQUINAS
   * Gerenciamento de máquinas
   */
  machines: {
    /**
     * Lista todas as máquinas
     */
    getAll: () => 
      fetchAPI(`${API_URL}/api/machines`),

    /**
     * Busca máquina por ID
     */
    getById: (id: string) => 
      fetchAPI(`${API_URL}/api/machines/${id}`),

    /**
     * Cria nova máquina
     */
    create: (data: any) => 
      fetchAPI(`${API_URL}/api/machines`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Atualiza máquina
     */
    update: (id: string, data: any) => 
      fetchAPI(`${API_URL}/api/machines/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),

    /**
     * Atualiza status da máquina
     */
    updateStatus: (id: string, status: string) => 
      fetchAPI(`${API_URL}/api/machines/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),

    /**
     * Busca histórico de uso da máquina
     */
    getHistory: (id: string, filters?: any) => 
      fetchAPI(`${API_URL}/api/machines/${id}/history${buildQueryParams(filters)}`),

    /**
     * Busca máquinas disponíveis
     */
    getAvailable: (stationId?: string) => 
      fetchAPI(`${API_URL}/api/machines/available${buildQueryParams({ stationId })}`),

    /**
     * Busca máquinas por estação
     */
    getByStation: (stationId: string) => 
      fetchAPI(`${API_URL}/api/machines?stationId=${stationId}`),
  },

  /**
   * MÓDULO: PRODUÇÃO
   * Apontamentos e sessões de produção
   */
  production: {
    /**
     * Inicia nova sessão de trabalho
     */
    startSession: (data: {
      stationId: string;
      operatorId: string;
      machineId?: string;
      projectId: string;
    }) => 
      fetchAPI(`${API_URL}/api/production/start-session`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Registra apontamento de produção
     */
    logProduction: (data: {
      sessionId?: string;
      stationId: string;
      operatorId?: string;
      projectId?: string;
      action: 'START' | 'FINISH' | 'PAUSE' | 'RESUME';
      quantity?: number;
      status?: 'OK' | 'NOK' | 'REWORK';
      itemCode?: string;
      notes?: string;
      testData?: Record<string, any>;
    }) => 
      fetchAPI(`${API_URL}/api/production/log`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Pausa operação
     */
    pause: (data: {
      sessionId: string;
      stationId: string;
      operatorId: string;
      reason: string;
      category?: string;
    }) => 
      fetchAPI(`${API_URL}/api/production/pause`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Retoma operação
     */
    resume: (data: {
      sessionId: string;
      downtimeEventId: string;
    }) => 
      fetchAPI(`${API_URL}/api/production/resume`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Finaliza sessão
     */
    finishSession: (data: {
      sessionId: string;
      stationId: string;
    }) => 
      fetchAPI(`${API_URL}/api/production/finish-session`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Registra operação de montagem
     */
    assemble: (data: {
      sessionId: string;
      stationId: string;
      projectId: string;
      productionOrderId?: string;  // ✅ ADICIONAR
      childItemCodes?: string[];
      quantity?: number;
    }) =>
      fetchAPI(`${API_URL}/api/production/assemble`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Busca histórico de produção
     */
    getHistory: (filters?: {
      stationId?: string;
      projectId?: string;
      operatorId?: string;
      startDate?: string;
      endDate?: string;
      limit?: number;
    }) => 
      fetchAPI(`${API_URL}/api/production/history${buildQueryParams(filters)}`),

    /**
     * Busca sessões ativas de um operador
     */
    getActiveSessions: (operatorId: string) => 
      fetchAPI(`${API_URL}/api/production/active-sessions/${operatorId}`),

    /**
     * Envia heartbeat para manter sessão ativa
     */
    sendHeartbeat: (sessionId: string) => 
      fetchAPI(`${API_URL}/api/production/heartbeat`, {
        method: 'POST',
        body: JSON.stringify({ sessionId }),
      }),

    /**
     * Busca o próximo número de série que será gerado
     */
    getNextSerial: (projectId: string) => 
      fetchAPI(`${API_URL}/api/production/next-serial/${projectId}`),

    /**
     * Valida se um item pertence ao projeto especificado
     */
    validateItem: (itemCode: string, projectId: string, stationId?: string) => 
      fetchAPI(`${API_URL}/api/production/validate-item/${encodeURIComponent(itemCode)}/${projectId}${stationId ? `?stationId=${stationId}` : ''}`),
  },

  /**
   * MÓDULO: QUALIDADE
   * Controle de qualidade e testes
   */
  quality: {
    /**
     * Registra teste de qualidade
     */
    registerTest: (data: {
      workItemId: string;
      stationId: string;
      operatorId?: string;
      result: 'approved' | 'rejected';
      failureType?: string;
      severity?: 'low' | 'medium' | 'critical';
      actionTaken?: 'scrap' | 'rework' | 'concession';
      canRecover?: boolean;
      costImpact?: number;
      notes?: string;
      testData?: any;
    }) => 
      fetchAPI(`${API_URL}/api/quality/test`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Busca registros de qualidade
     */
    getRecords: (filters?: any) => 
      fetchAPI(`${API_URL}/api/quality/records${buildQueryParams(filters)}`),

    /**
     * Análise de falhas (Pareto)
     */
    getFailures: (filters?: any) => 
      fetchAPI(`${API_URL}/api/quality/failures${buildQueryParams(filters)}`),

    /**
     * Calcula FTT (First Time Through)
     */
    getFTT: (filters?: any) => 
      fetchAPI(`${API_URL}/api/quality/ftt${buildQueryParams(filters)}`),

    /**
     * Defeitos por tipo
     */
    getDefects: (filters?: any) => 
      fetchAPI(`${API_URL}/api/quality/defects${buildQueryParams(filters)}`),

    /**
     * Estatísticas gerais
     */
    getStats: (filters?: any) => 
      fetchAPI(`${API_URL}/api/quality/stats${buildQueryParams(filters)}`),

    /**
     * Histórico de testes de um work_item
     */
    getWorkItemHistory: (workItemId: string) => 
      fetchAPI(`${API_URL}/api/quality/work-item/${workItemId}/history`),
  },

  /**
   * MÓDULO: LOTES
   * Operações em lote (Estufa, Autoclave)
   */
  batch: {
    /**
     * Inicia operação em lote
     */
    start: (data: {
      stationId: string;
      operatorId?: string;
      machineId?: string;
      workItemIds: string[];
      countdownSeconds?: number;
    }) => 
      fetchAPI(`${API_URL}/api/batch/start`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Finaliza operação em lote
     */
    finish: (id: string, data?: { operationType?: 'Secagem' | 'Impregnação'; skipStationUpdate?: boolean }) => 
      fetchAPI(`${API_URL}/api/batch/${id}/finish`, {
        method: 'POST',
        body: JSON.stringify(data || {}),
      }),

    /**
     * Cancela operação em lote
     */
    cancel: (id: string, reason: string) => 
      fetchAPI(`${API_URL}/api/batch/${id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),

    /**
     * Busca status do lote
     */
    getStatus: (id: string) => 
      fetchAPI(`${API_URL}/api/batch/${id}`),

    /**
     * Lista work_items do lote
     */
    getWorkItems: (id: string) => 
      fetchAPI(`${API_URL}/api/batch/${id}/work-items`),

    /**
     * Busca lotes ativos
     */
    getActive: (stationId?: string) => 
      fetchAPI(`${API_URL}/api/batch/active${buildQueryParams({ stationId })}`),

    /**
     * Histórico de operações em lote
     */
    getHistory: (filters?: any) => 
      fetchAPI(`${API_URL}/api/batch/history${buildQueryParams(filters)}`),
  },

  /**
   * MÓDULO: MÉTRICAS
   * KPIs e indicadores de desempenho
   */
  metrics: {
    /**
     * Métricas do dashboard
     */
    getDashboard: (filters?: any) => 
      fetchAPI(`${API_URL}/api/metrics/dashboard${buildQueryParams(filters)}`),

    /**
     * Calcula OEE (Overall Equipment Effectiveness)
     */
    getOEE: (filters?: {
      stationId?: string;
      startDate?: string;
      endDate?: string;
    }) => 
      fetchAPI(`${API_URL}/api/metrics/oee${buildQueryParams(filters)}`),

    /**
     * Calcula FTT (First Time Through)
     */
    getFTT: (filters?: any) => 
      fetchAPI(`${API_URL}/api/metrics/ftt${buildQueryParams(filters)}`),

    /**
     * Calcula Takt Time
     */
    getTaktTime: (filters?: any) => 
      fetchAPI(`${API_URL}/api/metrics/takt-time${buildQueryParams(filters)}`),

    /**
     * Detecta gargalos
     */
    getBottlenecks: () => 
      fetchAPI(`${API_URL}/api/metrics/bottlenecks`),

    /**
     * Tendência de produção
     */
    getTrend: (period: 'day' | 'week' | 'month', filters?: any) => 
      fetchAPI(`${API_URL}/api/metrics/trend${buildQueryParams({ period, ...filters })}`),
  },

  /**
   * MÓDULO: ALERTAS
   * Sistema de alertas e notificações
   */
  alerts: {
    /**
     * Lista todos os alertas
     */
    getAll: (filters?: {
      stationId?: string;
      type?: string;
      severity?: string;
      acknowledged?: boolean;
    }) => 
      fetchAPI(`${API_URL}/api/alerts${buildQueryParams(filters)}`),

    /**
     * Lista apenas alertas ativos
     */
    getActive: () => 
      fetchAPI(`${API_URL}/api/alerts/active`),

    /**
     * Cria alerta manualmente
     */
    create: (data: {
      type: string;
      stationId?: string;
      message: string;
      severity?: 'low' | 'medium' | 'high' | 'critical';
      metadata?: any;
    }) => 
      fetchAPI(`${API_URL}/api/alerts`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Reconhece alerta
     */
    acknowledge: (id: string, operatorId: string) => 
      fetchAPI(`${API_URL}/api/alerts/${id}/acknowledge`, {
        method: 'POST',
        body: JSON.stringify({ operatorId }),
      }),

    /**
     * Executa todas as detecções automáticas
     */
    autoDetect: () => 
      fetchAPI(`${API_URL}/api/alerts/auto-detect`, {
        method: 'POST',
      }),

    /**
     * Detecta gargalos
     */
    detectBottlenecks: () => 
      fetchAPI(`${API_URL}/api/alerts/detect-bottlenecks`, {
        method: 'POST',
      }),

    /**
     * Detecta problemas de qualidade
     */
    detectQuality: () => 
      fetchAPI(`${API_URL}/api/alerts/detect-quality`, {
        method: 'POST',
      }),

    /**
     * Verifica lotes concluídos
     */
    checkBatches: () => 
      fetchAPI(`${API_URL}/api/alerts/check-batches`, {
        method: 'POST',
      }),
  },

  /**
   * MÓDULO: PRODUTOS
   * Gerenciamento de dados mestres de produtos
   */
  products: {
    /**
     * Busca produto pelo código
     */
    getByCode: (code: string) => 
      fetchAPI(`${API_URL}/api/products/${code}`),

    /**
     * Lista todos os produtos
     */
    getAll: () => 
      fetchAPI(`${API_URL}/api/products`),
  },

  /**
   * MÓDULO: MATERIAIS
   * Gerenciamento de materiais e componentes
   */
  materials: {
    /**
     * Lista todos os materiais, opcionalmente filtrados por categoria
     */
    getAll: (category?: string) => 
      fetchAPI(`${API_URL}/api/materials${buildQueryParams({ category })}`),
  },

  /**
   * MÓDULO: ORDENS DE PRODUÇÃO
   * Gerenciamento de OPs
   */
  productionOrders: {
    create: (data: {
      projectId: string;
      quantityPieces: number;
      dueDate?: string;
      priority?: string;
      notes?: string;
    }) => 
      fetchAPI(`${API_URL}/api/production-orders`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    getByProject: (projectId: string, stationId?: string) => 
      fetchAPI(`${API_URL}/api/production-orders/project/${projectId}${stationId ? `?stationId=${stationId}` : ''}`),

    getAll: () => 
      fetchAPI(`${API_URL}/api/production-orders`),

    updateStatus: (id: string, status: string) => 
      fetchAPI(`${API_URL}/api/production-orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),

    delete: (id: string) => 
      fetchAPI(`${API_URL}/api/production-orders/${id}`, {
        method: 'DELETE',
      }),
  },

  /**
   * MÓDULO: WORK ITEMS
   * Rastreamento de itens de produção
   */
  workItems: {
    /**
     * Rastreia um work item pelo código
     */
    track: (itemCode: string) => 
      fetchAPI(`${API_URL}/api/work-items/track/${encodeURIComponent(itemCode)}`),
  },

  /**
   * MÓDULO: SCHEDULING
   * Cálculo e gerenciamento do Gantt de produção
   */
  scheduling: {
    /**
     * Busca o cronograma completo do Gantt
     */
    getGanttSchedule: () => 
      fetchAPI(`${API_URL}/api/scheduling/gantt`),

    /**
     * Valida se uma nova OP causaria conflitos
     */
    validateOrder: (data: {
      projectId: string;
      quantityPieces: number;
      startDate?: string;
    }) => 
      fetchAPI(`${API_URL}/api/scheduling/validate`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  /**
   * MÓDULO: CAPACITY
   * Gerenciamento de capacidade dos postos
   */
  capacity: {
    /**
     * Lista todas as configurações de capacidade
     */
    getAll: () => 
      fetchAPI(`${API_URL}/api/capacity`),

    /**
     * Calcula capacidade de todos os postos com detalhes
     */
    getCalculations: () => 
      fetchAPI(`${API_URL}/api/capacity/calculations`),

    /**
     * Busca configuração de capacidade de um posto
     */
    getByStation: (stationId: string) => 
      fetchAPI(`${API_URL}/api/capacity/${stationId}`),

    /**
     * Calcula capacidade diária de um posto
     */
    calculateDaily: (stationId: string) => 
      fetchAPI(`${API_URL}/api/capacity/${stationId}/calculate`),

    /**
     * Cria ou atualiza configuração de capacidade
     */
    upsert: (data: any) => 
      fetchAPI(`${API_URL}/api/capacity`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Atualiza múltiplas configurações em lote
     */
    bulkUpdate: (capacities: any[]) => 
      fetchAPI(`${API_URL}/api/capacity/bulk`, {
        method: 'POST',
        body: JSON.stringify(capacities),
      }),

    /**
     * Atualiza configuração de um posto específico
     */
    update: (stationId: string, data: any) => 
      fetchAPI(`${API_URL}/api/capacity/${stationId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),

    /**
     * Remove configuração de capacidade
     */
    delete: (stationId: string) => 
      fetchAPI(`${API_URL}/api/capacity/${stationId}`, {
        method: 'DELETE',
      }),
  },

  /**
   * MÓDULO: ADVANCED SCHEDULING
   * Planejamento avançado com persistência
   */
  advancedScheduling: {
    /**
     * Cria planejamento completo para uma OP
     */
    scheduleOrder: (data: {
      productionOrderId: string;
      startDate?: string;
      priority?: number;
    }) => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/schedule`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Busca schedules de uma OP
     */
    getByOrder: (productionOrderId: string) => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/order/${productionOrderId}`),

    /**
     * Busca todos os schedules de ordens ativas
     */
    getAllSchedules: () => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/schedules`),

    /**
     * Busca ocupação diária de postos
     */
    getDailyLoads: (params?: {
      stationId?: string;
      startDate?: string;
      endDate?: string;
    }) => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/daily-loads${buildQueryParams(params)}`),

    /**
     * Busca grid de ocupação completo
     */
    getOccupationGrid: (startDate: string, endDate: string) => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/occupation-grid${buildQueryParams({ startDate, endDate })}`),

    /**
     * Busca projetos planejados para um posto em um dia
     */
    getProjectsForDay: (stationId: string, date: string) => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/station-day/${stationId}/${date}`),

    /**
     * Replaneja uma OP para nova data
     */
    reschedule: (data: {
      productionOrderId: string;
      newStartDate: string;
    }) => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/reschedule`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    /**
     * Deleta planejamento de uma OP
     */
    deleteSchedule: (productionOrderId: string) => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/order/${productionOrderId}`, {
        method: 'DELETE',
      }),

    /**
     * Agenda todas as OPs não agendadas
     */
    scheduleAllUnscheduled: () => 
      fetchAPI(`${API_URL}/api/advanced-scheduling/schedule-all-unscheduled`, {
        method: 'POST',
      }),
  },
};

/**
 * Exporta também a URL base para uso em outros lugares
 */
export { API_URL };
