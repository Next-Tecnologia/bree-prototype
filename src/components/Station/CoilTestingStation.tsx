import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, ScanLine, CheckCircle, AlertTriangle, XCircle } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { StationLayout } from '../Layout/StationLayout';
import { TimerDisplay } from '../TimerDisplay';
import { RhythmMonitor } from '../RhythmMonitor';
import { ProjectMonitor } from '../ProjectMonitor';
import { api } from '../../services/api';
import { Project } from '../../types';

interface CoilTestingStationProps {
  title: string;
  stationId: string;
  inputLabel: string;
  unitLabel: string;
  projects?: Project[];
}

type TestStatus = 'idle' | 'testing' | 'approved' | 'rejected';

export function CoilTestingStation({ 
  title, 
  stationId, 
  inputLabel, 
  unitLabel,
  projects
}: CoilTestingStationProps) {
  const logic = useStationLogic();
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Local State
  const [testStatus, setTestStatus] = useState<TestStatus>('idle');
  const [processedCount, setProcessedCount] = useState(0); 
  const [sessionProcessedCount, setSessionProcessedCount] = useState(0); 
  const [currentRate, setCurrentRate] = useState(0); 
  
  const [itemInput, setItemInput] = useState('');
  const [currentItem, setCurrentItem] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  
  const [queueData, setQueueData] = useState<any[]>([]);
  const [isLoadingQueue, setIsLoadingQueue] = useState(false);

  // Reject Dialog
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Rate Calculation
  useEffect(() => {
    if (sessionProcessedCount > 0 && logic.sessionStartTime) {
        const elapsed = (Date.now() - logic.sessionStartTime.getTime()) / 1000;
        if (elapsed > 1) {
            const rate = (sessionProcessedCount / elapsed) * 3600;
            setCurrentRate(rate);
        }
    } else {
        setCurrentRate(0);
    }
  }, [sessionProcessedCount, logic.sessionStartTime]);

  // Fetch Production History
  useEffect(() => {
    const fetchProductionCount = async () => {
      if (logic.selectedProject && logic.sessionId) {
        try {
          const projectId = `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`;
          const history = await api.production.getHistory({
            projectId,
            stationId,
          });
          
          const total = history
            .filter((log: any) => 
              log.action === 'FINISH' && 
              log.status === 'OK' &&
              log.quantity > 0 &&
              (!logic.selectedOP || log.production_order_id === logic.selectedOP.id)
            )
            .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
          
          const sessionTotal = history
            .filter((log: any) => 
              log.action === 'FINISH' && 
              log.status === 'OK' &&
              log.quantity > 0 &&
              log.session_id === logic.sessionId
            )
            .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);

          setProcessedCount(total);
          setSessionProcessedCount(sessionTotal);
        } catch (error) {
          console.error('❌ Erro ao buscar produção:', error);
        }
      }
    };

    fetchProductionCount();
  }, [logic.selectedProject, logic.sessionId, stationId]);

  // ✅ FIX: Define fetchQueue with useCallback to be accessible outside useEffect
  const fetchQueue = useCallback(async () => {
    if (logic.selectedProject && logic.flowStep === 'operation') {
      setIsLoadingQueue(true);
      try {
        const queue = await api.stations.getQueue(stationId, logic.selectedOP?.id);
        
        const filtered = queue.filter((item: any) => 
          item.project?.pi_number === logic.selectedProject?.piNumber &&
          item.project?.item === logic.selectedProject?.item
        );
        
        setQueueData(filtered);
      } catch (error) {
        console.error('❌ Erro ao buscar fila:', error);
      } finally {
        setIsLoadingQueue(false);
      }
    }
  }, [logic.selectedProject, logic.flowStep, logic.selectedOP, stationId]);

  // ✅ FIX: Use fetchQueue in useEffect
  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 30000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

  // Focus management
  useEffect(() => {
    if (logic.flowStep === 'operation' && !logic.isPaused && !showRejectDialog && testStatus !== 'testing') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [logic.flowStep, logic.isPaused, showRejectDialog, testStatus]);

  // Reset local state on project change
  useEffect(() => {
    setProcessedCount(0);
    setSessionProcessedCount(0);
    setCurrentRate(0);
    setTestStatus('idle');
    setCurrentItem(null);
    logic.stopTimer();
  }, [logic.selectedProject]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logic.isPaused || testStatus === 'testing') return;

    const scannedCode = itemInput.trim();
    if (!scannedCode) return;

    // Validation 1: Check queue existence
    const itemExists = queueData.find((item: any) => item.item_code === scannedCode);
    if (!itemExists) {
        // Fallback: Validate in DB if not in local queue (maybe queue refresh lag)
        try {
            const validation = await api.production.validateItem(
                scannedCode, 
                `${logic.selectedProject!.piNumber}-${logic.selectedProject!.item}`,
                stationId
            );
            if (!validation.isValid) {
                setVerificationStatus('invalid');
                alert(`❌ ${validation.message}`);
                setItemInput('');
                setTimeout(() => setVerificationStatus('idle'), 2000);
                return;
            }
        } catch (error: any) {
            setVerificationStatus('invalid');
            alert(`❌ Erro de validação: ${error.message}`);
            setItemInput('');
            setTimeout(() => setVerificationStatus('idle'), 2000);
            return;
        }
    }

    startTesting(scannedCode);
  };

  const handleStart = () => {
    if (logic.isPaused) return;
    
    if (queueData.length === 0) {
      alert('❌ Não há bobinas disponíveis na fila para processar!');
      return;
    }
    
    // Pick FIFO
    const nextItem = queueData[0];
    startTesting(nextItem.item_code);
  };

  const startTesting = (code: string) => {
    setCurrentItem(code);
    setTestStatus('testing');
    setVerificationStatus('valid');
    logic.resetTimer();
    setItemInput('');
    setTimeout(() => setVerificationStatus('idle'), 2000);
  };

  const finishTest = async (status: 'OK' | 'NOK', reason: string = '') => {
    if (!currentItem) return;

    // ✅ FIX: Optimistic UI - Remove item immediately from local queue
    setQueueData(prev => prev.filter(item => item.item_code !== currentItem));

    try {
        await logic.logProduction(currentItem, 1, status, reason);
        
        // Only update counters if Approved
        if (status === 'OK') {
             // Fetch real count
             const projectId = `${logic.selectedProject!.piNumber}-${logic.selectedProject!.item}`;
             const history = await api.production.getHistory({
               projectId,
               stationId,
             });
             
             const total = history
               .filter((log: any) => 
                 log.action === 'FINISH' && 
                 log.status === 'OK' && 
                 log.quantity > 0 &&
                 (!logic.selectedOP || log.production_order_id === logic.selectedOP.id)
               )
               .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
             
             setProcessedCount(total);
             setSessionProcessedCount(prev => prev + 1);
        }

        // ✅ FIX: Force refresh queue from server to ensure sync
        setTimeout(fetchQueue, 500);

        setTestStatus(status === 'OK' ? 'approved' : 'rejected');
        logic.stopTimer();
        
        // Auto reset
        setTimeout(() => {
          setTestStatus('idle');
          setCurrentItem(null);
          inputRef.current?.focus();
        }, 2000);
        
    } catch (error: any) {
        alert(`❌ Erro ao salvar: ${error.message}`);
        // If error, revert optimistic update by re-fetching
        fetchQueue();
    }
  };

  const handleApprove = () => {
    finishTest('OK');
  };

  const handleReject = () => {
    setShowRejectDialog(true);
  };

  const handleConfirmReject = () => {
    if (rejectReason.trim()) {
        finishTest('NOK', rejectReason);
        setShowRejectDialog(false);
        setRejectReason('');
    }
  };

  // Metrics Display
  const stationTime = logic.selectedProject?.stationTimes?.find(st => st.stationId === stationId);
  const timePerUnit = stationTime?.timePerUnit || 5; 
  const targetRate = timePerUnit > 0 ? 60 / timePerUnit : 0;
  const waitingCount = queueData.length;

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
            <div className="text-[#a0a0a0] text-xs uppercase tracking-wide">
              Fila de Espera {isLoadingQueue && <span className="text-xs">(atualizando...)</span>}
            </div>
            <div className="flex items-center gap-2">
                <div className="text-[#ffd700] font-bold text-3xl font-mono">{waitingCount}</div>
                <span className="text-[#555] text-sm">{unitLabel}</span>
            </div>
            <div className="h-2 bg-[#2a2a2a] rounded-full overflow-hidden">
                <div className="h-full bg-[#ffd700]" style={{ width: waitingCount > 0 ? '100%' : '0%' }}></div>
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
      projects={projects}
      hideMachineSelection={true}
    >
        <div className={`flex-1 bg-[#2a2a2a] rounded-2xl border ${
            logic.isPaused ? 'border-[#ffd700]' : 
            testStatus === 'testing' ? 'border-[#0066ff] shadow-[0_0_30px_rgba(0,102,255,0.2)]' : 
            testStatus === 'approved' ? 'border-[#00ff88] shadow-[0_0_30px_rgba(0,255,136,0.2)]' :
            testStatus === 'rejected' ? 'border-[#ff4444] shadow-[0_0_30px_rgba(255,68,68,0.2)]' :
            'border-[#3a3a3a]'
        } p-6 flex flex-col overflow-hidden relative transition-all h-full`}>
            
            {/* Header: Timer */}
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
                     {testStatus === 'testing' ? 'EM TESTE' : 
                      testStatus === 'approved' ? 'APROVADO' :
                      testStatus === 'rejected' ? 'REPROVADO' :
                      'AGUARDANDO'}
                  </div>
               </div>
            </div>

            {/* Content */}
            <div className="flex-1 flex flex-col items-center justify-center gap-8">
               
               {/* Current Item */}
               {currentItem ? (
                  <div className="text-center animate-fade-in">
                     <div className="text-[#a0a0a0] text-sm mb-2">{inputLabel.toUpperCase()} EM TESTE</div>
                     <div className="text-5xl font-mono text-[#00ff88] font-bold tracking-wider">{currentItem}</div>
                  </div>
               ) : (
                  <div className="text-center opacity-50">
                     <ScanLine className="w-16 h-16 mx-auto mb-4 text-[#a0a0a0]" />
                     <div className="text-xl">Aguardando {inputLabel}</div>
                  </div>
               )}

               {/* Interaction Area */}
               {testStatus === 'idle' ? (
                  // IDLE: Show Start Button
                  <button 
                     onClick={handleStart}
                     disabled={logic.isPaused}
                     className={`w-full max-w-lg py-8 rounded-2xl font-bold text-3xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl ${
                        logic.isPaused ? 'bg-[#333] text-[#555] cursor-not-allowed' : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] hover:shadow-[0_0_40px_rgba(0,255,136,0.4)]'
                     }`}
                  >
                     <Play className="w-10 h-10" /> INICIAR PROCESSO
                  </button>
               ) : testStatus === 'testing' ? (
                  // TESTING: Show Approve/Reject
                  <div className="w-full max-w-2xl grid grid-cols-2 gap-6">
                     <button 
                        onClick={handleReject}
                        className="py-10 rounded-2xl font-bold text-3xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl bg-[#ff4444] text-white hover:bg-[#dd3333] hover:shadow-[0_0_40px_rgba(255,68,68,0.4)]"
                     >
                        <XCircle className="w-10 h-10" /> REPROVAR
                     </button>
                     <button 
                        onClick={handleApprove}
                        className="py-10 rounded-2xl font-bold text-3xl flex items-center justify-center gap-4 transition-all active:scale-95 shadow-xl bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] hover:shadow-[0_0_40px_rgba(0,255,136,0.4)]"
                     >
                        <CheckCircle className="w-10 h-10" /> APROVAR
                     </button>
                  </div>
               ) : (
                  // RESULT: Show Approved/Rejected Icon
                   testStatus === 'approved' ? (
                      <div className="flex flex-col items-center animate-fade-in">
                          <CheckCircle className="w-24 h-24 text-[#00ff88] mb-4" />
                          <div className="text-[#00ff88] font-bold text-4xl">APROVADO</div>
                      </div>
                   ) : (
                      <div className="flex flex-col items-center animate-fade-in">
                          <XCircle className="w-24 h-24 text-[#ff4444] mb-4" />
                          <div className="text-[#ff4444] font-bold text-4xl">REPROVADO</div>
                          <div className="text-[#ff4444]/70 mt-2 text-xl">Descartado automaticamente</div>
                      </div>
                   )
               )}

               {/* Verification Status */}
               {verificationStatus === 'valid' && testStatus === 'idle' && (
                  <div className="flex items-center gap-2 text-[#00ff88] bg-[#00ff88]/10 px-4 py-2 rounded-lg animate-fade-in">
                     <CheckCircle className="w-5 h-5" /> Código Válido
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
                     <ScanLine className={`h-5 w-5 ${logic.isPaused || testStatus !== 'idle' ? 'text-[#444]' : 'text-[#00ff88] animate-pulse'}`} />
                  </div>
                  <input 
                     ref={inputRef}
                     type="text" 
                     value={itemInput} 
                     onChange={e => setItemInput(e.target.value)} 
                     placeholder={logic.isPaused ? "Pausado" : testStatus !== 'idle' ? "Em processo..." : `Escanear ${inputLabel}...`}
                     disabled={logic.isPaused || testStatus !== 'idle'}
                     className={`w-full bg-[#1a1a1a] border-2 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-1 transition-all font-mono ${
                     logic.isPaused || testStatus !== 'idle'
                        ? 'border-[#333] cursor-not-allowed text-[#555]' 
                        : 'border-[#333] group-hover:border-[#444] focus:border-[#00ff88] focus:ring-[#00ff88]'
                     }`}
                     autoFocus
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs text-[#555]">
                      {logic.isPaused ? '[Pausado]' : testStatus !== 'idle' ? '[Bloqueado]' : '[Scanner Ativo]'}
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
                  Reprovar e Descartar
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
                <p className="text-[#ff4444] text-sm mb-4 bg-[#ff4444]/10 p-3 rounded-lg border border-[#ff4444]/30">
                   ⚠️ Atenção: Ao confirmar, a bobina será marcada como sucata e removida do fluxo. Esta ação não pode ser desfeita.
                </p>
                <label className="text-[#a0a0a0] text-sm mb-2 block">
                  Motivo da falha (obrigatório):
                </label>
                <textarea 
                  value={rejectReason} 
                  onChange={e => setRejectReason(e.target.value)} 
                  placeholder="Ex: Curto entre espiras, falha no isolamento..."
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
                CONFIRMAR DESCARTE
              </button>
            </div>
          </div>
        )}
    </StationLayout>
  );
}
