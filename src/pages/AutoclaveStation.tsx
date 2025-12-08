import React, { useState } from 'react';
import { ArrowLeft, Cpu, Package, Play, Square, ScanLine, CheckCircle, AlertTriangle, X, ExternalLink } from 'lucide-react';
import { MOCK_PROJECTS } from '../data/stations';
import { Project, Machine } from '../types';
interface AutoclaveStationProps {
  onBack: () => void;
}
type FlowStep = 'select-machine' | 'select-projects' | 'operation';
type OperationType = 'impregnation' | 'drying';
const AUTOCLAVE_MACHINES: Machine[] = [{
  id: 'autoclave1',
  name: 'Autoclave 1',
  type: 'Autoclave',
  status: 'available'
}, {
  id: 'autoclave2',
  name: 'Autoclave 2',
  type: 'Autoclave',
  status: 'available'
}, {
  id: 'autoclave3',
  name: 'Autoclave 3',
  type: 'Autoclave',
  status: 'available'
}];
export function AutoclaveStation({
  onBack
}: AutoclaveStationProps) {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-machine');
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [selectedProjects, setSelectedProjects] = useState<Project[]>([]);
  const [operationType, setOperationType] = useState<OperationType>('impregnation');
  const [capacitorInput, setCapacitorInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const projectsAvailable = MOCK_PROJECTS.filter(p => p.status === 'in-progress');
  const handleMachineNext = () => {
    if (selectedMachine) {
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
      setIsProcessing(true);
      setFlowStep('operation');
    }
  };
  const handleStartOperation = () => {
    window.open('https://saas.example.com/autoclave', '_blank');
  };
  const handleFinishProcess = () => {
    setFlowStep('select-machine');
    setSelectedMachine(null);
    setSelectedProjects([]);
    setIsProcessing(false);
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
              <h1 className="text-3xl font-bold mb-1">Autoclave</h1>
              <div className="text-[#a0a0a0] text-sm">
                Impregnação e secagem de capacitores
              </div>
            </div>
          </div>
        </div>

        {/* STEP 1: Select Machine */}
        {flowStep === 'select-machine' && <div className="max-w-4xl mx-auto">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-2xl font-bold mb-6">1. Selecionar Máquina</h2>

              <div>
                <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                  <Cpu className="w-5 h-5" />
                  Autoclave
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {AUTOCLAVE_MACHINES.map(machine => <button key={machine.id} onClick={() => setSelectedMachine(machine)} className={`p-6 rounded-lg text-center transition-all ${selectedMachine?.id === machine.id ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                      <div className="font-bold text-xl">{machine.name}</div>
                    </button>)}
                </div>

                <button onClick={handleMachineNext} disabled={!selectedMachine} className={`w-full mt-6 py-6 rounded-lg font-bold text-xl transition-colors ${selectedMachine ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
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
                  Máquina:{' '}
                  <span className="text-white font-bold">
                    {selectedMachine?.name}
                  </span>
                </div>
              </div>

              {/* Operation Type */}
              <div className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-3 block">
                  Tipo de Operação
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => setOperationType('impregnation')} className={`p-4 rounded-lg font-bold transition-all ${operationType === 'impregnation' ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                    IMPREGNAÇÃO
                  </button>
                  <button onClick={() => setOperationType('drying')} className={`p-4 rounded-lg font-bold transition-all ${operationType === 'drying' ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                    SECAGEM
                  </button>
                </div>
              </div>

              {/* Capacitor Scanner */}
              <form onSubmit={handleCapacitorScan} className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Escaneie ou Digite Código dos Capacitores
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
                <button onClick={() => setFlowStep('select-machine')} className="bg-[#4a4a4a] text-white py-4 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
                  VOLTAR
                </button>
                <button onClick={handleStartProcess} disabled={selectedProjects.length === 0} className={`py-4 rounded-lg font-bold transition-colors ${selectedProjects.length > 0 ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
                  INICIAR PROCESSO
                </button>
              </div>
            </div>
          </div>}

        {/* STEP 3: Operation */}
        {flowStep === 'operation' && <div className="max-w-4xl mx-auto">
            <div className="bg-[#2a2a2a] p-8 rounded-lg text-center">
              <h2 className="text-3xl font-bold mb-6">Processo em Andamento</h2>

              <div className="bg-[#1a1a1a] p-6 rounded-lg mb-8">
                <div className="text-[#a0a0a0] text-sm mb-4">
                  Tipo de Operação
                </div>
                <div className="text-[#00ff88] font-bold text-2xl mb-6">
                  {operationType === 'impregnation' ? 'IMPREGNAÇÃO' : 'SECAGEM'}
                </div>

                <div className="text-[#a0a0a0] text-sm mb-2">
                  Capacitores no Processo
                </div>
                <div className="text-white font-bold text-4xl mb-6">
                  {selectedProjects.length}
                </div>

                <div className="text-[#a0a0a0] text-sm mb-2">Máquina</div>
                <div className="text-white font-bold">
                  {selectedMachine?.name}
                </div>
              </div>

              {/* SaaS Message */}
              <div className="bg-[#0066ff] bg-opacity-10 border-2 border-[#0066ff] p-6 rounded-lg mb-8">
                <div className="text-[#0066ff] font-bold text-lg mb-3">
                  Continue o Controle do Processo pelo SaaS
                </div>
                <p className="text-[#a0a0a0] text-sm mb-4">
                  O monitoramento detalhado e controle de temperatura/pressão
                  deve ser feito através do sistema SaaS especializado.
                </p>
                <button onClick={handleStartOperation} className="bg-[#0066ff] text-white px-6 py-3 rounded-lg font-bold hover:bg-[#0055dd] transition-colors inline-flex items-center gap-2">
                  <ExternalLink className="w-5 h-5" />
                  ABRIR SISTEMA DE CONTROLE
                </button>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-4">
                <button onClick={() => setIsProcessing(false)} className="bg-[#ffd700] text-[#1a1a1a] py-6 rounded-lg font-bold text-xl hover:bg-[#ffdd33] transition-colors flex items-center justify-center gap-3">
                  <Play className="w-6 h-6" />
                  INÍCIO DO PROCESSO
                </button>
                <button onClick={handleFinishProcess} className="bg-[#00ff88] text-[#1a1a1a] py-6 rounded-lg font-bold text-xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-3">
                  <Square className="w-6 h-6" />
                  FIM DO PROCESSO
                </button>
              </div>
            </div>
          </div>}
      </div>
    </div>;
}