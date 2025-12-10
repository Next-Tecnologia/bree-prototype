import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Users, Cpu, Package, Pause, Play, FileText, X, ScanLine, Barcode } from 'lucide-react';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { ProjectMonitor } from '../components/ProjectMonitor';
import { PauseDialog } from '../components/PauseDialog';
import { TimerDisplay } from '../components/TimerDisplay';
import { DocumentViewer } from '../components/DocumentViewer';
import { MOCK_PROJECTS, OPERATORS, MACHINES, STATIONS } from '../data/stations';
import { Project, Operator, Machine } from '../types';

type FlowStep = 'select-operator' | 'select-project' | 'operation';

export function BobinagemStationV2() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  
  const [flowStep, setFlowStep] = useState<FlowStep>('select-operator');
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [coilCount, setCoilCount] = useState(0);
  
  // Timer & Pause States
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [accumulatedTime, setAccumulatedTime] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [coilInput, setCoilInput] = useState('');
  const [isDocsOpen, setIsDocsOpen] = useState(false);

  // Focus no input quando entrar na operação
  useEffect(() => {
    if (flowStep === 'operation' && !isPaused) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [flowStep, isPaused]);

  // Obter documentos combinados (Projeto + Posto)
  const stationDocs = STATIONS.find(s => s.id === 'bobinagem')?.documents || [];
  const projectDocs = selectedProject?.documents || [];
  const allDocs = [...(selectedProject ? projectDocs : []), ...stationDocs];

  const handleOperatorMachineNext = () => {
    if (selectedOperator && selectedMachine) {
      setFlowStep('select-project');
    }
  };

  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setFlowStep('operation');
    setStartTime(new Date());
    setAccumulatedTime(0);
    setIsPaused(false);
    setCoilCount(0);
  };

  const handleIncrementCoil = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isPaused) return;
    
    if (coilInput.trim() || e) { // Permite clicar no botão registrar mesmo sem input simulado
      setCoilCount(prev => prev + 1);
      setCoilInput('');
      // In real app: save coil code to backend
      // Keep focus
      inputRef.current?.focus();
    }
  };

  const handleDecrementCoil = () => {
    if (isPaused) return;
    if (coilCount > 0) {
      const reason = prompt('Justifique a redução:');
      if (reason) {
        setCoilCount(prev => prev - 1);
      }
    }
  };

  const handlePause = (reason: string) => {
    console.log('Paused for:', reason);
    
    if (startTime) {
      const now = new Date();
      const elapsed = Math.floor((now.getTime() - startTime.getTime()) / 1000);
      setAccumulatedTime(prev => prev + elapsed);
      setStartTime(null);
    }
    
    setIsPaused(true);
    setShowPauseDialog(false);
  };

  const handleResume = () => {
    setStartTime(new Date());
    setIsPaused(false);
  };

  const handleChangeProject = () => {
    setFlowStep('select-project');
    setCoilCount(0);
    setStartTime(null);
    setAccumulatedTime(0);
    setIsPaused(false);
  };

  const handleFinishSession = () => {
    setFlowStep('select-operator');
    setSelectedOperator(null);
    setSelectedMachine(null);
    setSelectedProject(null);
    setCoilCount(0);
    setStartTime(null);
    setAccumulatedTime(0);
    setIsPaused(false);
  };

  const availableMachines = MACHINES.filter(m => m.status === 'available' || m.status === 'in-use');
  const projectsInProgress = MOCK_PROJECTS.filter(p => p.status === 'in-progress');

  // Calculate total seconds for rate
  const currentSessionSeconds = startTime ? (Date.now() - startTime.getTime()) / 1000 : 0;
  const totalSeconds = accumulatedTime + currentSessionSeconds;
  const currentRate = totalSeconds > 0 ? coilCount / (totalSeconds / 3600) : 0;
  
  const targetRate = 5;

  return (
    <div className="min-h-screen bg-[#1a1a1a] flex flex-col">
       {/* Top Bar Fixa */}
       <div className="bg-[#2a2a2a] border-b border-[#3a3a3a] p-4 shadow-md z-10 sticky top-0">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
             {/* Left - Nav & Title & Context */}
             <div className="flex items-center gap-4 flex-1">
               {flowStep !== 'operation' && (
                 <button 
                   onClick={() => navigate('/')} 
                   className="bg-[#3a3a3a] p-3 rounded-xl text-[#a0a0a0] hover:text-white hover:bg-[#4a4a4a] transition-colors border border-[#444]"
                 >
                   <ArrowLeft className="w-6 h-6" />
                 </button>
               )}
               
               <div className="flex-1">
                  {/* Contexto Expandido se em operação */}
                  {selectedProject && flowStep === 'operation' ? (
                     <div className="flex flex-col">
                        <div className="text-xs text-[#a0a0a0] uppercase tracking-wider mb-1">Bobinagem • Operando</div>
                        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                           <span className="text-3xl font-bold text-[#00ff88] font-mono leading-none shadow-[#00ff88]/20 drop-shadow-sm">
                              {selectedProject.piNumber}-{selectedProject.item}
                           </span>
                           <span className="text-xl md:text-2xl text-white font-bold leading-none">
                              {selectedProject.customerName}
                           </span>
                        </div>
                        {/* Novo Header de Capacitor */}
                        {selectedProject.windingSpecs?.capacitorFeatures && (
                          <div className="text-[#a0a0a0] text-sm mt-1 font-mono">
                            Capacitor {selectedProject.windingSpecs.capacitorFeatures.type} {selectedProject.windingSpecs.capacitorFeatures.power} {selectedProject.windingSpecs.capacitorFeatures.voltage}
                          </div>
                        )}
                     </div>
                  ) : (
                    <div>
                      <h1 className="text-2xl font-bold text-white leading-none">Bobinagem</h1>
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
            
            {/* STEP 1: Select Operator and Machine (Restored Original Grid Layout) */}
            {flowStep === 'select-operator' && (
              <div className="max-w-4xl mx-auto w-full space-y-6 animate-fade-in">
                <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a]">
                  <h2 className="text-2xl font-bold mb-6 text-white">
                    Selecionar Operador e Máquina
                  </h2>

                  <div className="space-y-6">
                    <div>
                      <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                        <Users className="w-5 h-5" />
                        Operador
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {OPERATORS.map(operator => (
                          <button 
                            key={operator.id} 
                            onClick={() => setSelectedOperator(operator)} 
                            className={`p-4 rounded-lg text-left transition-all h-24 flex flex-col justify-between ${
                              selectedOperator?.id === operator.id 
                                ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88] shadow-[0_0_20px_rgba(0,255,136,0.3)]' 
                                : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a] hover:bg-[#222]'
                            }`}
                          >
                            <div className="font-bold text-lg leading-tight">{operator.name}</div>
                            <div className={`text-xs ${selectedOperator?.id === operator.id ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                              {operator.badge}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                        <Cpu className="w-5 h-5" />
                        Máquina
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {availableMachines.map(machine => (
                          <button 
                            key={machine.id} 
                            onClick={() => setSelectedMachine(machine)} 
                            className={`p-4 rounded-lg text-left transition-all h-24 flex flex-col justify-between ${
                              selectedMachine?.id === machine.id 
                                ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88] shadow-[0_0_20px_rgba(0,255,136,0.3)]' 
                                : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a] hover:bg-[#222]'
                            }`}
                          >
                            <div className="font-bold text-lg leading-tight">{machine.name}</div>
                            <div className={`text-xs ${selectedMachine?.id === machine.id ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                              {machine.type}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <button 
                      onClick={handleOperatorMachineNext} 
                      disabled={!selectedOperator || !selectedMachine} 
                      className={`w-full py-6 rounded-xl font-bold text-xl transition-all mt-4 ${
                        selectedOperator && selectedMachine 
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

            {/* STEP 2: Select Project (Restored Grid/List Layout) */}
            {flowStep === 'select-project' && (
              <div className="max-w-4xl mx-auto w-full space-y-6 animate-fade-in">
                <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a]">
                  <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6 border border-[#3a3a3a] flex justify-between items-center">
                    <div className="text-[#a0a0a0]">
                      Sessão iniciada por <span className="text-white font-bold">{selectedOperator?.name}</span> na <span className="text-white font-bold">{selectedMachine?.name}</span>
                    </div>
                  </div>

                  <h2 className="text-2xl font-bold mb-4 flex items-center gap-2 text-white">
                    <Package className="w-8 h-8 text-[#00ff88]" />
                    Selecionar Projeto
                  </h2>

                  <div className="grid grid-cols-1 gap-4">
                    {projectsInProgress.map(project => (
                      <button 
                        key={`${project.piNumber}-${project.item}`} 
                        onClick={() => handleProjectSelect(project)} 
                        className="w-full bg-[#1a1a1a] p-6 rounded-xl text-left hover:bg-[#222] transition-all border-2 border-[#3a3a3a] hover:border-[#00ff88] group relative overflow-hidden"
                      >
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                           <Package className="w-24 h-24" />
                        </div>
                        <div className="relative z-10 flex justify-between items-center">
                          <div>
                            <div className="flex items-baseline gap-3 mb-1">
                               <span className="text-3xl font-bold font-mono text-[#00ff88]">{project.piNumber}-{project.item}</span>
                               <span className="text-xl text-white font-bold">{project.customerName}</span>
                            </div>
                            <div className="text-[#a0a0a0] text-lg">{project.model}</div>
                            <div className="flex gap-4 mt-3 text-sm">
                               <span className="bg-[#3a3a3a] px-2 py-1 rounded text-[#ccc]">{project.specifications.voltage}</span>
                               <span className="bg-[#3a3a3a] px-2 py-1 rounded text-[#ccc]">{project.specifications.capacitance}</span>
                            </div>
                          </div>
                          <div className="text-right pl-8 border-l border-[#333]">
                             <div className="text-4xl font-bold text-white mb-1">{Math.round(project.producedCoils / project.totalCoils * 100)}%</div>
                             <div className="text-sm text-[#a0a0a0]">Concluído</div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  <button 
                    onClick={() => setFlowStep('select-operator')} 
                    className="w-full mt-6 bg-[#3a3a3a] text-[#a0a0a0] hover:text-white py-4 rounded-xl font-bold hover:bg-[#444] transition-colors"
                  >
                    VOLTAR
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Operation - FIXED LAYOUT (No Absolute) */}
            {flowStep === 'operation' && selectedProject && (startTime || isPaused) && (
               <div className="flex flex-col h-full gap-4 md:gap-6 animate-fade-in flex-1 min-h-0">
                  
                  {/* Card Principal de Apontamento */}
                  <div className={`flex-1 bg-[#2a2a2a] rounded-2xl border ${isPaused ? 'border-[#ffd700] shadow-[0_0_30px_rgba(255,215,0,0.15)]' : 'border-[#3a3a3a] shadow-2xl'} p-4 md:p-6 flex flex-col overflow-hidden relative transition-all`}>
                     
                     {/* Overlay de Pausa */}
                     {isPaused && (
                       <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-20 flex flex-col items-center justify-center animate-fade-in">
                          <div className="text-[#ffd700] font-bold text-4xl mb-2 flex items-center gap-3">
                            <Pause className="w-12 h-12" />
                            OPERAÇÃO PAUSADA
                          </div>
                          <div className="text-white/70 text-lg">Clique em Retomar para continuar</div>
                          <button 
                            onClick={handleResume}
                            className="mt-8 bg-[#ffd700] text-black px-12 py-4 rounded-xl font-bold text-2xl hover:bg-[#ffed4a] transition-transform hover:scale-105 shadow-[0_0_30px_rgba(255,215,0,0.4)]"
                          >
                            RETOMAR AGORA
                          </button>
                       </div>
                     )}

                     {/* Header do Card (Timer e Máquina) */}
                     <div className="flex justify-between items-start w-full mb-4">
                        <TimerDisplay startTime={startTime} initialSeconds={accumulatedTime} />
                        <div className="text-right hidden sm:block">
                           <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">
                             {isPaused ? <span className="text-[#ffd700]">Pausado</span> : 'Sessão Ativa'}
                           </div>
                           <div className="flex flex-col items-end gap-1">
                              <div className="font-bold text-white bg-[#00ff88]/10 px-3 py-1 rounded text-sm border border-[#00ff88]/20 text-[#00ff88]">
                                {selectedMachine?.name}
                              </div>
                              <div className="text-xs text-[#a0a0a0] font-medium bg-[#3a3a3a] px-2 py-0.5 rounded border border-[#444]">
                                Op. {selectedOperator?.name}
                              </div>
                           </div>
                        </div>
                     </div>

                     {/* Área Central (Contador e Botões) */}
                     <div className="flex-1 flex flex-col items-center justify-center gap-8 w-full max-w-4xl mx-auto">
                        
                        {/* Contador */}
                        <div className="flex flex-col items-center">
                           <span className="text-[#555] text-sm md:text-base tracking-[0.2em] uppercase font-bold mb-2">Bobinas nesta sessão</span>
                           <div className={`text-[6rem] sm:text-[8rem] md:text-[10rem] lg:text-[12rem] leading-none font-bold font-mono tabular-nums drop-shadow-2xl select-none transition-all ${isPaused ? 'text-[#444]' : 'text-[#00ff88]'}`}>
                              {coilCount}
                           </div>
                        </div>

                        {/* Botões de Ação */}
                        <div className="flex items-center justify-center gap-6 md:gap-12 w-full">
                           {/* Botão Menos */}
                           <button 
                             onClick={handleDecrementCoil} 
                             disabled={coilCount === 0 || isPaused}
                             className={`w-20 h-20 md:w-24 md:h-24 rounded-2xl flex items-center justify-center transition-all active:scale-95 border-2 shadow-lg ${
                               coilCount > 0 && !isPaused
                                 ? 'bg-[#2a2a2a] hover:bg-[#ff4444] text-white border-[#444] hover:border-[#ff4444]' 
                                 : 'bg-[#222] text-[#444] border-[#333] cursor-not-allowed'
                             }`}
                           >
                              <Minus className="w-8 h-8 md:w-10 md:h-10" />
                           </button>
                           
                           {/* Botão Registrar (Foca no Input / Simula Scan) */}
                           <button 
                             onClick={(e) => {
                               // Ao clicar, foca no input e já submete um registro (simulando botão de ação direta)
                               handleIncrementCoil(e);
                             }} 
                             disabled={isPaused}
                             className={`flex-1 max-w-md h-24 md:h-32 rounded-3xl font-bold text-2xl md:text-4xl flex items-center justify-center gap-4 transition-all active:scale-98 group border-4 ${
                               isPaused 
                                 ? 'bg-[#222] text-[#444] border-[#333] cursor-not-allowed' 
                                 : 'bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] shadow-[0_0_30px_rgba(0,255,136,0.3)] hover:shadow-[0_0_40px_rgba(0,255,136,0.5)] border-[#00ff88] hover:border-[#ccffdd]'
                             }`}
                           >
                              <Barcode className="w-10 h-10 md:w-12 md:h-12 opacity-80 group-hover:scale-110 transition-transform" />
                              <div className="flex flex-col items-start leading-none">
                                 <span>REGISTRAR</span>
                                 <span className="text-sm font-normal opacity-70 mt-1">Escanear NS</span>
                              </div>
                           </button>
                        </div>
                     </div>

                     {/* Footer do Card (Input Scan Invisível/Discreto mas funcional) */}
                     <div className="mt-8 w-full max-w-md mx-auto">
                        <form onSubmit={handleIncrementCoil} className="relative group">
                           <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <ScanLine className={`h-5 w-5 ${isPaused ? 'text-[#444]' : 'text-[#00ff88] animate-pulse'}`} />
                           </div>
                           <input 
                              ref={inputRef}
                              type="text" 
                              value={coilInput} 
                              onChange={e => setCoilInput(e.target.value)} 
                              placeholder={isPaused ? "Operação Pausada" : "Aguardando leitura do scanner..."}
                              disabled={isPaused}
                              className={`w-full bg-[#1a1a1a] border-2 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-1 transition-all font-mono ${
                                isPaused 
                                  ? 'border-[#333] cursor-not-allowed text-[#555]' 
                                  : 'border-[#333] group-hover:border-[#444] focus:border-[#00ff88] focus:ring-[#00ff88]'
                              }`}
                              autoFocus
                           />
                           <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs text-[#555]">
                              {isPaused ? '[Pausado]' : '[Scanner Ativo]'}
                           </div>
                        </form>
                     </div>
                  </div>

                  {/* Barra Inferior (Métricas e Controles Sessão) */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 min-h-[140px]">
                     {/* Métricas */}
                     <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
                        <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
                     </div>
                     
                     {/* Monitor Bobinas */}
                     <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
                        <ProjectMonitor 
                           label="Bobinas Produzidas"
                           type="coils"
                           completed={selectedProject.producedCoils + coilCount} 
                           total={selectedProject.totalCoils} 
                        />
                     </div>

                     {/* Monitor Capacitores */}
                     <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
                        <ProjectMonitor 
                           label="Capacitores Prontos"
                           type="capacitors"
                           completed={Math.floor((selectedProject.producedCoils + coilCount) / (selectedProject.specifications.coilsPerCapacitor || 1))} 
                           total={Math.floor(selectedProject.totalCoils / (selectedProject.specifications.coilsPerCapacitor || 1))} 
                        />
                     </div>

                     {/* Ações de Sessão */}
                     <div className="bg-[#2a2a2a] p-3 rounded-xl border border-[#3a3a3a] grid grid-cols-1 gap-2 shadow-lg">
                        {isPaused ? (
                          <button onClick={handleResume} className="flex-1 bg-[#00ff88] text-[#1a1a1a] rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-[#00dd77] transition-colors text-sm animate-pulse">
                             <Play className="w-4 h-4" />
                             RETOMAR OPERAÇÃO
                          </button>
                        ) : (
                          <button onClick={() => setShowPauseDialog(true)} className="flex-1 bg-[#ffd700]/5 text-[#ffd700] border border-[#ffd700]/30 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-[#ffd700] hover:text-black transition-colors text-sm">
                             <Pause className="w-4 h-4" />
                             PAUSAR OPERAÇÃO
                          </button>
                        )}
                        <button onClick={handleFinishSession} className="flex-1 bg-[#ff4444]/5 text-[#ff4444] border border-[#ff4444]/30 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-[#ff4444] hover:text-white transition-colors text-sm">
                           <X className="w-4 h-4" />
                           FINALIZAR SESSÃO
                        </button>
                     </div>
                  </div>
               </div>
            )}
          </div>
       </div>

       {/* Modals */}
       <DocumentViewer 
          documents={allDocs}
          specs={selectedProject?.windingSpecs}
          isOpen={isDocsOpen}
          onClose={() => setIsDocsOpen(false)}
       />
       {showPauseDialog && <PauseDialog onClose={() => setShowPauseDialog(false)} onConfirm={handlePause} />}
    </div>
  );
}
