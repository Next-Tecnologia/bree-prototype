// Tipos compartilhados (fonte única em shared/types; duplicados aqui para build do server)
export type StationStatus = 'active' | 'idle' | 'waiting' | 'maintenance';
export type ProjectStatus = 'planned' | 'in-progress' | 'completed' | 'paused' | 'draft';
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
export type AutoclaveCycleType = 'secagem' | 'impregnacao';
export type AutoclaveSlotStatus = 'planned' | 'locked' | 'active' | 'completed';
export type AutoclaveCartStatus = 'complete' | 'incomplete' | 'blocked';

// ============================================
// CONFIGURAÇÃO DE JANELA DE PRODUÇÃO
// ============================================

export interface ProductionWindowConfig {
  deadlineLatestDays: number;    // Dias antes da due_date para deadline máximo (padrão: 5)
  deadlineEarliestDays: number;  // Dias antes da due_date para deadline mínimo (padrão: 20)
  windowDays: number;            // Tamanho da janela em dias (padrão: 15)
}

export interface ProductionWindow {
  dueDateOp: Date;           // Data acordada com cliente
  deadlineEarliest: Date;    // Limite mínimo (não pode terminar ANTES)
  deadlineLatest: Date;      // Limite máximo (não pode terminar DEPOIS)
}

// ============================================
// INTERFACES DE BANCO DE DADOS
// ============================================

export interface ProductionDocument {
  id: string;
  title: string;
  type: 'PDF' | 'Image' | 'Link' | 'Video';
  url: string;
  category: 'Ordem de Produção' | 'Desenho Técnico' | 'Instrução de Trabalho' | 'Procedimento' | 'Outro';
}

export interface MaterialLayer {
  position: number;
  material: string;
  type: string;
  code: string;
  quantity: string;
}

export interface WindingSpecs {
  // General
  sectionCode?: string; // ✅ NOVO
  revision?: string; // ✅ NOVO
  productionTarget?: string; // ✅ NOVO
  stockQuantity?: string; // ✅ NOVO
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
    
