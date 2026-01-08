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
  FileText
} from 'lucide-react';
import { api } from '../services/api';
import { WindingSpecs, StationTime, Station, ProductionDocument } from '../types';
import { useNavigate } from 'react-router-dom';

// --- Constants (Tabs Only) ---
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
    className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none transition-all appearance-none cursor-pointer"
  >
    {props.children}
  </select>
);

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
  const [activeTab, setActiveTab] = useState('project');
  const [loading, setLoading] = useState(false);
  const [productLoading, setProductLoading] = useState(false);
  const [stations, setStations] = useState<Station[]>([]);
  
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
    
    // Bobinagem
    comprimentoAluminio: '', comprimentoBobina: '', diametroEixo: '', numeroVoltas: '',
    margemDobrada: 'S', fatorEspaco: '', quantidadeBobinas: '', observacoes: '',
    
    // Cotas
    cotaA: '', cotaB: '', cotaC: '', cotaD: '', cotaE: '', cotaF: '', cotaG: '', cotaH: '', cotaI: '',
    
    // Technical
    potencia: '', tensao: '', corrente: '', capacitancia: '',
    toleranciaSeco: '', toleranciaImpregnado: '',
    fases: '', frequencia: '', nbi: '', tipoLigacaoTecnica: 'D', capacitorTrifasico: 'N',
    bobinasSerieTecnica: '', bobinasParaleloTecnica: '', bobinasEnvoltorias: '',
    caixaAltura: '', caixaLargura: '', caixaProfundidade: '',
    
    // Components
    modeloEloFusivel: '', resistorLateral: 'S', tipoResistor: '', serie: '', paralelo: '', modeloCordoalha: '',
    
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

  // Load Data
  useEffect(() => {
    loadInitialData();
  }, []);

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

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Helper Calculation
  const calculateRange = (nominal: string, tolerance: string) => {
    const nom = parseFloat(nominal);
    const tol = parseFloat(tolerance);
    if (isNaN(nom) || isNaN(tol)) return { min: '', max: '' };
    
    const min = nom * (1 - tol / 100);
    const max = nom * (1 + tol / 100);
    return { min: min.toFixed(2), max: max.toFixed(2) };
  };

  const rangeSeco = calculateRange(formData.capacitancia, formData.toleranciaSeco);
  const rangeImpregnado = calculateRange(formData.capacitancia, formData.toleranciaImpregnado);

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
        comprimentoAluminio: specs.aluminumLength || '',
        comprimentoBobina: specs.coilLength || '',
        diametroEixo: specs.axisDiameter || '',
        numeroVoltas: specs.turns || '',
        margemDobrada: specs.doubleMargin || 'S',
        fatorEspaco: specs.spaceFactor || '',
        quantidadeBobinas: specs.coilCount || '',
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
        
        // Ranges
        faixaCapacitanciaSecoMin: specs.technicalFeatures?.dryCapacitanceRangeMin || '',
        faixaCapacitanciaSecoMax: specs.technicalFeatures?.dryCapacitanceRangeMax || '',
        faixaCapacitanciaImpregnadoMin: specs.technicalFeatures?.impregnatedCapacitanceRangeMin || '',
        faixaCapacitanciaImpregnadoMax: specs.technicalFeatures?.impregnatedCapacitanceRangeMax || '',
        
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
        resistorLateral: specs.components?.hasLateralResistor || 'S',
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
        
        caixa: specs.assemblyFeatures?.boxDimensions || '',
        pesoCapacitor: specs.assemblyFeatures?.capacitorWeight || '',
        alturaAlca: specs.assemblyFeatures?.handleHeight || '',
        bobinasEnvolventes: specs.assemblyFeatures?.wrappingCoils || '',
        calcoLateral: specs.assemblyFeatures?.sideWedge || '',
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const windingSpecs: WindingSpecs = {
        aluminumLength: formData.comprimentoAluminio,
        coilLength: formData.comprimentoBobina,
        axisDiameter: formData.diametroEixo,
        turns: formData.numeroVoltas,
        doubleMargin: formData.margemDobrada,
        spaceFactor: formData.fatorEspaco,
        coilCount: formData.quantidadeBobinas,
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
          
          phases: formData.fases,
          isThreePhase: formData.capacitorTrifasico,
          connectionType: formData.tipoLigacaoTecnica,
          
          wrappingCoils: formData.bobinasEnvoltorias,
          seriesCoils: formData.bobinasSerieTecnica,
          parallelCoils: formData.bobinasParaleloTecnica,
          boxHeight: formData.caixaAltura,
          boxWidth: formData.caixaLargura,
          boxDepth: formData.caixaProfundidade
        },
        
        components: {
          fuseLinkModel: formData.modeloEloFusivel,
          hasLateralResistor: formData.resistorLateral,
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
          boxDimensions: formData.caixa,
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
        total_coils: parseInt(formData.quantidadeProgramada) || 0,
        voltage: formData.tensao,
        capacitance: formData.capacitancia,
        coils_per_capacitor: 6,
        has_fuse_link: formData.modeloEloFusivel ? true : false,
        start_date: new Date().toISOString(),
        target_date: formData.prazoProgramado ? new Date(formData.prazoProgramado).toISOString() : undefined,
        winding_specs: windingSpecs,
        station_times: stationTimes,
        documents: documents
      };

      await api.projects.create(payload);
      alert('Projeto cadastrado com sucesso!');
      if (onBack) onBack();
      else navigate('/');
      
    } catch (error: any) {
      console.error('Erro ao salvar projeto:', error);
      alert('Erro ao salvar projeto: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (onBack) onBack();
    else navigate('/');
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
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>

          <div className="flex items-center gap-6">
            <div className="bg-[#2a2a2a] p-3 rounded-xl border border-[#333] shadow-lg">
                <Package className="w-8 h-8 text-[#00ff88]" />
            </div>
            <div>
              <h1 className="text-3xl font-bold mb-1 text-white">Cadastro de Projetos</h1>
              <div className="text-[#a0a0a0] text-sm flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#00ff88]"></span>
                Novo PI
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

        <form onSubmit={handleSubmit} className="bg-[#1e1e1e] rounded-xl border border-[#333] shadow-xl overflow-hidden min-h-[600px] flex flex-col">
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
                    <Input 
                      placeholder="Ex: MH" 
                      value={formData.tipoCapacitor} 
                      onChange={e => handleInputChange('tipoCapacitor', e.target.value)} 
                    />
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
                    <Input placeholder="Ex: 34/110 kV" value={formData.nbi} onChange={e => handleInputChange('nbi', e.target.value)} />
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
                        <InputGroup label="Tolerância %">
                            <Input placeholder="Ex: 5" value={formData.toleranciaSeco} onChange={e => handleInputChange('toleranciaSeco', e.target.value)} />
                        </InputGroup>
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
                        <InputGroup label="Tolerância %">
                            <Input placeholder="Ex: 5" value={formData.toleranciaImpregnado} onChange={e => handleInputChange('toleranciaImpregnado', e.target.value)} />
                        </InputGroup>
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

                {/* Box Details */}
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#333] pt-6">
                  <InputGroup label="Bobinas Envoltórias">
                    <Input placeholder="Ex: 11" value={formData.bobinasEnvoltorias} onChange={e => handleInputChange('bobinasEnvoltorias', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Bobinas Série (Técnico)">
                    <Input type="number" placeholder="3" value={formData.bobinasSerieTecnica} onChange={e => handleInputChange('bobinasSerieTecnica', e.target.value)} />
                  </InputGroup>
                  <InputGroup label="Bobinas Paralelo (Técnico)">
                    <Input type="number" placeholder="2" value={formData.bobinasParaleloTecnica} onChange={e => handleInputChange('bobinasParaleloTecnica', e.target.value)} />
                  </InputGroup>
                </div>

                {/* Bushings Table */}
                <div className="bg-[#121212] rounded-xl border border-[#333] overflow-hidden mt-6">
                  <div className="p-4 bg-[#1a1a1a] border-b border-[#333] flex justify-between items-center">
                    <h3 className="text-white font-bold text-sm uppercase tracking-wide">Buchas</h3>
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
              </div>
            )}

            {/* Tab 3: Bobinagem */}
            {activeTab === 'winding' && (
              <div className="space-y-8 animate-fadeIn">
                <SectionTitle title="Informações de Bobinagem" icon={Layers} />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Qtd. Bobinas">
                    <Input type="number" placeholder="600" value={formData.quantidadeBobinas} onChange={e => handleInputChange('quantidadeBobinas', e.target.value)} />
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
                      <Select value={formData.modeloEloFusivel} onChange={e => handleInputChange('modeloEloFusivel', e.target.value)}>
                        <option value="">Selecione...</option>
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

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-4 border-t border-[#333]">
                    <InputGroup label="Resistor Lateral?">
                      <Select value={formData.resistorLateral} onChange={e => handleInputChange('resistorLateral', e.target.value)}>
                        <option value="S">Sim</option>
                        <option value="N">Não</option>
                      </Select>
                    </InputGroup>
                    <InputGroup label="Tipo Resistor">
                      <Input value={formData.tipoResistor} onChange={e => handleInputChange('tipoResistor', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Série (Resistor)">
                      <Input value={formData.serie} onChange={e => handleInputChange('serie', e.target.value)} />
                    </InputGroup>
                    <InputGroup label="Paralelo (Resistor)">
                      <Input value={formData.paralelo} onChange={e => handleInputChange('paralelo', e.target.value)} />
                    </InputGroup>
                  </div>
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
                    <InputGroup label="Caixa Final (A x L x P)">
                      <Input value={formData.caixa} onChange={e => handleInputChange('caixa', e.target.value)} />
                    </InputGroup>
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
            <div className="flex gap-4">
              <button
                type="button"
                onClick={handleBack}
                className="px-6 py-3 rounded-lg font-medium text-[#a0a0a0] hover:text-white hover:bg-[#333] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] px-8 py-3 rounded-lg font-bold transition-all shadow-[0_0_15px_rgba(0,255,136,0.2)] hover:shadow-[0_0_25px_rgba(0,255,136,0.4)] disabled:opacity-50 flex items-center gap-2"
              >
                {loading ? <Clock className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                {loading ? 'Salvando...' : 'Cadastrar Projeto'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
