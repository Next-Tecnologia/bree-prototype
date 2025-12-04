import { Station, Project, Operator, Machine, Alert, WorkItem, StationQueue } from '../types';
export const STATIONS: Station[] = [{
  id: 'bobinagem',
  name: 'Bobinagem',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 45,
  averageTime: '12 min',
  efficiency: 92,
  queueCount: 0
}, {
  id: 'solda-elo',
  name: 'Solda do Elo Fusível',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 42,
  averageTime: '8 min',
  efficiency: 88,
  queueCount: 313
}, {
  id: 'montagem-nucleo',
  name: 'Montagem do Núcleo',
  status: 'waiting',
  productsProcessedToday: 38,
  averageTime: '15 min',
  efficiency: 75,
  bottleneck: true,
  queueCount: 687
}, {
  id: 'solda-aluminio',
  name: 'Solda do Alumínio',
  status: 'active',
  currentProduct: '55123-01/015',
  productsProcessedToday: 35,
  averageTime: '10 min',
  efficiency: 90,
  queueCount: 38
}, {
  id: 'montagem-caixa',
  name: 'Montagem na Caixa',
  status: 'idle',
  productsProcessedToday: 32,
  averageTime: '18 min',
  efficiency: 85,
  queueCount: 35
}, {
  id: 'teste-seco',
  name: 'Teste a Seco',
  status: 'active',
  currentProduct: '55123-01/012',
  productsProcessedToday: 30,
  averageTime: '5 min',
  efficiency: 95,
  queueCount: 32
}, {
  id: 'solda-tampa',
  name: 'Solda da Tampa',
  status: 'idle',
  productsProcessedToday: 28,
  averageTime: '7 min',
  efficiency: 87,
  queueCount: 30
}, {
  id: 'autoclave',
  name: 'Autoclave',
  status: 'active',
  currentProduct: '55123-01/008',
  productsProcessedToday: 25,
  averageTime: '45 min',
  efficiency: 82,
  queueCount: 28
}, {
  id: 'estufa',
  name: 'Estufa',
  status: 'active',
  currentProduct: '55123-01/005',
  productsProcessedToday: 22,
  averageTime: '60 min',
  efficiency: 78,
  queueCount: 25
}, {
  id: 'laboratorio',
  name: 'Laboratório',
  status: 'waiting',
  productsProcessedToday: 20,
  averageTime: '20 min',
  efficiency: 91,
  queueCount: 22
}, {
  id: 'pintura',
  name: 'Pintura',
  status: 'idle',
  productsProcessedToday: 18,
  averageTime: '25 min',
  efficiency: 84,
  queueCount: 20
}, {
  id: 'embalagem',
  name: 'Embalagem',
  status: 'active',
  currentProduct: '55123-01/001',
  productsProcessedToday: 15,
  averageTime: '10 min',
  efficiency: 93,
  queueCount: 18
}];
export const MOCK_PRODUCTS: Record<string, any> = {
  'CAP-2024-001': {
    code: 'CAP-2024-001',
    model: 'C-440V-50kVAr',
    coilCount: 6,
    specifications: {
      voltage: '440V',
      capacitance: '50 kVAr',
      fuseLink: true
    }
  },
  'CAP-2024-002': {
    code: 'CAP-2024-002',
    model: 'C-220V-25kVAr',
    coilCount: 4,
    specifications: {
      voltage: '220V',
      capacitance: '25 kVAr',
      fuseLink: true
    }
  }
};
export const MOCK_PROJECTS: Project[] = [{
  piNumber: '55879',
  item: '01',
  customerName: 'Eletro Sul Ltda',
  model: 'C-440V-50kVAr',
  totalCoils: 1000,
  producedCoils: 687,
  coilsWithFuseLink: 374,
  specifications: {
    voltage: '440V',
    capacitance: '50 kVAr',
    coilsPerCapacitor: 6,
    hasFuseLink: true
  },
  startDate: new Date('2024-01-15'),
  targetDate: new Date('2024-02-15'),
  status: 'in-progress'
}, {
  piNumber: '55123',
  item: '01',
  customerName: 'Indústrias Reunidas S.A.',
  model: 'C-220V-25kVAr',
  totalCoils: 800,
  producedCoils: 800,
  coilsWithFuseLink: 800,
  specifications: {
    voltage: '220V',
    capacitance: '25 kVAr',
    coilsPerCapacitor: 4,
    hasFuseLink: true
  },
  startDate: new Date('2024-01-20'),
  targetDate: new Date('2024-02-20'),
  status: 'in-progress'
}, {
  piNumber: '56001',
  item: '02',
  customerName: 'Metalúrgica Central',
  model: 'C-380V-35kVAr',
  totalCoils: 600,
  producedCoils: 156,
  coilsWithFuseLink: 0,
  specifications: {
    voltage: '380V',
    capacitance: '35 kVAr',
    coilsPerCapacitor: 5,
    hasFuseLink: false
  },
  startDate: new Date('2024-01-25'),
  status: 'in-progress'
}];
export const OPERATORS: Operator[] = [{
  id: 'op-001',
  name: 'João Silva',
  badge: 'JS-001'
}, {
  id: 'op-002',
  name: 'Maria Santos',
  badge: 'MS-002'
}, {
  id: 'op-003',
  name: 'Pedro Costa',
  badge: 'PC-003'
}, {
  id: 'op-004',
  name: 'Ana Oliveira',
  badge: 'AO-004'
}, {
  id: 'op-005',
  name: 'Carlos Souza',
  badge: 'CS-005'
}];
export const MACHINES: Machine[] = [{
  id: 'maq-001',
  name: 'Bobinadora A1',
  type: 'Automática',
  status: 'in-use'
}, {
  id: 'maq-002',
  name: 'Bobinadora A2',
  type: 'Automática',
  status: 'in-use'
}, {
  id: 'maq-003',
  name: 'Bobinadora M1',
  type: 'Manual',
  status: 'available'
}, {
  id: 'maq-004',
  name: 'Bobinadora M2',
  type: 'Manual',
  status: 'available'
}, {
  id: 'maq-005',
  name: 'Bobinadora A3',
  type: 'Automática',
  status: 'maintenance'
}];
export const MOCK_ALERTS: Alert[] = [{
  id: 'alert-001',
  type: 'bottleneck',
  station: 'Montagem do Núcleo',
  message: 'Tempo de processamento 35% acima da média',
  timestamp: new Date(),
  severity: 'high'
}, {
  id: 'alert-002',
  type: 'maintenance',
  station: 'Bobinagem',
  message: 'Bobinadora A3 em manutenção preventiva',
  timestamp: new Date(Date.now() - 3600000),
  severity: 'medium'
}, {
  id: 'alert-003',
  type: 'delay',
  station: 'Estufa',
  message: 'Atraso de 15 minutos no ciclo atual',
  timestamp: new Date(Date.now() - 7200000),
  severity: 'low'
}];

// Mock work items for testing
export const MOCK_WORK_ITEMS: WorkItem[] = [{
  id: '55123-01/001',
  piNumber: '55123',
  item: '01',
  sequence: 1,
  customerName: 'Indústrias Reunidas S.A.',
  model: 'C-220V-25kVAr',
  currentStation: 'embalagem',
  status: 'in-progress',
  startTime: new Date('2024-01-20T08:00:00'),
  completedStations: ['bobinagem', 'solda-elo', 'montagem-nucleo', 'solda-aluminio', 'montagem-caixa', 'teste-seco', 'solda-tampa', 'autoclave', 'estufa', 'laboratorio', 'pintura'],
  history: []
}, {
  id: '55123-01/002',
  piNumber: '55123',
  item: '01',
  sequence: 2,
  customerName: 'Indústrias Reunidas S.A.',
  model: 'C-220V-25kVAr',
  currentStation: 'pintura',
  status: 'in-progress',
  startTime: new Date('2024-01-20T08:30:00'),
  completedStations: ['bobinagem', 'solda-elo', 'montagem-nucleo', 'solda-aluminio', 'montagem-caixa', 'teste-seco', 'solda-tampa', 'autoclave', 'estufa', 'laboratorio'],
  history: []
}];