import React, { useState } from 'react';
import { ArrowLeft, Users, Package, Pause, Play, CheckCircle, XCircle, ScanLine, AlertTriangle, RotateCcw } from 'lucide-react';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { ProjectMonitor } from '../components/ProjectMonitor';
import { PauseDialog } from '../components/PauseDialog';
import { TimerDisplay } from '../components/TimerDisplay';
import { MOCK_PROJECTS, OPERATORS } from '../data/stations';
import { Project, Operator } from '../types';
interface TesteSecoStationV2Props {
  onBack: () => void;
}
type FlowStep = 'select-operator' | 'select-project' | 'operation';
type TestStatus = 'idle' | 'testing' | 'approved' | 'rejected';
export function TesteSecoStationV2({
  onBack
}: TesteSecoStationV2Props) {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-operator');
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [capacitorInput, setCapacitorInput] = useState('');
  const [currentCapacitor, setCurrentCapacitor] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<TestStatus>('idle');
  const [approvedCount, setApprovedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const projectsWithCapacitors = MOCK_PROJECTS.filter(p => p.status === 'in-progress');
  const handleOperatorSelect = (operator: Operator) => {
    setSelectedOperator(operator);
    setFlowStep('select-project');
  };
  const handleCapacitorScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (capacitorInput.trim()) {
      const capacitorCode = capacitorInput.trim();
      const parts = capacitorCode.split('-');
      if (parts.length >= 2) {
        const project = projectsWithCapacitors.find(p => p.piNumber === parts[0] && p.item === parts[1]);
        if (project) {
          setSelectedProject(project);
          setCurrentCapacitor(capacitorCode);
          setVerificationStatus('valid');
          setFlowStep('operation');
          setApprovedCount(0);
          setRejectedCount(0);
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
  const handleNewCapacitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (capacitorInput.trim()) {
      const capacitorCode = capacitorInput.trim();
      if (capacitorCode.includes(selectedProject?.piNumber || '')) {
        setCurrentCapacitor(capacitorCode);
        setVerificationStatus('valid');
        setTestStatus('idle');
        setStartTime(null);
        setCapacitorInput('');
        setTimeout(() => setVerificationStatus('idle'), 2000);
      } else {
        setVerificationStatus('invalid');
        setTimeout(() => {
          setVerificationStatus('idle');
          setCapacitorInput('');
        }, 3000);
      }
    }
  };
  const handleStartTest = () => {
    setTestStatus('testing');
    setStartTime(new Date());
  };
  const handleApprove = () => {
    setTestStatus('approved');
    setApprovedCount(prev => prev + 1);
    // Auto reset after 2 seconds
    setTimeout(() => {
      setTestStatus('idle');
      setCurrentCapacitor(null);
      setStartTime(null);
    }, 2000);
  };
  const handleReject = () => {
    setShowRejectDialog(true);
  };
  const handleConfirmReject = () => {
    if (rejectReason.trim()) {
      setTestStatus('rejected');
      setRejectedCount(prev => prev + 1);
      setShowRejectDialog(false);
      setRejectReason('');
      // Auto reset after 2 seconds
      setTimeout(() => {
        setTestStatus('idle');
        setCurrentCapacitor(null);
        setStartTime(null);
      }, 2000);
    }
  };
  const handleTryAgain = () => {
    setShowRejectDialog(false);
    setRejectReason('');
    setTestStatus('testing');
    setStartTime(new Date());
  };
  const handlePause = (reason: string) => {
    setShowPauseDialog(false);
    // In real app: log pause with reason
  };
  const handleFinishSession = () => {
    setFlowStep('select-operator');
    setSelectedOperator(null);
    setSelectedProject(null);
    setStartTime(null);
    setApprovedCount(0);
    setRejectedCount(0);
    setTestStatus('idle');
    setCurrentCapacitor(null);
  };
  const totalTested = approvedCount + rejectedCount;
  const currentRate = startTime && totalTested > 0 ? totalTested / ((Date.now() - startTime.getTime()) / 1000 / 3600) : 0;
  const targetRate = 12; // 12 tests per hour (5 min per test)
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
              <h1 className="text-3xl font-bold mb-1">Teste a Seco</h1>
              <div className="text-[#a0a0a0] text-sm">
                Teste de capacitância e isolamento
              </div>
            </div>
          </div>
        </div>

        {/* STEP 1: Select Operator */}
        {flowStep === 'select-operator' && <div className="max-w-4xl mx-auto">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-2xl font-bold mb-6">
                1. Selecionar Operador
              </h2>

              <div>
                <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                  <Users className="w-5 h-5" />
                  Operador Responsável
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {OPERATORS.map(operator => <button key={operator.id} onClick={() => handleOperatorSelect(operator)} className="p-4 rounded-lg text-left transition-all bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#00ff88]">
                      <div className="font-bold">{operator.name}</div>
                      <div className="text-xs mt-1 text-[#a0a0a0]">
                        {operator.badge}
                      </div>
                    </button>)}
                </div>
              </div>
            </div>
          </div>}

        {/* STEP 2: Select Project */}
        {flowStep === 'select-project' && <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <Package className="w-6 h-6 text-[#00ff88]" />
                2. Selecionar Projeto
              </h2>

              <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
                <div className="text-[#a0a0a0] text-sm">
                  Operador:{' '}
                  <span className="text-white font-bold">
                    {selectedOperator?.name}
                  </span>
                </div>
              </div>

              <form onSubmit={handleCapacitorScan} className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Escaneie ou Digite Código do Capacitor
                </label>
                <div className="flex gap-2">
                  <input type="text" value={capacitorInput} onChange={e => setCapacitorInput(e.target.value)} placeholder="PI-Item/Seq (ex: 55879-01/001)" className="flex-1 bg-[#1a1a1a] text-white px-4 py-4 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-lg" autoFocus />
                  <button type="submit" className="bg-[#00ff88] text-[#1a1a1a] px-8 py-4 rounded-lg font-bold hover:bg-[#00dd77] transition-colors">
                    CONFIRMAR
                  </button>
                </div>
              </form>

              {verificationStatus === 'valid' && <div className="mb-6 bg-[#00ff88] bg-opacity-10 border border-[#00ff88] p-3 rounded-lg flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-[#00ff88]" />
                  <span className="text-[#00ff88] font-bold">
                    Capacitor verificado com sucesso!
                  </span>
                </div>}
              {verificationStatus === 'invalid' && <div className="mb-6 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
                  <span className="text-[#ff4444] font-bold">
                    Código inválido ou projeto não encontrado!
                  </span>
                </div>}

              <button onClick={() => setFlowStep('select-operator')} className="w-full bg-[#4a4a4a] text-white py-4 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
                VOLTAR
              </button>
            </div>
          </div>}

        {/* STEP 3: Operation */}
        {flowStep === 'operation' && selectedProject && <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Operation Card */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Operação</h2>

                {/* Current Capacitor */}
                {currentCapacitor && <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6 border-2 border-[#00ff88]">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Capacitor em Teste
                    </div>
                    <div className="text-[#00ff88] font-bold text-2xl font-mono">
                      {currentCapacitor}
                    </div>
                  </div>}

                {/* Timer */}
                {testStatus === 'testing' && startTime && <div className="mb-6">
                    <TimerDisplay startTime={startTime} />
                  </div>}

                {/* Test Result Display */}
                {testStatus === 'approved' && <div className="mb-6 bg-[#00ff88] bg-opacity-10 border-2 border-[#00ff88] p-6 rounded-lg text-center">
                    <CheckCircle className="w-16 h-16 text-[#00ff88] mx-auto mb-3" />
                    <div className="text-[#00ff88] font-bold text-2xl">
                      APROVADO
                    </div>
                  </div>}

                {testStatus === 'rejected' && <div className="mb-6 bg-[#ff4444] bg-opacity-10 border-2 border-[#ff4444] p-6 rounded-lg text-center">
                    <XCircle className="w-16 h-16 text-[#ff4444] mx-auto mb-3" />
                    <div className="text-[#ff4444] font-bold text-2xl">
                      REPROVADO
                    </div>
                  </div>}

                {/* Test Controls */}
                {testStatus === 'idle' && currentCapacitor && <button onClick={handleStartTest} className="w-full bg-[#00ff88] text-[#1a1a1a] py-8 rounded-lg font-bold text-2xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-3 mb-6">
                    <Play className="w-8 h-8" />
                    INICIAR TESTE
                  </button>}

                {testStatus === 'testing' && <div className="grid grid-cols-2 gap-4 mb-6">
                    <button onClick={handleReject} className="bg-[#ff4444] text-white py-8 rounded-lg font-bold text-xl hover:bg-[#dd3333] transition-colors flex items-center justify-center gap-3">
                      <XCircle className="w-6 h-6" />
                      REPROVAR
                    </button>
                    <button onClick={handleApprove} className="bg-[#00ff88] text-[#1a1a1a] py-8 rounded-lg font-bold text-xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-3">
                      <CheckCircle className="w-6 h-6" />
                      APROVAR
                    </button>
                  </div>}

                {/* New Capacitor Input */}
                <form onSubmit={handleNewCapacitor} className="mb-6">
                  <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-2">
                    <ScanLine className="w-5 h-5" />
                    Novo Teste
                  </label>
                  <div className="flex gap-2">
                    <input type="text" value={capacitorInput} onChange={e => setCapacitorInput(e.target.value)} placeholder="Código do capacitor..." className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono" disabled={testStatus === 'testing'} />
                    <button type="submit" disabled={testStatus === 'testing'} className={`px-6 py-3 rounded-lg font-bold transition-colors ${testStatus === 'testing' ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'}`}>
                      OK
                    </button>
                  </div>
                </form>

                {/* Session Stats */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-[#1a1a1a] p-4 rounded-lg text-center">
                    <div className="text-[#a0a0a0] text-xs mb-1">Total</div>
                    <div className="text-white font-bold text-3xl">
                      {totalTested}
                    </div>
                  </div>
                  <div className="bg-[#1a1a1a] p-4 rounded-lg text-center">
                    <div className="text-[#a0a0a0] text-xs mb-1">Aprovados</div>
                    <div className="text-[#00ff88] font-bold text-3xl">
                      {approvedCount}
                    </div>
                  </div>
                  <div className="bg-[#1a1a1a] p-4 rounded-lg text-center">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Reprovados
                    </div>
                    <div className="text-[#ff4444] font-bold text-3xl">
                      {rejectedCount}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => setShowPauseDialog(true)} disabled={testStatus === 'testing'} className={`py-4 rounded-lg font-bold transition-colors flex items-center justify-center gap-2 ${testStatus === 'testing' ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#ffd700] text-[#1a1a1a] hover:bg-[#ffdd33]'}`}>
                    <Pause className="w-5 h-5" />
                    PAUSAR OPERAÇÃO
                  </button>
                  <button onClick={handleFinishSession} disabled={testStatus === 'testing'} className={`py-4 rounded-lg font-bold transition-colors ${testStatus === 'testing' ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#ff4444] text-white hover:bg-[#dd3333]'}`}>
                    FINALIZAR SESSÃO
                  </button>
                </div>
              </div>

              {/* Statistics */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Estatísticas</h2>
                <div className="grid grid-cols-2 gap-4">
                  <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
                  <ProjectMonitor completed={totalTested} total={50} />
                </div>
              </div>
            </div>

            {/* Right Column - Project Details */}
            <div className="space-y-6">
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Detalhes do Projeto</h2>

                <div className="space-y-4">
                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">PI-Item</div>
                    <div className="text-white font-bold text-xl font-mono">
                      {selectedProject.piNumber}-{selectedProject.item}
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">Cliente</div>
                    <div className="text-white font-bold">
                      {selectedProject.customerName}
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Faixa de Capacitância
                    </div>
                    <div className="text-white font-bold">
                      {selectedProject.specifications.capacitance} ±5%
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Tensão de Teste
                    </div>
                    <div className="text-white font-bold">
                      {selectedProject.specifications.voltage}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#2a2a2a] p-4 rounded-lg">
                <div className="text-[#a0a0a0] text-sm mb-2">Sessão Atual</div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Operador:</span>
                    <span className="text-white font-bold">
                      {selectedOperator?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Status:</span>
                    <span className={`font-bold ${testStatus === 'testing' ? 'text-[#ffd700]' : testStatus === 'approved' ? 'text-[#00ff88]' : testStatus === 'rejected' ? 'text-[#ff4444]' : 'text-[#a0a0a0]'}`}>
                      {testStatus === 'testing' ? 'TESTANDO' : testStatus === 'approved' ? 'APROVADO' : testStatus === 'rejected' ? 'REPROVADO' : 'AGUARDANDO'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Taxa Aprovação:</span>
                    <span className="text-[#00ff88] font-bold">
                      {totalTested > 0 ? Math.round(approvedCount / totalTested * 100) : 0}
                      %
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>}

        {/* Pause Dialog */}
        {showPauseDialog && <PauseDialog onClose={() => setShowPauseDialog(false)} onConfirm={handlePause} />}

        {/* Reject Dialog */}
        {showRejectDialog && <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-[#2a2a2a] rounded-lg max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[#ff4444]">
                  Reprovar Capacitor
                </h2>
                <button onClick={() => setShowRejectDialog(false)} className="text-[#a0a0a0] hover:text-white transition-colors">
                  <XCircle className="w-6 h-6" />
                </button>
              </div>

              <div className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Justifique a reprovação:
                </label>
                <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Descreva o motivo da reprovação..." className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none min-h-[100px]" autoFocus />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button onClick={handleTryAgain} className="bg-[#ffd700] text-[#1a1a1a] py-3 rounded-lg font-bold hover:bg-[#ffdd33] transition-colors flex items-center justify-center gap-2">
                  <RotateCcw className="w-5 h-5" />
                  TENTAR NOVAMENTE
                </button>
                <button onClick={handleConfirmReject} disabled={!rejectReason.trim()} className={`py-3 rounded-lg font-bold transition-colors ${rejectReason.trim() ? 'bg-[#ff4444] text-white hover:bg-[#dd3333]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                  CONFIRMAR REPROVAÇÃO
                </button>
              </div>
            </div>
          </div>}
      </div>
    </div>;
}