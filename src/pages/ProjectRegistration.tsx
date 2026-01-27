import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Package,
  Zap,
  Wrench,
  Settings,
  Layers,
  Cable,
  Plus,
  Trash2,
  Upload,
  X,
  Save,
  Search,
  Clock,
  CheckCircle2,
  FileText,
  AlertTriangle
} from 'lucide-react';
import { api } from '../services/api';
import { WindingSpecs, StationTime, Station, ProductionDocument, Project } from '../types';
import { useNavigate, useParams } from 'react-router-dom';

// --- Constants ---
const TABS = [
  { id: 'project', label: 'Dados do Projeto', icon: Package },
  { id: 'technical', label: 'Especificações Técnicas', icon: Zap },
  { id: 'winding', label: 'Bobinagem', icon: Layers },
  { id: 'assembly', label: 'Montagem', icon: Wrench },
  { id: 'docs', label: 'Docs', icon: FileText },
  { id: 'times', label: 'Tempo de Processo', icon: Clock },
];

// --- Reusable Components ---
const SectionTitle = ({ title, icon: Icon }: { title: string, icon: any }) => (
  <div className="flex items-center gap-3 mb-6 pb-2 border-b border-[#333]">
    <div className="p-2 bg-[#00ff88]/10 rounded-lg">
      <Icon className="w-5 h-5 text-[#00ff88]" />
    </div>
    <h2 className="text-xl font-bold text-white">{title}</h2>
  </div>
);

const InputGroup = ({ label, children }: { label: string, children: React.ReactNode }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide ml-1">{label}</label>
    {children}
  </div>
);

const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input 
    {...props} 
    className={`w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none transition-all placeholder-gray-700 disabled:opacity-50 disabled:cursor-not-allowed ${props.className}`} 
  />
);

const Select = (props: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select 
    {...props} 
    className={`w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none transition-all appearance-none cursor-pointer ${props.className}`}
  >
    {props.children}
  </select>
);

const NBI_OPTIONS = [
  '95 kV', '110 kV', '125 kV', '150 kV', '170 kV', '200 kV', '250 kV', '350 kV', 'Outro'
];

const CAPACITOR_TYPES = [
  'MH', 'ME', 'MG', 'MI', 'MH FI', 'MI FI', 'MPM_MPT', 'ST mono', 'ST trif'
];

// --- Types ---
interface ProjectRegistrationProps {
  onBack?: () => void;
}

interface MaterialRow {
  id: string;
  pos: string;
  material: string;
  tipo: string;
  qtd: string;
  descricao: string;
  codigo: string;
}

interface BuchaRow {
  id: string;
  tipo: string;
  quantidade: string;
}

interface StationTimeRow {
  stationId: string;
  stationName: string;
  timePerUnit: string;
  setupTime: string;
}

interface DBMaterial {
  id: string;
  name: string;
  type: string;
  code: string;
  description: string;
}

