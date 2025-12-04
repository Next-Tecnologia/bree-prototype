import React, { useState } from 'react';
import { ArrowLeft, Plus, Users, Package, TrendingUp, Hash } from 'lucide-react';
import { ProgressBar } from '../components/ProgressBar';
import { MOCK_PROJECTS, OPERATORS } from '../data/stations';
import { Project, Operator } from '../types';
interface MontagemNucleoStationProps {
  onBack: () => void;
}
export function MontagemNucleoStation({
  onBack
}: MontagemNucleoStationProps) {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [isOperating, setIsOperating] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [currentSequence, setCurrentSequence] = useState(1);
  const [coilCodes, setCoilCodes] = useState<string[]>([]);
  const [coilInput, setCoilInput] = useState('');
  // Mock: coils ready for assembly (coils with fuse link welded)
  const coilsReadyForAssembly = selectedProject ? selectedProject.coilsWithFuseLink : 0;
  // Mock: cores already assembled (simplified calculation)
  const coresAssembled = selectedProject ? Math.floor(selectedProject.coilsWithFuseLink * 0.6 / selectedProject.specifications.coilsPerCapacitor) : 0;
  const coilsNeededForCore = selectedProject ? selectedProject.specifications.coilsPerCapacitor : 0;
  const handleStartOperation = () => {
    if (selectedProject && selectedOperator) {
      setIsOperating(true);
      setSessionCount(0);
      // Get next sequence number (mock)
      setCurrentSequence(coresAssembled + 1);
      setCoilCodes([]);
    }
  };
  const handleAddCoilCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (coilInput.trim() && coilCodes.length < coilsNeededForCore) {
      setCoilCodes([...coilCodes, coilInput.trim()]);
      setCoilInput('');
    }
  };
  const handleAssembleCore = () => {
    if (isOperating && selectedProject) {
      setSessionCount(prev => prev + 1);
      setCurrentSequence(prev => prev + 1);
      setCoilCodes([]);
      // In real app, would create WorkItem with PI-item/sequence
    }
  };
  const handleFinishSession = () => {
    setIsOperating(false);
    setSessionCount(0);
    setSelectedProject(null);
    setSelectedOperator(null);
    setCoilCodes([]);
  };
  // Filter projects that have coils ready for assembly
  const projectsWithCoilsReady = MOCK_PROJECTS.filter(p => p.coilsWithFuseLink >= p.specifications.coilsPerCapacitor);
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
              <h1 className="text-3xl font-bold mb-1">Montagem do Núcleo</h1>
              <div className="text-[#a0a0a0] text-sm">
                Agrupamento de bobinas e atribuição de número sequencial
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
                  Projetos com Bobinas Prontas
                </h2>

                {projectsWithCoilsReady.length === 0 ? <div className="text-center py-8 text-[#a0a0a0]">
                    <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>Nenhum projeto com bobinas prontas para montagem</p>
                  </div> : <div className="space-y-3">
                    {projectsWithCoilsReady.map(project => {
                const ready = project.coilsWithFuseLink;
                const coresCanMake = Math.floor(ready / project.specifications.coilsPerCapacitor);
                return <button key={`${project.piNumber}-${project.item}`} onClick={() => setSelectedProject(project)} className="w-full bg-[#1a1a1a] p-4 rounded-lg text-left hover:bg-[#2a2a2a] transition-colors border-2 border-[#3a3a3a] hover:border-[#00ff88]">
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-white font-bold font-mono">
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
                            {ready} bobinas prontas •{' '}
                            {project.specifications.coilsPerCapacitor}{' '}
                            bobinas/núcleo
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
                  Montagem em Andamento
                </h2>

                {/* Current Capacitor ID */}
                <div className="bg-[#1a1a1a] p-6 rounded-lg mb-6 text-center border-2 border-[#00ff88]">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Capacitor Atual
                  </div>
                  <div className="text-[#00ff88] font-bold text-4xl font-mono">
                    {selectedProject.piNumber}-{selectedProject.item}/
                    {currentSequence.toString().padStart(3, '0')}
                  </div>
                </div>

                {/* Coil Codes Input (Optional) */}
                <div className="bg-[#1a1a1a] p-6 rounded-lg mb-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold">
                      Códigos das Bobinas (Opcional)
                    </h3>
                    <div className="text-[#a0a0a0] text-sm">
                      {coilCodes.length} / {coilsNeededForCore}
                    </div>
                  </div>

                  <form onSubmit={handleAddCoilCode} className="mb-4">
                    <input type="text" value={coilInput} onChange={e => setCoilInput(e.target.value)} placeholder="Escaneie código da bobina" className="w-full bg-[#2a2a2a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-sm" disabled={coilCodes.length >= coilsNeededForCore} />
                  </form>

                  {coilCodes.length > 0 && <div className="space-y-2">
                      {coilCodes.map((code, index) => <div key={index} className="flex items-center gap-2 bg-[#2a2a2a] px-3 py-2 rounded text-sm">
                          <Hash className="w-4 h-4 text-[#00ff88]" />
                          <span className="text-white font-mono">{code}</span>
                        </div>)}
                    </div>}
                </div>

                {/* Assemble Button */}
                <button onClick={handleAssembleCore} className="w-full bg-[#00ff88] text-[#1a1a1a] py-12 rounded-lg font-bold text-3xl hover:bg-[#00dd77] transition-all active:scale-95 flex items-center justify-center gap-4 mb-4">
                  <Plus className="w-12 h-12" />
                  MONTAR NÚCLEO
                </button>

                {/* Session Counter */}
                <div className="bg-[#1a1a1a] p-4 rounded-lg mb-4 text-center">
                  <div className="text-[#a0a0a0] text-xs mb-1">
                    Núcleos Montados Nesta Sessão
                  </div>
                  <div className="text-[#00ff88] font-bold text-3xl font-mono">
                    {sessionCount}
                  </div>
                </div>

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
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Bobinas por Núcleo
                    </div>
                    <div className="text-white font-bold text-2xl">
                      {selectedProject.specifications.coilsPerCapacitor}
                    </div>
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
                      Bobinas Prontas
                    </div>
                    <div className="text-[#00ff88] font-bold">
                      {coilsReadyForAssembly}
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-sm">
                      Núcleos Montados
                    </div>
                    <div className="text-white font-bold">{coresAssembled}</div>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-sm">
                      Núcleos Possíveis
                    </div>
                    <div className="text-[#ffd700] font-bold">
                      {Math.floor(coilsReadyForAssembly / selectedProject.specifications.coilsPerCapacitor)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <div className="text-[#a0a0a0] text-sm">
                      Próximo Sequencial
                    </div>
                    <div className="text-[#00ff88] font-bold font-mono">
                      {currentSequence.toString().padStart(3, '0')}
                    </div>
                  </div>
                </div>
              </div>
            </div>}
        </div>
      </div>
    </div>;
}