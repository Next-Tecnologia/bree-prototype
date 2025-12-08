import React, { useState } from 'react';
import { ArrowLeft, Users, Package, Play, Square, ScanLine, CheckCircle, AlertTriangle, X, AlertCircle } from 'lucide-react';
import { TimerDisplay } from '../components/TimerDisplay';
import { MOCK_PROJECTS, OPERATORS } from '../data/stations';
import { Project, Operator } from '../types';
interface MaquinaImpregnacaoStationProps {
  onBack: () => void;
}
type FlowStep = 'select-operators' | 'select-projects' | 'operation';
export function MaquinaImpregnacaoStation({
  onBack
}: MaquinaImpregnacaoStationProps) {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-operators');
  const [selectedOperators, setSelectedOperators] = useState<Operator[]>([]);
  const [selectedProjects, setSelectedProjects] = useState<Project[]>([]);
  const [capacitorInput, setCapacitorInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [showProblemDialog, setShowProblemDialog] = useState(false);
  const [problemDescription, setProblemDescription] = useState('');
  const projectsAvailable = MOCK_PROJECTS.filter(p => p.status === 'in-progress');
  const handleOperatorToggle = (operator: Operator) => {
    setSelectedOperators(prev => prev.find(o => o.id === operator.id) ? prev.filter(o => o.id !== operator.id) : [...prev, operator]);
  };
  const handleOperatorsNext = () => {
    if (selectedOperators.length > 0) {
      setFlowStep('select-projects');
    }
  };
  const handleCapacitorScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (capacitorInput.trim()) {
      const capacitorCode = capacitorInput.trim();
      const parts = capacitorCode.split('-');
      if (parts.length >= 2) {
        const project = projectsAvailable.find(p => p.piNumber === parts[0] && p.item === parts[1]);
        if (project && !selectedProjects.find(p => p.piNumber === project.piNumber && p.item === project.item)) {
          setSelectedProjects([...selectedProjects, project]);
          setVerificationStatus('valid');
          setCapacitorInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        } else if (selectedProjects.find(p => p.piNumber === project?.piNumber && p.item === project?.item)) {
          setVerificationStatus('invalid');
          setTimeout(() => {
            setVerificationStatus('idle');
            setCapacitorInput('');
          }, 3000);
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
    setSelectedProjects(selectedProjects.filter(p => !(p.piNumber === project.piNumber && p.item === project.item)));
  };
  const handleStartProcess = () => {
    if (selectedProjects.length > 0) {
      setFlowStep('operation');
    }
  };
  const handleStartOperation = () => {
    setIsProcessing(true);
    setStartTime(new Date());
  };
  const handleFinishOperation = () => {
    setIsProcessing(false);
    setStartTime(null);
    setFlowStep('select-operators');
    setSelectedOperators([]);
    setSelectedProjects([]);
  };
  const handleReportProblem = () => {
    if (problemDescription.trim()) {
      // In real app: log problem to backend
      alert(`Problema reportado: ${problemDescription}`);
      setShowProblemDialog(false);
      setProblemDescription('');
    }
  };
  return <div className="min-h-screen bg-[#1a1a1a] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button onClick={onBack} className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>

          <div className="flex items-center gap-6">
            <img src="/Bree_principal-RGB.png" alt="Bree" className="h-10" />
            <div className="border-l-2 border-[#3a3a3a] pl-6">
              <h1 className="text-3xl font-bold mb-1">
                Máquina de Impregnação
              </h1>
              <div className="text-[#a0a0a0] text-sm">
                Impregnação de capacitores com resina
              </div>
            </div>
          </div>
        </div>

        {/* STEP 1: Select Operators */}
        {flowStep === 'select-operators' && <div className="max-w-4xl mx-auto">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-2xl font-bold mb-6">
                1. Selecionar Operadores
              </h2>

              <div>
                <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                  <Users className="w-5 h-5" />
                  Operadores (selecione múltiplos)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {OPERATORS.map(operator => {
                const isSelected = selectedOperators.find(o => o.id === operator.id);
                return <button key={operator.id} onClick={() => handleOperatorToggle(operator)} className={`p-4 rounded-lg text-left transition-all ${isSelected ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                        <div className="font-bold">{operator.name}</div>
                        <div className={`text-xs mt-1 ${isSelected ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                          {operator.badge}
                        </div>
                      </button>;
              })}
                </div>
                {selectedOperators.length > 0 && <div className="mt-3 text-sm text-[#00ff88]">
                    {selectedOperators.length} operador(es) selecionado(s)
                  </div>}

                <button onClick={handleOperatorsNext} disabled={selectedOperators.length === 0} className={`w-full mt-6 py-6 rounded-lg font-bold text-xl transition-colors ${selectedOperators.length > 0 ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
                  PRÓXIMO
                </button>
              </div>
            </div>
          </div>}

        {/* STEP 2: Select Projects */}
        {flowStep === 'select-projects' && <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <Package className="w-6 h-6 text-[#00ff88]" />
                2. Selecionar Projetos
              </h2>

              <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
                <div className="text-[#a0a0a0] text-sm">
                  Operadores:{' '}
                  <span className="text-white font-bold">
                    {selectedOperators.map(o => o.name).join(', ')}
                  </span>
                </div>
              </div>

              {/* Capacitor Scanner */}
              <form onSubmit={handleCapacitorScan} className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Escaneie ou Digite Códigos dos Capacitores
                </label>
                <div className="flex gap-2">
                  <input type="text" value={capacitorInput} onChange={e => setCapacitorInput(e.target.value)} placeholder="PI-Item/Seq (ex: 55879-01/001)" className="flex-1 bg-[#1a1a1a] text-white px-4 py-4 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-lg" />
                  <button type="submit" className="bg-[#00ff88] text-[#1a1a1a] px-8 py-4 rounded-lg font-bold hover:bg-[#00dd77] transition-colors">
                    ADICIONAR
                  </button>
                </div>
              </form>

              {/* Verification Status */}
              {verificationStatus === 'valid' && <div className="mb-6 bg-[#00ff88] bg-opacity-10 border border-[#00ff88] p-3 rounded-lg flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-[#00ff88]" />
                  <span className="text-[#00ff88] font-bold">
                    Capacitor adicionado com sucesso!
                  </span>
                </div>}
              {verificationStatus === 'invalid' && <div className="mb-6 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
                  <span className="text-[#ff4444] font-bold">
                    Capacitor inválido ou já adicionado!
                  </span>
                </div>}

              {/* Selected Projects */}
              {selectedProjects.length > 0 && <div className="mb-6">
                  <div className="text-[#a0a0a0] text-sm mb-3">
                    Capacitores Selecionados ({selectedProjects.length}):
                  </div>
                  <div className="space-y-2">
                    {selectedProjects.map(project => <div key={`${project.piNumber}-${project.item}`} className="bg-[#1a1a1a] p-3 rounded-lg flex items-center justify-between">
                        <div>
                          <div className="text-white font-bold font-mono">
                            {project.piNumber}-{project.item}
                          </div>
                          <div className="text-[#a0a0a0] text-sm">
                            {project.customerName}
                          </div>
                        </div>
                        <button onClick={() => handleRemoveProject(project)} className="text-[#ff4444] hover:text-[#ff6666] transition-colors">
                          <X className="w-5 h-5" />
                        </button>
                      </div>)}
                  </div>
                </div>}

              <div className="grid grid-cols-2 gap-4">
                <button onClick={() => setFlowStep('select-operators')} className="bg-[#4a4a4a] text-white py-4 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
                  VOLTAR
                </button>
                <button onClick={handleStartProcess} disabled={selectedProjects.length === 0} className={`py-4 rounded-lg font-bold transition-colors ${selectedProjects.length > 0 ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                  PRÓXIMO
                </button>
              </div>
            </div>
          </div>}

        {/* STEP 3: Operation */}
        {flowStep === 'operation' && <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <div className="bg-[#2a2a2a] p-6 rounded-lg">
                  <h2 className="text-2xl font-bold mb-6">Operação</h2>

                  {/* Timer */}
                  {isProcessing && startTime && <div className="mb-6">
                      <TimerDisplay startTime={startTime} />
                    </div>}

                  {/* Process Controls */}
                  <div className="mb-6">
                    {!isProcessing ? <button onClick={handleStartOperation} className="w-full bg-[#00ff88] text-[#1a1a1a] py-8 rounded-lg font-bold text-2xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-3">
                        <Play className="w-8 h-8" />
                        INICIAR PROCESSO
                      </button> : <button onClick={handleFinishOperation} className="w-full bg-[#0066ff] text-white py-8 rounded-lg font-bold text-2xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3">
                        <Square className="w-8 h-8" />
                        FINALIZAR PROCESSO
                      </button>}
                  </div>

                  {/* Report Problem Button */}
                  {isProcessing && <button onClick={() => setShowProblemDialog(true)} className="w-full bg-[#ff4444] text-white py-4 rounded-lg font-bold hover:bg-[#dd3333] transition-colors flex items-center justify-center gap-2">
                      <AlertCircle className="w-5 h-5" />
                      REPORTAR PROBLEMA
                    </button>}
                </div>
              </div>

              {/* Right Column - Details */}
              <div className="space-y-6">
                <div className="bg-[#2a2a2a] p-6 rounded-lg">
                  <h2 className="text-xl font-bold mb-4">
                    Detalhes do Projeto
                  </h2>

                  <div className="space-y-4">
                    <div className="bg-[#1a1a1a] p-4 rounded-lg">
                      <div className="text-[#a0a0a0] text-xs mb-1">
                        Capacitores
                      </div>
                      <div className="text-white font-bold text-2xl">
                        {selectedProjects.length}
                      </div>
                    </div>

                    <div className="bg-[#1a1a1a] p-4 rounded-lg">
                      <div className="text-[#a0a0a0] text-xs mb-2">
                        Projetos:
                      </div>
                      <div className="space-y-1">
                        {selectedProjects.map(project => <div key={`${project.piNumber}-${project.item}`} className="text-white text-sm font-mono">
                            {project.piNumber}-{project.item}
                          </div>)}
                      </div>
                    </div>

                    <div className="bg-[#1a1a1a] p-4 rounded-lg">
                      <div className="text-[#a0a0a0] text-xs mb-1">
                        Operadores
                      </div>
                      <div className="text-white font-bold text-sm">
                        {selectedOperators.map(o => o.name).join(', ')}
                      </div>
                    </div>

                    <div className="bg-[#1a1a1a] p-4 rounded-lg">
                      <div className="text-[#a0a0a0] text-xs mb-1">Status</div>
                      <div className={`font-bold ${isProcessing ? 'text-[#00ff88]' : 'text-[#ffd700]'}`}>
                        {isProcessing ? 'EM PROCESSO' : 'AGUARDANDO'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>}

        {/* Problem Dialog */}
        {showProblemDialog && <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-[#2a2a2a] rounded-lg max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[#ff4444]">
                  Reportar Problema
                </h2>
                <button onClick={() => setShowProblemDialog(false)} className="text-[#a0a0a0] hover:text-white transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Descreva o problema:
                </label>
                <textarea value={problemDescription} onChange={e => setProblemDescription(e.target.value)} placeholder="Descreva detalhadamente o problema encontrado..." className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none min-h-[120px]" autoFocus />
              </div>

              <button onClick={handleReportProblem} disabled={!problemDescription.trim()} className={`w-full py-3 rounded-lg font-bold transition-colors ${problemDescription.trim() ? 'bg-[#ff4444] text-white hover:bg-[#dd3333]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                ENVIAR RELATÓRIO
              </button>
            </div>
          </div>}
      </div>
    </div>;
}