import React, { useState, useRef, useEffect } from 'react';
import { Minus, Barcode, ScanLine } from 'lucide-react';
import { useStationLogic } from '../hooks/useStationLogic';
import { StationLayout } from '../components/Layout/StationLayout';
import { TimerDisplay } from '../components/TimerDisplay';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { ProjectMonitor } from '../components/ProjectMonitor';
import { api } from '../services/api';
import { Project } from '../types';

export function BobinagemStationV2() {
  const logic = useStationLogic();
  const inputRef = useRef<HTMLInputElement>(null);
  
  const [projects, setProjects] = useState<Project[]>([]);
  
  const [coilCount, setCoilCount] = useState(0);
  const [coilInput, setCoilInput] = useState('');
  
  // ✅ Novas features de controle
  const [currentRate, setCurrentRate] = useState(0); // Ritmo congelado no último registro
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [isRegistering, setIsRegistering] = useState(false);
  const [processedCodes, setProcessedCodes] = useState<Set<string>>(new Set());

  // ✅ Buscar projetos e métricas de produção (Bobinas Totais)
  useEffect(() => {
    const fetchData = async () => {
      try {
        const activeProjects = await api.projects.getActive();
        
        const projectsWithMetrics = await Promise.all(activeProjects.map(async (p: Project) => {
          let produced = 0;
          try {
            // Buscar OPs da Bobinagem e somar produção
            const ops = await api.productionOrders.getByProject(p.id!, 'bobinagem');
            produced = ops.reduce((acc: number, op: any) => acc + (op.producedQuantity || 0), 0);
          } catch (e) {
            console.error(`Erro métricas bobinagem ${p.piNumber}`, e);
          }
          
          return { ...p, producedCoils: produced };
        }));
        
        setProjects(projectsWithMetrics);
      } catch (e) {
        console.error('Erro ao buscar projetos:', e);
      }
    };
    
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  // Reset count when project changes
  useEffect(() => {
    if (!logic.selectedProject) {
        setCoilCount(0);
        setProcessedCodes(new Set());
        setCurrentRate(0);
    } else {
        // Resetar coilCount apenas para nova sessão (não para recuperação)
        if (!logic.sessionId) {
            setCoilCount(0);
            setProcessedCodes(new Set());
            setCurrentRate(0);
        }
    }
  }, [logic.selectedProject, logic.sessionId]);

  // ✅ Atualizar ritmo apenas quando a quantidade muda (Snapshot)
  useEffect(() => {
    if (coilCount > 0 && logic.sessionStartTime) {
        const elapsed = (Date.now() - logic.sessionStartTime.getTime()) / 1000;
        // Evitar divisão por zero ou números muito pequenos que geram taxas irreais
        if (elapsed > 1) {
            const rate = (coilCount / elapsed) * 3600;
            setCurrentRate(rate);
        }
    }
  }, [coilCount, logic.sessionStartTime]); // Dependência exclusiva em coilCount garante que não atualiza com o tempo (não decai)

  // Gerenciar cooldown
  useEffect(() => {
    if (cooldownSeconds > 0) {
      const timer = setInterval(() => {
        setCooldownSeconds(prev => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [cooldownSeconds]);

  // ✅ Escutar evento de recuperação de sessão para restaurar contador
  useEffect(() => {
    const handleSessionRecovered = (event: Event) => {
      const customEvent = event as CustomEvent;
      const { totalProduced } = customEvent.detail;
      setCoilCount(totalProduced);
    };

    window.addEventListener('session-recovered', handleSessionRecovered);
    
    return () => {
      window.removeEventListener('session-recovered', handleSessionRecovered);
    };
  }, []);

  // Focus
  useEffect(() => {
    if (logic.flowStep === 'operation' && !logic.isPaused) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [logic.flowStep, logic.isPaused]);

  const handleIncrementCoil = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (logic.isPaused) return;
    
    // ✅ VALIDAÇÃO: OP é obrigatória na Bobinagem
    if (!logic.selectedOP) {
      alert('❌ Selecione uma Ordem de Produção antes de iniciar a produção.');
      return;
    }
    
    // ✅ Bloqueio de 10s entre apontamentos ou registro em andamento
    if (cooldownSeconds > 0 || isRegistering) {
        return;
    }

    setIsRegistering(true);

    try {
      let itemCode: string | undefined = undefined;
      if (coilInput.trim()) {
        itemCode = coilInput.trim();
        
        // 🚫 BLOQUEIO IMEDIATO DE DUPLICIDADE (CACHE LOCAL)
        if (processedCodes.has(itemCode)) {
            const audio = new Audio('/error-beep.mp3'); 
            audio.play().catch(() => {});
            alert(`❌ BLOQUEIO: O item ${itemCode} já foi registrado nesta sessão!`);
            return;
        }
      }
      
      // ✅ Registrar produção no backend com tratamento de erro
      const result = await logic.logProduction(itemCode, 1, 'OK');
      
      // Se o backend gerou um novo código, vamos usá-lo
      const finalItemCode = itemCode || (result as any)?.itemCode;
      if (!finalItemCode) {
        throw new Error("Ocorreu um erro ao registrar a bobina. O código não foi gerado.");
      }
      
      // ✅ Sucesso: Atualizar estados
      setCoilCount(prev => prev + 1);
      setProcessedCodes(prev => new Set(prev).add(finalItemCode)); // Adiciona ao cache local
      
      // Ativar cooldown
      setCooldownSeconds(10);
      logic.resetTimer();
    } catch (error: any) {
      const errorMessage = error?.message || 'Erro desconhecido ao registrar produção';
      const audio = new Audio('/error-beep.mp3');
      audio.play().catch(() => {});
      
      alert(`❌ ERRO: ${errorMessage}`);
    } finally {
      setIsRegistering(false);
      setCoilInput('');
      inputRef.current?.focus();
    }
  };

  const handleDecrementCoil = async () => {
    if (logic.isPaused) return;
    if (coilCount > 0) {
      const reason = prompt('Justifique a redução:');
      if (reason) {
        setCoilCount(prev => prev - 1);
        
        // Registrar decremento no backend com justificativa
        const itemCode = `${logic.selectedProject?.piNumber}-${logic.selectedProject?.item}/BOB-${String(coilCount).padStart(4, '0')}`;
        
        try {
          await logic.logProduction(itemCode, -1, 'NOK', `Decremento: ${reason}`);
          console.log('✅ Decremento registrado:', itemCode, reason);
        } catch (error) {
          console.error('❌ Erro ao registrar decremento:', error);
        }
      }
    }
  };

  // Meta: Baseada no tempo padrão do projeto (Ciclo em minutos)
  const stationTime = logic.selectedProject?.stationTimes?.find(st => st.stationId === 'bobinagem');
  const timePerUnit = stationTime?.timePerUnit || 10; // Fallback 10 min
  const targetRate = timePerUnit > 0 ? 60 / timePerUnit : 0;

  const Metrics = (
    <>
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <RhythmMonitor currentRate={currentRate} targetRate={targetRate} />
      </div>
      
      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <ProjectMonitor 
            label="Bobinas Produzidas (OP)"
            type="coils"
            completed={(logic.selectedOP?.producedQuantity || 0) + coilCount} 
            total={(logic.selectedOP?.quantityPieces || 0) * (logic.selectedProject?.specifications.coilsPerCapacitor || 1)} 
         />
      </div>

      <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a] flex flex-col justify-center shadow-lg">
         <ProjectMonitor 
            label="Capacitores Prontos (OP)"
            type="capacitors"
            completed={Math.floor(((logic.selectedOP?.producedQuantity || 0) + coilCount) / (logic.selectedProject?.specifications.coilsPerCapacitor || 1))} 
            total={logic.selectedOP?.quantityPieces || 0} 
         />
      </div>
    </>
  );

  return (
    <StationLayout 
      title="Bobinagem" 
      stationId="bobinagem" 
      logic={logic}
      metrics={Metrics}
      projects={projects}
    >
        {/* Card Principal de Apontamento */}
        <div className={`flex-1 bg-[#2a2a2a] rounded-2xl border ${logic.isPaused ? 'border-[#ffd700] shadow-[0_0_30px_rgba(255,215,0,0.15)]' : 'border-[#3a3a3a] shadow-2xl'} p-4 md:p-6 flex flex-col overflow-hidden relative transition-all h-full`}>
            
            {/* Header do Card (Timer e Máquina) */}
            <div className="flex justify-between items-start w-full mb-4">
            <TimerDisplay startTime={logic.startTime} initialSeconds={logic.accumulatedTime} />
            <div className="text-right hidden sm:block">
                <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">
                    {logic.isPaused ? <span className="text-[#ffd700]">Pausado</span> : 'Sessão Ativa'}
                </div>
                <div className="flex flex-col items-end gap-1">
                    <div className="font-bold text-white bg-[#00ff88]/10 px-3 py-1 rounded text-sm border border-[#00ff88]/20 text-[#00ff88]">
                    {logic.selectedMachine?.name}
                    </div>
                    <div className="text-xs text-[#a0a0a0] font-medium bg-[#3a3a3a] px-2 py-0.5 rounded border border-[#444]">
                    Op. {logic.selectedOperator?.name}
                    </div>
                </div>
            </div>
            </div>

            {/* Área Central (Contador e Botões) */}
            <div className="flex-1 flex flex-col items-center justify-center gap-8 w-full max-w-4xl mx-auto">
            
            {/* Contador */}
            <div className="flex flex-col items-center">
                <span className="text-[#555] text-sm md:text-base tracking-[0.2em] uppercase font-bold mb-2">Bobinas nesta sessão</span>
                <div className={`text-[6rem] sm:text-[8rem] md:text-[10rem] lg:text-[12rem] leading-none font-bold font-mono tabular-nums drop-shadow-2xl select-none transition-all ${logic.isPaused ? 'text-[#444]' : 'text-[#00ff88]'}`}>
                    {coilCount}
                </div>
            </div>

            {/* Botões de Ação */}
            <div className="flex items-center justify-center gap-6 md:gap-12 w-full">
                {/* Botão Menos */}
                <button 
                    onClick={handleDecrementCoil} 
                    disabled={coilCount === 0 || logic.isPaused}
                    className={`w-20 h-20 md:w-24 md:h-24 rounded-2xl flex items-center justify-center transition-all active:scale-95 border-2 shadow-lg ${
                    coilCount > 0 && !logic.isPaused
                        ? 'bg-[#2a2a2a] hover:bg-[#ff4444] text-white border-[#444] hover:border-[#ff4444]' 
                        : 'bg-[#222] text-[#444] border-[#333] cursor-not-allowed'
                    }`}
                >
                    <Minus className="w-8 h-8 md:w-10 md:h-10" />
                </button>
                
                {/* Botão Registrar (Foca no Input / Simula Scan) */}
                <button 
                    onClick={(e) => {
                    handleIncrementCoil(e);
                    }} 
                    disabled={logic.isPaused || cooldownSeconds > 0 || isRegistering}
                    className={`flex-1 max-w-md h-24 md:h-32 rounded-3xl font-bold text-2xl md:text-4xl flex items-center justify-center gap-4 transition-all active:scale-98 group border-4 ${
                    logic.isPaused || cooldownSeconds > 0 || isRegistering
                        ? 'bg-[#222] text-[#444] border-[#333] cursor-not-allowed' 
                        : 'bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] shadow-[0_0_30px_rgba(0,255,136,0.3)] hover:shadow-[0_0_40px_rgba(0,255,136,0.5)] border-[#00ff88] hover:border-[#ccffdd]'
                    }`}
                >
                    <Barcode className="w-10 h-10 md:w-12 md:h-12 opacity-80 group-hover:scale-110 transition-transform" />
                    <div className="flex flex-col items-start leading-none">
                        <span>{isRegistering ? 'REGISTRANDO...' : cooldownSeconds > 0 ? `AGUARDE ${cooldownSeconds}s` : 'REGISTRAR'}</span>
                        <span className="text-sm font-normal opacity-70 mt-1">
                            {isRegistering ? 'Aguarde...' : cooldownSeconds > 0 ? 'Bloqueio de segurança' : 'Escanear NS'}
                        </span>
                    </div>
                </button>
            </div>
            </div>

            {/* Footer do Card (Input Scan Invisível/Discreto mas funcional) */}
            <div className="mt-8 w-full max-w-md mx-auto">
            <form onSubmit={handleIncrementCoil} className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <ScanLine className={`h-5 w-5 ${logic.isPaused ? 'text-[#444]' : 'text-[#00ff88] animate-pulse'}`} />
                </div>
                <input 
                    ref={inputRef}
                    type="text" 
                    value={coilInput} 
                    onChange={e => setCoilInput(e.target.value)} 
                    placeholder={logic.isPaused ? "Operação Pausada" : "Aguardando leitura do scanner..."}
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
