import { Station, Project, Operator, Machine, Alert, ProductionDocument, WindingSpecs } from '../types';

export const MOCK_DOCUMENTS: ProductionDocument[] = [
  {
    id: 'doc1',
    title: 'Ordem de Produção 55879',
    type: 'PDF',
    url: '#', // Em produção, seria uma URL real
    category: 'Ordem de Produção'
  },
  {
    id: 'doc2',
    title: 'Desenho Técnico C-440V',
    type: 'PDF',
    url: '#',
    category: 'Desenho Técnico'
  },
  {
    id: 'doc3',
    title: 'IT-001 - Bobinagem Padrão',
    type: 'PDF',
    url: '#',
    category: 'Instrução de Trabalho'
  },
  {
    id: 'doc4',
    title: 'POP-05 - Segurança em Máquinas Rotativas',
    type: 'PDF',
    url: '#',
    category: 'Procedimento'
  }
];

export const MOCK_WINDING_SPECS: WindingSpecs = {
  aluminumLength: '45.5m',
  axisDiameter: '25mm',
  coilLength: '120mm',
  turns: '125',
  doubleMargin: '5mm',
  spaceFactor: '0.92',
  coilCount: '6',
  materialDisposition: [
    { position: 1, material: 'Alumínio', type: 'A3', code: 'AL-001', quantity: '1' },
    { position: 2, material: 'Filme', type: 'A3', code: 'FL-002', quantity: '2' },
    { position: 3, material: 'Filme', type: 'A3', code: 'FL-002', quantity: '2' },
    { position: 5, material: 'Alumínio', type: 'A3', code: 'AL-001', quantity: '1' },
    { position: 6, material: 'Filme', type: 'A3', code: 'FL-002', quantity: '2' },
    { position: 7, material: 'Filme', type: 'A3', code: 'FL-002', quantity: '2' }
  ],
  materialObservation: 'Superfície rugosa ou sem brilho voltada para baixo',
  technicalFeatures: {
    power: '100KVAR',
    voltage: '7960V',
    current: '12.5A',
    capacitance: '50 kVAr',
    type: 'MH',
    frequency: '60Hz',
    nbi: '34 /110 KV',
    capacitanceRangeMin: '49',
    capacitanceRangeMax: '51',
    dryCapacitanceRangeMin: '8.1',
    dryCapacitanceRangeMax: '8.5',
    impregnatedCapacitanceRangeMin: '8.2',
    impregnatedCapacitanceRangeMax: '8.4',
    phases: '3',
    isThreePhase: 'Sim',
    connectionType: 'Delta',
    wrappingCoils: '6',
    seriesCoils: '3',
    parallelCoils: '2',
    boxHeight: '400mm',
    boxWidth: '300mm',
    boxDepth: '150mm'
  },
  components: {
    fuseLinkModel: 'FL-100',
    hasLateralResistor: 'Não',
    resistorType: 'R-50',
    resistorSeries: '2',
    resistorParallel: '1',
    braidModel: 'B-10',
    bushingType1: 'G457',
    bushingQty1: 2,
    bushingType2: '',
    bushingQty2: 0
  },
  assemblyFeatures: {
    assemblyDrawing: 'DES-00123',
    coreSeriesCoils: '3',
    coreParallelCoils: '2',
    sidePlate: 'Placa B',
    weldingSeriesCoils: '3',
    weldingParallelCoils: '2',
    weldingConnectionType: 'Série-Paralelo',
    weldingPaths: '2',
    boxDimensions: '400x300x150mm',
    capacitorWeight: '25kg',
    handleHeight: '130mm',
    wrappingCoils: '6',
    sideWedge: 'Calço A'
  },
  dimensions: {
    image: 'bobina.png',
    quotas: {
      'A': '120mm',
      'B': '110mm',
      'C': '100mm',
      'D': '90mm',
      'E': '80mm',
      'F': '70mm',
      'G': '60mm',
    }
  },
  // Legacy fields kept optional
  sectionFeatures: {
    voltsPerSection: '440V',
    dryCapacitance: '8.33 uF',
    spaceFactor: '0.92',
    turns: '125',
    frequency: '60Hz'
  },
  appliedVoltageTest: {
    dcVoltage5s: '2150V',
    maxThickness: '45mm'
  },
  coreFeatures: {
    assemblyDrawing: 'DES-00123',
    seriesGroups: '3',
    parallelGroups: '2',
    dryCapacitance: '8.33 uF',
    sideWedge: 'Calço A',
    sidePlate: 'Placa B',
  },
  capacitorFeatures: {
    type: 'MH',
    power: '100KVAR',
    voltage: '7960V',
    frequency: '60 hz',
    bushingType1: 'G457',
    bushingQty1: 2,
    bushingType2: '',
    bushingQty2: 0,
    handleHeight: '130mm',
    nbi: '34 /110 KV',
    capacitorCode: '4876250',
  }
};

