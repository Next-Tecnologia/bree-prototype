import React, { useState } from 'react';
import { ArrowLeft, Users, Package, Pause, Play, Square, ScanLine, CheckCircle, AlertTriangle } from 'lucide-react';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { ProjectMonitor } from '../components/ProjectMonitor';
import { PauseDialog } from '../components/PauseDialog';
import { TimerDisplay } from '../components/TimerDisplay';
import { MOCK_PROJECTS, OPERATORS } from '../data/stations';
import { Project, Operator } from '../types';
interface SoldaTampaStationProps {
  onBack: () => void;
}
type FlowStep = 'select-operator' | 'select-project' | 'operation';
export function SoldaTampaStation({
  onBack
}: SoldaTampaStationProps) {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-operator');
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [capacitorInput, setCapacitorInput] = useState('');
  const [processedCount, setProcessedCount] = useState(0);
  const [isWelding, setIsWelding] = useState(false);
  const [currentCapacitor, setCurrentCapacitor] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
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
          setProcessedCount(0);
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
        setStartTime(null);
        setIsWelding(false);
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
  const handleStartWelding = () => {
    setIsWelding(true);
    setStartTime(new Date());
  };
  const handleFinishWelding = () => {
    setIsWelding(false);
    setProcessedCount(prev => prev + 1);
    setCurrentCapacitor(null);
    setStartTime(null);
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
    setProcessedCount(0);
    setIsWelding(false);
    setCurrentCapacitor(null);
  };
  const currentRate = startTime && processedCount > 0 ? processedCount / ((Date.now() - startTime.getTime()) / 1000 / 3600) : 0;
  const targetRate = 8.57; // 8.57 lids per hour (7 min per lid)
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
              <h1 className="text-3xl font-bold mb-1">Solda da Tampa</h1>
              <div className="text-[#a0a0a0] text-sm">
                Soldagem da tampa metálica no capacitor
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
                  Escaneie ou Digite Código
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

                {/* New Capacitor Input */}
                <form onSubmit={handleNewCapacitor} className="mb-6">
                  <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-2">
                    <ScanLine className="w-5 h-5" />
                    Escaneie ou Digite Novo Projeto
                  </label>
                  <div className="flex gap-2">
                    <input type="text" value={capacitorInput} onChange={e => setCapacitorInput(e.target.value)} placeholder="PI-Item/Seq (ex: 55879-01/001)" className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono" disabled={isWelding} />
                    <button type="submit" disabled={isWelding || !capacitorInput.trim()} className={`px-6 py-3 rounded-lg font-bold transition-colors ${isWelding || !capacitorInput.trim() ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'}`}>
                      TROCAR
                    </button>
                  </div>
                </form>

                {/* Verification Status */}
                {verificationStatus === 'valid' && <div className="mb-6 bg-[#00ff88] bg-opacity-10 border border-[#00ff88] p-3 rounded-lg flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-[#00ff88]" />
                    <span className="text-[#00ff88] font-bold">
                      Capacitor verificado com sucesso!
                    </span>
                  </div>}
                {verificationStatus === 'invalid' && <div className="mb-6 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
                    <span className="text-[#ff4444] font-bold">
                      Capacitor não pertence a este projeto!
                    </span>
                  </div>}

                {/* Current Capacitor Display */}
                {currentCapacitor && <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6 border-2 border-[#00ff88]">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Capacitor Atual
                    </div>
                    <div className="text-[#00ff88] font-bold text-2xl font-mono">
                      {currentCapacitor}
                    </div>
                  </div>}

                {/* Timer */}
                {isWelding && startTime && <div className="mb-6">
                    <TimerDisplay startTime={startTime} />
                  </div>}

                {/* Welding Controls */}
                <div className="mb-6">
                  {!isWelding ? <button onClick={handleStartWelding} disabled={!currentCapacitor} className={`w-full py-8 rounded-lg font-bold text-2xl transition-colors flex items-center justify-center gap-3 ${currentCapacitor ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                      <Play className="w-8 h-8" />
                      INICIAR SOLDAGEM
                    </button> : <button onClick={handleFinishWelding} className="w-full bg-[#0066ff] text-white py-8 rounded-lg font-bold text-2xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3">
                      <Square className="w-8 h-8" />
                      FINALIZAR SOLDAGEM
                    </button>}
                </div>

                {/* Session Counter */}
                <div className="bg-[#1a1a1a] p-6 rounded-lg mb-6 text-center">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Tampas Soldadas Nesta Sessão
                  </div>
                  <div className="text-[#00ff88] font-bold text-5xl font-mono">
                    {processedCount}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4">
                  <button onClick={handleFinishSession} disabled={isWelding} className={`py-4 rounded-lg font-bold transition-colors ${isWelding ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#ff4444] text-white hover:bg-[#dd3333]'}`}>
                    FINALIZAR SESSÃO
                  </button>
                  <button onClick={() => setShowPauseDialog(true)} disabled={isWelding} className={`py-4 rounded-lg font-bold transition-colors flex items-center justify-center gap-2 ${isWelding ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#ffd700] text-[#1a1a1a] hover:bg-[#ffdd33]'}`}>
                    <Pause className="w-5 h-5" />
                    PAUSAR OPERAÇÃO
                  </button>
                </div>
              </div>

              {/* Statistics */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Estatísticas</h2>
                <div className="grid grid-cols-2 gap-4">
                  <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
                  <ProjectMonitor completed={processedCount} total={50} />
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
                      Modelo da Tampa
                    </div>
                    <div className="text-white font-bold">
                      Tampa Metálica Padrão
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
                    <span className={`font-bold ${isWelding ? 'text-[#00ff88]' : 'text-[#ffd700]'}`}>
                      {isWelding ? 'SOLDANDO' : 'AGUARDANDO'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Tampas Soldadas:</span>
                    <span className="text-[#00ff88] font-bold text-lg">
                      {processedCount}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-[#2a2a2a] p-4 rounded-lg">
                <div className="text-[#a0a0a0] text-sm mb-3">
                  Informações do Processo
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Tempo Padrão:</span>
                    <span className="text-white font-bold">7 min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Meta/Hora:</span>
                    <span className="text-white font-bold">8.6 tampas</span>
                  </div>
                </div>
              </div>
            </div>
          </div>}

        {/* Pause Dialog */}
        {showPauseDialog && <PauseDialog onClose={() => setShowPauseDialog(false)} onConfirm={handlePause} />}
      </div>
    </div>;
}