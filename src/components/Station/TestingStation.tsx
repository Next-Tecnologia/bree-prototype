import React, { useState, useRef, useEffect } from 'react';
import { Play, CheckCircle, XCircle, ScanLine, AlertTriangle } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { StationLayout } from '../Layout/StationLayout';
import { TimerDisplay } from '../TimerDisplay';
import { RhythmMonitor } from '../RhythmMonitor';
import { ProjectMonitor } from '../ProjectMonitor';
import { MOCK_PROJECTS } from '../../data/stations';
import { Project } from '../../types';

interface TestingStationProps {
  title: string;
  stationId: string;
  inputLabel: string;
  unitLabel: string;
  projectFilter?: (p: Project) => boolean;
  useScannerForSelection?: boolean;
}

type TestStatus = 'idle' | 'testing' | 'approved' | 'rejected';

export function TestingStation({ title, stationId, inputLabel, unitLabel, projectFilter, useScannerForSelection }: TestingStationProps) {
  const logic = useStationLogic();
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Local State
  const [approvedCount, setApprovedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [testStatus, setTestStatus] = useState<TestStatus>('idle');
  
  const [itemInput, setItemInput] = useState('');
  const [currentItem, setCurrentItem] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  
  // Reject Dialog
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Filter projects
  const projectsToDisplay = projectFilter ? MOCK_PROJECTS.filter(projectFilter) : MOCK_PROJECTS.filter(p => p.status === 'in-progress');

  // Focus management
  useEffect(() => {
    if (logic.flowStep === 'operation' && !logic.isPaused && testStatus !== 'testing') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [logic.flowStep, logic.isPaused, testStatus]);

  // Reset local state on project change
  useEffect(() => {
    setApprovedCount(0);
    setRejectedCount(0);
    setTestStatus('idle');
    setCurrentItem(null);
    logic.stopTimer();
  }, [logic.selectedProject]);

  // Auto-start test when coming from scanner selection
  useEffect(() => {
    if (logic.scannedItemCode && testStatus === 'idle' && logic.flowStep === 'operation') {
      // Capacitor escaneado - inicia teste automaticamente
      setCurrentItem(logic.scannedItemCode);
      setTestStatus('testing');
      logic.resetTimer();
    }
  }, [logic.scannedItemCode, logic.flowStep]);

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (logic.isPaused || testStatus === 'testing') return;

    const scannedCode = itemInput.trim();
    if (!scannedCode) return;

    // Validação: aceita qualquer código não vazio
    const isValid = true;
    
    if (isValid) {
      setCurrentItem(scannedCode);
      setVerificationStatus('valid');
      setTestStatus('testing'); // Inicia teste automaticamente
      logic.resetTimer(); // Inicia timer
      setItemInput('');
      setTimeout(() => setVerificationStatus('idle'), 2000);
    } else {
      setVerificationStatus('invalid');
      setTimeout(() => {
        setVerificationStatus('idle');
        setItemInput('');
      }, 3000);
    }
  };

  const handleStartTest = () => {
    if (logic.isPaused || !currentItem) return;
    setTestStatus('testing');
    logic.resetTimer();
  };

  const handleApprove = () => {
    setTestStatus('approved');
    setApprovedCount(prev => prev + 1);
    logic.stopTimer();
    
    // Auto reset after 2 seconds
    setTimeout(() => {
      setTestStatus('idle');
      setCurrentItem(null);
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
      logic.stopTimer();
      
      // Auto reset after 2 seconds
      setTimeout(() => {
        setTestStatus('idle');
        setCurrentItem(null);
      }, 2000);
    }
  };

  // Calculations
  const totalTested = approvedCount + rejectedCount;
  const elapsedHours = logic.getElapsedSeconds() / 3600;
  const currentRate = totalTested > 0 && elapsedHours > 0 ? totalTested / elapsedHours : 0;
  const targetRate = 12; // 12 tests per hour (5 min per test)
  const approvalRate = totalTested > 0 ? Math.round((approvedCount / totalTested) * 100) : 0;

  const Metrics = (
    <>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
      </div>
      
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <ProjectMonitor 
            label={`Testados (${unitLabel})`}
            type="coils"
            completed={totalTested} 
            total={logic.selectedProject?.totalCoils || 0} 
         />
      </div>

      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <div className="flex flex-col h-full justify-between">
            <div className="text-[#a0a0a0] text-xs uppercase tracking-wide">Taxa de Aprovação</div>
            <div className="flex items-center gap-2">
                <div className="text-[#00ff88] font-bold text-3xl font-mono">{approvalRate}%</div>
            </div>
            <div className="h-2 bg-[#2a2a2a] rounded-full overflow-hidden">
                <div className="h-full bg-[#00ff88]" style={{ width: `${approvalRate}%` }}></div>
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
        <div className={`flex-1 bg-[#2a2a2a] rounded-2xl border ${
          logic.isPaused ? 'border-[#ffd700]' : 
          testStatus === 'testing' ? 'border-[#0066ff] shadow-[0_0_30px_rgba(0,102,255,0.2)]' : 
          testStatus === 'approved' ? 'border-[#00ff88] shadow-[0_0_30px_rgba(0,255,136,0.2)]' :
          testStatus === 'rejected' ? 'border-[#ff4444] shadow-[0_0_30px_rgba(255,68,68,0.2)]' :
          'border-[#3a3a3a]'
        } p-6 flex flex-col overflow-hidden relative transition-all h-full`}>
            
            {/* Header: Timer & Stats */}
            <div className="flex justify-between items-start mb-6">
               <TimerDisplay startTime={logic.startTime} initialSeconds={logic.accumulatedTime} />
               <div className="text-right">
                  <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">Status do Teste</div>
                  <div className={`text-xl font-bold px-4 py-2 rounded-lg border ${
                    testStatus === 'testing' ? 'bg-[#0066ff]/20 text-[#0066ff] border-[#0066ff]/50' :
                    testStatus === 'approved' ? 'bg-[#00ff88]/20 text-[#00ff88] border-[#00ff88]/50' :
                    testStatus === 'rejected' ? 'bg-[#ff4444]/20 text-[#ff4444] border-[#ff4444]/50' :
                    'bg-[#3a3a3a] text-[#a0a0a0] border-[#444]'
                  }`}>
                     {testStatus === 'testing' ? 'TESTANDO' : 
                      testStatus === 'approved' ? 'APROVADO' :
                      testStatus === 'rejected' ? 'REPROVADO' :
                      'AGUARDANDO'}
                  </div>
               </div>
            </div>

            {/* Content */}
            <div className="flex-1 flex flex-col items-center justify-center gap-6">
               
               {/* Current Item */}
               {currentItem ? (
                  <div className="text-center animate-fade-in">
                     <div className="text-[#a0a0a0] text-sm mb-2">{inputLabel.toUpperCase()} EM TESTE</div>
                     <div className="text-4xl font-mono text-[#00ff88] font-bold tracking-wider">{currentItem}</div>
                  </div>
               ) : (
                  <div className="text-center opacity-50">
                     <ScanLine className="w-16 h-16 mx-auto mb-4 text-[#a0a0a0]" />
                     <div className="text-xl">Aguardando {inputLabel}</div>
                  </div>
               )}

               {/* Test Result Display */}
               {testStatus === 'approved' && (
                  <div className="bg-[#00ff88]/10 border-2 border-[#00ff88] p-8 rounded-2xl text-center animate-fade-in">
                    <CheckCircle className="w-20 h-20 text-[#00ff88] mx-auto mb-4" />
                    <div className="text-[#00ff88] font-bold text-3xl">APROVADO</div>
                  </div>
               )}

               {testStatus === 'rejected' && (
                  <div className="bg-[#ff4444]/10 border-2 border-[#ff4444] p-8 rounded-2xl text-center animate-fade-in">
                    <XCircle className="w-20 h-20 text-[#ff4444] mx-auto mb-4" />
                    <div className="text-[#ff4444] font-bold text-3xl">REPROVADO</div>
                  </div>
               )}

               {/* Buttons - Only show when testing */}
               {testStatus === 'testing' && (
                  <div className="w-full max-w-lg grid grid-cols-2 gap-4">
                     <button 
                        onClick={handleReject}
                        className="py-8 rounded-2xl font-bold text-2xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl bg-[#ff4444] text-white hover:bg-[#dd3333] hover:shadow-[0_0_40px_rgba(255,68,68,0.4)]"
                     >
                        <XCircle className="w-8 h-8" /> REPROVAR
                     </button>
                     <button 
                        onClick={handleApprove}
                        className="py-8 rounded-2xl font-bold text-2xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] hover:shadow-[0_0_40px_rgba(0,255,136,0.4)]"
                     >
                        <CheckCircle className="w-8 h-8" /> APROVAR
                     </button>
                  </div>
               )}

               {/* Session Stats */}
               <div className="w-full max-w-lg grid grid-cols-3 gap-4">
                  <div className="bg-[#1a1a1a] p-4 rounded-xl text-center border border-[#3a3a3a]">
                    <div className="text-[#a0a0a0] text-xs uppercase mb-1">Total</div>
                    <div className="text-white font-bold text-3xl font-mono">{totalTested}</div>
                  </div>
                  <div className="bg-[#1a1a1a] p-4 rounded-xl text-center border border-[#00ff88]/30">
                    <div className="text-[#a0a0a0] text-xs uppercase mb-1">Aprovados</div>
                    <div className="text-[#00ff88] font-bold text-3xl font-mono">{approvedCount}</div>
                  </div>
                  <div className="bg-[#1a1a1a] p-4 rounded-xl text-center border border-[#ff4444]/30">
                    <div className="text-[#a0a0a0] text-xs uppercase mb-1">Reprovados</div>
                    <div className="text-[#ff4444] font-bold text-3xl font-mono">{rejectedCount}</div>
                  </div>
               </div>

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
                     <ScanLine className={`h-5 w-5 ${logic.isPaused || testStatus === 'testing' ? 'text-[#444]' : 'text-[#00ff88] animate-pulse'}`} />
                  </div>
                  <input 
                     ref={inputRef}
                     type="text" 
                     value={itemInput} 
                     onChange={e => setItemInput(e.target.value)} 
                     placeholder={logic.isPaused ? "Pausado" : testStatus === 'testing' ? "Teste em andamento..." : `Escanear ${inputLabel}...`}
                     disabled={logic.isPaused || testStatus === 'testing'}
                     className={`w-full bg-[#1a1a1a] border-2 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-1 transition-all font-mono ${
                     logic.isPaused || testStatus === 'testing'
                        ? 'border-[#333] cursor-not-allowed text-[#555]' 
                        : 'border-[#333] group-hover:border-[#444] focus:border-[#00ff88] focus:ring-[#00ff88]'
                     }`}
                     autoFocus
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs text-[#555]">
                      {logic.isPaused ? '[Pausado]' : testStatus === 'testing' ? '[Testando]' : '[Scanner Ativo]'}
                  </div>
               </form>
            </div>
        </div>

        {/* Reject Dialog */}
        {showRejectDialog && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-[#2a2a2a] rounded-2xl max-w-md w-full p-6 border-2 border-[#ff4444]">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[#ff4444] flex items-center gap-2">
                  <XCircle className="w-8 h-8" />
                  Reprovar {inputLabel}
                </h2>
                <button 
                  onClick={() => {
                    setShowRejectDialog(false);
                    setRejectReason('');
                  }}
                  className="text-[#a0a0a0] hover:text-white transition-colors"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>

              <div className="mb-6">
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Justifique a reprovação:
                </label>
                <textarea 
                  value={rejectReason} 
                  onChange={e => setRejectReason(e.target.value)} 
                  placeholder="Descreva o motivo da reprovação..."
                  className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-xl border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none min-h-[120px] focus:ring-2 focus:ring-[#ff4444]"
                  autoFocus
                />
              </div>

              <button 
                onClick={handleConfirmReject}
                disabled={!rejectReason.trim()}
                className={`w-full py-4 rounded-xl font-bold text-xl transition-all ${
                  rejectReason.trim() 
                    ? 'bg-[#ff4444] text-white hover:bg-[#dd3333] active:scale-95' 
                    : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'
                }`}
              >
                CONFIRMAR REPROVAÇÃO
              </button>
            </div>
          </div>
        )}
    </StationLayout>
  );
}
