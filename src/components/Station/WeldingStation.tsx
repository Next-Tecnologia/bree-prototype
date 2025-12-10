import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, ScanLine, CheckCircle, AlertTriangle } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { StationLayout } from '../Layout/StationLayout';
import { TimerDisplay } from '../TimerDisplay';
import { RhythmMonitor } from '../RhythmMonitor';
import { ProjectMonitor } from '../ProjectMonitor';
import { MOCK_PROJECTS } from '../../data/stations';
import { Project } from '../../types';

interface WeldingStationProps {
  title: string;
  stationId: string;
  inputLabel: string;
  unitLabel: string;
  projectFilter?: (p: Project) => boolean;
  useScannerForSelection?: boolean;
  requireManualStart?: boolean;
}

export function WeldingStation({ title, stationId, inputLabel, unitLabel, projectFilter, useScannerForSelection, requireManualStart }: WeldingStationProps) {
  const logic = useStationLogic();
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Local State
  const [processedCount, setProcessedCount] = useState(0);
  const [isWelding, setIsWelding] = useState(false);
  
  const [itemInput, setItemInput] = useState('');
  const [currentItem, setCurrentItem] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');

  // Filter projects
  const projectsToDisplay = projectFilter ? MOCK_PROJECTS.filter(projectFilter) : MOCK_PROJECTS.filter(p => p.status === 'in-progress');

  // Focus management
  useEffect(() => {
    if (logic.flowStep === 'operation' && !logic.isPaused) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [logic.flowStep, logic.isPaused]);

  // Reset local state on project change
  useEffect(() => {
    setProcessedCount(0);
    setIsWelding(false);
    setCurrentItem(null);
    logic.stopTimer();
  }, [logic.selectedProject]);

  // Auto-start when coming from scanner selection
  useEffect(() => {
    if (logic.scannedItemCode && !isWelding && logic.flowStep === 'operation') {
      // Inicia automaticamente com o código escaneado
      setCurrentItem(logic.scannedItemCode);
      setIsWelding(true);
      logic.resetTimer();
    }
  }, [logic.scannedItemCode, logic.flowStep]);

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (logic.isPaused) return;

    const scannedCode = itemInput.trim();
    if (!scannedCode) return;

    // Validação: aceita qualquer código não vazio por enquanto (pode ajustar depois)
    const isValid = true; // Aceita todos os códigos para testar
    
    if (isValid) {
      if (requireManualStart) {
        // Modo manual: apenas registra o código, não inicia
        if (isWelding) {
          // Se já está soldando, finaliza atual e registra próximo
          setProcessedCount(prev => prev + 1);
          setCurrentItem(scannedCode);
          setVerificationStatus('valid');
          logic.resetTimer();
          setItemInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        } else {
          // Apenas registra o código (não inicia)
          setCurrentItem(scannedCode);
          setVerificationStatus('valid');
          setItemInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        }
      } else {
        // Modo automático (padrão)
        if (isWelding) {
          // Já está soldando - finaliza atual e inicia próximo automaticamente
          setProcessedCount(prev => prev + 1);
          setCurrentItem(scannedCode);
          setVerificationStatus('valid');
          logic.resetTimer(); // Reset timer para novo item
          setItemInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        } else {
          // Não está soldando - inicia automaticamente
          setCurrentItem(scannedCode);
          setIsWelding(true);
          setVerificationStatus('valid');
          logic.resetTimer();
          setItemInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
        }
      }
    } else {
      // Código inválido
      setVerificationStatus('invalid');
      setTimeout(() => {
        setVerificationStatus('idle');
        setItemInput('');
      }, 3000);
    }
  };

  const handleManualStart = () => {
    if (logic.isPaused) return;
    setIsWelding(true);
    logic.resetTimer();
  };

  const handleFinish = () => {
    setIsWelding(false);
    setProcessedCount(prev => prev + 1);
    setCurrentItem(null);
    logic.stopTimer();
  };

  // Calculations
  const totalSeconds = logic.getElapsedSeconds();
  const currentRate = 0; 
  const targetRate = 5;
  const waitingCount = logic.selectedProject ? logic.selectedProject.totalCoils - (logic.selectedProject.producedCoils || 0) : 0; 

  const Metrics = (
    <>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
      </div>
      
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <ProjectMonitor 
            label={`Produção (${unitLabel})`}
            type="coils"
            completed={processedCount} 
            total={logic.selectedProject?.totalCoils || 0} 
         />
      </div>

      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <div className="flex flex-col h-full justify-between">
            <div className="text-[#a0a0a0] text-xs uppercase tracking-wide">Fila de Espera</div>
            <div className="flex items-center gap-2">
                <div className="text-[#ffd700] font-bold text-3xl font-mono">{Math.max(0, waitingCount - processedCount)}</div>
                <span className="text-[#555] text-sm">{unitLabel}</span>
            </div>
            <div className="h-2 bg-[#2a2a2a] rounded-full overflow-hidden">
                <div className="h-full bg-[#ffd700]" style={{ width: '50%' }}></div>
            </div>
         </div>
      </div>
    </>
  );

  return (
    <StationLayout 
      title={title} 
      stationId={stationId} 
      logic={logic}
      metrics={Metrics}
      projects={projectsToDisplay}
      hideMachineSelection={true}
      useScannerForSelection={useScannerForSelection}
    >
        <div className={`flex-1 bg-[#2a2a2a] rounded-2xl border ${logic.isPaused ? 'border-[#ffd700]' : isWelding ? 'border-[#0066ff] shadow-[0_0_30px_rgba(0,102,255,0.2)]' : 'border-[#3a3a3a]'} p-6 flex flex-col overflow-hidden relative transition-all h-full`}>
            
            {/* Header: Timer */}
            <div className="flex justify-between items-start mb-6">
               <TimerDisplay startTime={logic.startTime} initialSeconds={logic.accumulatedTime} />
               <div className="text-right">
                  <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">Status Operacional</div>
                  <div className={`text-xl font-bold px-4 py-2 rounded-lg border ${isWelding ? 'bg-[#0066ff]/20 text-[#0066ff] border-[#0066ff]/50' : 'bg-[#3a3a3a] text-[#a0a0a0] border-[#444]'}`}>
                     {isWelding ? 'EM PROCESSO' : 'AGUARDANDO'}
                  </div>
               </div>
            </div>

            {/* Content */}
            <div className="flex-1 flex flex-col items-center justify-center gap-8">
               
               {/* Current Item */}
               {currentItem ? (
                  <div className="text-center animate-fade-in">
                     <div className="text-[#a0a0a0] text-sm mb-2">ITEM SELECIONADO</div>
                     <div className="text-4xl font-mono text-[#00ff88] font-bold tracking-wider">{currentItem}</div>
                  </div>
               ) : (
                  <div className="text-center opacity-50">
                     <ScanLine className="w-16 h-16 mx-auto mb-4 text-[#a0a0a0]" />
                     <div className="text-xl">Aguardando Leitura</div>
                  </div>
               )}

               {/* Buttons */}
               {!isWelding && requireManualStart ? (
                  <button 
                     onClick={handleManualStart}
                     disabled={logic.isPaused}
                     className={`w-full max-w-lg py-8 rounded-2xl font-bold text-3xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl ${
                        logic.isPaused ? 'bg-[#333] text-[#555] cursor-not-allowed' : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] hover:shadow-[0_0_40px_rgba(0,255,136,0.4)]'
                     }`}
                  >
                     <Play className="w-10 h-10" /> INICIAR PROCESSO
                  </button>
               ) : isWelding ? (
                  <button 
                     onClick={handleFinish}
                     className="w-full max-w-lg py-8 rounded-2xl font-bold text-3xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl bg-[#0066ff] text-white hover:bg-[#0055dd] hover:shadow-[0_0_40px_rgba(0,102,255,0.4)] animate-pulse"
                  >
                     <Square className="w-10 h-10" /> FINALIZAR
                  </button>
               ) : null}

               {/* Verification */}
               {verificationStatus === 'valid' && (
                  <div className="flex items-center gap-2 text-[#00ff88] bg-[#00ff88]/10 px-4 py-2 rounded-lg animate-fade-in">
                     <CheckCircle className="w-5 h-5" /> Item Verificado
                  </div>
               )}
               {verificationStatus === 'invalid' && (
                  <div className="flex items-center gap-2 text-[#ff4444] bg-[#ff4444]/10 px-4 py-2 rounded-lg animate-fade-in">
                     <AlertTriangle className="w-5 h-5" /> Código Inválido
                  </div>
               )}
            </div>

            {/* Footer: Scanner */}
            <div className="mt-8 w-full max-w-md mx-auto">
               <form onSubmit={handleScan} className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                     <ScanLine className={`h-5 w-5 ${logic.isPaused ? 'text-[#444]' : 'text-[#00ff88] animate-pulse'}`} />
                  </div>
                  <input 
                     ref={inputRef}
                     type="text" 
                     value={itemInput} 
                     onChange={e => setItemInput(e.target.value)} 
                     placeholder={logic.isPaused ? "Pausado" : isWelding ? `Escanear próximo ${inputLabel}...` : `Escanear ${inputLabel}...`}
                     disabled={logic.isPaused}
                     className={`w-full bg-[#1a1a1a] border-2 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-1 transition-all font-mono ${
                     logic.isPaused
                        ? 'border-[#333] cursor-not-allowed text-[#555]' 
                        : 'border-[#333] group-hover:border-[#444] focus:border-[#00ff88] focus:ring-[#00ff88]'
                     }`}
                     autoFocus
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs text-[#555]">
                      {logic.isPaused ? '[Pausado]' : '[Scanner Ativo]'}
                  </div>
               </form>
            </div>
        </div>
    </StationLayout>
  );
}
