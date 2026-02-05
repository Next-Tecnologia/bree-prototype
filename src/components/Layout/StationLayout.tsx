import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, Cpu, Package, FileText, Pause, Play, X, Barcode, ScanLine, AlertTriangle, Search } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { STATIONS } from '../../data/stations';
import { DocumentViewer } from '../DocumentViewer';
import { PauseDialog } from '../PauseDialog';
import { SessionRecoveryModal } from '../SessionRecoveryModal';
import { OperatorLockedModal } from '../OperatorLockedModal';
import { useTabMonitor } from '../../hooks/useTabMonitor';
import { Project, Operator, Machine, Station } from '../../types';
import { api } from '../../services/api';

interface StationLayoutProps {
  title: string;
  stationId: string;
  logic: ReturnType<typeof useStationLogic>;
  metrics?: React.ReactNode;
  projects?: Project[];
  hideMachineSelection?: boolean;
  hideOperatorSelection?: boolean;
  skipProjectSelection?: boolean;
  skipOPSelection?: boolean; // ✅ Nova prop para pular seleção de OP
  useScannerForSelection?: boolean;
  alwaysShowBackButton?: boolean;
  hideFooterActions?: boolean;
  children: React.ReactNode;
}

export function StationLayout({ 
  title, 
  stationId, 
  logic, 
  metrics, 
  projects, 
  hideMachineSelection, 
  hideOperatorSelection,
  skipProjectSelection,
  skipOPSelection,
  useScannerForSelection, 
  alwaysShowBackButton,
  hideFooterActions,
  children 
}: StationLayoutProps) {
  const navigate = useNavigate();
  const [isDocsOpen, setIsDocsOpen] = useState(false);
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  
  // Scanner state
  const [scannerInput, setScannerInput] = useState('');
  const [scannerError, setScannerError] = useState<string | null>(null);
  const scannerInputRef = useRef<HTMLInputElement>(null);

  // Search state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Helper de Data
  const getProjectDateStatus = (date?: Date | string) => {
    if (!date) return 'undefined';
    
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const target = new Date(date);
    target.setHours(0,0,0,0);
    
    if (target.getTime() < today.getTime()) return 'delayed';
    if (target.getTime() === today.getTime()) return 'today';
    return 'future';
  };

  const DATE_FILTERS = [
    { id: 'all', label: 'Todos', color: 'bg-gray-600', dot: null },
    { id: 'delayed', label: 'Atrasado', color: 'bg-[#1a1a1a] border-red-500 text-red-500', dot: 'bg-red-500' },
    { id: 'today', label: 'Hoje', color: 'bg-[#1a1a1a] border-green-500 text-green-500', dot: 'bg-green-500' },
    { id: 'future', label: 'Futuros', color: 'bg-[#1a1a1a] border-blue-500 text-blue-500', dot: 'bg-blue-500' },
    { id: 'undefined', label: 'A definir', color: 'bg-[#1a1a1a] border-white text-white', dot: 'bg-white' },
  ];

  // Estados para dados do backend
  const [operators, setOperators] = useState<Operator[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [backendProjects, setBackendProjects] = useState<Project[]>([]);
  const [projectOPs, setProjectOPs] = useState<any[]>([]); // OPs do projeto selecionado
  const [currentStation, setCurrentStation] = useState<Station | null>(null);

  // Session Recovery
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);

  // Tab Monitoring & Operator Lock
  const [showOperatorLockedModal, setShowOperatorLockedModal] = useState(false);
  const [lockedOperator, setLockedOperator] = useState<Operator | null>(null);
  const { activeTabsCount } = useTabMonitor(logic.selectedOperator?.id || null);

  // Função para buscar dados do backend
  const fetchData = async () => {
    try {
      const [operatorsData, machinesData, projectsData, stationData] = await Promise.all([
        api.operators.getActive(stationId),
        api.machines.getAvailable(stationId), // ✅ Buscar máquinas da estação (backend faz o filtro)
        api.projects.getAll(), // ✅ Buscar TODOS os projetos para permitir filtro local
        api.stations.getById(stationId)
      ]);
      
      setOperators(operatorsData);
      setMachines(machinesData);
      setBackendProjects(projectsData);
      setCurrentStation(stationData);
      console.log('✅ Dados atualizados:', { operatorsData, machinesData, projectsData, stationData });
    } catch (error) {
      console.error('❌ Erro ao buscar dados:', error);
    }
  };

  // Buscar dados do backend na montagem inicial
  useEffect(() => {
    fetchData();
  }, [stationId]);

  // Buscar OPs quando um projeto é selecionado
  useEffect(() => {
    if (logic.flowStep === 'select-op' && logic.selectedProject) {
      console.log('🔄 Buscando OPs para o projeto:', logic.selectedProject.id);
      
      // Buscar OPs imediatamente
      api.productionOrders.getByProject(logic.selectedProject.id!, stationId)
        .then(ops => {
          console.log('✅ OPs encontradas:', ops);
          setProjectOPs(ops);
        })
        .catch(err => console.error('❌ Erro ao buscar OPs:', err));
    }
  }, [logic.flowStep, logic.selectedProject, stationId]);

  // ✅ NOVO: Atualizar dados automaticamente ao voltar para tela de seleção
  useEffect(() => {
    if (logic.flowStep === 'select-operator') {
      console.log('🔄 Voltou para seleção, atualizando dados...');
      fetchData();
    }
  }, [logic.flowStep]);

  // ✅ HEARTBEAT: Enviar heartbeat a cada 10s durante operação
  useEffect(() => {
    if (logic.sessionId && logic.flowStep === 'operation') {
      console.log('💓 Iniciando heartbeat para sessão:', logic.sessionId);
      
      // Enviar heartbeat imediatamente
      api.production.sendHeartbeat(logic.sessionId).catch(err => {
        console.error('❌ Erro ao enviar heartbeat inicial:', err);
      });
      
      // Configurar intervalo de 10 segundos
      const heartbeatInterval = setInterval(() => {
        api.production.sendHeartbeat(logic.sessionId!).catch(err => {
          console.error('❌ Erro ao enviar heartbeat:', err);
        });
      }, 10000);
      
      return () => {
        console.log('💔 Parando heartbeat');
        clearInterval(heartbeatInterval);
      };
    }
  }, [logic.sessionId, logic.flowStep]);

  // Filter Data
  const availableMachines = machines.filter((m: Machine) => m.status === 'available' || m.status === 'in-use');
  const projectsToDisplay = (projects || backendProjects).filter((p: Project) => {
    // Date Status Check
    if (statusFilter !== 'all') {
        const dateStatus = getProjectDateStatus(p.deliveryDate);
        if (dateStatus !== statusFilter) return false;
    }
    
    // Search filter
    if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const piItem = `${p.piNumber}-${p.item}`.toLowerCase();
        return piItem.includes(term) || 
               p.customerName.toLowerCase().includes(term) || 
               p.model.toLowerCase().includes(term);
    }
    
    return true;
  });

  // Documents
  // Priorizar documentos do banco de dados (currentStation), fallback para mock (STATIONS)
  const stationDocs = currentStation?.documents || STATIONS.find(s => s.id === stationId)?.documents || [];
  const projectDocs = logic.selectedProject?.documents || [];
  const allDocs = [...(logic.selectedProject ? projectDocs : []), ...stationDocs];

  const handlePauseConfirm = (reason: string) => {
    logic.handlePause(reason);
    setShowPauseDialog(false);
  };

  const isSelectionComplete = (hideOperatorSelection || logic.selectedOperator) && (hideMachineSelection || logic.selectedMachine);

  // Auto-advance if selections are hidden
  useEffect(() => {
    if (hideOperatorSelection && hideMachineSelection && logic.flowStep === 'select-operator') {
       if (skipProjectSelection) {
          logic.setFlowStep('operation');
       } else {
          logic.setFlowStep('select-project');
       }
    }
  }, [hideOperatorSelection, hideMachineSelection, skipProjectSelection, logic.flowStep]);

  // Skip project selection if configured
  useEffect(() => {
    if (skipProjectSelection && logic.flowStep === 'select-project') {
       logic.setFlowStep('operation');
    }
  }, [skipProjectSelection, logic.flowStep]);

  // Auto-focus scanner input
  useEffect(() => {
    if (logic.flowStep === 'scan-item') {
      setTimeout(() => scannerInputRef.current?.focus(), 100);
    }
  }, [logic.flowStep]);

  // Redirect to scan-item if using scanner
  useEffect(() => {
    if (useScannerForSelection && logic.flowStep === 'select-project' && !skipProjectSelection) {
      logic.setFlowStep('scan-item');
    }
  }, [useScannerForSelection, logic.flowStep, skipProjectSelection]);

  // Handle scanner submit
  const handleScannerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = scannerInput.trim();
    
    if (!code) return;

    // Parse formato: piNumber-item/sequence (ex: 55879-01/005)
    const match = code.match(/^(\d+)-(\d+)\/(\d+)$/);
    
    if (!match) {
      setScannerError('Código inválido! Use o formato: 12345-01/005');
      setTimeout(() => {
        setScannerError(null);
        setScannerInput('');
      }, 3000);
      return;
    }

    const [, piNumber, item, sequenceStr] = match;
    const sequence = parseInt(sequenceStr, 10);

    // Find project in backend projects
    const project = backendProjects.find(
      (p: Project) => p.piNumber === piNumber && p.item === item
    );

    if (!project) {
      setScannerError(`Projeto ${piNumber}-${item} não encontrado!`);
      setTimeout(() => {
        setScannerError(null);
        setScannerInput('');
      }, 3000);
      return;
    }

    // Success - load project and item
    logic.handleScanItem(code, project, sequence, stationId);  // ✅ Passar stationId
    setScannerInput('');
    setScannerError(null);
  };

  return (
    <div className="min-h-screen bg-[#1a1a1a] flex flex-col">
       {/* Top Bar Fixa */}
       <div className="bg-[#2a2a2a] border-b border-[#3a3a3a] p-4 shadow-md z-10 sticky top-0">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
             {/* Left - Nav & Title & Context */}
             <div className="flex items-center gap-4 flex-1">
               {(logic.flowStep !== 'operation' || alwaysShowBackButton) && (
                 <button 
                   onClick={() => navigate('/')} 
                   className="bg-[#3a3a3a] p-3 rounded-xl text-[#a0a0a0] hover:text-white hover:bg-[#4a4a4a] transition-colors border border-[#444]"
                 >
                   <ArrowLeft className="w-6 h-6" />
                 </button>
               )}
               
               <div className="flex-1">
                  {logic.selectedProject && logic.flowStep === 'operation' ? (
                     <div className="flex flex-col">
                        <div className="text-xs text-[#a0a0a0] uppercase tracking-wider mb-1">{title} • Operando</div>
                        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                           <span className="text-3xl font-bold text-[#00ff88] font-mono leading-none shadow-[#00ff88]/20 drop-shadow-sm">
                              {logic.selectedOP ? logic.selectedOP.orderNumber : `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`}
                           </span>
                           <span className="text-xl md:text-2xl text-white font-bold leading-none">
                              {logic.selectedProject.customerName}
                           </span>
                        </div>
                        {logic.selectedProject.windingSpecs?.capacitorFeatures && (
                          <div className="text-[#a0a0a0] text-sm mt-1 font-mono">
                            Capacitor {logic.selectedProject.windingSpecs.capacitorFeatures.type} {logic.selectedProject.windingSpecs.capacitorFeatures.power} {logic.selectedProject.windingSpecs.capacitorFeatures.voltage}
                          </div>
                        )}
                     </div>
                  ) : (
                    <div>
                      <h1 className="text-2xl font-bold text-white leading-none">{title}</h1>
                      <div className="text-sm text-[#a0a0a0] mt-1">Controle de Produção</div>
                    </div>
                  )}
               </div>
             </div>
             
             {/* Right - Global Actions */}
             <div className="flex gap-3">
               <button 
                 onClick={() => setIsDocsOpen(true)} 
                 className="bg-[#3a3a3a] hover:bg-[#4a4a4a] text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 border border-[#555] shadow-lg transition-all active:translate-y-0.5"
               >
                  <FileText className="w-5 h-5 text-[#00ff88]" />
                  <span className="hidden md:inline">DOCS</span>
               </button>
             </div>
          </div>
       </div>

       {/* Conteúdo Principal */}
       <div className="flex-1 p-4 md:p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            
            {/* STEP 1: Select Operator and Machine */}
            {logic.flowStep === 'select-operator' && (
              <div className="max-w-4xl mx-auto w-full space-y-6 animate-fade-in">
                <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a]">
                  <h2 className="text-2xl font-bold mb-6 text-white">
                    {hideMachineSelection && !hideOperatorSelection ? 'Selecionar Operador' : 
                     !hideMachineSelection && hideOperatorSelection ? 'Selecionar Máquina' :
                     'Selecionar Operador e Máquina'}
                  </h2>

                  <div className="space-y-6">
                    {!hideOperatorSelection && (
                    <div>
                      <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                        <Users className="w-5 h-5" />
                        Operador
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {operators.map((operator: Operator) => (
                          <button 
                            key={operator.id} 
                            onClick={async () => {
                              console.log('🔵 [DEBUG] Operador clicado:', operator.name);
                              
                              // Aguardar um momento para o hook inicializar
                              await new Promise(resolve => setTimeout(resolve, 100));
                              
                              logic.handleOperatorSelect(operator);
                              console.log('🔵 [DEBUG] Operador selecionado, ID:', operator.id);
                              
                              // Buscar sessões ativas
                              try {
                                const sessions = await api.production.getActiveSessions(operator.id);
                                console.log('🔵 [DEBUG] Sessões encontradas:', sessions.length);
                                
                                if (sessions.length > 0) {
                                  setActiveSessions(sessions);
                                  setLockedOperator(operator);
                                  
                                  // ✅ VERIFICAÇÃO VIA HEARTBEAT: Checar se sessão está ativa em outro device
                                  // Uma sessão é considerada "em uso" se last_heartbeat < 30 segundos atrás
                                  const now = Date.now();
                                  const hasActiveSession = sessions.some((session: any) => {
                                    if (!session.last_heartbeat) return false;
                                    
                                    const heartbeatTime = new Date(session.last_heartbeat).getTime();
                                    const timeSinceHeartbeat = now - heartbeatTime;
                                    const isRecent = timeSinceHeartbeat < 30000; // 30 segundos
                                    
                                    console.log('💓 Heartbeat da sessão:', {
                                      sessionId: session.session_id,
                                      lastHeartbeat: session.last_heartbeat,
                                      timeSince: Math.round(timeSinceHeartbeat / 1000) + 's',
                                      isActive: isRecent
                                    });
                                    
                                    return isRecent;
                                  });
                                  
                                  if (hasActiveSession) {
                                    console.log('🚫 [DEBUG] BLOQUEANDO - Sessão ativa em outro device');
                                    setShowOperatorLockedModal(true);
                                  } else {
                                    console.log('✅ [DEBUG] PERMITINDO - Sessão idle, pode recuperar');
                                    setShowRecoveryModal(true);
                                  }
                                }
                              } catch (error) {
                                console.error('❌ Erro ao buscar sessões ativas:', error);
                              }
                            }}
                            className={`p-4 rounded-lg text-left transition-all h-24 flex flex-col justify-between ${
                              logic.selectedOperator?.id === operator.id 
                                ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88] shadow-[0_0_20px_rgba(0,255,136,0.3)]' 
                                : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a] hover:bg-[#222]'
                            }`}
                          >
                            <div className="font-bold text-lg leading-tight">{operator.name}</div>
                            <div className={`text-xs ${logic.selectedOperator?.id === operator.id ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                              {operator.badge}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                    )}

                    {!hideMachineSelection && (
                        <div>
                        <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                            <Cpu className="w-5 h-5" />
                            Máquina
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {availableMachines.map(machine => {
                              const isInUse = machine.status === 'in-use';
                              const isSelected = logic.selectedMachine?.id === machine.id;
                              
                              return (
                                <button 
                                    key={machine.id} 
                                    onClick={() => !isInUse && logic.handleMachineSelect(machine)} 
                                    disabled={isInUse}
                                    className={`p-4 rounded-lg text-left transition-all h-28 flex flex-col justify-between relative ${
                                    isInUse
                                        ? 'bg-[#1a1a1a] text-[#888] border-2 border-[#ffd700]/50 cursor-not-allowed opacity-60'
                                        : isSelected
                                        ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88] shadow-[0_0_20px_rgba(0,255,136,0.3)]' 
                                        : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a] hover:bg-[#222]'
                                    }`}
                                >
                                    <div className="flex flex-col gap-1">
                                      <div className={`font-bold text-lg leading-tight ${isInUse ? 'text-[#888]' : ''}`}>{machine.name}</div>
                                      {isInUse && (
                                        <span className="flex items-center gap-1 text-[10px] bg-[#ffd700]/10 text-[#ffd700] px-2 py-0.5 rounded border border-[#ffd700]/30 font-bold uppercase w-fit">
                                          <Play className="w-3 h-3" />
                                          EM OPERAÇÃO
                                        </span>
                                      )}
                                    </div>
                                    <div className={`text-xs ${isSelected ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                                      {machine.type}
                                    </div>
                                </button>
                              );
                            })}
                        </div>
                        </div>
                    )}

                    <button 
                      onClick={logic.handleOperatorMachineNext} 
                      disabled={!isSelectionComplete} 
                      className={`w-full py-6 rounded-xl font-bold text-xl transition-all mt-4 ${
                        isSelectionComplete 
                          ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] shadow-lg shadow-[#00ff88]/20 scale-100' 
                          : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed opacity-50'
                      }`}
                    >
                      PRÓXIMO
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2a: Scan Item (Alternative to Select Project) */}
            {logic.flowStep === 'scan-item' && (
              <div className="max-w-4xl mx-auto w-full space-y-6 animate-fade-in">
                <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a]">
                  <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6 border border-[#3a3a3a] flex justify-between items-center">
                    <div className="text-[#a0a0a0]">
                      Sessão iniciada por <span className="text-white font-bold">{logic.selectedOperator?.name}</span> 
                      {!hideMachineSelection && (
                          <> na <span className="text-white font-bold">{logic.selectedMachine?.name}</span></>
                      )}
                    </div>
                  </div>

                  <h2 className="text-2xl font-bold mb-4 flex items-center gap-2 text-white">
                    <ScanLine className="w-8 h-8 text-[#00ff88]" />
                    Escanear Código do Núcleo
                  </h2>

                  <div className="bg-[#1a1a1a] p-8 rounded-xl border-2 border-dashed border-[#3a3a3a] text-center mb-6">
                    <ScanLine className="w-24 h-24 mx-auto mb-4 text-[#00ff88] animate-pulse" />
                    <p className="text-white text-lg mb-2">Escaneie o código de barras do núcleo</p>
                    <p className="text-[#a0a0a0] text-sm">Formato: 12345-01/005</p>
                  </div>

                  <form onSubmit={handleScannerSubmit} className="space-y-4">
                    <div>
                      <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                        <Barcode className="w-5 h-5" />
                        Código do Núcleo
                      </label>
                      <input 
                        ref={scannerInputRef}
                        type="text" 
                        value={scannerInput} 
                        onChange={e => setScannerInput(e.target.value)} 
                        placeholder="55879-01/005"
                        className="w-full bg-[#1a1a1a] border-2 border-[#3a3a3a] rounded-xl py-4 px-4 text-white text-2xl font-mono placeholder-gray-600 focus:outline-none focus:border-[#00ff88] focus:ring-2 focus:ring-[#00ff88] transition-all text-center"
                        autoFocus
                      />
                    </div>

                    {scannerError && (
                      <div className="bg-[#ff4444]/10 border border-[#ff4444]/30 p-4 rounded-lg flex items-center gap-3 text-[#ff4444] animate-fade-in">
                        <AlertTriangle className="w-6 h-6 flex-shrink-0" />
                        <span className="font-medium">{scannerError}</span>
                      </div>
                    )}
                  </form>

                  <button 
                    onClick={logic.handleBackToOperator} 
                    className="w-full mt-6 bg-[#3a3a3a] text-[#a0a0a0] hover:text-white py-4 rounded-xl font-bold hover:bg-[#444] transition-colors"
                  >
                    VOLTAR
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2b: Select Project */}
            {logic.flowStep === 'select-project' && (
              <div className="max-w-4xl mx-auto w-full space-y-6 animate-fade-in">
                <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a]">
                  <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6 border border-[#3a3a3a] flex justify-between items-center">
                    <div className="text-[#a0a0a0]">
                      Sessão iniciada por <span className="text-white font-bold">{logic.selectedOperator?.name}</span> 
                      {!hideMachineSelection && (
                          <> na <span className="text-white font-bold">{logic.selectedMachine?.name}</span></>
                      )}
                    </div>
                  </div>

                  <h2 className="text-2xl font-bold mb-4 flex items-center gap-2 text-white">
                    <Package className="w-8 h-8 text-[#00ff88]" />
                    Selecionar Projeto
                  </h2>

                  {/* Barra de Busca e Filtros */}
                  <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="relative flex-1">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-5 w-5 text-[#a0a0a0]" />
                        </div>
                        <input 
                            type="text" 
                            value={searchTerm} 
                            onChange={e => setSearchTerm(e.target.value)} 
                            placeholder="Buscar por PI-Item (ex: 12345-01), Cliente ou Modelo..." 
                            className="w-full bg-[#1a1a1a] border-2 border-[#3a3a3a] rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] transition-all font-mono"
                        />
                    </div>
                    
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-[#1a1a1a] border-2 border-[#3a3a3a] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] transition-all appearance-none cursor-pointer min-w-[180px]"
                    >
                        {DATE_FILTERS.map(filter => (
                            <option key={filter.id} value={filter.id}>
                                {filter.label}
                            </option>
                        ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {projectsToDisplay.length > 0 ? (
                      projectsToDisplay.map((project: Project) => (
                        <button 
                          key={`${project.piNumber}-${project.item}`} 
                          onClick={() => {
                            // ✅ Se skipOPSelection estiver ativo, inicia sessão direto. Caso contrário, vai para seleção de OP.
                            if (skipOPSelection) {
                                logic.startProjectSession(project, stationId);
                            } else {
                                logic.handleProjectSelect(project);
                            }
                          }} 
                          className="w-full bg-[#1a1a1a] p-6 rounded-xl text-left hover:bg-[#222] transition-all border-2 border-[#3a3a3a] hover:border-[#00ff88] group relative overflow-hidden"
                        >
                          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                             <Package className="w-24 h-24" />
                          </div>
                          <div className="relative z-10 flex justify-between items-center">
                            <div>
                              <div className="flex items-baseline gap-3 mb-1 flex-wrap">
                                 <span className="text-3xl font-bold font-mono text-[#00ff88]">{project.piNumber}-{project.item}</span>
                                 <span className="text-xl text-white font-bold">{project.customerName}</span>
                                 
                                 {/* Date Status Tag */}
                                 {(() => {
                                     const status = getProjectDateStatus(project.deliveryDate);
                                     const config = {
                                        delayed: { color: 'bg-red-500', text: 'text-red-500', label: 'Atrasado' },
                                        today: { color: 'bg-green-500', text: 'text-green-500', label: 'Hoje' },
                                        future: { color: 'bg-blue-500', text: 'text-blue-500', label: 'Futuro' },
                                        undefined: { color: 'bg-white', text: 'text-white', label: 'A definir' }
                                     }[status];
                                     
                                     return (
                                        <div className={`flex items-center gap-2 ml-3 px-2 py-1 rounded border border-[#333] bg-[#1a1a1a]/80 self-center`}>
                                            <div className={`w-2 h-2 rounded-full ${config.color} shadow-[0_0_5px_currentColor]`} />
                                            <span className={`text-[10px] font-bold uppercase tracking-wider ${config.text}`}>
                                                {config.label}
                                            </span>
                                        </div>
                                     );
                                 })()}
                              </div>
                              <div className="text-[#a0a0a0] text-lg">{project.model}</div>
                              <div className="flex gap-4 mt-3 text-sm">
                                 <span className="bg-[#3a3a3a] px-2 py-1 rounded text-[#ccc]">{project.specifications?.voltage || 'N/A'}</span>
                                 <span className="bg-[#3a3a3a] px-2 py-1 rounded text-[#ccc]">{project.specifications?.capacitance || 'N/A'}</span>
                              </div>
                            </div>
                            <div className="text-right pl-8 border-l border-[#333]">
                               {project.producedCoils !== undefined && project.totalCoils ? (
                                 <>
                                   <div className="text-4xl font-bold text-white mb-1">{Math.round(project.producedCoils / project.totalCoils * 100)}%</div>
                                   <div className="text-sm text-[#a0a0a0]">Concluído</div>
                                   <div className="text-xs text-[#666] mt-1 font-mono">{project.producedCoils} / {project.totalCoils}</div>
                                 </>
                               ) : (
                                 <div className="text-xl font-bold text-white">Selecionar</div>
                               )}
                            </div>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="text-center py-8 text-[#a0a0a0] bg-[#1a1a1a] rounded-lg border-2 border-dashed border-[#3a3a3a]">
                        <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>Nenhum projeto disponível para este posto.</p>
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={logic.handleBackToOperator} 
                    className="w-full mt-6 bg-[#3a3a3a] text-[#a0a0a0] hover:text-white py-4 rounded-xl font-bold hover:bg-[#444] transition-colors"
                  >
                    VOLTAR
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2c: Select OP */}
            {logic.flowStep === 'select-op' && (
              <div className="max-w-4xl mx-auto w-full space-y-6 animate-fade-in">
                <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a]">
                  <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6 border border-[#3a3a3a] flex justify-between items-center">
                    <div className="text-[#a0a0a0]">
                      Sessão iniciada por <span className="text-white font-bold">{logic.selectedOperator?.name}</span> 
                      {!hideMachineSelection && (
                          <> na <span className="text-white font-bold">{logic.selectedMachine?.name}</span></>
                      )}
                    </div>
                  </div>

                  <h2 className="text-2xl font-bold mb-4 flex items-center gap-2 text-white">
                    <FileText className="w-8 h-8 text-[#00ff88]" />
                    Selecionar Ordem de Produção
                  </h2>
                  
                  <div className="mb-4 p-4 bg-[#1a1a1a] rounded-lg border border-[#333]">
                     <div className="text-sm text-[#a0a0a0]">Projeto Selecionado:</div>
                     <div className="text-xl font-bold text-white">{logic.selectedProject?.piNumber}-{logic.selectedProject?.item} ({logic.selectedProject?.model})</div>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {projectOPs.length > 0 ? (
                      projectOPs.map((op: any) => {
                        const coilsPerCap = logic.selectedProject?.specifications?.coilsPerCapacitor || 1;
                        
                        // ✅ CORREÇÃO: Para montagem-nucleo e estações posteriores, a unidade é capacitores, não bobinas
                        const isCapacitorStation = ['montagem-nucleo', 'solda-aluminio', 'solda-componentes', 
                                                     'montagem-caixa', 'teste-seco', 'solda-tampa', 
                                                     'autoclave', 'maquina-impregnacao', 'estufa', 
                                                     'laboratorio', 'pintura', 'embalagem'].includes(stationId);
                        
                        const totalUnits = isCapacitorStation 
                          ? (op.quantityPieces || 0)  // Capacitores (não multiplicar)
                          : (op.quantityPieces || 0) * coilsPerCap;  // Bobinas
                        
                        const produced = op.producedQuantity || 0;
                        const progress = totalUnits > 0 ? Math.min(100, Math.round((produced / totalUnits) * 100)) : 0;
                        const isCompleted = progress >= 100;
                        const unitLabel = isCapacitorStation ? 'Capacitores' : 'Bobinas';

                        return (
                        <button 
                          key={op.id} 
                          onClick={() => !isCompleted && logic.handleOPSelect(op, stationId)} 
                          disabled={isCompleted}
                          className={`w-full bg-[#1a1a1a] p-6 rounded-xl text-left transition-all border-2 group relative overflow-hidden ${
                            isCompleted 
                              ? 'border-[#3a3a3a] opacity-60 cursor-not-allowed' 
                              : 'border-[#3a3a3a] hover:border-[#00ff88] hover:bg-[#222]'
                          }`}
                        >
                          <div className="flex justify-between items-center mb-4">
                            <div>
                              <div className="flex items-baseline gap-3 mb-1">
                                 <span className={`text-2xl font-bold font-mono ${isCompleted ? 'text-[#888]' : 'text-[#00ff88]'}`}>
                                    {op.orderNumber}
                                 </span>
                              </div>
                              <div className="text-[#a0a0a0] text-sm">
                                Meta: <span className="text-white font-bold">{op.quantityPieces} Capacitores</span> ({(op.quantityPieces || 0) * coilsPerCap} Bobinas)
                              </div>
                              <div className="text-[#a0a0a0] text-sm flex items-center gap-2">
                                Status: <span className={`capitalize ${op.status === 'in-progress' ? 'text-[#ffd700]' : 'text-white'}`}>{op.status}</span>
                              </div>
                            </div>
                            <div className={`text-xl font-bold ${isCompleted ? 'text-[#00ff88]' : 'text-white'}`}>
                                {isCompleted ? 'Concluído' : 'Iniciar'}
                            </div>
                          </div>
                          
                          {/* Barra de Progresso */}
                          <div className="w-full bg-[#333] h-3 rounded-full overflow-hidden">
                             <div 
                                className={`h-full transition-all duration-500 ${isCompleted ? 'bg-[#00ff88]' : 'bg-[#ffd700]'}`} 
                                style={{ width: `${progress}%` }}
                             />
                          </div>
                          <div className="flex justify-between text-xs mt-1 text-[#a0a0a0]">
                             <span>{produced} / {totalUnits} {unitLabel}</span>
                             <span>{progress}%</span>
                          </div>
                        </button>
                      )})
                    ) : (
                      <div className="text-center py-8 text-[#a0a0a0] bg-[#1a1a1a] rounded-lg border-2 border-dashed border-[#3a3a3a]">
                        <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>Nenhuma OP disponível para este projeto.</p>
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={() => logic.setFlowStep('select-project')} 
                    className="w-full mt-6 bg-[#3a3a3a] text-[#a0a0a0] hover:text-white py-4 rounded-xl font-bold hover:bg-[#444] transition-colors"
                  >
                    VOLTAR PARA PROJETOS
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Operation */}
            {logic.flowStep === 'operation' && (logic.selectedProject || skipProjectSelection) && (
               <div className="flex flex-col h-full gap-4 md:gap-6 animate-fade-in flex-1 min-h-0">
                  
                   {/* Conteúdo Dinâmico (Filhos) */}
                   <div className="flex-1 relative flex flex-col min-h-0">
                      {logic.isPaused && (
                         <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-20 flex flex-col items-center justify-center animate-fade-in rounded-2xl">
                            <div className="text-[#ffd700] font-bold text-4xl mb-2 flex items-center gap-3">
                              <Pause className="w-12 h-12" />
                              OPERAÇÃO PAUSADA
                            </div>
                            <div className="text-white/70 text-lg">Clique em Retomar para continuar</div>
                            <button 
                              onClick={logic.handleResume}
                              className="mt-8 bg-[#ffd700] text-black px-12 py-4 rounded-xl font-bold text-2xl hover:bg-[#ffed4a] transition-transform hover:scale-105 shadow-[0_0_30px_rgba(255,215,0,0.4)]"
                            >
                              RETOMAR AGORA
                            </button>
                         </div>
                      )}
                      
                      {/* Injection point for station specific content */}
                      {children}
                   </div>

                  {/* Barra Inferior (Métricas e Controles Sessão) */}
                  {(metrics || !hideFooterActions) && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 min-h-[140px]">
                     {/* Métricas Injetadas (3 slots) */}
                     {metrics}

                     {/* Ações de Sessão (1 slot fixo) */}
                     {!hideFooterActions && (
                     <div className="bg-[#2a2a2a] p-3 rounded-xl border border-[#3a3a3a] grid grid-cols-1 gap-2 shadow-lg">
                        {logic.isPaused ? (
                          <button onClick={logic.handleResume} className="flex-1 bg-[#00ff88] text-[#1a1a1a] rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-[#00dd77] transition-colors text-sm animate-pulse">
                             <Play className="w-4 h-4" />
                             RETOMAR OPERAÇÃO
                          </button>
                        ) : (
                          <button onClick={() => setShowPauseDialog(true)} className="flex-1 bg-[#ffd700]/5 text-[#ffd700] border border-[#ffd700]/30 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-[#ffd700] hover:text-black transition-colors text-sm">
                             <Pause className="w-4 h-4" />
                             PAUSAR OPERAÇÃO
                          </button>
                        )}
                        <button onClick={logic.handleFinishSession} className="flex-1 bg-[#ff4444]/5 text-[#ff4444] border border-[#ff4444]/30 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-[#ff4444] hover:text-white transition-colors text-sm">
                           <X className="w-4 h-4" />
                           FINALIZAR SESSÃO
                        </button>
                     </div>
                     )}
                  </div>
                  )}
               </div>
            )}
          </div>
       </div>

       {/* Modals */}
       <DocumentViewer 
          documents={allDocs}
          specs={logic.selectedProject?.windingSpecs}
          project={logic.selectedProject || undefined}
          isOpen={isDocsOpen}
          onClose={() => setIsDocsOpen(false)}
       />
       {showPauseDialog && <PauseDialog onClose={() => setShowPauseDialog(false)} onConfirm={handlePauseConfirm} />}
       
       {showRecoveryModal && (
         <SessionRecoveryModal
           sessions={activeSessions}
           onRecover={async (session) => {
             console.log('🔄 Recuperando sessão:', session);
             console.log('📋 Projetos disponíveis:', backendProjects);
             console.log('🔧 Máquinas disponíveis:', machines);
             
             // Buscar projeto completo
             const project = backendProjects.find(
               (p: Project) => {
                 console.log('Comparando:', p.piNumber, session.projects?.pi_number, p.item, session.projects?.item);
                 return p.piNumber === session.projects?.pi_number && p.item === session.projects?.item;
               }
             );
             
             // Buscar máquina completa - incluir todas as máquinas, não apenas disponíveis
             const allMachines = machines; // Usar todas as máquinas, não filtradas
             const machine = allMachines.find((m: Machine) => {
               console.log('Comparando máquina:', m.id, session.machine_id);
               return m.id === session.machine_id;
             });
             
             console.log('🔍 Projeto encontrado:', project);
             console.log('🔍 Máquina encontrada:', machine);
             
             if (project) {
               // Se não encontrou a máquina, usar a primeira disponível ou null
               const machineToUse = machine || (hideMachineSelection ? null : allMachines[0]);
               
               if (!hideMachineSelection && !machineToUse) {
                 console.error('❌ Erro: Nenhuma máquina disponível');
                 alert('Erro ao recuperar sessão: Nenhuma máquina disponível');
                 setShowRecoveryModal(false);
                 setActiveSessions([]);
                 return;
               }
               // Restaurar estado da sessão
               logic.setSessionId(session.session_id);
               logic.setSelectedProject(project);
               logic.setSelectedMachine(machineToUse || null);
               logic.setCurrentStationId(session.station_id);

               // ✅ NOVO: Restaurar Ordem de Produção (se houver)
               if (session.production_order_id) {
                  api.productionOrders.getByProject(project.id!)
                    .then(ops => {
                        const op = ops.find((o: any) => o.id === session.production_order_id);
                        if (op) {
                            // Calcular quantidade inicial (Total do Banco - Produzido na Sessão)
                            // Isso evita contagem dupla quando somamos o contador da sessão
                            const initial = (op.producedQuantity || 0) - (session.totalProduced || 0);
                            
                            console.log('🔄 Restaurando OP:', {
                                op: op.orderNumber,
                                totalDB: op.producedQuantity,
                                session: session.totalProduced,
                                initialCalculated: initial
                            });

                            logic.setSelectedOP({
                                ...op,
                                producedQuantity: initial < 0 ? 0 : initial
                            });
                        }
                    })
                    .catch(err => console.error("❌ Erro ao restaurar OP:", err));
               }
               
               // NÃO calcular tempo acumulado - deixar zerado
               logic.setAccumulatedTime(0);
               
               // Usar o timestamp ORIGINAL da sessão como startTime
               logic.setStartTime(new Date(session.timestamp));
               logic.setSessionStartTime(new Date(session.timestamp)); // ✅ Restaurar início da sessão
               
               // ✅ NOVO: Disparar evento customizado com totalProduced
               // Isso permite que as estações recuperem o contador de produção
               window.dispatchEvent(new CustomEvent('session-recovered', {
                 detail: {
                   sessionId: session.session_id,
                   totalProduced: session.totalProduced || 0
                 }
               }));
               
               // Ir direto para operação
               logic.setFlowStep('operation');
               
               console.log('✅ Sessão recuperada com sucesso!');
               console.log('📊 Dados recuperados:', {
                 sessionId: session.session_id,
                 project: `${project.piNumber}-${project.item}`,
                 machine: machineToUse?.name || 'Sem máquina',
                 originalTimestamp: session.timestamp
               });
             } else {
               console.error('❌ Erro: Projeto ou máquina não encontrados');
               alert('Erro ao recuperar sessão: Projeto ou máquina não encontrados');
             }
             
             setShowRecoveryModal(false);
             setActiveSessions([]);
           }}
           onNewSession={async () => {
             // Finalizar sessões antigas e continuar fluxo normal
             for (const session of activeSessions) {
               try {
                 await api.production.finishSession({
                   sessionId: session.session_id,
                   stationId: session.station_id
                 });
                 console.log('✅ Sessão antiga finalizada:', session.session_id);
               } catch (error) {
                 console.error('❌ Erro ao finalizar sessão:', error);
               }
             }
             setShowRecoveryModal(false);
             setActiveSessions([]);
           }}
           onClose={() => {
             setShowRecoveryModal(false);
           }}
         />
       )}

       {showOperatorLockedModal && lockedOperator && (
         <OperatorLockedModal
           operatorName={lockedOperator.name}
           activeTabsCount={activeTabsCount}
           onClose={() => {
             setShowOperatorLockedModal(false);
             setLockedOperator(null);
             // Desmarcar operador selecionado
             logic.handleOperatorSelect(null as any);
           }}
         />
       )}
    </div>
  );
}
