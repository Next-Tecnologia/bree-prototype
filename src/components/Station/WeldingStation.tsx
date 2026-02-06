import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, ScanLine, CheckCircle, AlertTriangle } from 'lucide-react';
import { useStationLogic } from '../../hooks/useStationLogic';
import { StationLayout } from '../Layout/StationLayout';
import { TimerDisplay } from '../TimerDisplay';
import { RhythmMonitor } from '../RhythmMonitor';
import { ProjectMonitor } from '../ProjectMonitor';
import { Project } from '../../types';
import { api } from '../../services/api';

interface WeldingStationProps {
  title: string;
  stationId: string;
  inputLabel: string;
  unitLabel: string;
  projectFilter?: (p: Project) => boolean;
  projects?: Project[];
  useScannerForSelection?: boolean;
  requireManualStart?: boolean;
  unitType?: 'coil' | 'nucleo'; // ✅ Nova prop para definir unidade
}

export function WeldingStation({ 
  title, 
  stationId, 
  inputLabel, 
  unitLabel, 
  projectFilter, 
  projects, 
  useScannerForSelection, 
  requireManualStart,
  unitType = 'coil' 
}: WeldingStationProps) {
  const logic = useStationLogic();
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Local State
  const [processedCount, setProcessedCount] = useState(0); // Total histórico do projeto
  const [sessionProcessedCount, setSessionProcessedCount] = useState(0); // Produção apenas desta sessão
  const [currentRate, setCurrentRate] = useState(0); // Ritmo snapshot
  const [isWelding, setIsWelding] = useState(false);
  
  const [itemInput, setItemInput] = useState('');
  const [currentItem, setCurrentItem] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  
  // ✅ NOVO: Estado para fila real do backend
  const [queueData, setQueueData] = useState<any[]>([]);
  const [isLoadingQueue, setIsLoadingQueue] = useState(false);

  // ✅ Calcular ritmo (Snapshot) - Igual à Bobinagem
  useEffect(() => {
    if (sessionProcessedCount > 0 && logic.sessionStartTime) {
        const elapsed = (Date.now() - logic.sessionStartTime.getTime()) / 1000;
        // Evitar divisão por zero ou números muito pequenos
        if (elapsed > 1) {
            const rate = (sessionProcessedCount / elapsed) * 3600;
            setCurrentRate(rate);
        }
    } else {
        setCurrentRate(0);
    }
  }, [sessionProcessedCount, logic.sessionStartTime]); // Atualiza apenas quando a quantidade muda

  // ✅ NOVO: Buscar produção real do backend ao carregar
  useEffect(() => {
    const fetchProductionCount = async () => {
      if (logic.selectedProject && logic.sessionId) {
        try {
          const projectId = `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`;
          const history = await api.production.getHistory({
            projectId,
            stationId,
          });
          
          // Total (OP ou Projeto)
          const total = history
            .filter((log: any) => 
              log.action === 'FINISH' && 
              log.status === 'OK' &&
              log.quantity > 0 &&
              // Se tiver OP selecionada, filtrar por ela
              (!logic.selectedOP || log.production_order_id === logic.selectedOP.id)
            )
            .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
          
          // Total desta sessão
          const sessionTotal = history
            .filter((log: any) => 
              log.action === 'FINISH' && 
              log.status === 'OK' &&
              log.quantity > 0 &&
              log.session_id === logic.sessionId
            )
            .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);

          console.log(`📊 Produção carregada ${stationId} - Total: ${total}, Sessão: ${sessionTotal}`);
          setProcessedCount(total);
          setSessionProcessedCount(sessionTotal);
        } catch (error) {
          console.error('❌ Erro ao buscar produção:', error);
        }
      }
    };

    fetchProductionCount();
  }, [logic.selectedProject, logic.sessionId, stationId]);

  // ✅ NOVO: Buscar fila do backend quando projeto for selecionado
  useEffect(() => {
    const fetchQueue = async () => {
      if (logic.selectedProject && logic.flowStep === 'operation') {
        setIsLoadingQueue(true);
        try {
          // ✅ CORREÇÃO: Filtrar fila por OP se houver uma selecionada
          const queue = await api.stations.getQueue(stationId, logic.selectedOP?.id);
          console.log(`📦 Fila de ${stationId}:`, queue);
          
          // Filtrar apenas items do projeto selecionado
          const filtered = queue.filter((item: any) => 
            item.project?.pi_number === logic.selectedProject?.piNumber &&
            item.project?.item === logic.selectedProject?.item
          );
          
          setQueueData(filtered);
          console.log(`✅ ${filtered.length} items na fila do projeto ${logic.selectedProject.piNumber}-${logic.selectedProject.item}`);
        } catch (error) {
          console.error('❌ Erro ao buscar fila:', error);
        } finally {
          setIsLoadingQueue(false);
        }
      }
    };

    fetchQueue();
    
    // Auto-refresh a cada 30 segundos
    const interval = setInterval(fetchQueue, 30000);
    return () => clearInterval(interval);
  }, [logic.selectedProject, logic.selectedOP, logic.flowStep, stationId, processedCount]); // ✅ Atualiza quando mudar OP

  // Focus management
  useEffect(() => {
    if (logic.flowStep === 'operation' && !logic.isPaused) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [logic.flowStep, logic.isPaused]);

  // Reset local state on project change
  useEffect(() => {
    setProcessedCount(0);
    setSessionProcessedCount(0);
    setCurrentRate(0);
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

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (logic.isPaused) return;

    const scannedCode = itemInput.trim();
    if (!scannedCode) return;

    // ✅ VALIDAÇÃO 1: Verificar se o núcleo existe no banco de dados e pertence ao projeto
    if (logic.selectedProject) {
      try {
        console.log('🔍 Validando núcleo no banco:', scannedCode);
        const validation = await api.production.validateItem(
          scannedCode, 
          `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`
        );
        
        if (!validation.isValid) {
          setVerificationStatus('invalid');
          alert(`❌ ${validation.message}\n\nCódigo escaneado: ${scannedCode}\nProjeto: ${logic.selectedProject.piNumber}-${logic.selectedProject.item}`);
          setItemInput('');
          setTimeout(() => setVerificationStatus('idle'), 2000);
          return;
        }
        
        console.log('✅ Núcleo validado com sucesso:', validation);
      } catch (error: any) {
        setVerificationStatus('invalid');
        alert(`❌ Erro ao validar núcleo no banco de dados:\n${error.message}\n\nCódigo: ${scannedCode}`);
        setItemInput('');
        setTimeout(() => setVerificationStatus('idle'), 2000);
        return;
      }
    }

    // ✅ VALIDAÇÃO 2: Verificar se o núcleo está na fila da estação
    const itemExists = queueData.find((item: any) => item.item_code === scannedCode);
    
    if (!itemExists) {
      // Código não existe na fila
      setVerificationStatus('invalid');
      alert(`❌ Núcleo ${scannedCode} não encontrado na fila desta estação!\n\nVerifique se:\n- O código está correto\n- O núcleo foi produzido na estação anterior\n- O núcleo ainda não foi processado`);
      setItemInput('');
      setTimeout(() => setVerificationStatus('idle'), 2000);
      return;
    }

    // ✅ VALIDAÇÃO 3: Verificar se ainda há itens disponíveis
    if (queueData.length === 0) {
      setVerificationStatus('invalid');
      alert('❌ Não há itens disponíveis na fila para processar!');
      setItemInput('');
      setTimeout(() => setVerificationStatus('idle'), 2000);
      return;
    }

    // ✅ FLUXO AUTOMÁTICO: Sempre inicia/finaliza automaticamente
    if (isWelding && currentItem) {
      // Já está soldando - finaliza a atual primeiro
      try {
        await logic.logProduction(currentItem, 1, 'OK');
        
        // Atualizar contador com valor real do backend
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
        
        // Atualizar contadores
        setProcessedCount(total);
        setSessionProcessedCount(prev => prev + 1); // Incremento local para resposta rápida do ritmo
        
        // ✅ CORREÇÃO: Se escaneou o MESMO item, apenas finaliza (não reinicia)
        if (scannedCode === currentItem) {
            console.log('✅ Finalizando item atual (Scan repetido)');
            setIsWelding(false);
            setCurrentItem(null);
            logic.stopTimer();
        } else {
            // Se escaneou OUTRO item, inicia automaticamente
            console.log('✅ Finalizando atual e iniciando novo item:', scannedCode);
            setCurrentItem(scannedCode);
            logic.resetTimer();
        }

        setVerificationStatus('valid');
        setItemInput('');
        setTimeout(() => setVerificationStatus('idle'), 2000);
        
      } catch (error: any) {
        const errorMessage = error?.message || 'Erro ao finalizar bobina anterior';
        alert(`❌ ERRO: ${errorMessage}`);
        console.error('Erro ao finalizar bobina anterior:', error);
        setVerificationStatus('invalid');
        setItemInput('');
        setTimeout(() => setVerificationStatus('idle'), 2000);
      }
    } else {
      // Não está soldando - inicia automaticamente
      setCurrentItem(scannedCode);
      setIsWelding(true);
      setVerificationStatus('valid');
      logic.resetTimer();
      setItemInput('');
      setTimeout(() => setVerificationStatus('idle'), 2000);
    }
  };

  const handleManualStart = () => {
    if (logic.isPaused) return;
    
    // ✅ VALIDAÇÃO: Verificar se há bobinas na fila antes de iniciar
    if (queueData.length === 0) {
      alert('❌ Não há bobinas disponíveis na fila para processar!\n\nPrimeiro produza bobinas na Bobinagem.');
      return;
    }
    
    setIsWelding(true);
    logic.resetTimer();
  };

  const handleFinish = async () => {
    if (logic.isPaused) return;
    
    // ✅ VERIFICAÇÃO: Sessão deve estar ativa
    if (!logic.sessionId) {
      alert('❌ ERRO CRÍTICO: Nenhuma sessão ativa!\n\nA sessão foi perdida. Por favor:\n1. Finalize a sessão atual\n2. Selecione o operador e projeto novamente');
      console.error('❌ sessionId não encontrado:', {
        sessionId: logic.sessionId,
        selectedProject: logic.selectedProject,
        selectedOperator: logic.selectedOperator,
        stationId: logic.currentStationId
      });
      return;
    }
    
    if (!logic.selectedProject) {
      alert('❌ ERRO: Nenhum projeto selecionado.');
      console.error('❌ selectedProject não encontrado');
      return;
    }
    
    console.log('🔄 Finalizando produção...', {
      sessionId: logic.sessionId,
      currentItem: currentItem,
      project: `${logic.selectedProject.piNumber}-${logic.selectedProject.item}`
    });
    
    try {
      // Registrar produção no backend
      // Se currentItem existe, usa ele. Se não, backend fará consumo FIFO
      await logic.logProduction(currentItem || undefined, 1, 'OK');
      
      console.log('✅ Produção registrada com sucesso');
      
      // ✅ Atualizar contador com valor real do backend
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
      
      // Atualizar contadores
      setProcessedCount(total);
      setSessionProcessedCount(prev => prev + 1); // Incremento local para resposta rápida do ritmo
      
      // Atualizar UI apenas após sucesso
      setIsWelding(false);
      setCurrentItem(null);
      logic.stopTimer(); // ✅ CORRIGIDO: Para o timer completamente
      
      // ✅ Recarregar fila após processar
      inputRef.current?.focus();
      
    } catch (error: any) {
      const errorMessage = error?.message || 'Erro ao registrar produção';
      alert(`❌ ERRO: ${errorMessage}`);
      console.error('Erro ao finalizar:', error);
    }
  };

  // Calculations
  // Meta Dinâmica: Baseada no tempo padrão do projeto (Ciclo em minutos)
  const stationTime = logic.selectedProject?.stationTimes?.find(st => st.stationId === stationId);
  const timePerUnit = stationTime?.timePerUnit || 10; // Fallback 10 min se não definido
  const targetRate = timePerUnit > 0 ? 60 / timePerUnit : 0;
  
  // ✅ CORRIGIDO: Usar fila real do backend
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
            total={(() => {
                const op = logic.selectedOP;
                const proj = logic.selectedProject;
                if (!proj) return 0;
                
                const coilsPerCap = proj.specifications?.coilsPerCapacitor || 1;
                
                if (unitType === 'nucleo') {
                    // Se unidade é núcleo, não multiplicar (1 Núcleo = 1 Capacitor)
                    if (op) return op.quantityPieces || 0;
                    return Math.ceil((proj.totalCoils || 0) / coilsPerCap);
                } else {
                    // Se unidade é bobina, multiplicar
                    if (op) return (op.quantityPieces || 0) * coilsPerCap;
                    return proj.totalCoils || 0;
                }
            })()} 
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
