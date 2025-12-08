import React, { useState } from 'react';
import { ArrowLeft, Plus, Minus, Users, Cpu, Package, Pause, X } from 'lucide-react';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { ProjectMonitor } from '../components/ProjectMonitor';
import { PauseDialog } from '../components/PauseDialog';
import { TimerDisplay } from '../components/TimerDisplay';
import { MOCK_PROJECTS, OPERATORS, MACHINES } from '../data/stations';
import { Project, Operator, Machine } from '../types';
interface BobinagemStationV2Props {
  onBack: () => void;
}
type FlowStep = 'select-operator' | 'select-project' | 'operation';
export function BobinagemStationV2({
  onBack
}: BobinagemStationV2Props) {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-operator');
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [coilCount, setCoilCount] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [coilInput, setCoilInput] = useState('');
  const handleOperatorMachineNext = () => {
    if (selectedOperator && selectedMachine) {
      setFlowStep('select-project');
    }
  };
  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setFlowStep('operation');
    setStartTime(new Date());
    setCoilCount(0);
  };
  const handleIncrementCoil = (e: React.FormEvent) => {
    e.preventDefault();
    if (coilInput.trim()) {
      setCoilCount(prev => prev + 1);
      setCoilInput('');
      // In real app: save coil code to backend
    }
  };
  const handleDecrementCoil = () => {
    if (coilCount > 0) {
      // In real app: show justification dialog
      const reason = prompt('Justifique a redução:');
      if (reason) {
        setCoilCount(prev => prev - 1);
      }
    }
  };
  const handlePause = (reason: string) => {
    setIsPaused(true);
    setShowPauseDialog(false);
    // In real app: log pause with reason
  };
  const handleResume = () => {
    setIsPaused(false);
  };
  const handleChangeProject = () => {
    setFlowStep('select-project');
    setCoilCount(0);
    setStartTime(null);
  };
  const handleFinishSession = () => {
    setFlowStep('select-operator');
    setSelectedOperator(null);
    setSelectedMachine(null);
    setSelectedProject(null);
    setCoilCount(0);
    setStartTime(null);
  };
  const availableMachines = MACHINES.filter(m => m.status === 'available' || m.status === 'in-use');
  const projectsInProgress = MOCK_PROJECTS.filter(p => p.status === 'in-progress');
  // Mock calculations
  const currentRate = startTime ? coilCount / ((Date.now() - startTime.getTime()) / 1000 / 3600) : 0;
  const targetRate = 5; // 5 coils per hour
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
              <h1 className="text-3xl font-bold mb-1">Bobinagem</h1>
              <div className="text-[#a0a0a0] text-sm">
                Produção de bobinas para capacitores
              </div>
            </div>
          </div>
        </div>

        {/* STEP 1: Select Operator and Machine */}
        {flowStep === 'select-operator' && <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-2xl font-bold mb-6">
                1. Selecionar Operador e Máquina
              </h2>

              <div className="space-y-6">
                <div>
                  <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                    <Users className="w-5 h-5" />
                    Operador
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {OPERATORS.map(operator => <button key={operator.id} onClick={() => setSelectedOperator(operator)} className={`p-4 rounded-lg text-left transition-all ${selectedOperator?.id === operator.id ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                        <div className="font-bold">{operator.name}</div>
                        <div className={`text-xs mt-1 ${selectedOperator?.id === operator.id ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                          {operator.badge}
                        </div>
                      </button>)}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                    <Cpu className="w-5 h-5" />
                    Máquina
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {availableMachines.map(machine => <button key={machine.id} onClick={() => setSelectedMachine(machine)} className={`p-4 rounded-lg text-left transition-all ${selectedMachine?.id === machine.id ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                        <div className="font-bold">{machine.name}</div>
                        <div className={`text-xs mt-1 ${selectedMachine?.id === machine.id ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                          {machine.type}
                        </div>
                      </button>)}
                  </div>
                </div>

                <button onClick={handleOperatorMachineNext} disabled={!selectedOperator || !selectedMachine} className={`w-full py-6 rounded-lg font-bold text-xl transition-colors ${selectedOperator && selectedMachine ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
                  PRÓXIMO
                </button>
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
                  </span>{' '}
                  • Máquina:{' '}
                  <span className="text-white font-bold">
                    {selectedMachine?.name}
                  </span>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="text-[#a0a0a0] text-sm mb-2">
                  Projetos Disponíveis/Liberados:
                </div>
                {projectsInProgress.map(project => <button key={`${project.piNumber}-${project.item}`} onClick={() => handleProjectSelect(project)} className="w-full bg-[#1a1a1a] p-4 rounded-lg text-left hover:bg-[#2a2a2a] transition-colors border-2 border-[#3a3a3a] hover:border-[#00ff88]">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-white font-bold font-mono">
                        {project.piNumber}-{project.item}
                      </div>
                      <div className="text-[#00ff88] text-sm font-bold">
                        {Math.round(project.producedCoils / project.totalCoils * 100)}
                        %
                      </div>
                    </div>
                    <div className="text-[#a0a0a0] text-sm mb-1">
                      {project.customerName}
                    </div>
                    <div className="text-white text-sm mb-2">
                      {project.model}
                    </div>
                    <div className="text-xs text-[#a0a0a0]">
                      {project.producedCoils} / {project.totalCoils} bobinas
                    </div>
                  </button>)}
              </div>

              <button onClick={() => setFlowStep('select-operator')} className="w-full bg-[#4a4a4a] text-white py-4 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
                VOLTAR
              </button>
            </div>
          </div>}

        {/* STEP 3: Operation */}
        {flowStep === 'operation' && selectedProject && startTime && <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Operation Card */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Operação</h2>

                {/* Coil Counter */}
                <div className="bg-[#1a1a1a] p-8 rounded-lg mb-6 text-center">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Contador de Bobinas
                  </div>
                  <div className="text-[#00ff88] font-bold text-7xl font-mono mb-4">
                    {coilCount}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <button onClick={handleDecrementCoil} disabled={coilCount === 0} className={`py-4 rounded-lg font-bold text-xl transition-colors flex items-center justify-center gap-2 ${coilCount > 0 ? 'bg-[#ff4444] text-white hover:bg-[#dd3333]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                      <Minus className="w-6 h-6" />
                      REDUZIR
                    </button>
                    <button onClick={() => setCoilInput('scan')} className="bg-[#00ff88] text-[#1a1a1a] py-4 rounded-lg font-bold text-xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-2">
                      <Plus className="w-6 h-6" />
                      ADICIONAR
                    </button>
                  </div>
                </div>

                {/* Coil Input */}
                <form onSubmit={handleIncrementCoil} className="mb-6">
                  <label className="text-[#a0a0a0] text-sm mb-2 block">
                    Escanear ou Digitar Código da Bobina
                  </label>
                  <div className="flex gap-2">
                    <input type="text" value={coilInput} onChange={e => setCoilInput(e.target.value)} placeholder="Código da bobina..." className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono" />
                    <button type="submit" className="bg-[#00ff88] text-[#1a1a1a] px-6 py-3 rounded-lg font-bold hover:bg-[#00dd77] transition-colors">
                      OK
                    </button>
                  </div>
                </form>

                {/* Timer */}
                <div className="mb-6">
                  <TimerDisplay startTime={startTime} />
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => setShowPauseDialog(true)} className="bg-[#ffd700] text-[#1a1a1a] py-4 rounded-lg font-bold hover:bg-[#ffdd33] transition-colors flex items-center justify-center gap-2">
                    <Pause className="w-5 h-5" />
                    PAUSAR OPERAÇÃO
                  </button>
                  <button onClick={handleChangeProject} className="bg-[#0066ff] text-white py-4 rounded-lg font-bold hover:bg-[#0055dd] transition-colors">
                    TROCAR PROJETO
                  </button>
                </div>

                <button onClick={handleFinishSession} className="w-full mt-4 bg-[#ff4444] text-white py-4 rounded-lg font-bold hover:bg-[#dd3333] transition-colors">
                  FINALIZAR SESSÃO
                </button>
              </div>

              {/* Statistics */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Estatísticas</h2>
                <div className="grid grid-cols-2 gap-4">
                  <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
                  <ProjectMonitor completed={selectedProject.producedCoils + coilCount} total={selectedProject.totalCoils} />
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
                      Quantidade Total de Bobinas
                    </div>
                    <div className="text-white font-bold text-2xl">
                      {selectedProject.totalCoils}
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-2">
                      Características das Bobinas
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[#a0a0a0]">Tensão:</span>
                        <span className="text-white font-bold">
                          {selectedProject.specifications.voltage}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#a0a0a0]">Capacitância:</span>
                        <span className="text-white font-bold">
                          {selectedProject.specifications.capacitance}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#a0a0a0]">Bobinas/Cap:</span>
                        <span className="text-white font-bold">
                          {selectedProject.specifications.coilsPerCapacitor}
                        </span>
                      </div>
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
                    <span className="text-[#a0a0a0]">Máquina:</span>
                    <span className="text-white font-bold">
                      {selectedMachine?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Bobinas Produzidas:</span>
                    <span className="text-[#00ff88] font-bold text-lg">
                      {coilCount}
                    </span>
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