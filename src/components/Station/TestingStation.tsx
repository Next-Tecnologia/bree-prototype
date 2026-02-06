import React, { useState, useRef, useEffect } from 'react';
import { CheckCircle, XCircle, ScanLine, AlertTriangle, Battery } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { StationLayout } from '../Layout/StationLayout';
import { TimerDisplay } from '../TimerDisplay';
import { RhythmMonitor } from '../RhythmMonitor';
import { api } from '../../services/api';
import { Project } from '../../types';

interface TestingStationProps {
  title: string;
  stationId: string;
  inputLabel: string;
  unitLabel: string;
}

type TestStatus = 'idle' | 'testing' | 'approved' | 'rejected';

export function TestingStation({ title, stationId, inputLabel, unitLabel }: TestingStationProps) {
  const logic = useStationLogic();
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Local State
  const [testStatus, setTestStatus] = useState<TestStatus>('idle');
  const [isScanning, setIsScanning] = useState(false); // ✅ Bloqueio durante processamento
  const [itemInput, setItemInput] = useState('');
  const [currentItem, setCurrentItem] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  
  // ✅ New State for Metrics (Duration Tracking)
  const [testDurations, setTestDurations] = useState<number[]>([]);
  const testStartTimeRef = useRef<number | null>(null);

  // Metrics State
  const [approvedCount, setApprovedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false);
  
  // Reject Dialog
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Carregar métricas reais
  useEffect(() => {
    const fetchMetrics = async () => {
      if (logic.currentStationId) {
        setIsLoadingMetrics(true);
        try {
          const startOfDay = new Date();
          startOfDay.setHours(0, 0, 0, 0);
          
          const history = await api.production.getHistory({
            stationId: logic.currentStationId,
            startDate: startOfDay.toISOString(),
            limit: 200 // Limite razoável para o dia
          });
          
          // Filtrar por status OK e NOK
          const approved = history.filter((log: any) => log.action === 'FINISH' && log.status === 'OK').length;
          const rejected = history.filter((log: any) => log.action === 'FINISH' && log.status === 'NOK').length;
          
          setApprovedCount(approved);
          setRejectedCount(rejected);
        } catch (error) {
          console.error('Erro ao buscar métricas:', error);
        } finally {
          setIsLoadingMetrics(false);
        }
      }
    };

    fetchMetrics();
    // Auto-refresh a cada 30s
    const interval = setInterval(fetchMetrics, 30000);
    return () => clearInterval(interval);
  }, [logic.currentStationId, testStatus]); // Atualiza quando finaliza um teste

  // Focus management
  useEffect(() => {
    if (logic.flowStep === 'operation' && !logic.isPaused && testStatus !== 'testing') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [logic.flowStep, logic.isPaused, testStatus]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    // ✅ Bloqueio robusto: Pausado, Testando ou Processando Scan anterior
    if (logic.isPaused || testStatus === 'testing' || isScanning) return;

    const scannedCode = itemInput.trim();
    if (!scannedCode) return;

    setIsScanning(true); // 🔒 Bloqueia imediatamente

    try {
      // 1. Parse Project ID from Code (Format: 12345-01/005)
      const match = scannedCode.match(/^(\d+-\d+)\/(\d+)$/);
      
      if (!match) {
        throw new Error('Formato inválido. Use PI-ITEM/SEQ (ex: 12345-01/005)');
      }

      const projectCode = match[1];
      const sequence = parseInt(match[2], 10);

      // 2. Find Project
      // Como não temos ID, buscamos na lista de ativos
      const activeProjects = await api.projects.getActive();
      const project = activeProjects.find((p: any) => `${p.piNumber}-${p.item}` === projectCode);

      if (!project) {
        throw new Error(`Projeto ${projectCode} não encontrado ou inativo.`);
      }

      // Adapter para o tipo Project esperado pelo logic
      const projectAdapter: Project = {
        id: project.id,
        piNumber: project.piNumber,
        item: project.item,
        customerName: project.customerName,
        model: project.model,
        totalCoils: project.totalCoils,
        producedCoils: project.producedCoils || 0,
        status: project.status,
        startDate: new Date(project.startDate),
        // Campos obrigatórios do frontend
        coilsWithFuseLink: project.coilsWithFuseLink || 0,
        specifications: {
          voltage: project.specifications?.voltage || 'N/A',
          capacitance: project.specifications?.capacitance || 'N/A',
          coilsPerCapacitor: project.specifications?.coilsPerCapacitor || 0,
          hasFuseLink: project.specifications?.hasFuseLink || false
        },
        // Campos opcionais
        windingSpecs: project.windingSpecs
      };

      // 3. Setup Session / Select Project
      if (!logic.sessionId) {
        // Se não tem sessão, handleScanItem cria uma
        const success = await logic.handleScanItem(scannedCode, projectAdapter, sequence, stationId);
        if (!success) {
          setVerificationStatus('invalid');
          setItemInput('');
          return;
        }
      } else {
        // Se já tem sessão, apenas valida e atualiza estado
        const validation = await api.production.validateItem(scannedCode, projectCode, stationId);
        if (!validation.isValid) {
          throw new Error(validation.message);
        }
        
        logic.setSelectedProject(projectAdapter);
        logic.setScannedItemCode(scannedCode);
        logic.resetTimer();
      }

      setCurrentItem(scannedCode);
      setVerificationStatus('valid');
      setTestStatus('testing');
      testStartTimeRef.current = Date.now(); // ✅ Start Timer para métrica de capacidade
      setItemInput('');
      
      setTimeout(() => setVerificationStatus('idle'), 2000);

    } catch (error: any) {
      console.error('Erro no scan:', error);
      setVerificationStatus('invalid');
      setErrorMessage(error.message);
      
      setTimeout(() => {
        setVerificationStatus('idle');
        setErrorMessage('');
        setItemInput('');
        inputRef.current?.focus();
      }, 3000);
    } finally {
      setIsScanning(false); // 🔓 Libera para erros ou após transição de estado
    }
  };

  const handleApprove = async () => {
    if (!currentItem) return;
    
    try {
      await logic.logProduction(currentItem, 1, 'OK');
      
      // ✅ Registrar duração do teste
      if (testStartTimeRef.current) {
        const duration = (Date.now() - testStartTimeRef.current) / 1000;
        setTestDurations(prev => [...prev, duration]);
        testStartTimeRef.current = null;
      }

      setTestStatus('approved');
      logic.stopTimer();
      
      // Auto reset after 2 seconds
      setTimeout(() => {
        setTestStatus('idle');
        setCurrentItem(null);
        inputRef.current?.focus();
      }, 2000);
    } catch (error: any) {
      alert(`Erro ao aprovar: ${error.message}`);
    }
  };

  const handleReject = () => {
    setShowRejectDialog(true);
  };

  const handleConfirmReject = async () => {
    if (rejectReason.trim() && currentItem) {
      try {
        await logic.logProduction(currentItem, 1, 'NOK', rejectReason);
        
        // ✅ Registrar duração do teste
        if (testStartTimeRef.current) {
          const duration = (Date.now() - testStartTimeRef.current) / 1000;
          setTestDurations(prev => [...prev, duration]);
          testStartTimeRef.current = null;
        }

        setTestStatus('rejected');
        setShowRejectDialog(false);
        setRejectReason('');
        logic.stopTimer();
        
        // Auto reset after 2 seconds
        setTimeout(() => {
          setTestStatus('idle');
          setCurrentItem(null);
          inputRef.current?.focus();
        }, 2000);
      } catch (error: any) {
        alert(`Erro ao reprovar: ${error.message}`);
      }
    }
  };

  // Calculations
  const totalTested = approvedCount + rejectedCount;
  
  // ✅ Approval Rate: Default 100% (Modificado conforme solicitação)
  const approvalRate = totalTested > 0 ? Math.round((approvedCount / totalTested) * 100) : 100;

  // ✅ Potential Rate Calculation (Capacidade Estimada)
  // Média de duração dos testes nesta sessão
  const avgDuration = testDurations.length > 0 
      ? testDurations.reduce((a, b) => a + b, 0) / testDurations.length 
      : 0;
  
  // Se avgDuration > 0, calcula Capacidade Hora (3600 / avgDuration)
  const potentialHourlyRate = avgDuration > 0 ? 3600 / avgDuration : 0;

  const Metrics = (
    <>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         {/* ✅ Rhythm based on potential capacity */}
         <RhythmMonitor 
            currentRate={potentialHourlyRate} 
            targetRate={0} // Target 0 para evitar cálculo de porcentagem/warning
            label="Capacidade Estimada (Un/h)" 
         />
      </div>
      
      {/* ✅ Tested Today Card (Custom - Sem meta de projeto) */}
      <div className="bg-[#1a1a1a] p-4 rounded-lg h-full flex flex-col justify-between border border-[#3a3a3a] shadow-lg">
          <div className="text-[#a0a0a0] text-xs mb-2 uppercase tracking-wide">
            Testados Hoje ({unitLabel})
          </div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
                 <Battery className="w-4 h-4 text-[#ffd700]" />
              <span className="text-white font-bold text-lg font-mono">
                {totalTested}
              </span>
            </div>
            {/* Opcional: Mostrar Total do Projeto apenas como referência informativa se disponível */}
            {logic.selectedProject && (
               <div className="text-[#555] text-xs">
                  Proj: {logic.selectedProject.totalCoils}
               </div>
            )}
          </div>
          <div className="bg-[#2a2a2a] rounded-full h-2 overflow-hidden mb-2">
            <div className="h-full bg-[#ffd700]" style={{ width: '100%' }} />
          </div>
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
      hideMachineSelection={true}
      skipProjectSelection={true} // Pula seleção manual de projeto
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
                    <div className="text-white font-bold text-3xl font-mono">{isLoadingMetrics ? '...' : totalTested}</div>
                  </div>
                  <div className="bg-[#1a1a1a] p-4 rounded-xl text-center border border-[#00ff88]/30">
                    <div className="text-[#a0a0a0] text-xs uppercase mb-1">Aprovados</div>
                    <div className="text-[#00ff88] font-bold text-3xl font-mono">{isLoadingMetrics ? '...' : approvedCount}</div>
                  </div>
                  <div className="bg-[#1a1a1a] p-4 rounded-xl text-center border border-[#ff4444]/30">
                    <div className="text-[#a0a0a0] text-xs uppercase mb-1">Reprovados</div>
                    <div className="text-[#ff4444] font-bold text-3xl font-mono">{isLoadingMetrics ? '...' : rejectedCount}</div>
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
                     <AlertTriangle className="w-5 h-5" /> {errorMessage || 'Código Inválido'}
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
                     placeholder={logic.isPaused ? "Pausado" : (testStatus === 'testing' || isScanning) ? "Aguarde..." : `Escanear ${inputLabel}...`}
                     disabled={logic.isPaused || testStatus === 'testing' || isScanning}
                     className={`w-full bg-[#1a1a1a] border-2 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-1 transition-all font-mono ${
                     logic.isPaused || testStatus === 'testing' || isScanning
                        ? 'border-[#333] cursor-not-allowed text-[#555]' 
                        : 'border-[#333] group-hover:border-[#444] focus:border-[#00ff88] focus:ring-[#00ff88]'
                     }`}
                     autoFocus
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs text-[#555]">
                      {logic.isPaused ? '[Pausado]' : (testStatus === 'testing' || isScanning) ? '[Bloqueado]' : '[Scanner Ativo]'}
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
