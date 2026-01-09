/**
 * TIPOS COMPARTILHADOS
 * 
 * Este arquivo contém todos os tipos TypeScript usados no backend.
 * Mantém sincronização com os tipos do frontend.
 * 
 * @module types
 */

// ============================================
// TIPOS BÁSICOS
// ============================================

export type StationStatus = 'active' | 'idle' | 'waiting' | 'maintenance';
export type ProjectStatus = 'planned' | 'in-progress' | 'completed' | 'paused';
export type WorkItemStatus = 'in-progress' | 'completed' | 'failed' | 'burned';
export type MachineStatus = 'available' | 'in-use' | 'maintenance';
export type ProductionAction = 'START' | 'FINISH' | 'PAUSE' | 'RESUME';
export type ProductionStatus = 'OK' | 'NOK' | 'REWORK';
export type QualityResult = 'approved' | 'rejected';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type ActionTaken = 'scrap' | 'rework' | 'concession';
export type DowntimeCategory = 'Setup' | 'Maintenance' | 'Material' | 'Quality' | 'Other';
export type AlertType = 'bottleneck' | 'delay' | 'quality' | 'maintenance' | 'estufa-complete';
export type BatchStatus = 'in-progress' | 'completed';

// ============================================
// INTERFACES DE BANCO DE DADOS
// ============================================

/**
 * Projeto de Produção (PI)
 */
export interface Project {
  id: string;
  pi_number: string;
  item: string;
  customer_name: string;
  model: string;
  total_coils: number;
  produced_coils: number;
  coils_with_fuse_link: number;
  voltage?: string;
  capacitance?: string;
  coils_per_capacitor?: number;
  has_fuse_link: boolean;
  start_date: string;
  target_date?: string;
  delivery_date?: string;
  quantity_pieces?: number;
  priority?: string;
  status: ProjectStatus;
  winding_specs?: WindingSpecs;
  station_times?: StationTime[];
  documents?: ProductionDocument[]; // ✅ NOVO
  created_at: string;
  updated_at: string;
}

/**
 * Projeto de Produção (API / Frontend format)
 */
export interface APIProject {
  id: string;
  piNumber: string;
  item: string;
  customerName: string;
  model: string;
  totalCoils: number;
  producedCoils: number;
  coilsWithFuseLink: number;
  specifications: {
    voltage?: string;
    capacitance?: string;
    coilsPerCapacitor?: number;
    hasFuseLink: boolean;
  };
  startDate: Date;
  targetDate?: Date;
  deliveryDate?: Date;
  quantityPieces?: number;
  priority?: string;
  status: ProjectStatus;
  windingSpecs?: WindingSpecs;
  stationTimes?: StationTime[];
  documents?: ProductionDocument[]; // ✅ NOVO
}

/**
 * Estação de Trabalho
 */
export interface Station {
  id: string;
  name: string;
  status: StationStatus;
  current_product?: string;
  products_processed_today: number;
  average_time_seconds?: number;
  efficiency_percentage?: number;
  is_bottleneck: boolean;
  queue_count: number;
  created_at: string;
  updated_at: string;
}

/**
 * Operador
 */
export interface Operator {
  id: string;
  name: string;
  badge: string;
  active: boolean;
  created_at: string;
}

/**
 * Máquina
 */
export interface Machine {
  id: string;
  name: string;
  type?: string;
  status: MachineStatus;
  station_id?: string;
  created_at: string;
  updated_at: string;
}

/**
 * Item de Trabalho (NS escaneado)
 */
export interface WorkItem {
  id: string;
  project_id?: string;
  production_order_id?: string;
  item_code: string;
  sequence?: number;
  current_station_id?: string;
  status: WorkItemStatus;
  created_at: string;
  updated_at: string;
}

/**
 * Ordem de Produção (OP)
 */
