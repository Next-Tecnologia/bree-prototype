import React, { useState, useRef, useEffect } from 'react';
import { Square, ScanLine, CheckCircle, AlertTriangle, Clock, Settings, AlertCircle, Trash2 } from 'lucide-react';
import { StationLayout } from '../Layout/StationLayout';
import { useStationLogic } from '../../hooks/useStationLogic';
import { TimerDisplay } from '../TimerDisplay';
import { Machine } from '../../types';
import { api } from '../../services/api';

type MachineStatus = 'available' | 'setup' | 'running' | 'finished';
type OperationType = 'Impregnação' | 'Secagem';

interface BatchItem {
  code: string;
  id?: string;
  timestamp: Date;
  isValid: boolean;
  projectInfo?: string;
}

interface MultiBatchStationProps {
  title: string;
  stationId: string;
  machines: Machine[];
  hideOperationType?: boolean;
  hideSaasAlert?: boolean;
  isCountdown?: boolean;
  countdownSeconds?: number;
}

function MachineControlCard({ 
  machine, 
  stationId,
  hideOperationType, 
  hideSaasAlert,
  isCountdown,
  countdownSeconds
}: { 
  machine: Machine; 
  stationId: string;
  hideOperationType?: boolean; 
  hideSaasAlert?: boolean;
  isCountdown?: boolean;
  countdownSeconds?: number;
}) {
  // Local State for each machine
  const [status, setStatus] = useState<MachineStatus>('available');
  const [operationType, setOperationType] = useState<OperationType | null>(null);
  const [items, setItems] = useState<BatchItem[]>([]);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  
  // Input State
  const [inputCode, setInputCode] = useState('');
  const [lastScanStatus, setLastScanStatus] = useState<'success' | 'error' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Timer update
  const [, setTick] = useState(0);
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (status === 'running') {
      interval = setInterval(() => setTick(t => t + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [status]);

  // Restore Active Batches on Mount
  useEffect(() => {
    const checkActiveBatch = async () => {
      try {
        const activeBatches = await api.batch.getActive(stationId);
        // Find batch for this machine
        const myBatch = activeBatches.find((b: any) => b.machine_id === machine.id);
        
        if (myBatch) {
          setBatchId(myBatch.id);
          setStartTime(new Date(myBatch.start_time));
          setStatus('running');
          
          // Restore items
          const workItems = await api.batch.getWorkItems(myBatch.id);
          const restoredItems = workItems.map((wi: any) => ({
            code: wi.item_code,
            id: wi.id,
            timestamp: new Date(wi.updated_at),
            isValid: true,
            projectInfo: 'Item em processo'
          }));
          setItems(restoredItems);

          // Restore Operation Type from LocalStorage
          const savedType = localStorage.getItem(`batch_op_type_${myBatch.id}`);
          if (savedType) {
            setOperationType(savedType as OperationType);
          }
        }
      } catch (error) {
        console.error('Erro ao buscar lotes ativos:', error);
      }
    };
    
    checkActiveBatch();
  }, [machine.id, stationId]);

  const handleStartSetup = () => {
    setStatus('setup');
    setItems([]);
    setOperationType(null);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleCancelSetup = () => {
    setStatus('available');
    setItems([]);
    setOperationType(null);
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;

    const code = inputCode.trim();
    
    // Check duplicates locally
    if (items.some(i => i.code === code)) {
        setErrorMessage('Item já adicionado ao lote');
        setLastScanStatus('error');
        setTimeout(() => { setLastScanStatus(null); setErrorMessage(''); }, 2000);
        setInputCode('');
        return;
    }

    try {
      // Parse format PI-Item/Seq
      const match = code.match(/^(\d+-\d+)\//);
      if (!match) throw new Error('Formato inválido');
      const projectId = match[1];

      // Validate in backend (check queue/station)
      const validation = await api.production.validateItem(code, projectId, stationId);
      
      if (!validation.isValid) {
        throw new Error(validation.message);
      }

      const newItem: BatchItem = {
        code,
        id: validation.item?.id, // Capture work_item_id
        timestamp: new Date(),
        isValid: true,
        projectInfo: `Projeto ${projectId}`
      };

      setItems(prev => [newItem, ...prev]);
      setLastScanStatus('success');
      setInputCode('');

    } catch (error: any) {
      console.error(error);
      setErrorMessage(error.message || 'Erro ao validar item');
      setLastScanStatus('error');
    }
    
    setTimeout(() => { setLastScanStatus(null); setErrorMessage(''); }, 2000);
    inputRef.current?.focus();
  };

  const handleRemoveItem = (indexToRemove: number) => {
    setItems(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const handleStartProcess = async () => {
    if ((hideOperationType || operationType) && items.length > 0) {
      try {
        const itemIds = items.map(i => i.id).filter(id => id !== undefined) as string[];
        
        if (itemIds.length === 0) {
            alert('Erro: Nenhum item válido para processar');
            return;
        }

        const batchData = {
            stationId,
            machineId: machine.id,
            workItemIds: itemIds,
            // operatorId: null (opcional)
            countdownSeconds: isCountdown ? countdownSeconds : undefined
        };

        const batch = await api.batch.start(batchData);
        
        setBatchId(batch.id);
        setStatus('running');
        setStartTime(new Date());
        
        // Persist operation type locally
        if (operationType) {
            localStorage.setItem(`batch_op_type_${batch.id}`, operationType);
        }

      } catch (error: any) {
        alert(`Erro ao iniciar lote: ${error.message}`);
      }
    }
  };

  const handleFinishProcess = async () => {
    if (!batchId) return;

    try {
        await api.batch.finish(batchId, { 
            operationType: operationType || undefined 
        });
        
        setStatus('finished');
        
        // Cleanup local storage
        localStorage.removeItem(`batch_op_type_${batchId}`);
        
    } catch (error: any) {
        alert(`Erro ao finalizar lote: ${error.message}`);
    }
  };

  const handleReset = () => {
    setStatus('available');
    setStartTime(null);
    setItems([]);
    setOperationType(null);
    setBatchId(null);
  };

  // Render Helpers
  const isRunning = status === 'running';
  const isFinished = status === 'finished';

  return (
    <div className={`
      relative rounded-2xl border-2 transition-all overflow-hidden flex flex-col h-[600px]
      ${status === 'available' ? 'bg-[#2a2a2a] border-[#3a3a3a]' : ''}
      ${status === 'setup' ? 'bg-[#2a2a2a] border-[#00ff88] shadow-[0_0_20px_rgba(0,255,136,0.1)]' : ''}
      ${status === 'running' ? 'bg-[#1a1a1a] border-[#0066ff] shadow-[0_0_30px_rgba(0,102,255,0.2)]' : ''}
      ${status === 'finished' ? 'bg-[#2a2a2a] border-[#00ff88] shadow-[0_0_30px_rgba(0,255,136,0.2)]' : ''}
    `}>
      {/* Header */}
      <div className={`p-4 border-b ${
        isRunning ? 'bg-[#0066ff]/10 border-[#0066ff]/30' : 
        isFinished ? 'bg-[#00ff88]/10 border-[#00ff88]/30' :
        'bg-[#1f1f1f] border-[#3a3a3a]'
      }`}>
        <div className="flex justify-between items-center">
          <h3 className={`text-xl font-bold ${isRunning ? 'text-white' : 'text-[#a0a0a0]'}`}>
            {machine.name}
          </h3>
          <div className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-wider border ${
            status === 'available' ? 'bg-[#3a3a3a] text-[#a0a0a0] border-[#4a4a4a]' :
            status === 'setup' ? 'bg-[#00ff88]/20 text-[#00ff88] border-[#00ff88]/50' :
            status === 'running' ? 'bg-[#0066ff]/20 text-[#0066ff] border-[#0066ff]/50 animate-pulse' :
            'bg-[#00ff88] text-[#1a1a1a] border-[#00ff88]'
          }`}>
            {status === 'available' ? 'DISPONÍVEL' :
             status === 'setup' ? 'CONFIGURANDO' :
             status === 'running' ? 'EM PROCESSO' : 'CONCLUÍDO'}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 flex flex-col overflow-hidden relative">
        
        {/* AVAILABLE STATE */}
        {status === 'available' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 opacity-70 hover:opacity-100 transition-opacity">
            <Settings className="w-16 h-16 text-[#a0a0a0]" />
            <button
              onClick={handleStartSetup}
              className="bg-[#00ff88] text-[#1a1a1a] px-8 py-4 rounded-xl font-bold text-lg hover:bg-[#00dd77] transition-all shadow-lg active:scale-95 flex items-center gap-2"
            >
              <Settings className="w-5 h-5" />
              CONFIGURAR LOTE
            </button>
          </div>
        )}

        {/* SETUP STATE */}
        {status === 'setup' && (
          <div className="flex-1 flex flex-col gap-4 min-h-0">
            {/* Operation Type Selection */}
            {!hideOperationType && (
              <div className="grid grid-cols-2 gap-2">
                {(['Impregnação', 'Secagem'] as OperationType[]).map(type => (
                  <button
                    key={type}
                    onClick={() => setOperationType(type)}
                    className={`p-3 rounded-lg font-bold transition-all text-sm ${
                      operationType === type
                        ? 'bg-[#00ff88] text-[#1a1a1a] ring-2 ring-[#00ff88]'
                        : 'bg-[#1a1a1a] text-[#a0a0a0] border border-[#3a3a3a] hover:border-[#555]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            )}

            {/* Scanner Input */}
            <form onSubmit={handleScan} className="relative group">
               <input
                 ref={inputRef}
                 type="text"
                 value={inputCode}
                 onChange={e => setInputCode(e.target.value)}
                 placeholder="Escanear peça..."
                 className={`w-full bg-[#1a1a1a] text-white px-4 py-3 pl-10 rounded-lg border-2 focus:outline-none font-mono transition-colors ${
                   lastScanStatus === 'success' ? 'border-[#00ff88]' :
                   lastScanStatus === 'error' ? 'border-[#ff4444]' :
                   'border-[#3a3a3a] focus:border-[#00ff88]'
                 }`}
                 autoFocus
               />
               <ScanLine className={`w-5 h-5 absolute left-3 top-3.5 ${
                 lastScanStatus === 'success' ? 'text-[#00ff88]' :
                 lastScanStatus === 'error' ? 'text-[#ff4444]' :
                 'text-[#555]'
               }`} />
            </form>
            
            {/* Error Message */}
            {errorMessage && (
                <div className="text-[#ff4444] text-xs px-1 animate-fade-in flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errorMessage}
                </div>
            )}

            {/* Items List */}
            <div className="flex-1 bg-[#1a1a1a] rounded-lg border border-[#3a3a3a] overflow-hidden flex flex-col">
              <div className="p-2 bg-[#222] border-b border-[#3a3a3a] text-xs text-[#a0a0a0] flex justify-between">
                <span>ITENS NO LOTE ({items.length})</span>
                {items.length > 0 && <span className="text-[#00ff88]">Mais recentes primeiro</span>}
              </div>
              <div className="overflow-y-auto flex-1 p-2 space-y-2">
                {items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 bg-[#2a2a2a] p-2 rounded border border-[#3a3a3a] group">
                    {item.isValid ? (
                      <CheckCircle className="w-4 h-4 text-[#00ff88]" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#ff4444]" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className={`font-mono text-sm font-bold ${item.isValid ? 'text-white' : 'text-[#ff4444]'}`}>
                        {item.code}
                      </div>
                      {item.projectInfo && (
                        <div className="text-xs text-[#a0a0a0] truncate">{item.projectInfo}</div>
                      )}
                    </div>
                    <button 
                      onClick={() => handleRemoveItem(idx)}
                      className="text-[#555] hover:text-[#ff4444] p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {items.length === 0 && (
                  <div className="text-center p-4 text-[#555] text-sm italic">
                    Nenhum item adicionado
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2 mt-auto">
              <button
                onClick={handleCancelSetup}
                className="flex-1 py-3 rounded-lg font-bold text-[#a0a0a0] hover:text-white bg-[#3a3a3a] hover:bg-[#4a4a4a] transition-colors"
              >
                CANCELAR
              </button>
              <button
                onClick={handleStartProcess}
                disabled={(!hideOperationType && !operationType) || items.length === 0}
                className={`flex-1 py-3 rounded-lg font-bold text-[#1a1a1a] transition-colors ${
                  ((hideOperationType || operationType) && items.length > 0)
                    ? 'bg-[#00ff88] hover:bg-[#00dd77]'
                    : 'bg-[#3a3a3a] text-[#555] cursor-not-allowed'
                }`}
              >
                INICIAR
              </button>
            </div>
          </div>
        )}

        {/* RUNNING STATE */}
        {status === 'running' && (
          <div className="flex-1 flex flex-col gap-4 min-h-0">
            
            {/* Top Row: Timer & Process Badge */}
            <div className="relative flex justify-center items-center mb-4 px-1 min-h-[3rem]">
               <div className="flex items-center gap-3">
                  <Clock className="w-6 h-6 text-[#a0a0a0]" />
                  <div className="text-4xl font-mono font-bold text-white tabular-nums drop-shadow-lg leading-none">
                     <TimerDisplay 
                       startTime={startTime} 
                       initialSeconds={0} 
                       minimal={true} 
                       isCountdown={isCountdown}
                       countdownSeconds={countdownSeconds}
                     />
                  </div>
               </div>
               
               {!hideOperationType && (
                 <div className="absolute right-0 bg-[#0066ff]/10 border border-[#0066ff]/30 px-2 py-1 rounded text-right">
                    <div className="text-white font-bold text-xs leading-none">{operationType}</div>
                 </div>
               )}
            </div>

            <div className="flex-1 bg-[#1a1a1a] rounded-xl border border-[#3a3a3a] overflow-hidden flex flex-col">
              <div className="p-2 bg-[#222] border-b border-[#3a3a3a] text-xs text-[#a0a0a0] flex justify-between items-center">
                <span>ITENS NO LOTE ({items.length})</span>
              </div>
              <div className="overflow-y-auto flex-1 p-2 space-y-2">
                {items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 bg-[#2a2a2a] p-2 rounded border border-[#3a3a3a]">
                    <CheckCircle className="w-4 h-4 text-[#00ff88]" />
                    <div className="flex-1 min-w-0">
                      <div className="font-mono text-sm font-bold text-white">
                        {item.code}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-auto pt-2">
              {!hideSaasAlert && (
                <div className="mb-3 bg-[#2a2a2a] p-3 rounded-lg border border-[#3a3a3a] flex items-center gap-3">
                   <AlertCircle className="w-5 h-5 text-[#0066ff] flex-shrink-0" />
                   <div className="text-xs text-[#a0a0a0] leading-tight font-medium">
                     Controle detalhado do processo disponível no SAAS Bree
                   </div>
                </div>
              )}

              <button
                onClick={handleFinishProcess}
                className="w-full py-3 rounded-xl font-bold text-white bg-[#3a3a3a] hover:bg-[#ff4444] hover:text-white border border-[#444] hover:border-[#ff4444] transition-all flex items-center justify-center gap-2 group text-sm"
              >
                <Square className="w-4 h-4 group-hover:fill-current" />
                FINALIZAR PROCESSO
              </button>
            </div>
          </div>
        )}

        {/* FINISHED STATE */}
        {status === 'finished' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 animate-fade-in">
             <div className="w-24 h-24 rounded-full bg-[#00ff88]/10 flex items-center justify-center border-4 border-[#00ff88]">
               <CheckCircle className="w-12 h-12 text-[#00ff88]" />
             </div>
             
             <div className="text-center">
               <h2 className="text-3xl font-bold text-white mb-2">Processo Concluído</h2>
               <p className="text-[#a0a0a0]">Lote de {items.length} peças finalizado com sucesso.</p>
             </div>

             <div className="w-full mt-8">
               <button
                 onClick={handleReset}
                 className="w-full py-4 rounded-xl font-bold text-[#1a1a1a] bg-[#00ff88] hover:bg-[#00dd77] transition-all shadow-[0_0_30px_rgba(0,255,136,0.3)] hover:shadow-[0_0_40px_rgba(0,255,136,0.5)]"
               >
                 LIBERAR MÁQUINA
               </button>
             </div>
          </div>
        )}

      </div>
    </div>
  );
}

export function MultiBatchStation({ 
  title, 
  stationId, 
  machines, 
  hideOperationType, 
  hideSaasAlert,
  isCountdown,
  countdownSeconds
}: MultiBatchStationProps) {
  const logic = useStationLogic();

  return (
    <StationLayout
      title={title}
      stationId={stationId}
      logic={logic}
      hideOperatorSelection={true}
      hideMachineSelection={true}
      skipProjectSelection={true}
      alwaysShowBackButton={true}
      hideFooterActions={true}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 h-full pb-4">
        {machines.map(machine => (
          <MachineControlCard 
            key={machine.id} 
            machine={machine} 
            stationId={stationId}
            hideOperationType={hideOperationType}
            hideSaasAlert={hideSaasAlert}
            isCountdown={isCountdown}
            countdownSeconds={countdownSeconds}
          />
        ))}
      </div>
    </StationLayout>
  );
}
