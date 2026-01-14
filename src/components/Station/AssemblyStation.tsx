import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, ScanLine, CheckCircle, AlertTriangle, Trash2, Hash } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { StationLayout } from '../Layout/StationLayout';
import { TimerDisplay } from '../TimerDisplay';
import { RhythmMonitor } from '../RhythmMonitor';
import { ProjectMonitor } from '../ProjectMonitor';
import { MOCK_PROJECTS } from '../../data/stations';
import { Project } from '../../types';
import { api } from '../../services/api';

interface AssemblyStationProps {
  title: string;
  stationId: string;
  itemLabel: string;
  containerLabel: string;
  itemsPerContainer: (p: Project) => number;
  availableItemsCount?: (p: Project) => number;
  projectFilter?: (p: Project) => boolean;
  projects?: Project[];
  onAssemblyComplete?: () => void;
  logic?: ReturnType<typeof useStationLogic>; // ✅ Opcional: permitir injeção de lógica externa
  skipOPSelection?: boolean; // ✅ Nova prop
  totalIsContainerUnit?: boolean; // ✅ Indica se totalCoils já é a unidade do container (Núcleo)
}

export function AssemblyStation({ 
  title, 
  stationId, 
  itemLabel, 
  containerLabel, 
  itemsPerContainer, 
  availableItemsCount, 
  projectFilter, 
  projects, 
  onAssemblyComplete,
  logic: externalLogic,
  skipOPSelection,
  totalIsContainerUnit 
}: AssemblyStationProps) {
  const internalLogic = useStationLogic();
  const logic = externalLogic || internalLogic;
  
  const inputRef = useRef<HTMLInputElement>(null);
  
  const [processedCount, setProcessedCount] = useState(0);
  const [isAssembling, setIsAssembling] = useState(false);
  const [currentSerialNumber, setCurrentSerialNumber] = useState<string | null>(null);
  
  const [itemInput, setItemInput] = useState('');
  const [scannedItems, setScannedItems] = useState<string[]>([]);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [sessionProducedCount, setSessionProducedCount] = useState(0); // Para Ritmo
  const [totalProducedCount, setTotalProducedCount] = useState(0); // Para Progresso Total
  const [currentRate, setCurrentRate] = useState(0);

  // Filter projects
  const projectsToDisplay = projects || (projectFilter ? MOCK_PROJECTS.filter(projectFilter) : MOCK_PROJECTS.filter(p => p.status === 'in-progress'));

  // Buscar produção real da sessão atual do BD
  useEffect(() => {
    const fetchRealProduction = async () => {
      if (logic.selectedProject) {
        try {
          const history = await api.production.getHistory({
            stationId: stationId,
            projectId: `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`,
            limit: 1000
          });
          
          // Contar apenas registros de FINISH com quantidade positiva desta sessão
          const sessionProd = history.filter((log: any) => 
            log.action === 'FINISH' && 
            log.quantity > 0 &&
            (!logic.sessionId || log.session_id === logic.sessionId)
          ).reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
          
          setSessionProducedCount(sessionProd);

          // Contar total do projeto (Independente da sessão)
          const totalProd = history.filter((log: any) => 
            log.action === 'FINISH' && 
            log.quantity > 0
          ).reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);

          setTotalProducedCount(totalProd);
        } catch (error) {
          console.error('Erro ao buscar produção real:', error);
        }
      }
    };

    fetchRealProduction();
    const interval = setInterval(fetchRealProduction, 10000); // Atualizar a cada 10s
    return () => clearInterval(interval);
  }, [logic.sessionId, logic.selectedProject, stationId]);

  // Focus
  useEffect(() => {
    if (logic.flowStep === 'operation' && !logic.isPaused) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [logic.flowStep, logic.isPaused]);

  // Reset
  useEffect(() => {
    setProcessedCount(0);
    setSessionProducedCount(0);
    setTotalProducedCount(0);
    setCurrentRate(0);
    setIsAssembling(false);
    setScannedItems([]);
    setCurrentSerialNumber(null);
    logic.stopTimer();
  }, [logic.selectedProject]);

  // ✅ Calcular ritmo (Snapshot) - Modelo Bobinagem
  useEffect(() => {
    if (sessionProducedCount > 0 && logic.sessionStartTime) {
        const elapsed = (Date.now() - logic.sessionStartTime.getTime()) / 1000;
        // Evitar divisão por zero ou números muito pequenos
        if (elapsed > 1) {
            const rate = (sessionProducedCount / elapsed) * 3600;
            setCurrentRate(rate);
        }
    } else {
        setCurrentRate(0);
    }
  }, [sessionProducedCount, logic.sessionStartTime]);

  const itemsNeeded = logic.selectedProject ? itemsPerContainer(logic.selectedProject) : 0;

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logic.isPaused) return;

    if (itemInput.trim()) {
      const code = itemInput.trim();
      
      // ✅ Validação robusta via backend
      if (logic.selectedProject) {
        try {
          const projectId = `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`;
          const validation = await api.production.validateItem(code, projectId);
          
          if (!validation.isValid) {
            setVerificationError(validation.message);
            setTimeout(() => { setVerificationError(null); setItemInput(''); }, 2000);
            return;
          }
        } catch (error: any) {
          setVerificationError('Erro ao validar item');
          setTimeout(() => { setVerificationError(null); setItemInput(''); }, 2000);
          return;
        }
      }
      
      // Validação de duplicados
      if (scannedItems.includes(code)) {
         setVerificationError(`Item já escaneado!`);
         setTimeout(() => { setVerificationError(null); setItemInput(''); }, 2000);
         return;
      }
      
      // Validação de limite
      if (itemsNeeded > 0 && scannedItems.length >= itemsNeeded) {
         setVerificationError(`${containerLabel} completo! Inicie a montagem.`);
         setTimeout(() => { setVerificationError(null); setItemInput(''); }, 2000);
         return;
      }

      setScannedItems(prev => [...prev, code]);
      setItemInput('');
    }
  };

  const handleRemoveItem = (code: string) => {
    setScannedItems(prev => prev.filter(i => i !== code));
  };

  const handleStart = async () => {
    if (logic.isPaused) return;
    
    // Buscar próximo número de série do BD
    if (logic.selectedProject) {
      try {
        const projectId = `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`;
        const response = await api.production.getNextSerial(projectId);
        setCurrentSerialNumber(response.nextSerial);
      } catch (error) {
        console.error('Erro ao buscar próximo número de série:', error);
      }
    }
    
    setIsAssembling(true);
    logic.resetTimer();
  };

  const handleFinish = async () => {
    if (!logic.selectedProject || !logic.sessionId) {
      console.warn('Sessão ou projeto não definidos');
      setIsAssembling(false);
      logic.stopTimer();
      return;
    }

    try {
      await api.production.assemble({
        sessionId: logic.sessionId,
        stationId: stationId,
        projectId: `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`,
        productionOrderId: logic.selectedOP?.id,  // ✅ CORRIGIDO: Passar OP para o backend
        childItemCodes: scannedItems,
        quantity: 1
      });

      setIsAssembling(false);
      setProcessedCount(prev => prev + 1);
      setScannedItems([]);
      setCurrentSerialNumber(null);
      logic.stopTimer();
      
      // ✅ Chamar callback para atualizar fila imediatamente
      if (onAssemblyComplete) {
        console.log('🔄 Chamando callback para atualizar fila...');
        onAssemblyComplete();
      }
    } catch (error) {
      console.error('Erro ao registrar montagem:', error);
      alert('Erro ao registrar montagem. Verifique o console.');
    }
  };

  // Metrics
  // Meta Dinâmica: Baseada no tempo padrão do projeto
  const stationTime = logic.selectedProject?.stationTimes?.find(st => st.stationId === stationId);
  const timePerUnit = stationTime?.timePerUnit || 15; // Fallback 15 min se não definido
  const targetRate = timePerUnit > 0 ? 60 / timePerUnit : 0;
  
  const availableToAssemble = logic.selectedProject && availableItemsCount ? availableItemsCount(logic.selectedProject) : 0;
  
  // Calcular total de núcleos esperados
  // Se totalIsContainerUnit for true, totalCoils já representa o total de núcleos
  const totalNucleos = logic.selectedProject ? 
      (totalIsContainerUnit ? logic.selectedProject.totalCoils : Math.floor(logic.selectedProject.totalCoils / itemsNeeded)) 
      : 0;

  // Calcular percentual da barra de progresso para bobinas disponíveis
  const availablePercentage = totalNucleos > 0 ? Math.min((availableToAssemble / totalNucleos) * 100, 100) : 0;

  const Metrics = (
    <>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
      </div>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <ProjectMonitor 
            label={`Produção (${containerLabel})`}
            type="coils"
            completed={totalProducedCount} 
            total={totalNucleos} 
         />
      </div>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         {availableItemsCount && (
             <div className="flex flex-col h-full justify-between">
                <div className="text-[#a0a0a0] text-xs uppercase tracking-wide">Disponível para Montagem</div>
                <div className="flex items-center gap-2">
                    <div className="text-[#ffd700] font-bold text-3xl font-mono">{availableToAssemble}</div>
                    <span className="text-[#555] text-sm">{containerLabel}s</span>
                </div>
                <div className="h-2 bg-[#2a2a2a] rounded-full overflow-hidden">
                    <div className="h-full bg-[#ffd700]" style={{ width: `${availablePercentage}%` }}></div>
                </div>
             </div>
         )}
      </div>
    </>
  );

  return (
    <StationLayout 
      title={title} 
      stationId={stationId} 
      logic={logic}
      metrics={Metrics}
      projects={projectsToDisplay}
      skipOPSelection={skipOPSelection}
    >
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 h-full min-h-0">
            {/* Left: Action */}
            <div className={`bg-[#2a2a2a] rounded-2xl border ${logic.isPaused ? 'border-[#ffd700]' : isAssembling ? 'border-[#0066ff]' : 'border-[#3a3a3a]'} p-6 flex flex-col relative transition-all`}>
               
               {/* Header Status */}
               <div className="flex justify-between items-start mb-6">
                  <TimerDisplay startTime={logic.startTime} initialSeconds={logic.accumulatedTime} />
                  <div className="text-right">
                     <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">Status</div>
                     <div className={`text-xl font-bold px-4 py-2 rounded-lg border ${isAssembling ? 'bg-[#0066ff]/20 text-[#0066ff] border-[#0066ff]/50' : 'bg-[#3a3a3a] text-[#a0a0a0] border-[#444]'}`}>
                        {isAssembling ? 'MONTANDO' : 'AGUARDANDO'}
                     </div>
                  </div>
               </div>

               {/* Sequence Display */}
               {isAssembling && currentSerialNumber && (
                  <div className="mb-6 bg-[#0066ff]/10 border-2 border-[#0066ff]/30 rounded-xl p-4 text-center animate-fade-in">
                     <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">Montando Agora</div>
                     <div className="text-3xl font-bold text-[#0066ff] font-mono flex items-center justify-center gap-2">
                        <Hash className="w-8 h-8" />
                        {currentSerialNumber}
                     </div>
                  </div>
               )}

               {/* Main Button */}
               <div className="flex-1 flex items-center justify-center">
                  {!isAssembling ? (
                     <>
                        <button 
                           onClick={handleStart}
                           disabled={logic.isPaused || availableToAssemble <= 0}
                           className={`w-full py-8 rounded-2xl font-bold text-3xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl ${
                              logic.isPaused || availableToAssemble <= 0 ? 'bg-[#333] text-[#555] cursor-not-allowed' : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] hover:shadow-[0_0_40px_rgba(0,255,136,0.4)]'
                           }`}
                        >
                           <Play className="w-10 h-10" /> INICIAR MONTAGEM
                        </button>
                        {availableToAssemble <= 0 && !logic.isPaused && (
                           <div className="absolute bottom-24 left-0 right-0 text-center text-[#ff4444] text-sm">
                              ⚠️ Bobinas insuficientes na fila
                           </div>
                        )}
                     </>
                  ) : (
                     <button 
                        onClick={handleFinish}
                        className="w-full py-8 rounded-2xl font-bold text-3xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl bg-[#0066ff] text-white hover:bg-[#0055dd] animate-pulse"
                     >
                        <Square className="w-10 h-10" /> FINALIZAR MONTAGEM
                     </button>
                  )}
               </div>

               {/* Scanner */}
               <div className="mt-6">
                  <form onSubmit={handleScan} className="relative group">
                     <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <ScanLine className={`h-5 w-5 ${logic.isPaused ? 'text-[#444]' : 'text-[#00ff88] animate-pulse'}`} />
                     </div>
                     <input 
                        ref={inputRef}
                        type="text" 
                        value={itemInput} 
                        onChange={e => setItemInput(e.target.value)} 
                        placeholder={!isAssembling ? "Inicie para escanear" : logic.isPaused ? "Pausado" : `Escanear ${itemLabel}...`}
                        disabled={!isAssembling || logic.isPaused}
                        className={`w-full bg-[#1a1a1a] border-2 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-1 transition-all font-mono ${
                        !isAssembling || logic.isPaused
                           ? 'border-[#333] cursor-not-allowed text-[#555]' 
                           : 'border-[#333] group-hover:border-[#444] focus:border-[#00ff88] focus:ring-[#00ff88]'
                        }`}
                        autoFocus
                     />
                  </form>
                  {verificationError && (
                     <div className="mt-2 text-[#ff4444] flex items-center gap-2 text-sm bg-[#ff4444]/10 p-2 rounded">
                        <AlertTriangle className="w-4 h-4" /> {verificationError}
                     </div>
                  )}
               </div>
            </div>

            {/* Right: List */}
            <div className="bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 flex flex-col overflow-hidden">
               <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                     <Hash className="w-6 h-6 text-[#00ff88]" /> 
                     Itens Escaneados
                  </h3>
                  <div className={`px-3 py-1 rounded-full text-sm font-bold ${scannedItems.length >= itemsNeeded ? 'bg-[#00ff88] text-[#1a1a1a]' : 'bg-[#333] text-[#a0a0a0]'}`}>
                     {scannedItems.length} / {itemsNeeded}
                  </div>
               </div>

               <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                  {scannedItems.length > 0 ? (
                     scannedItems.map((item, idx) => (
                        <div key={idx} className="bg-[#1a1a1a] p-3 rounded-lg flex justify-between items-center group border border-[#333] hover:border-[#444]">
                           <span className="font-mono text-lg text-white">
                              <span className="text-[#555] text-xs mr-2">#{scannedItems.length - idx}</span>
                              {item}
                           </span>
                           {!isAssembling && (
                              <button onClick={() => handleRemoveItem(item)} className="text-[#ff4444] opacity-50 group-hover:opacity-100 hover:bg-[#ff4444]/10 p-1 rounded">
                                 <Trash2 className="w-5 h-5" />
                              </button>
                           )}
                        </div>
                     ))
                  ) : (
                     <div className="h-full flex flex-col items-center justify-center text-[#a0a0a0] opacity-30 border-2 border-dashed border-[#333] rounded-xl">
                        <ScanLine className="w-12 h-12 mb-2" />
                        <p>Nenhum item escaneado</p>
                        <p className="text-xs mt-1">(Scanner opcional)</p>
                     </div>
                  )}
               </div>
            </div>
        </div>
    </StationLayout>
  );
}