export interface ProductionOrder {
  id: string;
  project_id: string;
  order_number: string;
  quantity_pieces: number;
  status: 'planned' | 'released' | 'in-progress' | 'completed' | 'cancelled' | 'paused';
  start_date?: string;
  due_date?: string;
  priority?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

/**
 * Ordem de Produção (API Format)
 */
export interface APIProductionOrder {
  id: string;
  projectId: string;
  orderNumber: string;
  quantityPieces: number;
  producedQuantity?: number; // ✅ NOVO
  status: 'planned' | 'released' | 'in-progress' | 'completed' | 'cancelled' | 'paused';
  startDate?: string;
  dueDate?: string;
  priority?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  project?: {
    piNumber: string;
    item: string;
    model: string;
    customerName: string;
  };
}

/**
 * Log de Produção
 */
export interface ProductionLog {
  id: string;
  timestamp: string;
  station_id?: string;
  operator_id?: string;
  machine_id?: string;
  project_id?: string;
  work_item_id?: string;
  action: ProductionAction;
  quantity: number;
  status?: ProductionStatus;
  notes?: string;
  session_id?: string;
  created_at: string;
}

/**
 * Evento de Parada (Downtime)
 */
export interface DowntimeEvent {
  id: string;
  station_id?: string;
  machine_id?: string;
  operator_id?: string;
  start_time: string;
  end_time?: string;
  duration_seconds?: number;
  reason_code?: string;
  category?: DowntimeCategory;
  comment?: string;
  created_at: string;
  updated_at: string;
}

/**
 * Registro de Qualidade
 */
export interface QualityRecord {
  id: string;
  production_log_id?: string;
  work_item_id?: string;
  station_id?: string;
  operator_id?: string;
  timestamp: string;
  result: QualityResult;
  failure_type?: string;
  severity?: Severity;
  action_taken?: ActionTaken;
  can_recover: boolean;
  cost_impact?: number;
  notes?: string;
  test_data?: Record<string, any>;
  created_at: string;
}

/**
 * Operação em Lote
 */
export interface BatchOperation {
  id: string;
  station_id?: string;
  operator_id?: string;
  machine_id?: string;
  start_time: string;
  end_time?: string;
  duration_seconds?: number;
  countdown_duration_seconds?: number;
  status: BatchStatus;
  work_item_ids?: string[];
  created_at: string;
  updated_at: string;
}

/**
 * Meta de Processo
 */
export interface ProcessTarget {
  id: string;
  station_id?: string;
  product_model?: string;
  cycle_time_target_seconds?: number;
  setup_time_target_seconds?: number;
  units_per_hour?: number;
  created_at: string;
  updated_at: string;
}

/**
 * Alerta
 */
export interface Alert {
  id: string;
  type: AlertType;
  station_id?: string;
  message: string;
  severity: Severity;
  timestamp: string;
  acknowledged: boolean;
  acknowledged_by?: string;
  acknowledged_at?: string;
}

// ============================================
// TIPOS AUXILIARES
// ============================================

export interface StationTime {
  stationId: string;
  stationName: string;
  timePerUnit: number; // minutes per unit
  setupTime?: number; // minutes
}

export interface ProductionDocument {
  id: string;
  title: string;
  type: 'PDF' | 'Image' | 'Link' | 'Video';
  url: string;
  category: 'Ordem de Produção' | 'Desenho Técnico' | 'Instrução de Trabalho' | 'Procedimento' | 'Outro';
}

/**
 * Especificações de Bobinagem
 */
export interface WindingSpecs {
  // General
  aluminumLength: string;
  coilLength: string;
  axisDiameter: string;
  turns: string;
  doubleMargin: string;
  spaceFactor: string;
  coilCount: string;
  materialObservation: string;
  
  // Material
  materialDisposition: MaterialLayer[];
  
  // Dimensions
  dimensions: {
    image: string;
    quotas: Record<string, string>;
  };

  // Technical Info
  technicalFeatures: {
    power: string;
    voltage: string;
    current: string;
    capacitance: string;
    type: string;
    frequency: string;
    nbi: string;
    
    // Ranges
    capacitanceRangeMin: string;
    capacitanceRangeMax: string;
    dryCapacitanceRangeMin: string;
    dryCapacitanceRangeMax: string;
    impregnatedCapacitanceRangeMin: string;
    impregnatedCapacitanceRangeMax: string;
    
    // Phase Info
    phases: string;
    isThreePhase: string;
    connectionType: string;
    
    // Technical Coils/Box
    wrappingCoils: string;
    seriesCoils: string;
    parallelCoils: string;
    boxHeight: string;
    boxWidth: string;
    boxDepth: string;
  };

  // Components
  components: {
    fuseLinkModel: string;
    hasLateralResistor: string;
    resistorType: string;
    resistorSeries: string;
    resistorParallel: string;
    braidModel: string;
    
    // Bushings
    bushingType1: string;
    bushingQty1: number;
    bushingType2: string;
    bushingQty2: number;
  };

  // Assembly Info
  assemblyFeatures: {
    // Core
    assemblyDrawing: string;
    coreSeriesCoils: string;
    coreParallelCoils: string;
    sidePlate: string;
    
    // Aluminum Welding
    weldingSeriesCoils: string;
    weldingParallelCoils: string;
    weldingConnectionType: string;
    weldingPaths: string;
    
    // Capacitor Assembly
    boxDimensions: string;
    capacitorWeight: string;
    handleHeight: string;
    wrappingCoils: string;
    sideWedge: string;
  };

