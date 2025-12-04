import React, { useState } from 'react';
import { ArrowLeft, Plus, Users, Package, TrendingUp } from 'lucide-react';
import { ProgressBar } from '../components/ProgressBar';
import { MOCK_PROJECTS, OPERATORS } from '../data/stations';
import { Project, Operator } from '../types';
interface SoldaEloStationProps {
  onBack: () => void;
}
export function SoldaEloStation({
  onBack
}: SoldaEloStationProps) {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [isOperating, setIsOperating] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  // Filter projects that have fuse links and coils waiting for welding
  const projectsWithFuseLink = MOCK_PROJECTS.filter(p => p.specifications.hasFuseLink && p.producedCoils > p.coilsWithFuseLink);
  const coilsWaitingForFuseLink = selectedProject ? selectedProject.producedCoils - selectedProject.coilsWithFuseLink : 0;
  const handleStartOperation = () => {
    if (selectedProject && selectedOperator) {
      setIsOperating(true);
      setSessionCount(0);
    }
  };
  const handleWeldCoil = () => {
    if (isOperating && selectedProject && coilsWaitingForFuseLink > 0) {
      setSessionCount(prev => prev + 1);
      selectedProject.coilsWithFuseLink += 1;
    }
  };
  const handleFinishSession = () => {
    setIsOperating(false);
    setSessionCount(0);
    setSelectedProject(null);
    setSelectedOperator(null);
  };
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
              <h1 className="text-3xl font-bold mb-1">Solda do Elo Fusível</h1>
              <div className="text-[#a0a0a0] text-sm">
                Soldagem de elo fusível nas bobinas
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
                  Projetos Aguardando Solda
                </h2>

                {projectsWithFuseLink.length === 0 ? <div className="text-center py-8 text-[#a0a0a0]">
                    <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>
                      Nenhum projeto com bobinas aguardando solda de elo fusível
                    </p>
                  </div> : <div className="space-y-3">
                    {projectsWithFuseLink.map(project => {
                const waiting = project.producedCoils - project.coilsWithFuseLink;
                return <button key={`${project.piNumber}-${project.item}`} onClick={() => setSelectedProject(project)} className="w-full bg-[#1a1a1a] p-4 rounded-lg text-left hover:bg-[#2a2a2a] transition-colors border-2 border-[#3a3a3a] hover:border-[#00ff88]">
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-white font-bold font-mono">
                              {project.piNumber}-{project.item}
                            </div>
                            <div className="bg-[#ffd700] text-[#1a1a1a] px-3 py-1 rounded text-xs font-bold">
                              {waiting} AGUARDANDO
                            </div>
                          </div>
                          <div className="text-[#a0a0a0] text-sm mb-1">
                            {project.customerName}
                          </div>
                          <div className="text-white text-sm mb-2">
                            {project.model}
                          </div>
                          <div className="text-xs text-[#a0a0a0]">
                            Soldadas: {project.coilsWithFuseLink} /{' '}
                            {project.producedCoils}
                          </div>
                        </button>;
              })}
                  </div>}
              </div>}

            {/* Operator Selection */}
            {selectedProject && !isOperating && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Selecionar Operador</h2>

                <div>
                  <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                    <Users className="w-5 h-5" />
                    Operador Responsável
                  </label>
                  <div className="grid grid-cols-2 gap-3 mb-6">
                    {OPERATORS.map(operator => <button key={operator.id} onClick={() => setSelectedOperator(operator)} className={`p-4 rounded-lg text-left transition-all ${selectedOperator?.id === operator.id ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                        <div className="font-bold">{operator.name}</div>
                        <div className={`text-xs mt-1 ${selectedOperator?.id === operator.id ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                          {operator.badge}
                        </div>
                      </button>)}
                  </div>

                  <button onClick={handleStartOperation} disabled={!selectedOperator} className={`w-full py-6 rounded-lg font-bold text-xl transition-colors ${selectedOperator ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
                    INICIAR OPERAÇÃO
                  </button>
                </div>
              </div>}

            {/* Operation Controls */}
            {isOperating && selectedProject && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">
                  Operação em Andamento
                </h2>

                {/* Session Counter */}
                <div className="bg-[#1a1a1a] p-8 rounded-lg mb-6 text-center">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Bobinas Soldadas Nesta Sessão
                  </div>
                  <div className="text-[#00ff88] font-bold text-7xl font-mono mb-4">
                    {sessionCount}
                  </div>
                  <div className="text-[#a0a0a0] text-xs">
                    {selectedOperator?.name}
                  </div>
                </div>

                {/* Weld Button */}
                <button onClick={handleWeldCoil} disabled={coilsWaitingForFuseLink === 0} className={`w-full py-12 rounded-lg font-bold text-3xl transition-all active:scale-95 flex items-center justify-center gap-4 mb-4 ${coilsWaitingForFuseLink > 0 ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
                  <Plus className="w-12 h-12" />
                  SOLDAR BOBINA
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
                    <ProgressBar current={selectedProject.coilsWithFuseLink} total={selectedProject.producedCoils} label="Progresso de Solda" color="#ffd700" />
                  </div>
                </div>
              </div>

              {/* Operation Stats */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#00ff88]" />
                  Estatísticas
                </h2>

                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-sm">
                      Bobinas Produzidas
                    </div>
                    <div className="text-white font-bold">
                      {selectedProject.producedCoils}
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-sm">
                      Com Elo Soldado
                    </div>
                    <div className="text-[#00ff88] font-bold">
                      {selectedProject.coilsWithFuseLink}
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-sm">
                      Aguardando Solda
                    </div>
                    <div className="text-[#ffd700] font-bold">
                      {coilsWaitingForFuseLink}
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <div className="text-[#a0a0a0] text-sm">Progresso</div>
                    <div className="text-[#00ff88] font-bold text-lg">
                      {Math.round(selectedProject.coilsWithFuseLink / selectedProject.producedCoils * 100)}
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