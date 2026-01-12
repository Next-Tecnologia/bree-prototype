import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ScanLine, CheckCircle, Package, ArrowLeft, AlertTriangle, List, X, ChevronRight, Box } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';

interface BoxAssemblyStationProps {
  title?: string;
  subtitle?: string;
  stationId?: string;
  itemLabel?: string;
}

export function BoxAssemblyStation({ 
  title = "Montagem na Caixa", 
  subtitle = "Registro de montagem final",
  stationId = "montagem-caixa",
  itemLabel = "Núcleo"
}: BoxAssemblyStationProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  
  const [scannerInput, setScannerInput] = useState('');
  const [todayCount, setTodayCount] = useState(0);
  const [queueCount, setQueueCount] = useState(0);
  const [fullQueueData, setFullQueueData] = useState<any[]>([]);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<string[]>([]);
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Modal State
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [selectedQueueProject, setSelectedQueueProject] = useState<string | null>(null);

  // Auto-focus on mount
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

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

        // Pegar últimos scans (baseado no itemCode ou workItem.item_code)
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

  // Carregar dados iniciais e configurar polling
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // 30s polling
    return () => clearInterval(interval);
  }, [stationId]);

  // Group items by project for the modal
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

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    
    const code = scannerInput.trim();
    if (!code) return;

    setIsLoading(true);

    try {
      // 1. Parse Project ID from Code (Format: 12345-01/005)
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

      // 3. Log Production (Directly, no session required)
      await api.production.logProduction({
        stationId,
        projectId,
        itemCode: code,
        action: 'FINISH',
        quantity: 1,
        status: 'OK'
        // sessionId omitido propositalmente (opcional no backend)
      });

      // Success
      setLastScanned(code);
      setTodayCount(prev => prev + 1);
      setRecentScans(prev => [code, ...prev.slice(0, 9)]);
      setFeedbackStatus('success');
      setFeedbackMessage(`${itemLabel} registrado com sucesso!`);
      setScannerInput('');
      
      // Update data immediately
      fetchData();

      // Reset feedback after 2s
      setTimeout(() => {
        setFeedbackStatus('idle');
        setFeedbackMessage('');
      }, 2000);

    } catch (error: any) {
      console.error('Erro no scan:', error);
      setFeedbackStatus('error');
      setFeedbackMessage(error.message || 'Erro ao registrar montagem');
      
      setTimeout(() => {
        setFeedbackStatus('idle');
        setFeedbackMessage('');
        setScannerInput('');
        inputRef.current?.focus();
      }, 3000);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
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
              <h1 className="text-2xl font-bold text-white leading-none">{title}</h1>
              <div className="text-sm text-[#a0a0a0] mt-1">{subtitle}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4 md:p-6">
        <div className="max-w-7xl mx-auto h-full">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
            
            {/* Left Column - Scanner Area */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              
              {/* Today Counter */}
              <div className="bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-2">
                  Montagens Hoje
                </div>
                <div className="text-[#00ff88] font-bold text-6xl font-mono">
                  {todayCount}
                </div>
              </div>

              {/* Scanner */}
              <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 flex flex-col">
                
                {/* Last Scanned */}
                {lastScanned ? (
                  <div className="mb-6 bg-[#00ff88]/10 border-2 border-[#00ff88]/30 rounded-xl p-4 animate-fade-in">
                    <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">
                      Último Registrado
                    </div>
                    <div className="text-[#00ff88] font-bold text-3xl font-mono">
                      {lastScanned}
                    </div>
                  </div>
                ) : (
                  <div className="mb-6 text-center opacity-50">
                    <Package className="w-16 h-16 mx-auto mb-2 text-[#a0a0a0]" />
                    <div className="text-[#a0a0a0]">Nenhum {itemLabel.toLowerCase()} registrado ainda</div>
                  </div>
                )}

                {/* Scanner Input */}
                <div className="flex-1 flex flex-col justify-center">
                  <div className="bg-[#1a1a1a] p-8 rounded-xl border-2 border-dashed border-[#3a3a3a] text-center mb-6">
                    <ScanLine className={`w-24 h-24 mx-auto mb-4 text-[#00ff88] ${isLoading ? 'animate-spin' : 'animate-pulse'}`} />
                    <p className="text-white text-lg mb-2">Escaneie o código do {itemLabel.toLowerCase()}</p>
                    <p className="text-[#a0a0a0] text-sm">Formato: 12345-01/005</p>
                  </div>

                  <form onSubmit={handleScan} className="space-y-4">
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <ScanLine className={`h-6 w-6 text-[#00ff88] ${isLoading ? 'animate-spin' : ''}`} />
                      </div>
                      <input 
                        ref={inputRef}
                        type="text" 
                        value={scannerInput} 
                        onChange={e => setScannerInput(e.target.value)} 
                        placeholder={`Escanear código do ${itemLabel.toLowerCase()}...`}
                        className="w-full bg-[#1a1a1a] border-2 border-[#3a3a3a] rounded-xl py-4 pl-14 pr-4 text-white text-2xl font-mono placeholder-gray-600 focus:outline-none focus:border-[#00ff88] focus:ring-2 focus:ring-[#00ff88] transition-all text-center"
                        autoFocus
                        disabled={isLoading}
                      />
                    </div>

                    {/* Feedback */}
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
            </div>

            {/* Right Column - Info */}
            <div className="flex flex-col gap-6">
              
              {/* Queue */}
              <div className="bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-2">
                  Fila de Espera
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="text-[#ffd700] font-bold text-5xl font-mono">{queueCount}</div>
                  <span className="text-[#a0a0a0]">{itemLabel.toLowerCase()}s</span>
                </div>
                <div className="text-xs text-[#a0a0a0] mb-4">
                  Aguardando montagem na caixa
                </div>
                
                {/* View Full Queue Button */}
                <button 
                    onClick={() => setShowQueueModal(true)}
                    className="w-full bg-[#3a3a3a] hover:bg-[#4a4a4a] text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors border border-[#444] shadow-lg active:scale-95"
                >
                    <List className="w-5 h-5 text-[#00ff88]" />
                    VER LISTA
                </button>
              </div>

              {/* Recent Scans */}
              <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 overflow-hidden flex flex-col">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-4">
                  Últimos Registros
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

      {/* Queue Details Modal */}
      {showQueueModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-[#1a1a1a] border border-[#333] w-full max-w-4xl max-h-[85vh] rounded-2xl flex flex-col shadow-2xl overflow-hidden">
                {/* Modal Header */}
                <div className="p-5 border-b border-[#333] flex justify-between items-center bg-[#222]">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        {selectedQueueProject ? (
                            <>
                                <button onClick={() => setSelectedQueueProject(null)} className="hover:text-[#00ff88] transition-colors flex items-center gap-1">
                                    <ArrowLeft className="w-5 h-5" /> Fila Geral
                                </button>
                                <ChevronRight className="w-5 h-5 text-[#666]" />
                                <span className="text-[#00ff88] font-mono">{selectedQueueProject}</span>
                            </>
                        ) : (
                            <span className="flex items-center gap-2">
                                <List className="w-6 h-6 text-[#00ff88]" />
                                Fila de Espera Detalhada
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

                {/* Modal Content */}
                <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#1a1a1a]">
                    {!selectedQueueProject ? (
                        /* Projects List */
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {groupedQueue.length > 0 ? groupedQueue.map(group => (
                                <button 
                                    key={group.id}
                                    onClick={() => setSelectedQueueProject(group.id)}
                                    className="bg-[#2a2a2a] p-5 rounded-xl border border-[#3a3a3a] hover:border-[#00ff88] text-left group transition-all hover:bg-[#333] relative overflow-hidden"
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="text-[#00ff88] font-bold font-mono text-xl">{group.id}</div>
                                        <div className="bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/30 px-3 py-1 rounded-full text-xs font-bold">
                                            {group.items.length}
                                        </div>
                                    </div>
                                    <div className="text-white font-bold text-lg mb-1 truncate">{group.customer || 'Cliente não ident.'}</div>
                                    <div className="text-[#a0a0a0] text-sm">{group.model || 'Modelo não ident.'}</div>
                                    
                                    <div className="absolute bottom-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <ChevronRight className="w-5 h-5 text-[#00ff88]" />
                                    </div>
                                </button>
                            )) : (
                                <div className="col-span-full flex flex-col items-center justify-center text-[#666] py-20">
                                    <Box className="w-20 h-20 mb-4 opacity-20" />
                                    <p className="text-lg">A fila de espera está vazia.</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        /* Items List */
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
                
                {/* Modal Footer */}
                {!selectedQueueProject && (
                    <div className="p-4 bg-[#222] border-t border-[#333] text-center text-[#666] text-sm">
                        Total de {queueCount} itens aguardando em {groupedQueue.length} projetos
                    </div>
                )}
            </div>
        </div>
      )}
    </div>
  );
}