export const STATIONS: Station[] = [{
  id: 'bobinagem',
  documents: [MOCK_DOCUMENTS[2], MOCK_DOCUMENTS[3]], // IT e POP específicos do posto
  name: 'Bobinagem',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 145,
  averageTime: '12 min',
  efficiency: 94
}, {
  id: 'teste-bobinas',
  name: 'Teste das Bobinas',
  status: 'idle',
  productsProcessedToday: 0,
  averageTime: '5 min',
  efficiency: 0
}, {
  id: 'solda-elo',
  name: 'Solda do Elo Fusível',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 132,
  averageTime: '8 min',
  efficiency: 89
}, {
  id: 'montagem-nucleo',
  name: 'Montagem do Núcleo',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 24,
  averageTime: '15 min',
  efficiency: 92
}, {
  id: 'solda-aluminio',
  name: 'Solda do Alumínio',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 18,
  averageTime: '60 min',
  efficiency: 85,
  bottleneck: true
}, {
  id: 'solda-componentes',
  name: 'Solda dos Componentes',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 21,
  averageTime: '20 min',
  efficiency: 88
}, {
  id: 'montagem-caixa',
  name: 'Montagem na Caixa',
  status: 'idle',
  productsProcessedToday: 0,
  averageTime: '18 min',
  efficiency: 0
}, {
  id: 'teste-seco',
  name: 'Teste a Seco',
  status: 'waiting',
  productsProcessedToday: 8,
  averageTime: '5 min',
  efficiency: 78,
  queueCount: 3
}, {
  id: 'solda-tampa',
  name: 'Solda da Tampa',
  status: 'idle',
  productsProcessedToday: 0,
  averageTime: '7 min',
  efficiency: 0
}, {
  id: 'autoclave',
  name: 'Autoclave',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 2,
  averageTime: '45 min',
  efficiency: 91
}, {
  id: 'maquina-impregnacao',
  name: 'Máquina de Impregnação',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 3,
  averageTime: '120 min',
  efficiency: 90
}, {
  id: 'estufa',
  name: 'Estufa',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 1,
  averageTime: '360 min',
  efficiency: 95
}, {
  id: 'laboratorio',
  name: 'Laboratório',
  status: 'active',
  currentProduct: '55879-01',
  productsProcessedToday: 12,
  averageTime: '20 min',
  efficiency: 87
}, {
  id: 'pintura',
  name: 'Pintura',
  status: 'idle',
  productsProcessedToday: 0,
  averageTime: '25 min',
  efficiency: 0
}, {
  id: 'embalagem',
  name: 'Embalagem',
  status: 'idle',
  productsProcessedToday: 0,
  averageTime: '10 min',
  efficiency: 0
}, {
  id: 'uti',
  name: 'UTI - Retrabalho',
  status: 'idle',
  productsProcessedToday: 0,
  averageTime: '30 min',
  efficiency: 0
}];
export const MOCK_PROJECTS: Project[] = [{
  piNumber: '55879',
  item: '01',
  customerName: 'Eletro Sul Ltda',
  model: 'C-440V-50kVAr',
  totalCoils: 1000,
  producedCoils: 850,
  coilsWithFuseLink: 820,
  specifications: {
    voltage: '440V',
    capacitance: '50 kVAr',
    coilsPerCapacitor: 6,
    hasFuseLink: true
  },
  startDate: new Date('2024-01-15'),
  targetDate: new Date('2024-02-28'),
  status: 'in-progress',
  documents: [MOCK_DOCUMENTS[0], MOCK_DOCUMENTS[1]], // OP e Desenho do projeto
  windingSpecs: MOCK_WINDING_SPECS
}, {
  piNumber: '55123',
  item: '01',
  customerName: 'Indústria Moderna S.A.',
  model: 'C-380V-40kVAr',
  totalCoils: 600,
  producedCoils: 420,
  coilsWithFuseLink: 400,
  specifications: {
    voltage: '380V',
    capacitance: '40 kVAr',
    coilsPerCapacitor: 5,
    hasFuseLink: true
  },
  startDate: new Date('2024-01-20'),
  targetDate: new Date('2024-03-15'),
  status: 'in-progress'
}, {
  piNumber: '56001',
  item: '02',
  customerName: 'Tech Power Corp',
  model: 'C-220V-30kVAr',
  totalCoils: 400,
  producedCoils: 180,
  coilsWithFuseLink: 160,
  specifications: {
    voltage: '220V',
    capacitance: '30 kVAr',
    coilsPerCapacitor: 4,
    hasFuseLink: false
  },
  startDate: new Date('2024-02-01'),
  targetDate: new Date('2024-03-30'),
  status: 'in-progress'
}];
export const OPERATORS: Operator[] = [{
  id: 'op1',
  name: 'João Silva',
  badge: 'OP-001'
}, {
  id: 'op2',
  name: 'Maria Santos',
  badge: 'OP-002'
}, {
  id: 'op3',
  name: 'Pedro Costa',
  badge: 'OP-003'
}, {
  id: 'op4',
  name: 'Ana Oliveira',
  badge: 'OP-004'
}, {
  id: 'op5',
  name: 'Carlos Souza',
  badge: 'OP-005'
}];
export const MACHINES: Machine[] = [{
  id: 'maq1',
  name: 'Bobinadeira 01',
  type: 'Automática',
  status: 'available'
}, {
  id: 'maq2',
  name: 'Bobinadeira 02',
  type: 'Automática',
  status: 'in-use'
}, {
  id: 'maq3',
  name: 'Bobinadeira 03',
  type: 'Manual',
  status: 'available'
}, {
  id: 'maq4',
  name: 'Prensa 01',
  type: 'Hidráulica',
  status: 'available'
}, {
  id: 'maq5',
  name: 'Prensa 02',
  type: 'Hidráulica',
  status: 'maintenance'
}];
export const MOCK_ALERTS: Alert[] = [{
  id: '1',
  type: 'bottleneck',
  station: 'Solda do Alumínio',
  message: 'Gargalo detectado - tempo médio acima da meta',
  timestamp: new Date(Date.now() - 30 * 60 * 1000),
  severity: 'high'
}, {
  id: '2',
  type: 'delay',
  station: 'Teste a Seco',
  message: '3 capacitores aguardando teste',
  timestamp: new Date(Date.now() - 15 * 60 * 1000),
  severity: 'medium'
}, {
  id: '3',
  type: 'quality',
  station: 'Laboratório',
  message: 'Taxa de reprovação acima do esperado',
  timestamp: new Date(Date.now() - 45 * 60 * 1000),
  severity: 'medium'
}];