  // Legacy Support (Optional)
  sectionFeatures?: {
    voltsPerSection: string;
    dryCapacitance: string;
    spaceFactor: string;
    turns: string;
    frequency: string;
  };
  appliedVoltageTest?: {
    dcVoltage5s: string;
    maxThickness: string;
  };
  coreFeatures?: {
    assemblyDrawing: string;
    seriesGroups: string;
    parallelGroups: string;
    dryCapacitance: string;
    sideWedge: string;
    sidePlate: string;
  };
  capacitorFeatures?: {
    type: string;
    power: string;
    voltage: string;
    frequency: string;
    bushingType1: string;
    bushingQty1: number;
    bushingType2: string;
    bushingQty2: number;
    handleHeight: string;
    nbi: string;
    capacitorCode: string;
  };
}

export interface MaterialLayer {
  position: number;
  material: string;
  type: string;
  code: string;
  quantity: string;
}

// ============================================
// DTOs (Data Transfer Objects)
// ============================================

/**
 * DTO para iniciar sessão de produção
 */
export interface StartSessionDTO {
  stationId: string;
  operatorId: string;
  machineId?: string;
  projectId: string;
  productionOrderId?: string;
}

/**
 * DTO para registrar log de produção
 */
export interface LogProductionDTO {
  sessionId?: string;
  stationId: string;
  operatorId?: string;
  projectId?: string;
  productionOrderId?: string;
  action: ProductionAction;
  quantity?: number;
  status?: ProductionStatus;
  itemCode?: string;
  notes?: string;
  skipSideEffects?: boolean; // Se true, não incrementa contador da estação nem move item (apenas loga)
}

/**
 * DTO para registrar montagem
 */
export interface AssembleDTO {
  sessionId: string;
  stationId: string;
  projectId: string; // ID ou PI-Item
  childItemCodes?: string[]; // Códigos escaneados (opcional, se vazio = FIFO)
  quantity?: number; // Quantidade de montagens (padrão 1)
}

/**
 * DTO para pausar operação
 */
export interface PauseOperationDTO {
  sessionId: string;
  stationId: string;
  operatorId?: string;
  reason?: string;
  category?: DowntimeCategory;
}

/**
 * DTO para retomar operação
 */
export interface ResumeOperationDTO {
  sessionId: string;
  downtimeEventId: string;
}

/**
 * DTO para finalizar sessão
 */
export interface FinishSessionDTO {
  sessionId: string;
  stationId: string;
}

/**
 * DTO para iniciar operação em lote
 */
export interface StartBatchDTO {
  stationId: string;
  operatorId?: string;
  machineId?: string;
  workItemIds: string[];
  countdownSeconds?: number;
}

/**
 * DTO para finalizar operação em lote
 */
export interface FinishBatchDTO {
  batchId: string;
  operationType?: 'Secagem' | 'Impregnação';
  skipStationUpdate?: boolean; // Se true, não incrementa contador da estação (usado na Pintura)
}

/**
 * DTO para registrar teste de qualidade
 */
export interface QualityTestDTO {
  workItemId: string;
  stationId: string;
  operatorId?: string;
  result: QualityResult;
  failureType?: string;
  severity?: Severity;
  actionTaken?: ActionTaken;
  canRecover?: boolean;
  testData?: Record<string, any>;
  notes?: string;
}

/**
 * DTO para criar projeto
 */
export interface CreateProjectDTO {
  pi_number: string;
  item: string;
  customer_name: string;
  model: string;
  total_coils: number;
  quantity_pieces?: number;
  voltage?: string;
  capacitance?: string;
  coils_per_capacitor?: number;
  has_fuse_link?: boolean;
  start_date: string;
  target_date?: string;
  winding_specs?: WindingSpecs;
  station_times?: StationTime[];
  documents?: ProductionDocument[]; // ✅ NOVO
}

/**
 * DTO para criar ordem de produção
 */
export interface CreateProductionOrderDTO {
  projectId: string;
  quantity: number;
  dueDate?: string;
  priority?: string;
  notes?: string;
}

/**
 * DTO para atualizar projeto
 */
export interface UpdateProjectDTO {
  customer_name?: string;
  model?: string;
  total_coils?: number;
  target_date?: string;
  status?: ProjectStatus;
  winding_specs?: WindingSpecs;
  station_times?: StationTime[];
  documents?: ProductionDocument[]; // ✅ NOVO
}

// ============================================
// TIPOS DE RESPOSTA
// ============================================

/**
 * Resposta padrão de sucesso
 */
export interface SuccessResponse<T = any> {
  success: true;
  data: T;
  message?: string;
}

/**
 * Resposta padrão de erro
 */
export interface ErrorResponse {
  success: false;
  error: string;
  details?: any;
}

/**
 * Resposta de sessão iniciada
 */
export interface SessionResponse {
  sessionId: string;
  startTime: string;
  log: ProductionLog;
}

/**
 * Métricas do Dashboard
 */
export interface DashboardMetrics {
  totalProduction: number;
  activeStations: number;
  efficiency: number;
  quality: number;
  oee: number;
  bottlenecks: string[];
  alerts: Alert[];
}

/**
 * Cálculo de OEE
 */
export interface OEECalculation {
  availability: number;
  performance: number;
  quality: number;
  oee: number;
  period: {
    start: string;
    end: string;
  };
}

/**
 * Progresso do Projeto
 */
export interface ProjectProgress {
  project: APIProject;
  completionPercentage: number;
  coilsRemaining: number;
  capacitorsCompleted: number;
  capacitorsTotal: number;
  estimatedCompletionDate?: string;
  isOnSchedule: boolean;
}