    // Percentages (Saved as typed)
    dryCapacitanceRangeMinPercent?: string; // ✅ NOVO
    dryCapacitanceRangeMaxPercent?: string; // ✅ NOVO
    impregnatedCapacitanceRangeMinPercent?: string; // ✅ NOVO
    impregnatedCapacitanceRangeMaxPercent?: string; // ✅ NOVO
    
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

export interface Station {
  id: string;
  name: string;
  status: StationStatus;
  currentProduct?: string;
  productsProcessedToday: number;
  averageTime: string;
  efficiency?: number;
  bottleneck?: boolean;
  queueCount?: number;
  documents?: ProductionDocument[];
}
export interface Product {
  code: string;
  model: string;
  coilCount: number;
  specifications: {
    voltage: string;
    capacitance: string;
    fuseLink: boolean;
  };
  currentStation: string;
  startTime?: Date;
  history: OperationHistory[];
}
export interface OperationHistory {
  station: string;
  startTime: Date;
  endTime?: Date;
  operator: string;
  status: 'in-progress' | 'completed' | 'failed';
  notes?: string;
}
export interface TestResult {
  timestamp: Date;
  result: 'approved' | 'rejected';
  voltage: number;
  leakage: number;
  notes?: string;
}
export interface Project {
  id?: string;
  piNumber: string;
  item: string;
  customerName: string;
  model: string;
  totalCoils: number;
  producedCoils: number;
  coilsWithFuseLink: number;
  specifications: {
    voltage: string;
    capacitance: string;
    coilsPerCapacitor: number;
    hasFuseLink: boolean;
  };
  startDate: Date;
  targetDate?: Date;
  status: ProjectStatus;
  deliveryDate?: Date;
  quantity?: number;
  quantityPieces?: number;
  priority?: string;
  stationTimes?: StationTime[];
  documents?: ProductionDocument[];
  windingSpecs?: WindingSpecs;
  autoclaveCycleType?: AutoclaveCycleType;
}

export interface ProductionOrder {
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
export interface StationTime {
  stationId: string;
  stationName: string;
  timePerUnit: number; // minutes per unit
  setupTime?: number; // minutes
}
export interface ProductionSchedule {
  id: string;
  projectId: string;
  projectName: string;
  customerName: string;
  quantity: number;
  deliveryDate: Date;
  suggestedStartDate: Date;
  estimatedEndDate: Date;
  stationSchedules: StationScheduleItem[];
  status: 'planned' | 'in-progress' | 'completed' | 'delayed';
  conflicts?: ScheduleConflict[];
}
export interface StationScheduleItem {
  stationId: string;
  stationName: string;
  startDate: Date;
  endDate: Date;
  shiftsRequired: number;
  capacityUsed: number; // percentage
}
export interface ScheduleConflict {
  stationId: string;
  date: Date;
  reason: string;
  severity: 'low' | 'medium' | 'high';
}
export interface WorkItem {
  id: string;
  piNumber: string;
  item: string;
  sequence: number;
  customerName: string;
  model: string;
  coilCodes?: string[];
  currentStation: string;
  status: 'in-progress' | 'completed' | 'failed' | 'burned';
  startTime: Date;
  completedStations: string[];
  history: OperationHistory[];
  testHistory?: TestHistory[];
}
export interface TestHistory {
  timestamp: Date;
  result: 'approved' | 'rejected';
  operator: string;
  notes?: string;
  canRecover: boolean;
}
export interface BurnRecord {
  workItemId: string;
  station: string;
  timestamp: Date;
  operator: string;
  failureType?: string;
  recovered: boolean;
  notes?: string;
}
export interface BatchOperation {
  id: string;
  stationId: string;
  workItemIds: string[];
  work_item_ids?: string[]; // Alias snake_case
  operatorId: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  countdownDuration?: number;
  status: 'in-progress' | 'completed';
  machine_id?: string; // ID da máquina (snake_case)
  machineId?: string; // ID da máquina (camelCase)
}
export interface StationQueue {
  stationId: string;
  waitingItems: WorkItem[];
  inProgressItems: WorkItem[];
  completedToday: number;
}
export interface Operator {
  id: string;
  name: string;
  badge: string;
}
export interface MachineConfiguration {
  railPositions?: number[];
  standardTimeDrying?: number;
  standardTimeImpregnation?: number;
  bufferDays?: number;
  height?: number; // Altura interna máxima da autoclave em mm
  integrated_test?: boolean; // Se verdadeiro, pula a etapa de teste (Bobinagem -> Solda Elo/Montagem Núcleo)
}

export interface Machine {
  id: string;
  name: string;
  type: string;
  status: 'available' | 'in-use' | 'maintenance';
  configuration?: MachineConfiguration;
}

export interface RailAllocation {
  railIndex: number;
  carts: number;
}

export interface AutoclaveSlot {
  id: string;
  machineId: string;
  startTime: string;
  endTime: string;
  cycleType: AutoclaveCycleType;
  status: AutoclaveSlotStatus;
  createdAt: string;
  updatedAt: string;
  machine?: Machine;
  items?: AutoclaveSlotItem[];
}

export interface AutoclaveSlotItem {
  id: string;
  slotId: string;
  productionOrderId: string;
  plannedQuantity: number;
  scannedQuantity: number;
  railAllocation: RailAllocation;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// CARRINHOS DE AUTOCLAVE (NOVO SISTEMA)
// ============================================

export interface AutoclaveCart {
  id: string;
  slotId: string;
  heightGroup: string;
  maxCapacity: number;
  currentOccupancy: number;
  status: AutoclaveCartStatus;
  isShared: boolean;
  railPosition?: number;
  cartPosition?: number;
  createdAt: string;
  updatedAt: string;
  // Relacionamentos
  slot?: AutoclaveSlot;
  items?: AutoclaveCartItem[];
}

export interface AutoclaveCartItem {
  id: string;
  cartId: string;
  productionOrderId: string;
  quantity: number;
  positionStart: number;
  positionEnd: number;
  heightGroup: string;
  allocatedAt: string;
  // Relacionamentos
  cart?: AutoclaveCart;
  productionOrder?: ProductionOrder;
}

export interface CartAllocation {
  cartId: string;
  quantity: number;
  isNew: boolean;
  isShared: boolean;
  slotId?: string;
  slotEndTime?: string;
  railPosition?: number;  // ✅ Posição do trilho (calculada pelo algoritmo Tetris)
  cartPosition?: number;  // ✅ Posição horizontal no trilho (0, 1, 2)
}

export interface CartSearchFilters {
  heightGroup?: string;
  minHeightGroup?: string;  // Para compatibilidade (carrinho >= capacitor)
  status?: AutoclaveCartStatus;
  deadlineEarliest?: Date;
  deadlineLatest?: Date;
  excludeBlocked?: boolean;
}

export interface CoilProduction {
  id: string;
  projectPiNumber: string;
  projectItem: string;
  operatorId: string;
  machineId: string;
  timestamp: Date;
  quantity: number;
  hasFuseLink?: boolean;
}
export interface Alert {
  id: string;
  type: 'bottleneck' | 'delay' | 'quality' | 'maintenance' | 'estufa-complete';
  station: string;
  message: string;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high';
}
export const FAILURE_TYPES = ['Curto-circuito', 'Fuga de corrente', 'Capacitância fora da especificação', 'Resistência de isolamento baixa', 'Vazamento de óleo', 'Dano físico', 'Outro'] as const;
export type FailureType = (typeof FAILURE_TYPES)[number];

// ============================================
// DATA TRANSFER OBJECTS (DTOs)
// ============================================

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
  autoclave_cycle_type?: AutoclaveCycleType | null;
  start_date: string;
  target_date?: string;
  status?: ProjectStatus;
  winding_specs?: WindingSpecs;
  documents?: ProductionDocument[];
  station_times?: StationTime[];
}

export interface UpdateProjectDTO {
  customer_name?: string;
  model?: string;
  total_coils?: number;
  quantity_pieces?: number;
  voltage?: string;
  capacitance?: string;
  coils_per_capacitor?: number;
  has_fuse_link?: boolean;
  autoclave_cycle_type?: AutoclaveCycleType | null;
  target_date?: string;
  status?: ProjectStatus;
  winding_specs?: WindingSpecs;
  documents?: ProductionDocument[];
  station_times?: StationTime[];
}

export interface ProjectProgress {
  project: Project;
  completionPercentage: number;
  coilsRemaining: number;
  capacitorsCompleted: number;
  capacitorsTotal: number;
  estimatedCompletionDate?: string;
  isOnSchedule: boolean;
}

export interface StartSessionDTO {
  stationId: string;
  operatorId: string;
  projectId: string;
  machineId?: string;
  productionOrderId?: string;
}

export interface LogProductionDTO {
  sessionId: string;
  stationId: string;
  projectId: string;
  operatorId: string;
  machineId?: string;
  productionOrderId?: string;
  itemCode?: string;
  action: ProductionAction;
  quantity: number;
  status?: ProductionStatus;
  notes?: string;
  hasFuseLink?: boolean;
  skipSideEffects?: boolean;
  testData?: Record<string, any>;
}

export interface AssembleDTO {
  sessionId: string;
  stationId: string;
  projectId: string;
  operatorId: string;
  productionOrderId?: string;
  childItemCodes?: string[];
  quantity?: number;
  notes?: string;
}

export interface PauseOperationDTO {
  sessionId: string;
  stationId: string;
  operatorId: string;
  category: DowntimeCategory;
  reason: string;
}

export interface ResumeOperationDTO {
  sessionId: string;
  stationId: string;
  operatorId: string;
  downtimeEventId: string;
}

export interface FinishSessionDTO {
  sessionId: string;
  stationId: string;
  operatorId: string;
}

export interface SessionResponse {
  sessionId: string;
  stationId: string;
  operatorId: string;
  projectId: string;
  startTime: string;
}

export interface ProductionLog {
  id: string;
  sessionId: string;
  stationId: string;
  projectId: string;
  operatorId: string;
  machineId?: string;
  action: ProductionAction;
  quantity: number;
  status?: ProductionStatus;
  timestamp: string;
  notes?: string;
}

export interface DowntimeEvent {
  id: string;
  sessionId: string;
  stationId: string;
  operatorId: string;
  category: DowntimeCategory;
  reason: string;
  startTime: string;
  endTime?: string;
  duration?: number;
}

export interface StartBatchDTO {
  stationId: string;
  workItemIds: string[];
  operatorId: string;
  countdownDuration?: number;
  countdownSeconds?: number; // Alias para countdownDuration
  machineId?: string;
}

export interface FinishBatchDTO {
  batchId: string;
  status?: BatchStatus;
  operationType?: string;
  skipStationUpdate?: boolean;
}

export interface QualityTestDTO {
  workItemId?: string;
  projectId?: string;
  stationId: string;
  operatorId: string;
  testType?: string;
  result: QualityResult;
  failureType?: string;
  severity?: Severity;
  actionTaken?: ActionTaken;
  canRecover?: boolean;
  measurements?: Record<string, any>;
  notes?: string;
  testData?: Record<string, any>;
}

export interface QualityRecord {
  id: string;
  projectId: string;
  stationId: string;
  operatorId: string;
  testType: string;
  result: QualityResult;
  measurements?: Record<string, any>;
  notes?: string;
  timestamp: string;
}

export interface CreateProductionOrderDTO {
  projectId: string;
  quantityPieces: number;
  dueDate?: string;
  priority?: string;
  notes?: string;
}

export interface APIProductionOrder {
  id: string;
  projectId: string;
  orderNumber: string;
  quantityPieces: number;
  producedQuantity: number;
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

// ============================================
// PROJECT METRICS - NOVOS TIPOS PARA DASHBOARD
// ============================================

/**
 * Progresso de um projeto em uma estação específica
 */
export interface StationProgress {
  stationId: string;
  stationName: string;
  totalItems: number;
  completedItems: number;
  inProgressItems: number;
  completionPercentage: number;
}

/**
 * Resumo das métricas principais de um projeto
 */
export interface ProjectSummaryMetrics {
  projectId: string;
  piNumber: string;
  item: string;
  coilsPercentage: number;
  assembledPercentage: number;
  impregnatedPercentage: number;
  readyPercentage: number;
  estimatedDeliveryDate: string | null;
  daysRemaining: number | null;
  productionRate: number;
}

/**
 * Localização e informações de um work item (para rastreio)
 */
export interface WorkItemLocation {
  itemCode: string;
  currentStation: {
    id: string;
    name: string;
  };
  status: WorkItemStatus;
  project: {
    id: string;
    piNumber: string;
    item: string;
    customerName: string;
  };
  completedStations: string[];
  createdAt: string;
  updatedAt: string;
}
