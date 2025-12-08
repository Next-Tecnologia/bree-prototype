import React, { useState } from 'react';
import { ArrowLeft, Users, Cpu, Package, Pause, Play, Square, ScanLine, CheckCircle, AlertTriangle, X, Hash } from 'lucide-react';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { ProjectMonitor } from '../components/ProjectMonitor';
import { PauseDialog } from '../components/PauseDialog';
import { TimerDisplay } from '../components/TimerDisplay';
import { MOCK_PROJECTS, OPERATORS, MACHINES } from '../data/stations';
import { Project, Operator, Machine } from '../types';
interface MontagemNucleoStationV2Props {
  onBack: () => void;
}
type FlowStep = 'select-operator' | 'select-project' | 'operation';
export function MontagemNucleoStationV2({
  onBack
}: MontagemNucleoStationV2Props) {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-operator');
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [coilInput, setCoilInput] = useState('');
  const [scannedCoils, setScannedCoils] = useState<string[]>([]);
  const [processedCount, setProcessedCount] = useState(0);
  const [currentSequence, setCurrentSequence] = useState(1);
  const [isAssembling, setIsAssembling] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const availableMachines = MACHINES.filter(m => m.status === 'available' || m.status === 'in-use');
  // Filter projects that have coils ready for assembly
  const projectsWithCoilsReady = MOCK_PROJECTS.filter(p => p.coilsWithFuseLink >= p.specifications.coilsPerCapacitor);
  const handleOperatorMachineNext = () => {
    if (selectedOperator && selectedMachine) {
      setFlowStep('select-project');
    }
  };
  const handleProjectClick = (project: Project) => {
    setSelectedProject(project);
    setFlowStep('operation');
    setProcessedCount(0);
    setCurrentSequence(1);
    setScannedCoils([]);
  };
  const handleCoilScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (coilInput.trim() && selectedProject) {
      const coilCode = coilInput.trim();
      // Verification 1: Check if coil belongs to project
      if (!coilCode.includes(selectedProject.piNumber)) {
        setVerificationError('Bobina não pertence a este projeto!');
        setTimeout(() => {
          setVerificationError(null);
          setCoilInput('');
        }, 3000);
        return;
      }
      // Verification 2: Check if coil already scanned
      if (scannedCoils.includes(coilCode)) {
        setVerificationError('Bobina já foi escaneada!');
        setTimeout(() => {
          setVerificationError(null);
          setCoilInput('');
        }, 3000);
        return;
      }
      // Verification 3: Check if max coils reached
      if (scannedCoils.length >= selectedProject.specifications.coilsPerCapacitor) {
        setVerificationError(`Núcleo já possui ${selectedProject.specifications.coilsPerCapacitor} bobinas!`);
        setTimeout(() => {
          setVerificationError(null);
          setCoilInput('');
        }, 3000);
        return;
      }
      // Add coil
      setScannedCoils([...scannedCoils, coilCode]);
      setCoilInput('');
      setVerificationError(null);
    }
  };
  const handleRemoveCoil = (coilCode: string) => {
    setScannedCoils(scannedCoils.filter(c => c !== coilCode));
  };
  const handleStartAssembly = () => {
    if (scannedCoils.length === selectedProject?.specifications.coilsPerCapacitor) {
      setIsAssembling(true);
      setStartTime(new Date());
    }
  };
  const handleFinishAssembly = () => {
    setIsAssembling(false);
    setProcessedCount(prev => prev + 1);
    setCurrentSequence(prev => prev + 1);
    setScannedCoils([]);
    setStartTime(null); // Reset timer
    // In real app: save core assembly record with coil codes
  };
  const handlePause = (reason: string) => {
    setShowPauseDialog(false);
    // In real app: log pause with reason
  };
  const handleChangeProject = () => {
    setFlowStep('select-project');
    setScannedCoils([]);
    setProcessedCount(0);
    setCurrentSequence(1);
    setIsAssembling(false);
    setStartTime(null);
  };
  const handleFinishSession = () => {
    setFlowStep('select-operator');
    setSelectedOperator(null);
    setSelectedMachine(null);
    setSelectedProject(null);
    setStartTime(null);
    setProcessedCount(0);
    setScannedCoils([]);
    setIsAssembling(false);
  };
  const coilsNeeded = selectedProject?.specifications.coilsPerCapacitor || 0;
  const canStartAssembly = scannedCoils.length === coilsNeeded && !isAssembling;
  // Mock calculations
  const currentRate = startTime && processedCount > 0 ? processedCount / ((Date.now() - startTime.getTime()) / 1000 / 3600) : 0;
  const targetRate = 4; // 4 cores per hour (15 min per core)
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
              <h1 className="text-3xl font-bold mb-1">Montagem do Núcleo</h1>
              <div className="text-[#a0a0a0] text-sm">
                Agrupamento de bobinas e atribuição de número sequencial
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

              {projectsWithCoilsReady.length > 0 ? <div className="space-y-3 mb-6">
                  <div className="text-[#a0a0a0] text-sm mb-3">
                    Projetos Disponíveis:
                  </div>
                  {projectsWithCoilsReady.map(project => {
              const coresCanMake = Math.floor(project.coilsWithFuseLink / project.specifications.coilsPerCapacitor);
              return <button key={`${project.piNumber}-${project.item}`} onClick={() => handleProjectClick(project)} className="w-full bg-[#1a1a1a] p-4 rounded-lg text-left hover:bg-[#2a2a2a] transition-colors border-2 border-[#3a3a3a] hover:border-[#00ff88]">
                        <div className="flex items-center justify-between mb-2">
                          <div className="text-white font-bold font-mono text-lg">
                            {project.piNumber}-{project.item}
                          </div>
                          <div className="bg-[#00ff88] text-[#1a1a1a] px-3 py-1 rounded text-xs font-bold">
                            {coresCanMake} NÚCLEOS PRONTOS
                          </div>
                        </div>
                        <div className="text-[#a0a0a0] text-sm mb-1">
                          {project.customerName}
                        </div>
                        <div className="text-white text-sm mb-2">
                          {project.model}
                        </div>
                        <div className="text-xs text-[#a0a0a0]">
                          {project.coilsWithFuseLink} bobinas prontas •{' '}
                          {project.specifications.coilsPerCapacitor}{' '}
                          bobinas/núcleo
                        </div>
                      </button>;
            })}
                </div> : <div className="text-center py-8 text-[#a0a0a0] mb-6">
                  <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Nenhum projeto com bobinas prontas para montagem</p>
                </div>}

              <button onClick={() => setFlowStep('select-operator')} className="w-full bg-[#4a4a4a] text-white py-4 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
                VOLTAR
              </button>
            </div>
          </div>}

        {/* STEP 3: Operation */}
        {flowStep === 'operation' && selectedProject && <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Statistics */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Estatísticas</h2>
                <div className="grid grid-cols-2 gap-4">
                  <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
                  <ProjectMonitor completed={processedCount} total={Math.floor(selectedProject.coilsWithFuseLink / selectedProject.specifications.coilsPerCapacitor)} />
                </div>
              </div>

              {/* Operation Card */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Operação</h2>

                {/* Current Core ID */}
                <div className="bg-[#1a1a1a] p-6 rounded-lg mb-6 text-center border-2 border-[#00ff88]">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Núcleo Atual
                  </div>
                  <div className="text-[#00ff88] font-bold text-4xl font-mono">
                    {selectedProject.piNumber}-{selectedProject.item}/
                    {currentSequence.toString().padStart(3, '0')}
                  </div>
                </div>

                {/* Coil Scanner */}
                <form onSubmit={handleCoilScan} className="mb-6">
                  <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-2">
                    <ScanLine className="w-5 h-5" />
                    Escanear ou Inserir os Códigos das Bobinas
                  </label>
                  <div className="flex gap-2">
                    <input type="text" value={coilInput} onChange={e => setCoilInput(e.target.value)} placeholder="Código da bobina..." className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono" disabled={isAssembling} />
                    <button type="submit" disabled={isAssembling || !coilInput.trim()} className={`px-6 py-3 rounded-lg font-bold transition-colors ${isAssembling || !coilInput.trim() ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'}`}>
                      ADICIONAR
                    </button>
                  </div>
                </form>

                {/* Verification Error */}
                {verificationError && <div className="mb-6 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
                    <span className="text-[#ff4444] font-bold">
                      {verificationError}
                    </span>
                  </div>}

                {/* Scanned Coils */}
                <div className="mb-6 bg-[#1a1a1a] p-4 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-[#a0a0a0] text-sm">
                      Bobinas Escaneadas
                    </div>
                    <div className={`font-bold ${scannedCoils.length === coilsNeeded ? 'text-[#00ff88]' : 'text-[#ffd700]'}`}>
                      {scannedCoils.length} / {coilsNeeded}
                    </div>
                  </div>
                  {scannedCoils.length > 0 ? <div className="space-y-2">
                      {scannedCoils.map((coil, index) => <div key={index} className="flex items-center justify-between bg-[#2a2a2a] px-3 py-2 rounded">
                          <div className="flex items-center gap-2">
                            <Hash className="w-4 h-4 text-[#00ff88]" />
                            <span className="text-white font-mono text-sm">
                              {coil}
                            </span>
                          </div>
                          {!isAssembling && <button onClick={() => handleRemoveCoil(coil)} className="text-[#ff4444] hover:text-[#ff6666] transition-colors">
                              <X className="w-4 h-4" />
                            </button>}
                        </div>)}
                    </div> : <div className="text-center py-4 text-[#a0a0a0] text-sm">
                      Nenhuma bobina escaneada
                    </div>}
                </div>

                {/* Timer */}
                {isAssembling && startTime && <div className="mb-6">
                    <TimerDisplay startTime={startTime} />
                  </div>}

                {/* Assembly Controls */}
                <div className="mb-6">
                  {!isAssembling ? <button onClick={handleStartAssembly} disabled={!canStartAssembly} className={`w-full py-8 rounded-lg font-bold text-2xl transition-colors flex items-center justify-center gap-3 ${canStartAssembly ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                      <Play className="w-8 h-8" />
                      INICIAR MONTAGEM
                    </button> : <button onClick={handleFinishAssembly} className="w-full bg-[#0066ff] text-white py-8 rounded-lg font-bold text-2xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3">
                      <Square className="w-8 h-8" />
                      FINALIZAR MONTAGEM
                    </button>}
                </div>

                {/* Session Counter */}
                <div className="bg-[#1a1a1a] p-6 rounded-lg mb-6 text-center">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Núcleos Montados Nesta Sessão
                  </div>
                  <div className="text-[#00ff88] font-bold text-5xl font-mono">
                    {processedCount}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-3 gap-3">
                  <button onClick={() => setShowPauseDialog(true)} disabled={isAssembling} className={`py-4 rounded-lg font-bold transition-colors flex items-center justify-center gap-2 ${isAssembling ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#ffd700] text-[#1a1a1a] hover:bg-[#ffdd33]'}`}>
                    <Pause className="w-5 h-5" />
                    PAUSAR
                  </button>
                  <button onClick={handleChangeProject} disabled={isAssembling} className={`py-4 rounded-lg font-bold transition-colors ${isAssembling ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#0066ff] text-white hover:bg-[#0055dd]'}`}>
                    TROCAR PROJETO
                  </button>
                  <button onClick={handleFinishSession} disabled={isAssembling} className={`py-4 rounded-lg font-bold transition-colors ${isAssembling ? 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed' : 'bg-[#ff4444] text-white hover:bg-[#dd3333]'}`}>
                    FINALIZAR
                  </button>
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
                      Quantidade de Bobinas por Núcleo
                    </div>
                    <div className="text-white font-bold text-2xl">
                      {selectedProject.specifications.coilsPerCapacitor}
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Disposição do Núcleo
                    </div>
                    <div className="text-white font-bold">Série x Paralelo</div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Calço Lateral
                    </div>
                    <div className="text-white font-bold">Padrão 5mm</div>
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
                    <span className="text-[#a0a0a0]">Status:</span>
                    <span className={`font-bold ${isAssembling ? 'text-[#00ff88]' : 'text-[#ffd700]'}`}>
                      {isAssembling ? 'MONTANDO' : 'AGUARDANDO'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Núcleos Montados:</span>
                    <span className="text-[#00ff88] font-bold text-lg">
                      {processedCount}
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