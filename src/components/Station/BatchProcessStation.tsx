import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, ScanLine, CheckCircle, AlertTriangle, X, AlertCircle, ExternalLink, Cpu, Users, FileText } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { StationLayout } from '../Layout/StationLayout';
import { TimerDisplay } from '../TimerDisplay';
import { DocumentViewer } from '../DocumentViewer';
import { MOCK_PROJECTS, OPERATORS } from '../../data/stations';
import { Project, Machine, Operator } from '../../types';

interface BatchProcessStationProps {
  title: string;
  stationId: string;
  
  // Machine configuration
  requireMachine?: boolean;
  machines?: Machine[];
  operationTypes?: string[];
  
  // Operator configuration
  multipleOperators?: boolean;
  
  // Timer configuration
  countdownDuration?: number; // in seconds
  showCountdown?: boolean;
  
  // Features
  externalSaasUrl?: string;
  allowProblemReport?: boolean;
  
  // Documentation
  workInstructions?: string;
  procedures?: string;
}

type FlowStep = 'select-machine' | 'select-operators' | 'configure-batch' | 'operation';

export function BatchProcessStation({
  title,
  stationId,
  requireMachine,
  machines = [],
  operationTypes = [],
  multipleOperators = false,
  countdownDuration,
  showCountdown = false,
  externalSaasUrl,
  allowProblemReport = false,
}: BatchProcessStationProps) {
  const logic = useStationLogic();
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Flow state
  const [flowStep, setFlowStep] = useState<FlowStep>(
    requireMachine ? 'select-machine' : 
    multipleOperators || !requireMachine ? 'select-operators' : 
    'configure-batch'
  );
  
  // Machine state
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [selectedOperationType, setSelectedOperationType] = useState<string>(operationTypes[0] || '');
  
  // Operators state
  const [selectedOperators, setSelectedOperators] = useState<Operator[]>([]);
  
  // Batch state
  const [capacitorInput, setCapacitorInput] = useState('');
  const [selectedProjects, setSelectedProjects] = useState<Project[]>([]);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  
  // Operation state
  const [isProcessing, setIsProcessing] = useState(false);
  const [showCompleteAlert, setShowCompleteAlert] = useState(false);
  
  // Problem report
  const [showProblemDialog, setShowProblemDialog] = useState(false);
  const [problemDescription, setProblemDescription] = useState('');
  
  // Documentation
  const [showDocs, setShowDocs] = useState(false);
  
  const projectsAvailable = MOCK_PROJECTS.filter(p => p.status === 'in-progress');
  
  // Focus management
  useEffect(() => {
    if (flowStep === 'configure-batch') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [flowStep]);
  
  // Reset on project change
  useEffect(() => {
    setSelectedProjects([]);
    setIsProcessing(false);
    logic.stopTimer();
  }, [logic.selectedProject]);
  
  const handleMachineNext = () => {
    if (selectedMachine) {
      setFlowStep(multipleOperators ? 'select-operators' : 'configure-batch');
    }
  };
  
  const handleOperatorToggle = (operator: Operator) => {
    if (multipleOperators) {
      setSelectedOperators(prev =>
        prev.find(o => o.id === operator.id)
          ? prev.filter(o => o.id !== operator.id)
          : [...prev, operator]
      );
    } else {
      setSelectedOperators([operator]);
    }
  };
  
  const handleOperatorsNext = () => {
    if (selectedOperators.length > 0) {
      setFlowStep('configure-batch');
    }
  };
  
  const handleCapacitorScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (capacitorInput.trim()) {
      const capacitorCode = capacitorInput.trim();
      const parts = capacitorCode.split('-');
      
      if (parts.length >= 2) {
        const project = projectsAvailable.find(
          p => p.piNumber === parts[0] && p.item === parts[1]
        );
        
        if (project && !selectedProjects.find(
          p => p.piNumber === project.piNumber && p.item === project.item
        )) {
          setSelectedProjects([...selectedProjects, project]);
          setVerificationStatus('valid');
          setCapacitorInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        } else {
          setVerificationStatus('invalid');
          setTimeout(() => {
            setVerificationStatus('idle');
            setCapacitorInput('');
          }, 3000);
        }
      } else {
        setVerificationStatus('invalid');
        setTimeout(() => {
          setVerificationStatus('idle');
          setCapacitorInput('');
        }, 3000);
      }
    }
  };
  
  const handleRemoveProject = (project: Project) => {
    setSelectedProjects(
      selectedProjects.filter(
        p => !(p.piNumber === project.piNumber && p.item === project.item)
      )
    );
  };
  
  const handleStartProcess = () => {
    if (selectedProjects.length > 0 && selectedOperators.length > 0) {
      setFlowStep('operation');
      setIsProcessing(true);
      logic.resetTimer();
    }
  };
  
  const handleComplete = () => {
    setShowCompleteAlert(true);
  };
  
  const handleFinishProcess = () => {
    setFlowStep(requireMachine ? 'select-machine' : 'select-operators');
    setSelectedMachine(null);
    setSelectedOperators([]);
    setSelectedProjects([]);
    setIsProcessing(false);
    setShowCompleteAlert(false);
    logic.stopTimer();
  };
  
  const handleReportProblem = () => {
    if (problemDescription.trim()) {
      // In real app: log problem to backend
      alert(`Problema reportado: ${problemDescription}`);
      setShowProblemDialog(false);
      setProblemDescription('');
    }
  };
  
  const handleOpenSaaS = () => {
    if (externalSaasUrl) {
      window.open(externalSaasUrl, '_blank');
    }
  };
  
  const Metrics = (
    <>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
        <div className="flex flex-col h-full justify-between">
          <div className="text-[#a0a0a0] text-xs uppercase tracking-wide">Capacitores no Lote</div>
          <div className="flex items-center gap-2">
            <div className="text-[#00ff88] font-bold text-3xl font-mono">{selectedProjects.length}</div>
          </div>
        </div>
      </div>
      
      {selectedMachine && (
        <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
          <div className="flex flex-col h-full justify-between">
            <div className="text-[#a0a0a0] text-xs uppercase tracking-wide">Máquina</div>
            <div className="text-white font-bold text-lg">{selectedMachine.name}</div>
          </div>
        </div>
      )}
      
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
        <div className="flex flex-col h-full justify-between">
          <div className="text-[#a0a0a0] text-xs uppercase tracking-wide">Status</div>
          <div className={`font-bold text-lg ${isProcessing ? 'text-[#00ff88]' : 'text-[#ffd700]'}`}>
            {isProcessing ? 'EM PROCESSO' : 'AGUARDANDO'}
          </div>
        </div>
      </div>
    </>
  );
  
  return (
    <>
      <StationLayout
        title={title}
        stationId={stationId}
        logic={logic}
        metrics={flowStep === 'operation' ? Metrics : undefined}
        projects={projectsAvailable}
        hideMachineSelection={true}
      >
      {/* STEP: Select Machine */}
      {flowStep === 'select-machine' && (
        <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
          <h2 className="text-2xl font-bold mb-6">1. Selecionar Máquina</h2>
          
          <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
            <Cpu className="w-5 h-5" />
            Máquina
          </label>
          
          <div className="grid grid-cols-3 gap-3 mb-6">
            {machines.map(machine => (
              <button
                key={machine.id}
                onClick={() => setSelectedMachine(machine)}
                className={`p-6 rounded-lg text-center transition-all ${
                  selectedMachine?.id === machine.id
                    ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]'
                    : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'
                }`}
              >
                <div className="font-bold text-xl">{machine.name}</div>
              </button>
            ))}
          </div>
          
          <button
            onClick={handleMachineNext}
            disabled={!selectedMachine}
            className={`w-full py-6 rounded-lg font-bold text-xl transition-colors ${
              selectedMachine
                ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'
                : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'
            }`}
          >
            PRÓXIMO
          </button>
        </div>
      )}
      
      {/* STEP: Select Operators */}
      {flowStep === 'select-operators' && (
        <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
          <h2 className="text-2xl font-bold mb-6">
            {requireMachine ? '2' : '1'}. Selecionar Operador{multipleOperators ? 'es' : ''}
          </h2>
          
          {selectedMachine && (
            <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
              <div className="text-[#a0a0a0] text-sm">
                Máquina: <span className="text-white font-bold">{selectedMachine.name}</span>
              </div>
            </div>
          )}
          
          <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
            <Users className="w-5 h-5" />
            Operador{multipleOperators ? 'es (selecione múltiplos)' : ''}
          </label>
          
          <div className="grid grid-cols-2 gap-3 mb-4">
            {OPERATORS.map(operator => {
              const isSelected = selectedOperators.find(o => o.id === operator.id);
              return (
                <button
                  key={operator.id}
                  onClick={() => handleOperatorToggle(operator)}
                  className={`p-4 rounded-lg text-left transition-all ${
                    isSelected
                      ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]'
                      : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'
                  }`}
                >
                  <div className="font-bold">{operator.name}</div>
                  <div className={`text-xs mt-1 ${isSelected ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                    {operator.badge}
                  </div>
                </button>
              );
            })}
          </div>
          
          {selectedOperators.length > 0 && (
            <div className="mb-6 text-sm text-[#00ff88]">
              {selectedOperators.length} operador(es) selecionado(s)
            </div>
          )}
          
          <button
            onClick={handleOperatorsNext}
            disabled={selectedOperators.length === 0}
            className={`w-full py-6 rounded-lg font-bold text-xl transition-colors ${
              selectedOperators.length > 0
                ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'
                : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'
            }`}
          >
            PRÓXIMO
          </button>
        </div>
      )}
      
      {/* STEP: Configure Batch */}
      {flowStep === 'configure-batch' && (
        <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 flex flex-col">
          <h2 className="text-2xl font-bold mb-4">
            {requireMachine ? '3' : '2'}. Configurar Lote
          </h2>
          
          {/* Context Info */}
          <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
            {selectedMachine && (
              <div className="text-[#a0a0a0] text-sm mb-2">
                Máquina: <span className="text-white font-bold">{selectedMachine.name}</span>
              </div>
            )}
            <div className="text-[#a0a0a0] text-sm">
              Operador{multipleOperators && 'es'}: <span className="text-white font-bold">
                {selectedOperators.map(o => o.name).join(', ')}
              </span>
            </div>
          </div>
          
          {/* Operation Type */}
          {operationTypes.length > 0 && (
            <div className="mb-6">
              <label className="text-[#a0a0a0] text-sm mb-3 block">Tipo de Operação</label>
              <div className="grid grid-cols-2 gap-3">
                {operationTypes.map(type => (
                  <button
                    key={type}
                    onClick={() => setSelectedOperationType(type)}
                    className={`p-4 rounded-lg font-bold transition-all ${
                      selectedOperationType === type
                        ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]'
                        : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'
                    }`}
                  >
                    {type.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {/* Capacitor Scanner */}
          <form onSubmit={handleCapacitorScan} className="mb-6">
            <label className="text-[#a0a0a0] text-sm mb-2 block">
              Escaneie ou Digite Códigos dos Capacitores
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={capacitorInput}
                onChange={e => setCapacitorInput(e.target.value)}
                placeholder="PI-Item/Seq (ex: 55879-01/001)"
                className="flex-1 bg-[#1a1a1a] text-white px-4 py-4 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-lg"
              />
              <button
                type="submit"
                className="bg-[#00ff88] text-[#1a1a1a] px-8 py-4 rounded-lg font-bold hover:bg-[#00dd77] transition-colors"
              >
                ADICIONAR
              </button>
            </div>
          </form>
          
          {/* Verification Status */}
          {verificationStatus === 'valid' && (
            <div className="mb-6 bg-[#00ff88] bg-opacity-10 border border-[#00ff88] p-3 rounded-lg flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-[#00ff88]" />
              <span className="text-[#00ff88] font-bold">Capacitor adicionado!</span>
            </div>
          )}
          {verificationStatus === 'invalid' && (
            <div className="mb-6 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
              <span className="text-[#ff4444] font-bold">Capacitor inválido ou já adicionado!</span>
            </div>
          )}
          
          {/* Selected Projects */}
          {selectedProjects.length > 0 && (
            <div className="mb-6 flex-1 overflow-hidden flex flex-col">
              <div className="text-[#a0a0a0] text-sm mb-3">
                Capacitores Selecionados ({selectedProjects.length}):
              </div>
              <div className="space-y-2 overflow-y-auto flex-1">
                {selectedProjects.map(project => (
                  <div
                    key={`${project.piNumber}-${project.item}`}
                    className="bg-[#1a1a1a] p-3 rounded-lg flex items-center justify-between"
                  >
                    <div>
                      <div className="text-white font-bold font-mono">
                        {project.piNumber}-{project.item}
                      </div>
                      <div className="text-[#a0a0a0] text-sm">{project.customerName}</div>
                    </div>
                    <button
                      onClick={() => handleRemoveProject(project)}
                      className="text-[#ff4444] hover:text-[#ff6666] transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <button
            onClick={handleStartProcess}
            disabled={selectedProjects.length === 0}
            className={`w-full py-6 rounded-lg font-bold text-xl transition-colors ${
              selectedProjects.length > 0
                ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'
                : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'
            }`}
          >
            INICIAR PROCESSO
          </button>
        </div>
      )}
      
      {/* STEP: Operation */}
      {flowStep === 'operation' && (
        <div className={`flex-1 bg-[#2a2a2a] rounded-2xl border ${
          logic.isPaused ? 'border-[#ffd700]' : 
          isProcessing ? 'border-[#0066ff] shadow-[0_0_30px_rgba(0,102,255,0.2)]' : 
          'border-[#3a3a3a]'
        } p-6 flex flex-col overflow-hidden relative transition-all h-full`}>
          
          {/* Header: Timer & Status */}
          <div className="flex justify-between items-start mb-6">
            <TimerDisplay
              startTime={logic.startTime}
              initialSeconds={logic.accumulatedTime}
              isCountdown={showCountdown}
              countdownSeconds={countdownDuration}
              onComplete={handleComplete}
            />
            <div className="text-right">
              <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">Status Operacional</div>
              <div className={`text-xl font-bold px-4 py-2 rounded-lg border ${
                isProcessing ? 'bg-[#0066ff]/20 text-[#0066ff] border-[#0066ff]/50' : 
                'bg-[#3a3a3a] text-[#a0a0a0] border-[#444]'
              }`}>
                {isProcessing ? 'EM PROCESSO' : 'AGUARDANDO'}
              </div>
            </div>
          </div>
          
          {/* Content: Centralizado */}
          <div className="flex-1 flex flex-col items-center justify-center gap-8">
            
            {/* Countdown Alert */}
            {showCompleteAlert && showCountdown && (
              <div className="bg-[#00ff88] bg-opacity-10 border-2 border-[#00ff88] p-6 rounded-2xl animate-pulse w-full max-w-lg">
                <div className="flex items-center gap-3">
                  <AlertCircle className="w-8 h-8 text-[#00ff88]" />
                  <div>
                    <div className="text-[#00ff88] font-bold text-xl">Processo Finalizado!</div>
                    <div className="text-[#a0a0a0] text-sm">
                      Clique em FINALIZAR para encerrar
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {/* Main Info Display */}
            <div className="text-center animate-fade-in">
              {selectedOperationType && (
                <div className="mb-6">
                  <div className="text-[#a0a0a0] text-sm mb-2">TIPO DE OPERAÇÃO</div>
                  <div className="text-[#00ff88] font-bold text-4xl tracking-wide">{selectedOperationType.toUpperCase()}</div>
                </div>
              )}
              
              <div className="mb-4">
                <div className="text-[#a0a0a0] text-sm mb-2">CAPACITORES NO LOTE</div>
                <div className="text-white font-bold text-6xl font-mono">{selectedProjects.length}</div>
              </div>
              
              {selectedMachine && (
                <div className="mb-4">
                  <div className="text-[#a0a0a0] text-sm mb-2">MÁQUINA</div>
                  <div className="text-white font-bold text-2xl">{selectedMachine.name}</div>
                </div>
              )}
              
              <div className="mt-6 pt-6 border-t border-[#3a3a3a]">
                <div className="text-[#a0a0a0] text-xs uppercase mb-2">
                  Operador{multipleOperators && 'es'}
                </div>
                <div className="text-white text-lg">{selectedOperators.map(o => o.name).join(', ')}</div>
              </div>
            </div>
            
            {/* External SaaS */}
            {externalSaasUrl && (
              <div className="bg-[#0066ff] bg-opacity-10 border-2 border-[#0066ff] p-6 rounded-2xl w-full max-w-lg">
                <div className="text-[#0066ff] font-bold text-lg mb-3 text-center">
                  Continue o Controle pelo SaaS
                </div>
                <p className="text-[#a0a0a0] text-sm mb-4 text-center">
                  O monitoramento detalhado deve ser feito através do sistema SaaS especializado.
                </p>
                <button
                  onClick={handleOpenSaaS}
                  className="w-full bg-[#0066ff] text-white px-6 py-4 rounded-xl font-bold hover:bg-[#0055dd] transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-6 h-6" />
                  ABRIR SISTEMA DE CONTROLE
                </button>
              </div>
            )}
          </div>
          
          {/* Footer: Action Buttons */}
          <div className="mt-8 space-y-3">
            {allowProblemReport && (
              <button
                onClick={() => setShowProblemDialog(true)}
                disabled={logic.isPaused}
                className={`w-full py-6 rounded-2xl font-bold text-2xl transition-all active:scale-95 flex items-center justify-center gap-3 ${
                  logic.isPaused 
                    ? 'bg-[#333] text-[#555] cursor-not-allowed' 
                    : 'bg-[#ff4444] text-white hover:bg-[#dd3333] hover:shadow-[0_0_40px_rgba(255,68,68,0.4)]'
                }`}
              >
                <AlertCircle className="w-6 h-6" />
                REPORTAR PROBLEMA
              </button>
            )}
            
            <button
              onClick={handleFinishProcess}
              disabled={logic.isPaused}
              className={`w-full py-8 rounded-2xl font-bold text-3xl transition-all active:scale-95 flex items-center justify-center gap-4 shadow-xl ${
                logic.isPaused 
                  ? 'bg-[#333] text-[#555] cursor-not-allowed' 
                  : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] hover:shadow-[0_0_40px_rgba(0,255,136,0.4)]'
              }`}
            >
              <Square className="w-10 h-10" />
              FINALIZAR PROCESSO
            </button>
          </div>
        </div>
      )}
      
      {/* Problem Dialog */}
      {showProblemDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-[#2a2a2a] rounded-2xl max-w-md w-full p-6 border-2 border-[#ff4444]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-[#ff4444]">Reportar Problema</h2>
              <button
                onClick={() => setShowProblemDialog(false)}
                className="text-[#a0a0a0] hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="mb-6">
              <label className="text-[#a0a0a0] text-sm mb-2 block">
                Descreva o problema:
              </label>
              <textarea
                value={problemDescription}
                onChange={e => setProblemDescription(e.target.value)}
                placeholder="Descreva detalhadamente o problema..."
                className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-xl border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none min-h-[120px]"
                autoFocus
              />
            </div>
            
            <button
              onClick={handleReportProblem}
              disabled={!problemDescription.trim()}
              className={`w-full py-4 rounded-xl font-bold text-xl transition-all ${
                problemDescription.trim()
                  ? 'bg-[#ff4444] text-white hover:bg-[#dd3333] active:scale-95'
                  : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'
              }`}
            >
              ENVIAR RELATÓRIO
            </button>
          </div>
        </div>
      )}
      </StationLayout>
      
      {/* Floating Documentation Button */}
      <button
        onClick={() => setShowDocs(true)}
        className="fixed bottom-6 right-6 bg-[#0066ff] text-white p-4 rounded-full shadow-xl hover:bg-[#0055dd] transition-all active:scale-95 hover:shadow-[0_0_40px_rgba(0,102,255,0.5)] z-40"
        title="Ver Documentação"
      >
        <FileText className="w-6 h-6" />
      </button>
      
      {/* Documentation Dialog */}
      {showDocs && (
        <DocumentViewer
          documents={[
            {
              id: 'instructions',
              title: 'Instruções de Trabalho',
              type: 'PDF',
              category: 'Instrução de Trabalho',
              url: '#'
            },
            {
              id: 'safety',
              title: 'Normas de Segurança',
              type: 'PDF',
              category: 'Procedimento',
              url: '#'
            },
            {
              id: 'procedures',
              title: 'Procedimentos Operacionais',
              type: 'PDF',
              category: 'Procedimento',
              url: '#'
            }
          ]}
          isOpen={showDocs}
          onClose={() => setShowDocs(false)}
        />
      )}
    </>
  );
}
