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
  autoclaveCycleType?: string;
  stationTimes?: StationTime[];
  documents?: ProductionDocument[];
  windingSpecs?: WindingSpecs;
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
  operatorId: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  countdownDuration?: number;
  status: 'in-progress' | 'completed';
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
export interface Machine {
  id: string;
  name: string;
  type: string;
  status: 'available' | 'in-use' | 'maintenance';
  configuration?: {
    railPositions?: number[];
    standardTimeDrying?: number;
    standardTimeImpregnation?: number;
    bufferDays?: number;
  };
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
// PROJECT METRICS - TIPOS PARA DASHBOARD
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

// ============================================
// SCHEDULING - GANTT CHART
// ============================================

/**
 * Schedule de uma estação para uma ordem de produção
 */
export interface StationSchedule {
  stationId: string;
  stationName: string;
  orderNumber: string;
  projectId: string;
  projectName: string;
  quantityPieces: number;
  startTime: number; // timestamp
  endTime: number; // timestamp
  durationMinutes: number;
  color?: string;
}

/**
 * Conflito detectado no Gantt
 */
export interface GanttConflict {
  stationId: string;
  stationName: string;
  conflictingOrders: string[];
  overlapStart: number;
  overlapEnd: number;
  severity: 'warning' | 'critical';
}

/**
 * Resposta completa do Gantt
 */
export interface GanttScheduleResponse {
  schedules: StationSchedule[];
  conflicts: GanttConflict[];
}

/**
 * Resposta de validação de OP
 */
export interface ValidationResponse {
  isValid: boolean;
  conflicts: GanttConflict[];
  suggestedStartDate?: number;
}

// ============================================
// ADVANCED SCHEDULING - NOVOS TIPOS
// ============================================

/**
 * Configuração de capacidade de um posto
 */
export interface StationCapacity {
  id: string;
  stationId: string;
  
  // Postos unitários
  machinesCount: number;
  operatorsPerMachine: number;
  shiftsPerDay: number;
  hoursPerShift: number;
  efficiencyFactor: number;
  
  // Postos em lote
  isBatchStation: boolean;
  batchTimeMinutes?: number;
  batchCapacityType?: 'fixed' | 'variable';
  batchDefaultCapacity?: number;
  cyclesPerDay?: number;
  
  // Metadados
  createdAt: string;
  updatedAt: string;
}

/**
 * Cálculo de capacidade com detalhes
 */
export interface CapacityCalculation {
  stationId: string;
  stationName: string;
  dailyCapacityMinutes: number;
  dailyCapacityHours: number;
  isBatchStation: boolean;
  configuration: StationCapacity;
}

/**
 * Schedule persistente de uma OP em um posto
 */
export interface ProductionSchedulePersistent {
  id: string;
  productionOrderId: string;
  stationId: string;
  scheduledDate: string;
  plannedStart: string;
  plannedEnd: string;
  plannedQuantity: number;
  plannedDurationMinutes: number;
  capacityUsedPercent: number;
  sequenceOrder: number;
  status: 'planned' | 'in-progress' | 'completed' | 'delayed' | 'cancelled';
  actualStart?: string;
  actualEnd?: string;
  actualDurationMinutes?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Ocupação diária de um posto
 */
export interface DailyStationLoad {
  id: string;
  stationId: string;
  loadDate: string;
  totalCapacityMinutes: number;
  allocatedMinutes: number;
  availableMinutes: number;
  occupationPercent: number;
  projectsCount: number;
  ordersCount: number;
  updatedAt: string;
}

/**
 * Conflito de scheduling
 */
export interface SchedulingConflict {
  stationId: string;
  stationName: string;
  date: string;
  reason: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  affectedOrders: string[];
}

/**
 * Resultado de planejamento
 */
export interface SchedulingResult {
  schedules: ProductionSchedulePersistent[];
  conflicts: SchedulingConflict[];
  warnings: string[];
}

/**
 * Grid de ocupação (para visualização)
 */
export interface OccupationGrid {
  [stationId: string]: {
    [date: string]: DailyStationLoad;
  };
}

/**
 * Projeto planejado para um dia específico
 */
export interface ProjectForDay {
  schedule: ProductionSchedulePersistent;
  order: {
    id: string;
    orderNumber: string;
    quantityPieces: number;
  } | null;
  project: {
    piNumber: string;
    item: string;
    model: string;
    customerName: string;
  } | null;
}
