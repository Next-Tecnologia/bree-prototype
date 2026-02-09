import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ScanLine, CheckCircle, Package, ArrowLeft, AlertTriangle, List, X, ChevronRight, Box, Stethoscope, Timer, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';

interface UTIStationProps {
  title?: string;
  subtitle?: string;
  stationId?: string;
  itemLabel?: string;
}

interface ReworkItem {
  code: string;
  startTime: number;
  projectId: string | null;
  failureDetails?: {
    reason: string;
    notes?: string;
    station?: string;
    date?: string;
  };
}

export function UTIStation({ 
  title = "UTI - Retrabalho", 
  subtitle = "Recuperação de Capacitores Reprovados",
  stationId = "uti",
  itemLabel = "Capacitor"
}: UTIStationProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  
  // -- STATES --
  const [scannerInput, setScannerInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  
  // Data States
  const [todayCount, setTodayCount] = useState(0);
  const [queueCount, setQueueCount] = useState(0);
  const [fullQueueData, setFullQueueData] = useState<any[]>([]);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<string[]>([]);

  // Rework Logic States
  const [activeRework, setActiveRework] = useState<ReworkItem | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  
  // Modal States
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [selectedQueueProject, setSelectedQueueProject] = useState<string | null>(null);
  
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [observations, setObservations] = useState('');

  // Auto-focus logic
  useEffect(() => {
    // Focus input on mount and when modals close
    if (!showQueueModal && !showFinishModal) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [showQueueModal, showFinishModal]);

  // Timer Interval
  useEffect(() => {
    let interval: any;
    if (activeRework) {
      interval = setInterval(() => {
        const now = Date.now();
        setElapsedSeconds(Math.floor((now - activeRework.startTime) / 1000));
      }, 1000);
    } else {
      setElapsedSeconds(0);
    }
    return () => clearInterval(interval);
  }, [activeRework]);

  // Fetch initial data
  const fetchData = async () => {
    try {
      // 1. Fetch Queue Count & Data
      const queueData = await api.stations.getQueue(stationId);
      if (Array.isArray(queueData)) {
        setQueueCount(queueData.length);
        setFullQueueData(queueData);
      }

      // 2. Fetch Today's Count & History
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      
      const history = await api.production.getHistory({
        stationId,
        startDate: startOfDay.toISOString(),
        limit: 50
      });
      
      if (Array.isArray(history)) {
        // Filtrar apenas FINISH OK
        const validProduction = history.filter((log: any) => 
          log.action === 'FINISH' && log.status === 'OK'
        );
        
        // Calcular total do dia
        const totalToday = validProduction.reduce((sum: number, log: any) => sum + (log.quantity || 1), 0);
        setTodayCount(totalToday);

        // Pegar últimos scans
        const recent = validProduction
          .slice(0, 10)
          .map((log: any) => log.work_items?.item_code || log.itemCode || 'Desconhecido');
        
        setRecentScans(recent);
        
        if (recent.length > 0) {
          setLastScanned(recent[0]);
        }
      }
    } catch (error) {
      console.error('Erro ao buscar dados:', error);
    }
  };

  // Initial load & Polling
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [stationId]);

  // Helper: Format Seconds to MM:SS
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Group items by project for the queue modal
  const groupedQueue = useMemo(() => {
    const groups: Record<string, any> = {};
    fullQueueData.forEach(item => {
        const key = item.project?.pi_number ? `${item.project.pi_number}-${item.project.item}` : 'Sem Projeto';
        if (!groups[key]) {
            groups[key] = {
                id: key,
                piNumber: item.project?.pi_number,
                item: item.project?.item,
                model: item.project?.model,
                customer: item.project?.customer_name,
                items: []
            };
        }
        groups[key].items.push(item);
    });
    return Object.values(groups);
  }, [fullQueueData]);

  const selectedProjectItems = selectedQueueProject 
    ? groupedQueue.find(g => g.id === selectedQueueProject)?.items || []
    : [];

  // -- HANDLERS --

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    
    const code = scannerInput.trim();
    if (!code) return;

    setIsLoading(true);

    try {
      // Caso 1: Finalizar item atual (se o código bater)
      if (activeRework) {
        if (activeRework.code === code) {
          // Abrir modal de finalização
          setShowFinishModal(true);
          setScannerInput('');
          setIsLoading(false);
          return;
        } else {
          // Tentou escanear outro item enquanto um está ativo
          throw new Error(`Finalize o item ${activeRework.code} primeiro!`);
        }
      }

      // Caso 2: Iniciar novo retrabalho
      
      // 1. Parse Project ID (Format: 12345-01/...)
      const match = code.match(/^(\d+-\d+)\//);
      const projectId = match ? match[1] : null;

      if (!projectId) {
        throw new Error('Formato de código inválido. Esperado: PI-ITEM/SEQ');
      }

      // 2. Validate Item
      const validation = await api.production.validateItem(code, projectId, stationId);
      if (!validation.isValid) {
        throw new Error(validation.message || 'Item inválido');
      }

      // 3. Fetch Failure History
      let failureDetails = undefined;
      try {
        if (validation.item?.id) {
           const history = await api.quality.getWorkItemHistory(validation.item.id);
           if (Array.isArray(history)) {
              // Encontrar última falha (Laboratório ou Teste a Seco)
              const lastFailure = history
                  .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                  .find((h: any) => h.result === 'rejected');
              
              if (lastFailure) {
                  failureDetails = {
                      reason: lastFailure.failure_type || 'Não especificado',
                      notes: lastFailure.notes,
                      station: lastFailure.station?.name || 'Posto de Teste',
                      date: lastFailure.timestamp
                  };
              }
           }
        }
      } catch (err) {
         console.warn('Erro ao buscar histórico de falhas:', err);
      }

      // 4. Log START
      await api.production.logProduction({
        stationId,
        projectId,
        itemCode: code,
        action: 'START',
        quantity: 1
      });

      // 5. Update State
      setActiveRework({
        code,
        startTime: Date.now(),
        projectId,
        failureDetails
      });
      
      setScannerInput('');
      setFeedbackStatus('success');
      setFeedbackMessage('Retrabalho iniciado');
      
      setTimeout(() => {
        setFeedbackStatus('idle');
        setFeedbackMessage('');
      }, 2000);

    } catch (error: any) {
      console.error('Erro no scan:', error);
      setFeedbackStatus('error');
      setFeedbackMessage(error.message || 'Erro ao processar');
      
      setTimeout(() => {
        setFeedbackStatus('idle');
        setFeedbackMessage('');
        setScannerInput('');
        inputRef.current?.focus();
      }, 3000);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFinishRework = async () => {
    if (!activeRework) return;
    if (!observations.trim()) {
      alert("Por favor, insira uma observação sobre o reparo.");
      return;
    }

    setIsLoading(true);

    try {
      // Log FINISH with notes
      await api.production.logProduction({
        stationId,
        projectId: activeRework.projectId || undefined,
        itemCode: activeRework.code,
        action: 'FINISH',
        quantity: 1,
        status: 'OK',
        notes: observations
      });

      // Success UI Updates
      setLastScanned(activeRework.code);
      setTodayCount(prev => prev + 1);
      setRecentScans(prev => [activeRework.code, ...prev.slice(0, 9)]);
      
      setFeedbackStatus('success');
      setFeedbackMessage(`${itemLabel} finalizado com sucesso!`);
      
      // Reset States
      setActiveRework(null);
      setObservations('');
      setShowFinishModal(false);
      
      // Update data
      fetchData();

      // Clear feedback later
      setTimeout(() => {
        setFeedbackStatus('idle');
        setFeedbackMessage('');
      }, 3000);

    } catch (error: any) {
      console.error('Erro ao finalizar:', error);
      alert(`Erro ao finalizar: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelFinish = () => {
    setShowFinishModal(false);
    // Keep active rework state, user just closed the modal
    inputRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-[#1a1a1a] flex flex-col">
      {/* Header */}
      <div className="bg-[#2a2a2a] border-b border-[#3a3a3a] p-4 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => navigate('/')} 
              className="bg-[#3a3a3a] p-3 rounded-xl text-[#a0a0a0] hover:text-white hover:bg-[#4a4a4a] transition-colors border border-[#444]"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            
            <div>
              <h1 className="text-2xl font-bold text-white leading-none flex items-center gap-2">
                <Stethoscope className="w-6 h-6 text-[#ff4444]" />
                {title}
              </h1>
              <div className="text-sm text-[#a0a0a0] mt-1">{subtitle}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4 md:p-6">
        <div className="max-w-7xl mx-auto h-full">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
            
            {/* Left Column - Active Rework or Scanner */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              
              {/* Today Counter */}
              <div className="bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-2">
                  Recuperados Hoje
                </div>
                <div className="text-[#00ff88] font-bold text-6xl font-mono">
                  {todayCount}
                </div>
              </div>

              {/* ACTIVE REWORK PANEL */}
              {activeRework ? (
                <div className="flex-1 bg-[#2a2a2a] rounded-2xl border-2 border-[#0066ff] shadow-[0_0_30px_rgba(0,102,255,0.15)] p-8 flex flex-col items-center justify-center animate-fade-in relative overflow-hidden">
                  
                  {/* Background Pulse Animation */}
                  <div className="absolute inset-0 bg-[#0066ff]/5 animate-pulse pointer-events-none"></div>

                  <div className="z-10 text-center w-full max-w-2xl">
                    <div className="inline-flex items-center gap-2 bg-[#0066ff]/20 text-[#0066ff] px-4 py-1.5 rounded-full font-bold text-sm mb-6 border border-[#0066ff]/30">
                      <Stethoscope className="w-4 h-4 animate-pulse" />
                      RETRABALHO EM ANDAMENTO
                    </div>

                    <div className="text-white text-5xl font-mono font-bold tracking-wider mb-8 break-all">
                      {activeRework.code}
                    </div>

                    {/* Failure Details */}
                    {activeRework.failureDetails && (
                      <div className="bg-[#ff4444]/10 border border-[#ff4444]/30 rounded-xl p-4 mb-8 w-full max-w-lg text-left animate-fade-in">
                        <div className="flex items-start gap-3">
                           <AlertTriangle className="w-6 h-6 text-[#ff4444] flex-shrink-0 mt-1" />
                           <div>
                              <div className="text-[#ff4444] font-bold text-lg mb-1">
                                 Falha: {activeRework.failureDetails.reason}
                              </div>
                              {activeRework.failureDetails.notes && (
                                <div className="text-[#e0e0e0] text-sm mb-2 bg-[#ff4444]/5 p-2 rounded border border-[#ff4444]/10">
                                   "{activeRework.failureDetails.notes}"
                                </div>
                              )}
                              <div className="text-[#888] text-xs">
                                 Detectado em {activeRework.failureDetails.station} • {new Date(activeRework.failureDetails.date || '').toLocaleString()}
                              </div>
                           </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-center gap-4 mb-10">
                      <Timer className="w-8 h-8 text-[#a0a0a0]" />
                      <span className="text-6xl font-mono font-bold text-white">
                        {formatTime(elapsedSeconds)}
                      </span>
                    </div>

                    {/* Finish Button */}
                    <button 
                      onClick={() => setShowFinishModal(true)}
                      className="w-full py-5 bg-[#0066ff] hover:bg-[#0055dd] text-white rounded-xl font-bold text-xl shadow-[0_0_20px_rgba(0,102,255,0.3)] hover:shadow-[0_0_30px_rgba(0,102,255,0.5)] transition-all mb-8 flex items-center justify-center gap-3 active:scale-95"
                    >
                      <CheckCircle className="w-7 h-7" />
                      FINALIZAR RETRABALHO
                    </button>

                    {/* Visible Scanner/Input for Manual Entry */}
                    <form onSubmit={handleScan} className="relative group max-w-md mx-auto w-full mb-6">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <ScanLine className="h-5 w-5 text-[#666] group-focus-within:text-[#0066ff] transition-colors" />
                      </div>
                      <input 
                        ref={inputRef}
                        type="text" 
                        value={scannerInput} 
                        onChange={e => setScannerInput(e.target.value)} 
                        placeholder="Ou digite/escaneie o código para finalizar..."
                        className="w-full bg-[#1a1a1a] border border-[#333] rounded-xl py-4 pl-12 pr-4 text-white text-lg placeholder-[#666] focus:outline-none focus:border-[#0066ff] focus:ring-1 focus:ring-[#0066ff] transition-all text-center font-mono"
                        autoFocus
                        disabled={isLoading || showFinishModal}
                      />
                    </form>
                    
                    {/* Error Feedback */}
                    {feedbackStatus === 'error' && (
                      <div className="mt-4 bg-[#ff4444]/10 border border-[#ff4444]/30 p-3 rounded-lg flex items-center justify-center gap-2 text-[#ff4444] animate-fade-in">
                        <AlertTriangle className="w-5 h-5" />
                        <span>{feedbackMessage}</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* IDLE SCANNER PANEL */
                <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 flex flex-col">
                  
                  {lastScanned && (
                    <div className="mb-6 bg-[#00ff88]/10 border-2 border-[#00ff88]/30 rounded-xl p-4 animate-fade-in">
                      <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">
                        Último Recuperado
                      </div>
                      <div className="text-[#00ff88] font-bold text-3xl font-mono">
                        {lastScanned}
                      </div>
                    </div>
                  )}

                  <div className="flex-1 flex flex-col justify-center">
                    <div className="bg-[#1a1a1a] p-8 rounded-xl border-2 border-dashed border-[#3a3a3a] text-center mb-6">
                      <ScanLine className={`w-24 h-24 mx-auto mb-4 text-[#ff4444] ${isLoading ? 'animate-spin' : 'animate-pulse'}`} />
                      <p className="text-white text-lg mb-2">Escaneie o código para INICIAR o retrabalho</p>
                      <p className="text-[#a0a0a0] text-sm">O cronômetro será iniciado automaticamente</p>
                    </div>

                    <form onSubmit={handleScan} className="space-y-4">
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <ScanLine className={`h-6 w-6 text-[#ff4444] ${isLoading ? 'animate-spin' : ''}`} />
                        </div>
                        <input 
                          ref={inputRef}
                          type="text" 
                          value={scannerInput} 
                          onChange={e => setScannerInput(e.target.value)} 
                          placeholder={`Escanear código do ${itemLabel.toLowerCase()}...`}
                          className="w-full bg-[#1a1a1a] border-2 border-[#3a3a3a] rounded-xl py-4 pl-14 pr-4 text-white text-2xl font-mono placeholder-gray-600 focus:outline-none focus:border-[#ff4444] focus:ring-2 focus:ring-[#ff4444] transition-all text-center"
                          autoFocus
                          disabled={isLoading}
                        />
                      </div>

                      {feedbackStatus === 'success' && (
                        <div className="bg-[#00ff88]/10 border border-[#00ff88]/30 p-4 rounded-lg flex items-center gap-3 text-[#00ff88] animate-fade-in">
                          <CheckCircle className="w-6 h-6 flex-shrink-0" />
                          <span className="font-medium">{feedbackMessage}</span>
                        </div>
                      )}
                      {feedbackStatus === 'error' && (
                        <div className="bg-[#ff4444]/10 border border-[#ff4444]/30 p-4 rounded-lg flex items-center gap-3 text-[#ff4444] animate-fade-in">
                          <AlertTriangle className="w-6 h-6 flex-shrink-0" />
                          <span className="font-medium">{feedbackMessage}</span>
                        </div>
                      )}
                    </form>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column - Info */}
            <div className="flex flex-col gap-6">
              
              {/* Queue */}
              <div className="bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-2">
                  Fila de Retrabalho
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="text-[#ff4444] font-bold text-5xl font-mono">{queueCount}</div>
                  <span className="text-[#a0a0a0]">{itemLabel.toLowerCase()}s</span>
                </div>
                <div className="text-xs text-[#a0a0a0] mb-4">
                  Aguardando reparo
                </div>
                
                <button 
                    onClick={() => setShowQueueModal(true)}
                    className="w-full bg-[#3a3a3a] hover:bg-[#4a4a4a] text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors border border-[#444] shadow-lg active:scale-95"
                >
                    <List className="w-5 h-5 text-[#ff4444]" />
                    VER FILA
                </button>
              </div>

              {/* Recent Scans */}
              <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 overflow-hidden flex flex-col">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-4">
                  Últimos Reparos
                </div>
                
                <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                  {recentScans.length > 0 ? (
                    recentScans.map((code, idx) => (
                      <div 
                        key={idx} 
                        className="bg-[#1a1a1a] p-3 rounded-lg border border-[#333] font-mono text-sm text-white flex items-center gap-2"
                      >
                        <span className="text-[#555] text-xs">#{recentScans.length - idx}</span>
                        <span className="flex-1">{code}</span>
                        <CheckCircle className="w-4 h-4 text-[#00ff88]" />
                      </div>
                    ))
                  ) : (
                    <div className="h-full flex items-center justify-center text-[#a0a0a0] opacity-30">
                      <div className="text-center">
                        <Package className="w-12 h-12 mx-auto mb-2" />
                        <p className="text-sm">Nenhum registro hoje</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FINISH REWORK MODAL */}
      {showFinishModal && activeRework && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#2a2a2a] border-2 border-[#00ff88] w-full max-w-lg rounded-2xl flex flex-col shadow-[0_0_50px_rgba(0,255,136,0.2)] overflow-hidden">
            
            <div className="p-6 border-b border-[#333] bg-[#222]">
              <div className="flex items-center gap-3 mb-2">
                <CheckCircle className="w-8 h-8 text-[#00ff88]" />
                <h2 className="text-2xl font-bold text-white">Finalizar Retrabalho</h2>
              </div>
              <div className="font-mono text-[#a0a0a0]">{activeRework.code}</div>
            </div>

            <div className="p-6">
              <label className="block text-[#a0a0a0] text-sm mb-3 uppercase tracking-wide font-bold">
                Observações do Reparo (Obrigatório)
              </label>
              <textarea 
                value={observations}
                onChange={e => setObservations(e.target.value)}
                placeholder="Descreva detalhadamente o que foi feito no capacitor..."
                className="w-full h-80 bg-[#1a1a1a] border-2 border-[#333] rounded-xl p-4 text-white text-lg placeholder-gray-600 focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] outline-none resize-none transition-all"
                autoFocus
              />
              <div className="text-right text-xs text-[#666] mt-2">
                Tempo total: {formatTime(elapsedSeconds)}
              </div>
            </div>

            <div className="p-6 border-t border-[#333] bg-[#222] flex gap-4">
              <button 
                onClick={handleCancelFinish}
                className="flex-1 py-4 rounded-xl font-bold text-[#a0a0a0] hover:text-white hover:bg-[#333] transition-colors border border-[#444]"
              >
                CANCELAR
              </button>
              <button 
                onClick={handleFinishRework}
                disabled={!observations.trim() || isLoading}
                className={`flex-1 py-4 rounded-xl font-bold text-[#1a1a1a] flex items-center justify-center gap-2 transition-all ${
                  !observations.trim() || isLoading
                    ? 'bg-[#444] cursor-not-allowed opacity-50 text-[#888]' 
                    : 'bg-[#00ff88] hover:bg-[#00dd77] shadow-[0_0_20px_rgba(0,255,136,0.3)]'
                }`}
              >
                {isLoading ? (
                  <ScanLine className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    SALVAR E FINALIZAR
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Queue Details Modal (Same as before) */}
      {showQueueModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-[#1a1a1a] border border-[#333] w-full max-w-4xl max-h-[85vh] rounded-2xl flex flex-col shadow-2xl overflow-hidden">
                <div className="p-5 border-b border-[#333] flex justify-between items-center bg-[#222]">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        {selectedQueueProject ? (
                            <>
                                <button onClick={() => setSelectedQueueProject(null)} className="hover:text-[#ff4444] transition-colors flex items-center gap-1">
                                    <ArrowLeft className="w-5 h-5" /> Fila Geral
                                </button>
                                <ChevronRight className="w-5 h-5 text-[#666]" />
                                <span className="text-[#ff4444] font-mono">{selectedQueueProject}</span>
                            </>
                        ) : (
                            <span className="flex items-center gap-2">
                                <List className="w-6 h-6 text-[#ff4444]" />
                                Fila de Retrabalho Detalhada
                            </span>
                        )}
                    </h2>
                    <button 
                        onClick={() => { setShowQueueModal(false); setSelectedQueueProject(null); }} 
                        className="text-[#a0a0a0] hover:text-white p-2 rounded-lg hover:bg-[#333] transition-colors"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#1a1a1a]">
                    {!selectedQueueProject ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {groupedQueue.length > 0 ? groupedQueue.map(group => (
                                <button 
                                    key={group.id}
                                    onClick={() => setSelectedQueueProject(group.id)}
                                    className="bg-[#2a2a2a] p-5 rounded-xl border border-[#3a3a3a] hover:border-[#ff4444] text-left group transition-all hover:bg-[#333] relative overflow-hidden"
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="text-[#ff4444] font-bold font-mono text-xl">{group.id}</div>
                                        <div className="bg-[#ff4444]/10 text-[#ff4444] border border-[#ff4444]/30 px-3 py-1 rounded-full text-xs font-bold">
                                            {group.items.length}
                                        </div>
                                    </div>
                                    <div className="text-white font-bold text-lg mb-1 truncate">{group.customer || 'Cliente não ident.'}</div>
                                    <div className="text-[#a0a0a0] text-sm">{group.model || 'Modelo não ident.'}</div>
                                    <div className="absolute bottom-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <ChevronRight className="w-5 h-5 text-[#ff4444]" />
                                    </div>
                                </button>
                            )) : (
                                <div className="col-span-full flex flex-col items-center justify-center text-[#666] py-20">
                                    <Box className="w-20 h-20 mb-4 opacity-20" />
                                    <p className="text-lg">A fila de retrabalho está vazia.</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between text-[#a0a0a0] text-sm px-2 mb-2">
                                <span>Item</span>
                                <span>Entrada na Fila</span>
                            </div>
                            {selectedProjectItems.map((item: any, idx: number) => (
                                <div key={item.id || idx} className="bg-[#2a2a2a] p-4 rounded-xl border border-[#333] flex items-center justify-between hover:border-[#444] transition-colors group">
                                    <div className="flex items-center gap-4">
                                        <div className="bg-[#333] text-[#a0a0a0] w-10 h-10 flex items-center justify-center rounded-lg font-mono text-sm group-hover:bg-[#444] group-hover:text-white transition-colors">
                                            #{idx + 1}
                                        </div>
                                        <span className="font-mono text-white text-xl font-bold tracking-wider">{item.item_code}</span>
                                    </div>
                                    <div className="text-[#666] text-sm font-mono bg-[#1a1a1a] px-3 py-1 rounded border border-[#333]">
                                        {new Date(item.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
      )}
    </div>
  );
}
