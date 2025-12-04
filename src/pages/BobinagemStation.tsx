import React, { useState } from 'react';
import { ArrowLeft, Plus, Users, Cpu, Package, TrendingUp } from 'lucide-react';
import { ProgressBar } from '../components/ProgressBar';
import { MOCK_PROJECTS, OPERATORS, MACHINES } from '../data/stations';
import { Project, Operator, Machine } from '../types';
interface BobinagemStationProps {
  onBack: () => void;
}
export function BobinagemStation({
  onBack
}: BobinagemStationProps) {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [isProducing, setIsProducing] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [projectCode, setProjectCode] = useState('');
  const handleProjectScan = (e: React.FormEvent) => {
    e.preventDefault();
    // Parse PI-item format (e.g., "55879-01")
    const parts = projectCode.split('-');
    if (parts.length === 2) {
      const project = MOCK_PROJECTS.find(p => p.piNumber === parts[0] && p.item === parts[1]);
      if (project) {
        setSelectedProject(project);
        setProjectCode('');
      }
    }
  };
  const handleStartProduction = () => {
    if (selectedProject && selectedOperator && selectedMachine) {
      setIsProducing(true);
      setSessionCount(0);
    }
  };
  const handleIncrementCoil = () => {
    if (isProducing && selectedProject) {
      setSessionCount(prev => prev + 1);
      selectedProject.producedCoils += 1;
    }
  };
  const handleFinishSession = () => {
    setIsProducing(false);
    setSessionCount(0);
    setSelectedProject(null);
    setSelectedOperator(null);
    setSelectedMachine(null);
  };
  const availableMachines = MACHINES.filter(m => m.status === 'available' || m.status === 'in-use');
  return <div className="min-h-screen bg-[#1a1a1a] p-6">
      <div className="max-w-6xl mx-auto">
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Setup */}
          <div className="lg:col-span-2 space-y-6">
            {/* Project Selection */}
            {!selectedProject && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                  <Package className="w-6 h-6 text-[#00ff88]" />
                  Selecionar Projeto
                </h2>

                <form onSubmit={handleProjectScan} className="mb-6">
                  <input type="text" value={projectCode} onChange={e => setProjectCode(e.target.value)} placeholder="Escaneie ou digite PI-Item (ex: 55879-01)" className="w-full bg-[#1a1a1a] text-white text-xl px-6 py-4 rounded-lg border-2 border-[#4a4a4a] focus:border-[#00ff88] focus:outline-none font-mono mb-4" autoFocus />
                  <button type="submit" className="w-full bg-[#00ff88] text-[#1a1a1a] py-4 rounded-lg font-bold text-lg hover:bg-[#00dd77] transition-colors">
                    CONFIRMAR PROJETO
                  </button>
                </form>

                <div className="space-y-3">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Projetos em Andamento:
                  </div>
                  {MOCK_PROJECTS.filter(p => p.status === 'in-progress').map(project => <button key={`${project.piNumber}-${project.item}`} onClick={() => setSelectedProject(project)} className="w-full bg-[#1a1a1a] p-4 rounded-lg text-left hover:bg-[#2a2a2a] transition-colors border-2 border-[#3a3a3a] hover:border-[#00ff88]">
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
              </div>}

            {/* Operator & Machine Selection */}
            {selectedProject && !isProducing && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Configuração</h2>

                <div className="space-y-6">
                  {/* Operator Selection */}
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

                  {/* Machine Selection */}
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

                  <button onClick={handleStartProduction} disabled={!selectedOperator || !selectedMachine} className={`w-full py-6 rounded-lg font-bold text-xl transition-colors ${selectedOperator && selectedMachine ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
                    INICIAR PRODUÇÃO
                  </button>
                </div>
              </div>}

            {/* Production Controls */}
            {isProducing && selectedProject && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">
                  Produção em Andamento
                </h2>

                {/* Session Counter */}
                <div className="bg-[#1a1a1a] p-8 rounded-lg mb-6 text-center">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Bobinas Produzidas Nesta Sessão
                  </div>
                  <div className="text-[#00ff88] font-bold text-7xl font-mono mb-4">
                    {sessionCount}
                  </div>
                  <div className="text-[#a0a0a0] text-xs">
                    {selectedOperator?.name} • {selectedMachine?.name}
                  </div>
                </div>

                {/* Increment Button */}
                <button onClick={handleIncrementCoil} className="w-full bg-[#00ff88] text-[#1a1a1a] py-12 rounded-lg font-bold text-3xl hover:bg-[#00dd77] transition-all active:scale-95 flex items-center justify-center gap-4 mb-4">
                  <Plus className="w-12 h-12" />
                  REGISTRAR BOBINA
                </button>

                <button onClick={handleFinishSession} className="w-full bg-[#ff4444] text-white py-4 rounded-lg font-bold text-lg hover:bg-[#dd3333] transition-colors">
                  FINALIZAR SESSÃO
                </button>
              </div>}
          </div>

          {/* Right Column - Project Info */}
          {selectedProject && <div className="space-y-6">
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">
                  Informações do Projeto
                </h2>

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
                    <div className="text-[#a0a0a0] text-xs mb-1">Modelo</div>
                    <div className="text-white font-bold">
                      {selectedProject.model}
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <ProgressBar current={selectedProject.producedCoils} total={selectedProject.totalCoils} label="Progresso Total" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#1a1a1a] p-4 rounded-lg">
                      <div className="text-[#a0a0a0] text-xs mb-1">Tensão</div>
                      <div className="text-white font-bold">
                        {selectedProject.specifications.voltage}
                      </div>
                    </div>
                    <div className="bg-[#1a1a1a] p-4 rounded-lg">
                      <div className="text-[#a0a0a0] text-xs mb-1">
                        Capacitância
                      </div>
                      <div className="text-white font-bold">
                        {selectedProject.specifications.capacitance}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Bobinas por Capacitor
                    </div>
                    <div className="text-white font-bold text-2xl">
                      {selectedProject.specifications.coilsPerCapacitor}
                    </div>
                  </div>
                </div>
              </div>

              {/* Production Stats */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#00ff88]" />
                  Estatísticas
                </h2>

                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-sm">
                      Capacitores Completos
                    </div>
                    <div className="text-white font-bold">
                      {Math.floor(selectedProject.producedCoils / selectedProject.specifications.coilsPerCapacitor)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-sm">
                      Bobinas Restantes
                    </div>
                    <div className="text-white font-bold">
                      {selectedProject.totalCoils - selectedProject.producedCoils}
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <div className="text-[#a0a0a0] text-sm">Progresso</div>
                    <div className="text-[#00ff88] font-bold text-lg">
                      {Math.round(selectedProject.producedCoils / selectedProject.totalCoils * 100)}
                      %
                    </div>
                  </div>
                </div>
              </div>
            </div>}
        </div>
      </div>
    </div>;
}