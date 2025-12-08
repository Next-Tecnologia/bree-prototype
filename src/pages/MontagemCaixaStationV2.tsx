import React, { useState } from 'react';
import { ArrowLeft, Package, ScanLine, CheckCircle, AlertTriangle, Plus, Minus } from 'lucide-react';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { ProjectMonitor } from '../components/ProjectMonitor';
import { MOCK_PROJECTS } from '../data/stations';
import { Project } from '../types';
interface MontagemCaixaStationV2Props {
  onBack: () => void;
}
type FlowStep = 'select-project' | 'operation';
export function MontagemCaixaStationV2({
  onBack
}: MontagemCaixaStationV2Props) {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-project');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [coreInput, setCoreInput] = useState('');
  const [assemblyCount, setAssemblyCount] = useState(0);
  const [sessionStartTime] = useState<Date>(new Date());
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  // Mock: projects with cores ready for box assembly
  const projectsWithCores = MOCK_PROJECTS.filter(p => p.status === 'in-progress');
  const handleCoreScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (coreInput.trim()) {
      const coreCode = coreInput.trim();
      // Verify if core belongs to a project (mock validation)
      const parts = coreCode.split('-');
      if (parts.length >= 2) {
        const project = projectsWithCores.find(p => p.piNumber === parts[0] && p.item === parts[1]);
        if (project) {
          setSelectedProject(project);
          setVerificationStatus('valid');
          setFlowStep('operation');
          setAssemblyCount(0);
          setCoreInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        } else {
          setVerificationStatus('invalid');
          setTimeout(() => {
            setVerificationStatus('idle');
            setCoreInput('');
          }, 3000);
        }
      } else {
        setVerificationStatus('invalid');
        setTimeout(() => {
          setVerificationStatus('idle');
          setCoreInput('');
        }, 3000);
      }
    }
  };
  const handleNewProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (coreInput.trim()) {
      const coreCode = coreInput.trim();
      // Verify if core belongs to a project
      const parts = coreCode.split('-');
      if (parts.length >= 2) {
        const project = projectsWithCores.find(p => p.piNumber === parts[0] && p.item === parts[1]);
        if (project) {
          setSelectedProject(project);
          setVerificationStatus('valid');
          setAssemblyCount(0);
          setCoreInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        } else {
          setVerificationStatus('invalid');
          setTimeout(() => {
            setVerificationStatus('idle');
            setCoreInput('');
          }, 3000);
        }
      }
    }
  };
  const handleIncrement = () => {
    setAssemblyCount(prev => prev + 1);
  };
  const handleDecrement = () => {
    if (assemblyCount > 0) {
      // In real app: show justification dialog
      const reason = prompt('Justifique a redução:');
      if (reason) {
        setAssemblyCount(prev => prev - 1);
      }
    }
  };
  const handleFinishSession = () => {
    setFlowStep('select-project');
    setSelectedProject(null);
    setAssemblyCount(0);
  };
  // Mock calculations
  const elapsedHours = (Date.now() - sessionStartTime.getTime()) / 1000 / 3600;
  const currentRate = assemblyCount > 0 && elapsedHours > 0 ? assemblyCount / elapsedHours : 0;
  const targetRate = 3.33; // 3.33 assemblies per hour (18 min per assembly)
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
              <h1 className="text-3xl font-bold mb-1">Montagem na Caixa</h1>
              <div className="text-[#a0a0a0] text-sm">
                Montagem final do capacitor na caixa metálica
              </div>
            </div>
          </div>
        </div>

        {/* STEP 1: Select Project */}
        {flowStep === 'select-project' && <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <Package className="w-6 h-6 text-[#00ff88]" />
                1. Selecionar Projeto
              </h2>

              {/* Scan Input */}
              <form onSubmit={handleCoreScan} className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Escaneie ou Digite o Código
                </label>
                <div className="flex gap-2">
                  <input type="text" value={coreInput} onChange={e => setCoreInput(e.target.value)} placeholder="PI-Item (ex: 55879-01)" className="flex-1 bg-[#1a1a1a] text-white px-4 py-4 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-lg" autoFocus />
                  <button type="submit" className="bg-[#00ff88] text-[#1a1a1a] px-8 py-4 rounded-lg font-bold hover:bg-[#00dd77] transition-colors">
                    CONFIRMAR
                  </button>
                </div>
              </form>

              {/* Verification Status */}
              {verificationStatus === 'valid' && <div className="mb-6 bg-[#00ff88] bg-opacity-10 border border-[#00ff88] p-3 rounded-lg flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-[#00ff88]" />
                  <span className="text-[#00ff88] font-bold">
                    Projeto verificado com sucesso!
                  </span>
                </div>}
              {verificationStatus === 'invalid' && <div className="mb-6 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
                  <span className="text-[#ff4444] font-bold">
                    Código inválido ou projeto não encontrado!
                  </span>
                </div>}

              <button onClick={onBack} className="w-full bg-[#4a4a4a] text-white py-4 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
                VOLTAR
              </button>
            </div>
          </div>}

        {/* STEP 2: Operation */}
        {flowStep === 'operation' && selectedProject && <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Operation Card */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Operação</h2>

                {/* Counter */}
                <div className="bg-[#1a1a1a] p-8 rounded-lg mb-6 text-center">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    Contador de Montagens
                  </div>
                  <div className="text-[#00ff88] font-bold text-7xl font-mono mb-4">
                    {assemblyCount}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <button onClick={handleDecrement} disabled={assemblyCount === 0} className={`py-4 rounded-lg font-bold text-xl transition-colors flex items-center justify-center gap-2 ${assemblyCount > 0 ? 'bg-[#ff4444] text-white hover:bg-[#dd3333]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                      <Minus className="w-6 h-6" />
                      REDUZIR
                    </button>
                    <button onClick={handleIncrement} className="bg-[#00ff88] text-[#1a1a1a] py-4 rounded-lg font-bold text-xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-2">
                      <Plus className="w-6 h-6" />
                      ADICIONAR
                    </button>
                  </div>
                </div>

                {/* New Project Input */}
                <form onSubmit={handleNewProject} className="mb-6">
                  <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-2">
                    <ScanLine className="w-5 h-5" />
                    Escaneie ou Digite Novo Projeto
                  </label>
                  <div className="flex gap-2">
                    <input type="text" value={coreInput} onChange={e => setCoreInput(e.target.value)} placeholder="PI-Item (ex: 55879-01)" className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono" />
                    <button type="submit" className="bg-[#00ff88] text-[#1a1a1a] px-6 py-3 rounded-lg font-bold hover:bg-[#00dd77] transition-colors">
                      TROCAR
                    </button>
                  </div>
                </form>

                {/* Verification Status */}
                {verificationStatus === 'valid' && <div className="mb-6 bg-[#00ff88] bg-opacity-10 border border-[#00ff88] p-3 rounded-lg flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-[#00ff88]" />
                    <span className="text-[#00ff88] font-bold">
                      Projeto verificado com sucesso!
                    </span>
                  </div>}
                {verificationStatus === 'invalid' && <div className="mb-6 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
                    <span className="text-[#ff4444] font-bold">
                      Projeto não encontrado!
                    </span>
                  </div>}

                <button onClick={handleFinishSession} className="w-full bg-[#ff4444] text-white py-4 rounded-lg font-bold hover:bg-[#dd3333] transition-colors">
                  FINALIZAR SESSÃO
                </button>
              </div>

              {/* Statistics */}
              <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Estatísticas</h2>
                <div className="grid grid-cols-2 gap-4">
                  <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
                  <ProjectMonitor completed={assemblyCount} total={50} />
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
                      Dimensões da Caixa
                    </div>
                    <div className="text-white font-bold">
                      300 x 200 x 150 mm
                    </div>
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg">
                    <div className="text-[#a0a0a0] text-xs mb-1">
                      Altura da Alça
                    </div>
                    <div className="text-white font-bold">80 mm</div>
                  </div>
                </div>
              </div>

              <div className="bg-[#2a2a2a] p-4 rounded-lg">
                <div className="text-[#a0a0a0] text-sm mb-2">Sessão Atual</div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Montagens:</span>
                    <span className="text-[#00ff88] font-bold text-lg">
                      {assemblyCount}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Tempo Padrão:</span>
                    <span className="text-white font-bold">18 min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#a0a0a0]">Meta/Hora:</span>
                    <span className="text-white font-bold">3.3 unid.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>}
      </div>
    </div>;
}