export function ProjectRegistration({ onBack }: ProjectRegistrationProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [projectStatus, setProjectStatus] = useState<string>('');
  const [activeTab, setActiveTab] = useState('project');
  const [loading, setLoading] = useState(false);
  const [productLoading, setProductLoading] = useState(false);
  const [stations, setStations] = useState<Station[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  
  // Lists from DB
  const [dbMaterials, setDbMaterials] = useState<DBMaterial[]>([]);
  const [dbFuseLinks, setDbFuseLinks] = useState<DBMaterial[]>([]);
  const [dbBraids, setDbBraids] = useState<DBMaterial[]>([]);
  const [dbBushings, setDbBushings] = useState<DBMaterial[]>([]);
  
  // Form State
  const [formData, setFormData] = useState({
    // PI
    piItem: '', cliente: '', tipoCapacitor: '', codigoCapacitor: '', codigoSecao: '',
    rev: '', quantidadeProgramada: '', quantidadeProduzida: '', quantidadeEstoque: '',
    quantidadeProduzirEstoque: '', origemCapacitor: 'Produção', prazoProgramado: '',
    autoclaveCycleType: '', // CP 4.1: Tipo de ciclo de autoclave
    
    // Bobinagem
    comprimentoAluminio: '', comprimentoBobina: '', diametroEixo: '', numeroVoltas: '',
    margemDobrada: 'S', fatorEspaco: '', quantidadeBobinas: '', observacoes: '',
    
    // Cotas
    cotaA: '', cotaB: '', cotaC: '', cotaD: '', cotaE: '', cotaF: '', cotaG: '', cotaH: '', cotaI: '',
    
    // Technical
    potencia: '', tensao: '', corrente: '', capacitancia: '',
    toleranciaSecoMin: '', toleranciaSecoMax: '', 
    toleranciaImpregnadoMin: '', toleranciaImpregnadoMax: '',
    fases: '', frequencia: '', nbi: '', tipoLigacaoTecnica: 'D', capacitorTrifasico: 'N',
    bobinasSerieTecnica: '', bobinasParaleloTecnica: '', bobinasEnvoltorias: '',
    caixaAltura: '', caixaLargura: '', caixaProfundidade: '',
    
    // Components
    modeloEloFusivel: '', tipoResistor: '', serie: '', paralelo: '', modeloCordoalha: '',
    
    // Assembly
    caixa: '', pesoCapacitor: '', alturaAlca: '', bobinasEnvolventes: '', calcoLateral: '',
    bobinasSerie: '', bobinasParalelo: '', placaLateral: '',
    soldaBobinasSerie: '', soldaBobinasParalelo: '', tipoLigacao: 'D', caminhosSolda: '',
  });

  const [materialRows, setMaterialRows] = useState<MaterialRow[]>([
    { id: '1', pos: '1', material: '', tipo: '', qtd: '', descricao: '', codigo: '' }
  ]);

  const [buchaRows, setBuchaRows] = useState<BuchaRow[]>([
    { id: '1', tipo: '', quantidade: '' }
  ]);

  const [stationTimeRows, setStationTimeRows] = useState<StationTimeRow[]>([]);
  const [documents, setDocuments] = useState<ProductionDocument[]>([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  // Load Data
  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (id && stations.length > 0) {
      loadProjectData(id);
    }
  }, [id, stations]);

  // Auto-preencher Elo Fusível quando tipo de capacitor NÃO contém "FI"
  useEffect(() => {
    if (formData.tipoCapacitor && !formData.tipoCapacitor.includes('FI')) {
      if (formData.modeloEloFusivel !== 'N/A') {
        setFormData(prev => ({ ...prev, modeloEloFusivel: 'N/A' }));
      }
    }
  }, [formData.tipoCapacitor]);

  // Auto-preencher Resistor série/paralelo com "0" quando modelo é "N/A"
  useEffect(() => {
    if (formData.tipoResistor === 'N/A' || formData.tipoResistor.toUpperCase() === 'N/A') {
      if (formData.serie !== '0' || formData.paralelo !== '0') {
        setFormData(prev => ({ ...prev, serie: '0', paralelo: '0' }));
      }
    }
  }, [formData.tipoResistor]);

  const loadInitialData = async () => {
    try {
      const [stationsData, materialsData, fuseData, braidsData, bushingsData] = await Promise.all([
        api.stations.getAll(),
        api.materials.getAll('raw_material'),
        api.materials.getAll('fuse_link'),
        api.materials.getAll('braid'),
        api.materials.getAll('bushing')
      ]);

      setStations(stationsData);
      setDbMaterials(materialsData);
      setDbFuseLinks(fuseData);
      setDbBraids(braidsData);
      setDbBushings(bushingsData);

      setStationTimeRows(stationsData.map((s: Station) => ({
        stationId: s.id,
        stationName: s.name,
        timePerUnit: '',
        setupTime: ''
      })));
    } catch (error) {
      console.error('Erro ao carregar dados iniciais:', error);
    }
  };

  const loadProjectData = async (projectId: string) => {
    setLoading(true);
    try {
      const project = await api.projects.getById(projectId);
      if (project) {
        setIsEditing(true);
        // Populate form using the same logic as product lookup but from Project object
        populateFormFromProject(project);
      }
    } catch (error) {
      console.error('Erro ao carregar projeto:', error);
      alert('Erro ao carregar projeto');
    } finally {
      setLoading(false);
    }
  };

  const populateFormFromProject = (project: Project) => {
    setProjectStatus(project.status);
    // Populate form data
    setFormData(prev => ({
        ...prev,
        piItem: `${project.piNumber}-${project.item}`,
        cliente: project.customerName,
        codigoCapacitor: project.model,
        quantidadeProgramada: project.quantityPieces?.toString() || (project.totalCoils / (project.specifications?.coilsPerCapacitor || 1)).toString(),
        prazoProgramado: project.targetDate ? project.targetDate.toString().split('T')[0] : '',
        autoclaveCycleType: (project as any).autoclaveCycleType || '', // CP 4.1
        // Specs
        ...mapSpecsToFormData(project.windingSpecs)
    }));

    // Populate Material Rows
    if (project.windingSpecs?.materialDisposition) {
        setMaterialRows(project.windingSpecs.materialDisposition.map((m, idx) => ({
            id: idx.toString(),
            pos: m.position.toString(),
            material: m.material,
            tipo: m.type,
            qtd: m.quantity,
            descricao: '',
            codigo: m.code
        })));
    }

    // Populate Documents
    if (project.documents) {
        setDocuments(project.documents);
    }

    // Populate Station Times
    if (project.stationTimes) {
        setStationTimeRows(prev => prev.map(row => {
            const found = project.stationTimes?.find((t: StationTime) => t.stationId === row.stationId);
            return found ? {
                ...row,
                timePerUnit: found.timePerUnit.toString(),
                setupTime: found.setupTime?.toString() || ''
            } : row;
        }));
    }
  };

  const mapSpecsToFormData = (specs?: WindingSpecs) => {
    if (!specs) return {};
    
    // Recalculate ranges for display if needed
    const dryMin = specs.technicalFeatures?.dryCapacitanceRangeMin;
    const dryMax = specs.technicalFeatures?.dryCapacitanceRangeMax;
    const nom = specs.technicalFeatures?.capacitance;
    
    // Simple reverse calc for display percentages if possible, or leave empty
    // Not strictly necessary as the calculated values are display-only derived from percentages
    
    const newBuchaRows: BuchaRow[] = [];
    if (specs.components?.bushingType1) {
      newBuchaRows.push({ id: '1', tipo: specs.components.bushingType1, quantidade: specs.components.bushingQty1?.toString() || '' });
    }
    if (specs.components?.bushingType2) {
      newBuchaRows.push({ id: '2', tipo: specs.components.bushingType2, quantidade: specs.components.bushingQty2?.toString() || '' });
    }
    if (newBuchaRows.length > 0) {
      setBuchaRows(newBuchaRows);
    }

    return {
        codigoSecao: specs.sectionCode || '',
        rev: specs.revision || '',
        quantidadeProduzida: specs.productionTarget || '',
        quantidadeEstoque: specs.stockQuantity || '',

        comprimentoAluminio: specs.aluminumLength || '',
        comprimentoBobina: specs.coilLength || '',
        diametroEixo: specs.axisDiameter || '',
        numeroVoltas: specs.turns || '',
        margemDobrada: specs.doubleMargin || 'S',
        fatorEspaco: specs.spaceFactor || '',
        observacoes: specs.materialObservation || '',
        
        cotaA: specs.dimensions?.quotas?.['A'] || '',
        cotaB: specs.dimensions?.quotas?.['B'] || '',
        cotaC: specs.dimensions?.quotas?.['C'] || '',
        cotaD: specs.dimensions?.quotas?.['D'] || '',
        cotaE: specs.dimensions?.quotas?.['E'] || '',
        cotaF: specs.dimensions?.quotas?.['F'] || '',
        cotaG: specs.dimensions?.quotas?.['G'] || '',
        cotaH: specs.dimensions?.quotas?.['H'] || '',
        cotaI: specs.dimensions?.quotas?.['I'] || '',
        
        potencia: specs.technicalFeatures?.power || '',
        tensao: specs.technicalFeatures?.voltage || '',
        corrente: specs.technicalFeatures?.current || '',
        capacitancia: specs.technicalFeatures?.capacitance || '',
        tipoCapacitor: specs.technicalFeatures?.type || '',
        frequencia: specs.technicalFeatures?.frequency || '',
        nbi: specs.technicalFeatures?.nbi || '',

        toleranciaSecoMin: specs.technicalFeatures?.dryCapacitanceRangeMinPercent || (specs.technicalFeatures?.capacitance && specs.technicalFeatures?.dryCapacitanceRangeMin 
          ? ((1 - parseFloat(specs.technicalFeatures.dryCapacitanceRangeMin)/parseFloat(specs.technicalFeatures.capacitance)) * 100).toFixed(2) 
          : ''),
        toleranciaSecoMax: specs.technicalFeatures?.dryCapacitanceRangeMaxPercent || (specs.technicalFeatures?.capacitance && specs.technicalFeatures?.dryCapacitanceRangeMax
          ? ((parseFloat(specs.technicalFeatures.dryCapacitanceRangeMax)/parseFloat(specs.technicalFeatures.capacitance) - 1) * 100).toFixed(2)
          : ''),
        toleranciaImpregnadoMin: specs.technicalFeatures?.impregnatedCapacitanceRangeMinPercent || (specs.technicalFeatures?.capacitance && specs.technicalFeatures?.impregnatedCapacitanceRangeMin
          ? ((1 - parseFloat(specs.technicalFeatures.impregnatedCapacitanceRangeMin)/parseFloat(specs.technicalFeatures.capacitance)) * 100).toFixed(2)
          : ''),
        toleranciaImpregnadoMax: specs.technicalFeatures?.impregnatedCapacitanceRangeMaxPercent || (specs.technicalFeatures?.capacitance && specs.technicalFeatures?.impregnatedCapacitanceRangeMax
          ? ((parseFloat(specs.technicalFeatures.impregnatedCapacitanceRangeMax)/parseFloat(specs.technicalFeatures.capacitance) - 1) * 100).toFixed(2)
          : ''),
        
        fases: specs.technicalFeatures?.phases || '',
        capacitorTrifasico: specs.technicalFeatures?.isThreePhase || 'N',
        tipoLigacaoTecnica: specs.technicalFeatures?.connectionType || 'D',
        bobinasEnvoltorias: specs.technicalFeatures?.wrappingCoils || '',
        bobinasSerieTecnica: specs.technicalFeatures?.seriesCoils || '',
        bobinasParaleloTecnica: specs.technicalFeatures?.parallelCoils || '',
        caixaAltura: specs.technicalFeatures?.boxHeight || '',
        caixaLargura: specs.technicalFeatures?.boxWidth || '',
        caixaProfundidade: specs.technicalFeatures?.boxDepth || '',
        
        modeloEloFusivel: specs.components?.fuseLinkModel || '',
        tipoResistor: specs.components?.resistorType || '',
        serie: specs.components?.resistorSeries || '',
        paralelo: specs.components?.resistorParallel || '',
        modeloCordoalha: specs.components?.braidModel || '',
        
        bobinasSerie: specs.assemblyFeatures?.coreSeriesCoils || '',
        bobinasParalelo: specs.assemblyFeatures?.coreParallelCoils || '',
        placaLateral: specs.assemblyFeatures?.sidePlate || '',
        soldaBobinasSerie: specs.assemblyFeatures?.weldingSeriesCoils || '',
        soldaBobinasParalelo: specs.assemblyFeatures?.weldingParallelCoils || '',
        tipoLigacao: specs.assemblyFeatures?.weldingConnectionType || 'D',
        caminhosSolda: specs.assemblyFeatures?.weldingPaths || '',
        pesoCapacitor: specs.assemblyFeatures?.capacitorWeight || '',
        alturaAlca: specs.assemblyFeatures?.handleHeight || '',
        bobinasEnvolventes: specs.assemblyFeatures?.wrappingCoils || '',
        calcoLateral: specs.assemblyFeatures?.sideWedge || '',
    };
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Helper Calculation
  const calculateRange = (nominal: string, tolMin: string, tolMax: string) => {
    const nom = parseFloat(nominal);
    const tMin = parseFloat(tolMin);
    const tMax = parseFloat(tolMax);
    if (isNaN(nom)) return { min: '', max: '' };
    
    // If tolerances are empty, return empty
    if (isNaN(tMin) && isNaN(tMax)) return { min: '', max: '' };

    const min = !isNaN(tMin) ? nom * (1 - tMin / 100) : nom;
    const max = !isNaN(tMax) ? nom * (1 + tMax / 100) : nom;
    return { min: min.toFixed(2), max: max.toFixed(2) };
  };

  const rangeSeco = calculateRange(formData.capacitancia, formData.toleranciaSecoMin, formData.toleranciaSecoMax);
  const rangeImpregnado = calculateRange(formData.capacitancia, formData.toleranciaImpregnadoMin, formData.toleranciaImpregnadoMax);

  // Material Row Logic
  const handleMaterialSelect = (id: string, materialCode: string) => {
    const material = dbMaterials.find(m => m.code === materialCode);
    setMaterialRows(prev => prev.map(row => {
      if (row.id === id) {
        return {
          ...row,
          material: material?.name || '', // Using Select value as Code, but showing Name
          codigo: material?.code || '',
          tipo: material?.type || '',
          descricao: material?.description || ''
        };
      }
      return row;
    }));
  };

  const handleMaterialChange = (id: string, field: keyof MaterialRow, value: string) => {
    setMaterialRows(prev => prev.map(row => row.id === id ? { ...row, [field]: value } : row));
  };
  
  const addMaterialRow = () => {
    const lastPos = materialRows.length > 0 ? parseInt(materialRows[materialRows.length - 1].pos) || 0 : 0;
    setMaterialRows(prev => [...prev, {
      id: Date.now().toString(),
      pos: (lastPos + 1).toString(),
      material: '', tipo: '', qtd: '', descricao: '', codigo: ''
    }]);
  };
  const removeMaterialRow = (id: string) => {
    if (materialRows.length > 1) setMaterialRows(prev => prev.filter(row => row.id !== id));
  };

  const handleBuchaChange = (id: string, field: keyof BuchaRow, value: string) => {
    setBuchaRows(prev => prev.map(row => row.id === id ? { ...row, [field]: value } : row));
  };
  const addBuchaRow = () => {
    setBuchaRows(prev => [...prev, { id: Date.now().toString(), tipo: '', quantidade: '' }]);
  };
  const removeBuchaRow = (id: string) => {
    if (buchaRows.length > 1) setBuchaRows(prev => prev.filter(row => row.id !== id));
  };

  const handleStationTimeChange = (stationId: string, field: 'timePerUnit' | 'setupTime', value: string) => {
    setStationTimeRows(prev => prev.map(row => 
      row.stationId === stationId ? { ...row, [field]: value } : row
    ));
  };

  const handleAddDocument = () => {
    setDocuments(prev => [...prev, {
      id: Date.now().toString(),
      title: '',
      type: 'PDF',
      url: '',
      category: 'Outro'
    }]);
  };

  const handleDocumentChange = (id: string, field: keyof ProductionDocument, value: string) => {
    setDocuments(prev => prev.map(doc => doc.id === id ? { ...doc, [field]: value } : doc));
  };

  const handleRemoveDocument = (id: string) => {
    setDocuments(prev => prev.filter(doc => doc.id !== id));
  };

  // Product Lookup Logic
  const handleProductCodeBlur = async () => {
    if (!formData.codigoCapacitor) return;
    setProductLoading(true);
    try {
      const product = await api.products.getByCode(formData.codigoCapacitor);
      if (product) {
        populateFormFromProduct(product);
      }
    } catch (error) {
      console.error('Produto não encontrado ou erro:', error);
    } finally {
      setProductLoading(false);
    }
  };

  const populateFormFromProduct = (product: any) => {
    const specs = product.specs as WindingSpecs;
    const times = product.station_times as StationTime[];

    if (specs) {
      setFormData(prev => ({
        ...prev,
        ...mapSpecsToFormData(specs)
      }));

      if (specs.materialDisposition && specs.materialDisposition.length > 0) {
        setMaterialRows(specs.materialDisposition.map((m, idx) => ({
          id: idx.toString(),
          pos: m.position.toString(),
          material: m.material,
          tipo: m.type,
          qtd: m.quantity,
          descricao: '', 
          codigo: m.code
        })));
      }
    }

    if (times && Array.isArray(times)) {
      setStationTimeRows(prev => prev.map(row => {
        const found = times.find((t: any) => t.stationId === row.stationId);
        return found ? {
          ...row,
          timePerUnit: found.timePerUnit?.toString() || '',
          setupTime: found.setupTime?.toString() || ''
        } : row;
      }));
    }
  };

  const getMissingFields = (isFinal: boolean) => {
    const missing: string[] = [];
    
    // 1. Dados do Projeto (Obrigatórios sempre)
    if (!formData.piItem) missing.push('PI / Item');
    if (!formData.cliente) missing.push('Cliente');
    if (!formData.prazoProgramado) missing.push('Prazo Programado');
    if (!formData.quantidadeProgramada) missing.push('Quantidade Programada');
    
    // Se for rascunho, validar apenas o básico + Tipo Capacitor
    if (!isFinal) {
        if (!formData.tipoCapacitor) missing.push('Tipo do Capacitor');
        return missing;
    }

    // --- Validações para Finalizar Cadastro (Completo) ---

    // 2. Especificações Técnicas
    if (!formData.potencia) missing.push('Potência');
    if (!formData.tensao) missing.push('Tensão');
    if (!formData.corrente) missing.push('Corrente');
    if (!formData.capacitancia) missing.push('Capacitância');
    if (!formData.nbi) missing.push('NBI');
    if (!formData.frequencia) missing.push('Frequência');
    if (!formData.fases) missing.push('Fases');
    
    // 3. Bobinagem
    if (!formData.comprimentoAluminio) missing.push('Comprimento Alumínio');
    if (!formData.comprimentoBobina) missing.push('Comprimento Bobina');
    if (!formData.diametroEixo) missing.push('Diâmetro Eixo');
    if (!formData.numeroVoltas) missing.push('Nº Voltas');
    if (!formData.fatorEspaco) missing.push('Fator de Espaço');
    // Quantidade de bobinas é calculada automaticamente (Série * Paralelo * Qtd. Programada)
    
    // Cotas A-I
    const cotas = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
    if (cotas.some(c => !formData[`cota${c}` as keyof typeof formData])) missing.push('Cotas (Dimensões)');

    // Materiais
    if (materialRows.length === 0 || materialRows.some(r => !r.material || !r.tipo || !r.qtd)) missing.push('Materiais (Tabela)');

    // 4. Montagem e Componentes
    if (!formData.bobinasSerie) missing.push('Bobinas Série');
    if (!formData.bobinasParalelo) missing.push('Bobinas Paralelo');
    if (!formData.placaLateral) missing.push('Placa Lateral');
    if (!formData.modeloEloFusivel) missing.push('Elo Fusível');
    if (!formData.modeloCordoalha) missing.push('Cordoalha');
    if (!formData.soldaBobinasSerie) missing.push('Série (Solda)');
    if (!formData.soldaBobinasParalelo) missing.push('Paralelo (Solda)');
    if (!formData.tipoLigacao) missing.push('Tipo Ligação');
    if (!formData.caminhosSolda) missing.push('Caminhos Solda');
    if (!formData.caixaAltura) missing.push('Caixa Altura');
    if (!formData.caixaLargura) missing.push('Caixa Largura');
    if (!formData.caixaProfundidade) missing.push('Caixa Profundidade');
    if (!formData.pesoCapacitor) missing.push('Peso do Capacitor');
    if (!formData.alturaAlca) missing.push('Altura Alça');
    if (!formData.bobinasEnvolventes) missing.push('Bobinas Envoltórias');
    if (!formData.calcoLateral) missing.push('Calço Lateral');

    // Buchas
    if (buchaRows.some(r => !r.tipo || !r.quantidade)) missing.push('Buchas (Tabela)');

    // 5. Tempos
    if (stationTimeRows.length === 0 || stationTimeRows.some(r => !r.timePerUnit || !r.setupTime)) missing.push('Tempos de Processo');

    return missing;
  };

  const handleFinishClick = () => {
    const missing = getMissingFields(true); // Validação completa para finalizar
    if (missing.length > 0) {
        setMissingFields(missing);
        setShowWarningModal(true);
    } else {
        setShowConfirmModal(true);
    }
  };

  const handleDraftClick = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = getMissingFields(false); // Validação parcial para rascunho
    if (missing.length > 0) {
        setMissingFields(missing);
        setShowWarningModal(true);
    } else {
        handleSubmit(undefined, false);
    }
  };

  const handleDelete = async () => {
    if (!id || !window.confirm('Tem certeza que deseja excluir este projeto? Esta ação não pode ser desfeita.')) return;
    
    setLoading(true);
    try {
      await api.projects.delete(id);
      alert('Projeto excluído com sucesso');
      navigate('/projects');
    } catch (error: any) {
      console.error('Erro ao excluir:', error);
      alert('Erro ao excluir projeto: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent | undefined, isFinal: boolean) => {
    if (e) e.preventDefault();
    setLoading(true);
    setShowConfirmModal(false);
    setShowWarningModal(false);

    try {
      let coilsPerUnit = (parseInt(formData.bobinasSerie) || 0) * (parseInt(formData.bobinasParalelo) || 0);
      
      // Se não tiver bobinas definidas, assume 1 para evitar erro de validação no backend
      // Isso permite salvar projetos incompletos tanto como Rascunho quanto como Planejado
      if (coilsPerUnit === 0) {
        coilsPerUnit = 1;
      }

      const windingSpecs: WindingSpecs = {
        sectionCode: formData.codigoSecao,
        revision: formData.rev,
        productionTarget: formData.quantidadeProduzida,
        stockQuantity: formData.quantidadeEstoque,

        aluminumLength: formData.comprimentoAluminio,
        coilLength: formData.comprimentoBobina,
        axisDiameter: formData.diametroEixo,
        turns: formData.numeroVoltas,
        doubleMargin: formData.margemDobrada,
        spaceFactor: formData.fatorEspaco,
        coilCount: coilsPerUnit.toString(),
        materialObservation: formData.observacoes,
        
        materialDisposition: materialRows.map(r => ({
          position: parseInt(r.pos) || 0,
          material: r.material,
          type: r.tipo,
          code: r.codigo,
          quantity: r.qtd
        })),
        
        dimensions: {
          image: '',
          quotas: {
            'A': formData.cotaA, 'B': formData.cotaB, 'C': formData.cotaC,
            'D': formData.cotaD, 'E': formData.cotaE, 'F': formData.cotaF,
            'G': formData.cotaG, 'H': formData.cotaH, 'I': formData.cotaI,
          }
        },
        
        technicalFeatures: {
          power: formData.potencia,
          voltage: formData.tensao,
          current: formData.corrente,
          capacitance: formData.capacitancia,
          type: formData.tipoCapacitor,
          frequency: formData.frequencia,
          nbi: formData.nbi,
          
          capacitanceRangeMin: '',
          capacitanceRangeMax: '',
          dryCapacitanceRangeMin: rangeSeco.min,
          dryCapacitanceRangeMax: rangeSeco.max,
          impregnatedCapacitanceRangeMin: rangeImpregnado.min,
          impregnatedCapacitanceRangeMax: rangeImpregnado.max,

          dryCapacitanceRangeMinPercent: formData.toleranciaSecoMin,
          dryCapacitanceRangeMaxPercent: formData.toleranciaSecoMax,
          impregnatedCapacitanceRangeMinPercent: formData.toleranciaImpregnadoMin,
          impregnatedCapacitanceRangeMaxPercent: formData.toleranciaImpregnadoMax,
          
          phases: formData.fases,
          isThreePhase: formData.capacitorTrifasico,
          connectionType: formData.tipoLigacaoTecnica,
          
          wrappingCoils: formData.bobinasEnvolventes,
          seriesCoils: formData.bobinasSerie,
          parallelCoils: formData.bobinasParalelo,
          boxHeight: formData.caixaAltura,
          boxWidth: formData.caixaLargura,
          boxDepth: formData.caixaProfundidade
        },
        
        components: {
          fuseLinkModel: formData.modeloEloFusivel,
          hasLateralResistor: 'S',
          resistorType: formData.tipoResistor,
          resistorSeries: formData.serie,
          resistorParallel: formData.paralelo,
          braidModel: formData.modeloCordoalha,
          bushingType1: buchaRows[0]?.tipo || '',
          bushingQty1: parseInt(buchaRows[0]?.quantidade) || 0,
          bushingType2: buchaRows[1]?.tipo || '',
          bushingQty2: parseInt(buchaRows[1]?.quantidade) || 0,
        },
        
        assemblyFeatures: {
          assemblyDrawing: '', 
          coreSeriesCoils: formData.bobinasSerie,
          coreParallelCoils: formData.bobinasParalelo,
          sidePlate: formData.placaLateral,
          weldingSeriesCoils: formData.soldaBobinasSerie,
          weldingParallelCoils: formData.soldaBobinasParalelo,
          weldingConnectionType: formData.tipoLigacao,
          weldingPaths: formData.caminhosSolda,
          boxDimensions: `${formData.caixaAltura} x ${formData.caixaLargura} x ${formData.caixaProfundidade}`,
          capacitorWeight: formData.pesoCapacitor,
          handleHeight: formData.alturaAlca,
          wrappingCoils: formData.bobinasEnvolventes,
          sideWedge: formData.calcoLateral
        }
      };

      const stationTimes: StationTime[] = stationTimeRows
        .filter(r => r.timePerUnit || r.setupTime)
        .map(r => ({
          stationId: r.stationId,
          stationName: r.stationName,
          timePerUnit: parseFloat(r.timePerUnit) || 0,
          setupTime: parseFloat(r.setupTime) || 0
        }));

      const payload = {
        pi_number: formData.piItem.split('-')[0] || formData.piItem,
        item: formData.piItem.split('-')[1] || '01',
        customer_name: formData.cliente,
        model: formData.codigoCapacitor || 'Custom',
        total_coils: (parseInt(formData.quantidadeProgramada) || 0) * coilsPerUnit,
        quantity_pieces: parseInt(formData.quantidadeProgramada) || 0,
        voltage: formData.tensao,
        capacitance: formData.capacitancia,
        coils_per_capacitor: coilsPerUnit,
        has_fuse_link: formData.tipoCapacitor.includes('FI') || !!formData.modeloEloFusivel,
        autoclave_cycle_type: formData.autoclaveCycleType || null, // CP 4.1
        start_date: new Date().toISOString(),
        target_date: formData.prazoProgramado ? new Date(formData.prazoProgramado).toISOString() : undefined,
        winding_specs: windingSpecs,
        station_times: stationTimes,
        documents: documents,
        status: isFinal ? 'planned' : 'draft'
      };

      if (id) {
        await api.projects.update(id, payload);
        alert(`Projeto ${isFinal ? 'finalizado' : 'atualizado'} com sucesso!`);
      } else {
        await api.projects.create(payload);
        alert(`Projeto ${isFinal ? 'cadastrado' : 'salvo como rascunho'} com sucesso!`);
      }

      if (onBack) onBack();
      else navigate('/projects');
      
    } catch (error: any) {
      console.error('Erro ao salvar projeto:', error);
      alert('Erro ao salvar projeto: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (onBack) onBack();
    else navigate('/projects');
  };

  return (
    <div className="min-h-screen bg-[#121212] p-6 text-gray-100">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-6 transition-colors group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium">Voltar para Projetos</span>
          </button>

          <div className="flex items-center gap-6">
            <div className="bg-[#2a2a2a] p-3 rounded-xl border border-[#333] shadow-lg">
                <Package className="w-8 h-8 text-[#00ff88]" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold mb-1 text-white">
                  {isEditing ? `Editando Projeto ${formData.piItem}` : 'Cadastro de Projetos'}
                </h1>
                {isEditing && projectStatus === 'draft' && (
                  <span className="bg-purple-500 text-white text-xs font-bold px-2 py-1 rounded">ENGENHARIA</span>
                )}
              </div>
              <div className="text-[#a0a0a0] text-sm flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${isEditing ? 'bg-blue-500' : 'bg-[#00ff88]'}`}></span>
                {isEditing ? 'Modo Edição' : 'Novo PI'}
              </div>
            </div>
          </div>
        </div>

        {/* Tabs Navigation */}
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2 border-b border-[#333] scrollbar-thin scrollbar-thumb-[#333] scrollbar-track-transparent">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-3 rounded-t-lg font-medium transition-all whitespace-nowrap relative flex-shrink-0 ${
                  isActive 
                    ? 'text-[#00ff88] bg-[#1e1e1e] border-t-2 border-[#00ff88]' 
                    : 'text-[#888] hover:text-white hover:bg-[#1e1e1e]/50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#00ff88]' : 'text-[#666]'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={(e) => handleSubmit(e, false)} className="bg-[#1e1e1e] rounded-xl border border-[#333] shadow-xl overflow-hidden min-h-[600px] flex flex-col">
          <div className="p-8 flex-1">
            
            {/* Tab 1: Dados do Projeto */}
            {activeTab === 'project' && (
              <div className="space-y-8 animate-fadeIn">
                <SectionTitle title="Dados Principais do Projeto" icon={Package} />
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="PI / Item">
                    <Input 
                      placeholder="Ex: 12345-01" 
                      value={formData.piItem} 
                      onChange={e => handleInputChange('piItem', e.target.value)} 
                      required
                    />
                  </InputGroup>
                  
                  <InputGroup label="Cliente">
                    <Input 
                      placeholder="Nome do Cliente" 
                      value={formData.cliente} 
                      onChange={e => handleInputChange('cliente', e.target.value)} 
                      required
                    />
                  </InputGroup>

                  <InputGroup label="Tipo do Capacitor">
                    <Select 
                      value={formData.tipoCapacitor} 
                      onChange={e => handleInputChange('tipoCapacitor', e.target.value)}
                    >
                      <option value="">Selecione...</option>
                      {CAPACITOR_TYPES.map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </Select>
                  </InputGroup>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Código da Seção">
                    <Input 
                      placeholder="Ex: 1234567" 
                      value={formData.codigoSecao} 
                      onChange={e => handleInputChange('codigoSecao', e.target.value)} 
                    />
                  </InputGroup>

                  <InputGroup label="Código do Capacitor (Busca)">
                    <div className="relative">
                      <Input 
                        placeholder="Digite e saia para buscar..." 
                        value={formData.codigoCapacitor} 
                        onChange={e => handleInputChange('codigoCapacitor', e.target.value)}
                        onBlur={handleProductCodeBlur}
                        className="pr-10"
                      />
                      <div className="absolute right-3 top-3.5 text-[#666]">
                        {productLoading ? <Clock className="w-5 h-5 animate-spin text-[#00ff88]" /> : <Search className="w-5 h-5" />}
                      </div>
                    </div>
                  </InputGroup>

                  <InputGroup label="Revisão">
                    <Input 
                      placeholder="Ex: 01" 
                      value={formData.rev} 
                      onChange={e => handleInputChange('rev', e.target.value)} 
                    />
                  </InputGroup>
                </div>

                <div className="h-px bg-[#333] my-4" />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Prazo Programado">
                    <Input 
                      type="date" 
                      value={formData.prazoProgramado} 
                      onChange={e => handleInputChange('prazoProgramado', e.target.value)} 
                      required
                    />
                  </InputGroup>

                  <InputGroup label="Quantidade Programada">
                    <Input 
                      type="number" 
                      placeholder="0" 
                      value={formData.quantidadeProgramada} 
                      onChange={e => handleInputChange('quantidadeProgramada', e.target.value)} 
                      required
                    />
                  </InputGroup>

                  <InputGroup label="Origem">
                    <Select 
                      value={formData.origemCapacitor} 
                      onChange={e => handleInputChange('origemCapacitor', e.target.value)}
                    >
                      <option value="Produção">Produção</option>
                      <option value="Estoque">Estoque</option>
                    </Select>
                  </InputGroup>
                </div>

                {/* CP 4.1: Ciclo de Autoclave */}
                <div className="bg-[#121212] p-6 rounded-xl border border-[#333] space-y-4">
                  <div className="flex items-center gap-3 mb-4">
                    <Settings className="w-5 h-5 text-[#00ff88]" />
                    <h3 className="text-white font-bold">Configuração de Autoclave</h3>
                  </div>
                  <InputGroup label="Tipo de Ciclo de Autoclave">
                    <Select 
                      value={formData.autoclaveCycleType} 
                      onChange={e => handleInputChange('autoclaveCycleType', e.target.value)}
                    >
                      <option value="">Selecione...</option>
                      <option value="secagem">Secagem (Requer Impregnação Posterior)</option>
                      <option value="impregnacao">Impregnação (Pula Máq. Impregnação)</option>
                    </Select>
                    <p className="text-xs text-[#666] mt-2">
                      {formData.autoclaveCycleType === 'secagem' && '→ Fluxo: Autoclave → Máq. Impregnação → Estufa'}
                      {formData.autoclaveCycleType === 'impregnacao' && '→ Fluxo: Autoclave → Estufa (pula impregnação)'}
                      {!formData.autoclaveCycleType && '* Define o fluxo de processo após a autoclave'}
                    </p>
                  </InputGroup>
                </div>

                {formData.origemCapacitor === 'Produção' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-[#121212] p-4 rounded-lg border border-[#333]">
                    <InputGroup label="Qtd. a Produzir">
                      <Input 
                        type="number" 
                        placeholder="0" 
                        value={formData.quantidadeProduzida} 
                        onChange={e => handleInputChange('quantidadeProduzida', e.target.value)} 
                      />
                    </InputGroup>
                    <InputGroup label="Qtd. em Estoque">
                      <Input 
                        type="number" 
                        placeholder="0" 
                        value={formData.quantidadeEstoque} 
                        onChange={e => handleInputChange('quantidadeEstoque', e.target.value)} 
                      />
                    </InputGroup>
                  </div>
                ) : (
                  <div className="bg-[#121212] p-4 rounded-lg border border-[#333]">
                    <InputGroup label="Qtd. Produzir p/ Estoque">
                      <Input 
                        type="number" 
                        placeholder="0" 
                        value={formData.quantidadeProduzirEstoque} 
                        onChange={e => handleInputChange('quantidadeProduzirEstoque', e.target.value)} 
                      />
                    </InputGroup>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Especificações Técnicas */}
            {activeTab === 'technical' && (
              <div className="space-y-8 animate-fadeIn">
                <SectionTitle title="Especificações Técnicas" icon={Zap} />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Potência">
                    <Input placeholder="Ex: 400 kVAr" value={formData.potencia} onChange={e => handleInputChange('potencia', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Tensão">
                    <Input placeholder="Ex: 7960 V" value={formData.tensao} onChange={e => handleInputChange('tensao', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Frequência">
                    <Input placeholder="Ex: 60 Hz" value={formData.frequencia} onChange={e => handleInputChange('frequencia', e.target.value)} />
                  </InputGroup>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Corrente">
                    <Input placeholder="Ex: 4.2 A" value={formData.corrente} onChange={e => handleInputChange('corrente', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Capacitância Nominal (µF)">
                    <Input type="number" placeholder="8.33" value={formData.capacitancia} onChange={e => handleInputChange('capacitancia', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="NBI">
                    <Select value={formData.nbi} onChange={e => handleInputChange('nbi', e.target.value)}>
                      <option value="">Selecione...</option>
                      {NBI_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </Select>
                  </InputGroup>
                </div>

                {/* Ranges */}
                <div className="bg-[#121212] p-6 rounded-xl border border-[#333] space-y-6">
                  <h3 className="text-white font-bold flex items-center gap-2">
                    <Settings className="w-4 h-4 text-[#00ff88]" />
                    Faixas de Tolerância (Cálculo Automático)
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <label className="text-[#a0a0a0] text-xs font-medium uppercase mb-3 block">Capacitância a Seco</label>
                      <div className="flex flex-col gap-4">
                        <div className="flex gap-4">
                          <InputGroup label="Mín %">
                              <Input placeholder="-5" value={formData.toleranciaSecoMin} onChange={e => handleInputChange('toleranciaSecoMin', e.target.value)} />
                          </InputGroup>
                          <InputGroup label="Máx %">
                              <Input placeholder="+10" value={formData.toleranciaSecoMax} onChange={e => handleInputChange('toleranciaSecoMax', e.target.value)} />
                          </InputGroup>
                        </div>
                        <div className="flex items-center gap-4 p-3 bg-[#1a1a1a] rounded-lg border border-[#333]">
                            <div className="flex-1 text-center border-r border-[#333] pr-2">
                                <span className="text-[#666] text-xs block">MÍN</span>
                                <span className="text-white font-mono">{rangeSeco.min || '-'} µF</span>
                            </div>
                            <div className="flex-1 text-center pl-2">
                                <span className="text-[#666] text-xs block">MÁX</span>
                                <span className="text-white font-mono">{rangeSeco.max || '-'} µF</span>
                            </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-[#a0a0a0] text-xs font-medium uppercase mb-3 block">Capacitância Impregnado</label>
                      <div className="flex flex-col gap-4">
                        <div className="flex gap-4">
                          <InputGroup label="Mín %">
                              <Input placeholder="-5" value={formData.toleranciaImpregnadoMin} onChange={e => handleInputChange('toleranciaImpregnadoMin', e.target.value)} />
                          </InputGroup>
                          <InputGroup label="Máx %">
                              <Input placeholder="+10" value={formData.toleranciaImpregnadoMax} onChange={e => handleInputChange('toleranciaImpregnadoMax', e.target.value)} />
                          </InputGroup>
                        </div>
                        <div className="flex items-center gap-4 p-3 bg-[#1a1a1a] rounded-lg border border-[#333]">
                            <div className="flex-1 text-center border-r border-[#333] pr-2">
                                <span className="text-[#666] text-xs block">MÍN</span>
                                <span className="text-white font-mono">{rangeImpregnado.min || '-'} µF</span>
                            </div>
                            <div className="flex-1 text-center pl-2">
                                <span className="text-[#666] text-xs block">MÁX</span>
                                <span className="text-white font-mono">{rangeImpregnado.max || '-'} µF</span>
                            </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Fases">
                    <Input placeholder="Ex: 3" value={formData.fases} onChange={e => handleInputChange('fases', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Trifásico">
                    <Select value={formData.capacitorTrifasico} onChange={e => handleInputChange('capacitorTrifasico', e.target.value)}>
                      <option value="S">Sim</option>
                      <option value="N">Não</option>
                    </Select>
                  </InputGroup>
                  {formData.capacitorTrifasico === 'S' && (
                    <InputGroup label="Ligação">
                      <Select value={formData.tipoLigacaoTecnica} onChange={e => handleInputChange('tipoLigacaoTecnica', e.target.value)}>
                        <option value="D">Delta (D)</option>
                        <option value="Y">Estrela (Y)</option>
                      </Select>
                    </InputGroup>
                  )}
                </div>

              </div>
            )}

            {/* Tab 3: Bobinagem */}
            {activeTab === 'winding' && (
              <div className="space-y-8 animate-fadeIn">
                <SectionTitle title="Informações de Bobinagem" icon={Layers} />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Total Bobinas">
                     <div className="w-full bg-[#1a1a1a] text-[#00ff88] font-bold px-4 py-3 rounded-lg border border-[#333] flex items-center">
                        {((parseInt(formData.quantidadeProgramada) || 0) * ((parseInt(formData.bobinasSerie) || 0) * (parseInt(formData.bobinasParalelo) || 0))).toLocaleString()}
                     </div>
                     <span className="text-[10px] text-[#666] mt-1">* Baseado em Bobinas Série x Paralelo (Aba Montagem)</span>
                  </InputGroup>
                  <InputGroup label="Comprimento Bobina">
                    <Input placeholder="Ex: 22 m" value={formData.comprimentoBobina} onChange={e => handleInputChange('comprimentoBobina', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Comprimento Alumínio">
                    <Input placeholder="Ex: 21.1 m" value={formData.comprimentoAluminio} onChange={e => handleInputChange('comprimentoAluminio', e.target.value)} />
                  </InputGroup>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Diâmetro Eixo">
                    <Input placeholder="Ex: 50 mm" value={formData.diametroEixo} onChange={e => handleInputChange('diametroEixo', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Nº Voltas">
                    <Input placeholder="Ex: 135" value={formData.numeroVoltas} onChange={e => handleInputChange('numeroVoltas', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Margem Dobrada">
                    <Select value={formData.margemDobrada} onChange={e => handleInputChange('margemDobrada', e.target.value)}>
                      <option value="S">Sim</option>
                      <option value="N">Não</option>
                    </Select>
                  </InputGroup>
                </div>

                <InputGroup label="Fator de Espaço">
                  <Input className="max-w-[200px]" placeholder="Ex: 1.291" value={formData.fatorEspaco} onChange={e => handleInputChange('fatorEspaco', e.target.value)} />
                </InputGroup>

                {/* Material Table */}
                <div className="bg-[#121212] rounded-xl border border-[#333] overflow-hidden mt-4">
                  <div className="p-4 bg-[#1a1a1a] border-b border-[#333] flex justify-between items-center">
                    <h3 className="text-white font-bold text-sm uppercase tracking-wide">Disposição do Material</h3>
                    <button type="button" onClick={addMaterialRow} className="text-[#00ff88] hover:text-[#00dd77] text-xs font-bold uppercase flex items-center gap-1">
                      <Plus className="w-3 h-3" /> Adicionar Camada
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[800px]">
                      <thead>
                        <tr className="border-b border-[#333] text-[#666]">
                          <th className="py-3 px-4 text-left font-medium w-16">Pos</th>
                          <th className="py-3 px-4 text-left font-medium">Material</th>
                          <th className="py-3 px-4 text-left font-medium w-24">Tipo</th>
                          <th className="py-3 px-4 text-left font-medium">Código</th>
                          <th className="py-3 px-4 text-left font-medium">Descrição</th>
                          <th className="py-3 px-4 text-left font-medium w-24">Qtd</th>
                          <th className="py-3 px-4 w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {materialRows.map((row) => (
                          <tr key={row.id} className="border-b border-[#333] last:border-0 hover:bg-[#1a1a1a]/50">
                            <td className="p-2"><input className="w-full bg-[#1a1a1a] rounded px-2 py-1 text-white border border-transparent focus:border-[#00ff88] outline-none" value={row.pos} onChange={e => handleMaterialChange(row.id, 'pos', e.target.value)} /></td>
                            <td className="p-2">
                                <Select 
                                  value={row.codigo} 
                                  onChange={e => handleMaterialSelect(row.id, e.target.value)} 
                                  className="!py-1 !px-2 !bg-[#1a1a1a] !border-transparent focus:!border-[#00ff88]"
                                >
                                    <option value="">Selecione...</option>
                                    {dbMaterials.map(m => <option key={m.id} value={m.code}>{m.name}</option>)}
                                </Select>
                            </td>
                            <td className="p-2 text-gray-400">{row.tipo}</td>
                            <td className="p-2 text-gray-400 font-mono text-xs">{row.codigo}</td>
                            <td className="p-2 text-gray-400 text-xs">{row.descricao}</td>
                            <td className="p-2"><input className="w-full bg-[#1a1a1a] rounded px-2 py-1 text-white border border-[#333] focus:border-[#00ff88] outline-none" value={row.qtd} onChange={e => handleMaterialChange(row.id, 'qtd', e.target.value)} /></td>
                            <td className="p-2 text-center"><button type="button" onClick={() => removeMaterialRow(row.id)} className="text-[#666] hover:text-[#ff4444]"><Trash2 className="w-4 h-4" /></button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <InputGroup label="Observações de Material">
                  <Input value={formData.observacoes} onChange={e => handleInputChange('observacoes', e.target.value)} />
                </InputGroup>

                {/* Dimensions */}
                <div className="bg-[#121212] p-6 rounded-xl border border-[#333]">
                  <h3 className="text-white font-bold mb-6">Dimensões da Bobina (Cotas mm)</h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                    <div className="bg-[#1a1a1a] aspect-video rounded-lg flex items-center justify-center border-2 border-dashed border-[#333]">
                      <span className="text-[#666]">Diagrama da Bobina</span>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map(cota => (
                        <div key={cota} className="bg-[#1a1a1a] p-2 rounded border border-[#333]">
                          <label className="text-[#666] text-xs font-bold block text-center mb-1">{cota}</label>
                          <input 
                            className="w-full bg-transparent text-white text-center font-mono focus:outline-none"
                            placeholder="0"
                            value={(formData as any)[`cota${cota}`]} 
                            onChange={(e) => handleInputChange(`cota${cota}`, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Montagem */}
            {activeTab === 'assembly' && (
              <div className="space-y-8 animate-fadeIn">
                <SectionTitle title="Montagem & Componentes" icon={Wrench} />

                {/* Nucleo */}
                <div className="bg-[#121212] p-6 rounded-xl border border-[#333] space-y-6">
                  <h3 className="text-[#00ff88] text-sm font-bold uppercase tracking-wide">Montagem do Núcleo</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <InputGroup label="Bobinas Série">
                      <Input type="number" placeholder="3" value={formData.bobinasSerie} onChange={e => handleInputChange('bobinasSerie', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Bobinas Paralelo">
                      <Input type="number" placeholder="2" value={formData.bobinasParalelo} onChange={e => handleInputChange('bobinasParalelo', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Placa Lateral">
                      <Input placeholder="162 mm" value={formData.placaLateral} onChange={e => handleInputChange('placaLateral', e.target.value)} />
                    </InputGroup>
                  </div>
                </div>

                {/* Componentes */}
                <div className="bg-[#121212] p-6 rounded-xl border border-[#333] space-y-6">
                  <h3 className="text-[#00ff88] text-sm font-bold uppercase tracking-wide">Componentes</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InputGroup label="Elo Fusível">
                      <Select 
                        value={formData.modeloEloFusivel} 
                        onChange={e => handleInputChange('modeloEloFusivel', e.target.value)}
                      >
                        <option value="">Selecione...</option>
                        <option value="N/A">N/A (Sem Elo)</option>
                        {dbFuseLinks.map(f => <option key={f.id} value={f.code}>{f.code} - {f.description}</option>)}
                      </Select>
                    </InputGroup>
                    <InputGroup label="Cordoalha">
                      <Select value={formData.modeloCordoalha} onChange={e => handleInputChange('modeloCordoalha', e.target.value)}>
                        <option value="">Selecione...</option>
                        {dbBraids.map(b => <option key={b.id} value={b.code}>{b.code} - {b.description}</option>)}
                      </Select>
                    </InputGroup>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#333]">
                    <InputGroup label="Modelo Resistor">
                      <Select 
                        value={formData.tipoResistor} 
                        onChange={e => handleInputChange('tipoResistor', e.target.value)} 
                      >
                        <option value="">Selecione...</option>
                        <option value="N/A">N/A (Sem Resistor)</option>
                        <option value="RES-10K">RES-10K (10kΩ)</option>
                        <option value="RES-20K">RES-20K (20kΩ)</option>
                        <option value="RES-50K">RES-50K (50kΩ)</option>
                      </Select>
                    </InputGroup>
                    <InputGroup label="Série (Resistor)">
                      <Input 
                        type="number"
                        placeholder="0"
                        value={formData.serie} 
                        onChange={e => handleInputChange('serie', e.target.value)} 
                      />
                    </InputGroup>
                    <InputGroup label="Paralelo (Resistor)">
                      <Input 
                        type="number"
                        placeholder="0"
                        value={formData.paralelo} 
                        onChange={e => handleInputChange('paralelo', e.target.value)} 
                      />
                    </InputGroup>
                  </div>
                </div>
                  
                {/* Bushings Table */}
                <div className="bg-[#121212] rounded-xl border border-[#333] overflow-hidden mt-6">
                  <div className="p-4 bg-[#1a1a1a] border-b border-[#333] flex justify-between items-center">
                    <h3 className="text-[#00ff88] font-bold text-sm uppercase tracking-wide">Buchas</h3>
                    <button type="button" onClick={addBuchaRow} className="text-[#00ff88] hover:text-[#00dd77] text-xs font-bold uppercase flex items-center gap-1">
                      <Plus className="w-3 h-3" /> Adicionar
                    </button>
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#333] text-[#666]">
                        <th className="py-3 px-4 text-left font-medium w-16">#</th>
                        <th className="py-3 px-4 text-left font-medium">Tipo</th>
                        <th className="py-3 px-4 text-left font-medium">Quantidade</th>
                        <th className="py-3 px-4 w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {buchaRows.map((row, index) => (
                        <tr key={row.id} className="border-b border-[#333] last:border-0 hover:bg-[#1a1a1a]/50">
                          <td className="py-2 px-4 text-[#888] font-mono">{index + 1}</td>
                          <td className="py-2 px-4">
                            <Select 
                              value={row.tipo} 
                              onChange={e => handleBuchaChange(row.id, 'tipo', e.target.value)}
                              className="!py-1 !px-2 !bg-[#1a1a1a] !border-transparent focus:!border-[#00ff88]"
                            >
                                <option value="">Selecione...</option>
                                {dbBushings.map(b => <option key={b.id} value={b.code}>{b.code} - {b.description}</option>)}
                            </Select>
                          </td>
                          <td className="py-2 px-4">
                            <input type="number" className="w-full bg-[#1a1a1a] rounded px-2 py-1 text-white border border-[#333] focus:border-[#00ff88] outline-none" placeholder="0" value={row.quantidade} onChange={e => handleBuchaChange(row.id, 'quantidade', e.target.value)} />
                          </td>
                          <td className="py-2 px-4 text-center">
                            <button type="button" onClick={() => removeBuchaRow(row.id)} className="text-[#666] hover:text-[#ff4444] transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Solda */}
                <div className="bg-[#121212] p-6 rounded-xl border border-[#333] space-y-6">
                  <h3 className="text-[#00ff88] text-sm font-bold uppercase tracking-wide">Solda do Alumínio</h3>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <InputGroup label="Série (Solda)">
                      <Input type="number" value={formData.soldaBobinasSerie} onChange={e => handleInputChange('soldaBobinasSerie', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Paralelo (Solda)">
                      <Input type="number" value={formData.soldaBobinasParalelo} onChange={e => handleInputChange('soldaBobinasParalelo', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Tipo Ligação">
                      <Select value={formData.tipoLigacao} onChange={e => handleInputChange('tipoLigacao', e.target.value)}>
                        <option value="D">Delta (D)</option>
                        <option value="Y">Estrela (Y)</option>
                      </Select>
                    </InputGroup>
                    <InputGroup label="Caminhos Solda">
                      <Input value={formData.caminhosSolda} onChange={e => handleInputChange('caminhosSolda', e.target.value)} />
                    </InputGroup>
                  </div>
                </div>

                {/* Final Assembly */}
                <div className="bg-[#121212] p-6 rounded-xl border border-[#333] space-y-6">
                  <h3 className="text-[#00ff88] text-sm font-bold uppercase tracking-wide">Montagem Final</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <InputGroup label="Caixa Altura">
                      <Input placeholder="600" value={formData.caixaAltura} onChange={e => handleInputChange('caixaAltura', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Caixa Largura">
                      <Input placeholder="343" value={formData.caixaLargura} onChange={e => handleInputChange('caixaLargura', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Caixa Profundidade">
                      <Input placeholder="203" value={formData.caixaProfundidade} onChange={e => handleInputChange('caixaProfundidade', e.target.value)} />
                    </InputGroup>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InputGroup label="Peso (kg)">
                      <Input value={formData.pesoCapacitor} onChange={e => handleInputChange('pesoCapacitor', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Altura Alça">
                      <Input value={formData.alturaAlca} onChange={e => handleInputChange('alturaAlca', e.target.value)} />
                    </InputGroup>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InputGroup label="Bobinas Envoltórias">
                      <Input value={formData.bobinasEnvolventes} onChange={e => handleInputChange('bobinasEnvolventes', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Calço Lateral">
                      <Input value={formData.calcoLateral} onChange={e => handleInputChange('calcoLateral', e.target.value)} />
                    </InputGroup>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 5: Documentação */}
            {activeTab === 'docs' && (
              <div className="space-y-8 animate-fadeIn">
                <SectionTitle title="Documentação" icon={FileText} />
                
                <div className="bg-[#121212] rounded-xl border border-[#333] overflow-hidden">
                  <div className="p-4 bg-[#1a1a1a] border-b border-[#333] flex justify-between items-center">
                    <h3 className="text-white font-bold text-sm uppercase tracking-wide">Arquivos e Documentos</h3>
                    <button type="button" onClick={handleAddDocument} className="text-[#00ff88] hover:text-[#00dd77] text-xs font-bold uppercase flex items-center gap-1">
                      <Plus className="w-3 h-3" /> Adicionar Documento
                    </button>
                  </div>
                  <div className="p-4 space-y-4">
                    {documents.length === 0 ? (
                        <div className="text-center text-[#666] py-8">Nenhum documento adicionado</div>
                    ) : (
                        documents.map((doc, index) => (
                            <div key={doc.id} className="grid grid-cols-[1fr_2fr_100px_40px] gap-4 items-center bg-[#1a1a1a] p-3 rounded border border-[#333]">
                                <Input placeholder="Nome do Documento" value={doc.title} onChange={e => handleDocumentChange(doc.id, 'title', e.target.value)} className="!py-2" />
                                <Input placeholder="Caminho / URL do Arquivo (Ex: /docs/desenho.pdf)" value={doc.url} onChange={e => handleDocumentChange(doc.id, 'url', e.target.value)} className="!py-2" />
                                <Select value={doc.category} onChange={e => handleDocumentChange(doc.id, 'category', e.target.value as any)} className="!py-2">
                                    <option value="Desenho Técnico">Desenho</option>
                                    <option value="Instrução de Trabalho">IT</option>
                                    <option value="Ordem de Produção">OP</option>
                                    <option value="Outro">Outro</option>
                                </Select>
                                <button type="button" onClick={() => handleRemoveDocument(doc.id)} className="text-[#ff4444] flex justify-center"><Trash2 className="w-4 h-4" /></button>
                            </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 6: Tempos */}
            {activeTab === 'times' && (
              <div className="space-y-8 animate-fadeIn">
                <SectionTitle title="Tempos Padrão de Processo" icon={Clock} />
                
                <div className="bg-[#121212] rounded-xl border border-[#333] overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#1a1a1a] border-b border-[#333] text-[#a0a0a0] text-xs font-bold uppercase tracking-wide">
                        <th className="py-4 px-6 text-left">Estação de Trabalho</th>
                        <th className="py-4 px-6 text-center w-40">Ciclo (min/un)</th>
                        <th className="py-4 px-6 text-center w-40">Setup (min)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stationTimeRows.map((row) => (
                        <tr key={row.stationId} className="border-b border-[#333] last:border-0 hover:bg-[#1a1a1a]/50">
                          <td className="py-3 px-6 font-medium text-white">{row.stationName}</td>
                          <td className="py-3 px-6">
                            <input 
                              type="number" 
                              step="0.1" 
                              className="w-full bg-[#1a1a1a] text-white text-center py-2 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                              placeholder="0.0"
                              value={row.timePerUnit}
                              onChange={e => handleStationTimeChange(row.stationId, 'timePerUnit', e.target.value)}
                            />
                          </td>
                          <td className="py-3 px-6">
                            <input 
                              type="number" 
                              step="0.1" 
                              className="w-full bg-[#1a1a1a] text-white text-center py-2 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                              placeholder="0.0"
                              value={row.setupTime}
                              onChange={e => handleStationTimeChange(row.stationId, 'setupTime', e.target.value)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          </div>

          {/* Footer Actions */}
          <div className="p-6 border-t border-[#333] bg-[#222] flex justify-between items-center">
            <div className="text-[#666] text-sm">
              * Todos os campos são obrigatórios para liberar a produção
            </div>
            <div className="flex gap-4 w-full justify-end">
              {isEditing && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={loading}
                  className="px-6 py-3 rounded-lg font-medium text-white bg-[#ff4444]/20 hover:bg-[#ff4444]/40 border border-[#ff4444]/50 transition-colors flex items-center gap-2 mr-auto"
                >
                   <Trash2 className="w-5 h-5" />
                   Excluir
                </button>
              )}

              <button
                type="button"
                onClick={handleDraftClick}
                disabled={loading}
                className="px-6 py-3 rounded-lg font-medium text-white bg-[#333] hover:bg-[#444] border border-[#555] transition-colors flex items-center gap-2"
              >
                 <Save className="w-5 h-5" />
                 {loading ? 'Salvando...' : 'Salvar Rascunho'}
              </button>

              <button
                type="button"
                onClick={handleFinishClick}
                disabled={loading}
                className="px-8 py-3 rounded-lg font-bold transition-all flex items-center gap-2 bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] shadow-[0_0_15px_rgba(0,255,136,0.2)] hover:shadow-[0_0_25px_rgba(0,255,136,0.4)] cursor-pointer"
              >
                {loading ? <Clock className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                Finalizar Cadastro
              </button>
            </div>
          </div>
        </form>

        {/* Warning Modal (Campos Incompletos) */}
        {showWarningModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-[#1e1e1e] border border-[#333] rounded-xl shadow-2xl max-w-md w-full p-6 flex flex-col max-h-[80vh]">
              <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-[#ffd700]" />
                Campos Pendentes ({missingFields.length})
              </h3>
              <p className="text-[#a0a0a0] mb-4">
                Existem campos obrigatórios não preenchidos.
                <br />
                Você pode voltar para corrigir ou forçar a liberação para o planejamento.
              </p>
              
              <div className="flex-1 overflow-y-auto bg-[#121212] p-3 rounded border border-[#333] mb-6">
                <ul className="list-disc list-inside text-sm text-[#ff4444] space-y-1">
                    {missingFields.map((field, idx) => (
                        <li key={idx}>{field}</li>
                    ))}
                </ul>
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowWarningModal(false)}
                  className="px-5 py-2.5 rounded-lg text-[#a0a0a0] hover:text-white hover:bg-[#333] transition-colors font-medium"
                >
                  Voltar e Corrigir
                </button>
                <button
                  onClick={(e) => handleSubmit(e, true)} // Força salvar como PLANEJADO (libera para produção)
                  className="px-5 py-2.5 rounded-lg bg-[#ffd700] text-[#1a1a1a] font-bold hover:bg-[#ffed4a] transition-colors shadow-lg"
                >
                  Liberar para Planejamento
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Modal */}
        {showConfirmModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-[#1e1e1e] border border-[#333] rounded-xl shadow-2xl max-w-md w-full p-6">
              <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-[#00ff88]" />
                Finalizar Cadastro?
              </h3>
              <p className="text-[#a0a0a0] mb-8 leading-relaxed">
                Confira se todos os dados estão corretos. <br/>
                Após confirmar, o projeto estará disponível para a produção.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowConfirmModal(false)}
                  className="px-5 py-2.5 rounded-lg text-[#a0a0a0] hover:text-white hover:bg-[#333] transition-colors font-medium"
                >
                  Voltar e Revisar
                </button>
                <button
                  onClick={(e) => handleSubmit(e, true)}
                  className="px-5 py-2.5 rounded-lg bg-[#00ff88] text-[#1a1a1a] font-bold hover:bg-[#00dd77] transition-colors shadow-lg"
                >
                  Confirmar e Salvar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
