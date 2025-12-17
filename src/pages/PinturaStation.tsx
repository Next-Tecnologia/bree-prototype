import React, { useState, useEffect, useRef } from 'react';
import { Play, Square, CheckCircle, Package, ArrowRight, PaintBucket, Wind, Layers, Plus, X, AlertCircle } from 'lucide-react';
import { StationLayout } from '../components/Layout/StationLayout';
import { useStationLogic } from '../hooks/useStationLogic';
import { TimerDisplay } from '../components/TimerDisplay';
import { RhythmMonitor } from '../components/RhythmMonitor';
import { api } from '../services/api';

type PaintingStage = 'setup' | 'primer' | 'pintura' | 'secagem' | 'finished';

const STAGES: { id: PaintingStage; label: string; icon: any; targetMinutes: number }[] = [
  { id: 'setup', label: 'Carregamento', icon: Package, targetMinutes: 10 },
  { id: 'primer', label: 'Primer', icon: Layers, targetMinutes: 20 },
  { id: 'pintura', label: 'Pintura', icon: PaintBucket, targetMinutes: 30 },
  { id: 'secagem', label: 'Secagem', icon: Wind, targetMinutes: 40 }
];

// Calculate based on total cycle time (sum of all targets)
const TOTAL_CYCLE_MINUTES = STAGES.reduce((acc, s) => acc + s.targetMinutes, 0);
const TARGET_RATE = 60 / TOTAL_CYCLE_MINUTES; // Batches per hour

interface BatchItem {
  code: string;
  id: string; // WorkItem ID
}

export function PinturaStation() {
  const logic = useStationLogic();
  
  // Local state
  const [stage, setStage] = useState<PaintingStage>('setup');
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  
  // Input State
  const [inputCode, setInputCode] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Rhythm State
  const [stageStartTime, setStageStartTime] = useState<number>(Date.now());
  const [cumulativeActualTime, setCumulativeActualTime] = useState(0); // Minutes
  const [cumulativeTargetTime, setCumulativeTargetTime] = useState(0); // Minutes
  const [currentRate, setCurrentRate] = useState(TARGET_RATE);

  // Auto-start timer on stage change (except setup/finished)
  useEffect(() => {
    setStageStartTime(Date.now());
    if (stage !== 'setup' && stage !== 'finished') {
      setStartTime(new Date());
    } else {
      setStartTime(null);
    }
  }, [stage]);

  // Focus input on setup
  useEffect(() => {
    if (stage === 'setup') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [stage]);

  const updateRhythm = (currentStageId: PaintingStage) => {
    const stageInfo = STAGES.find(s => s.id === currentStageId);
    if (!stageInfo) return;

    const actualMinutes = (Date.now() - stageStartTime) / 1000 / 60;
    const newActualTotal = cumulativeActualTime + actualMinutes;
    const newTargetTotal = cumulativeTargetTime + stageInfo.targetMinutes;

    setCumulativeActualTime(newActualTotal);
    setCumulativeTargetTime(newTargetTotal);

    // Efficiency = Expected / Actual
    // Rate = TargetRate * Efficiency
    // If Actual is 0 (instant click), cap efficiency
    const efficiency = newActualTotal > 0 ? newTargetTotal / newActualTotal : 1;
    setCurrentRate(TARGET_RATE * efficiency);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inputCode.trim();
    if (!code) return;
    
    if (batchItems.some(i => i.code === code)) {
      alert('Item já adicionado ao lote.');
      setInputCode('');
      return;
    }

    setIsValidating(true);
    try {
      const match = code.match(/^(\d+-\d+)\//);
      const projectId = match ? match[1] : null;

      if (!projectId) {
        throw new Error('Formato inválido.');
      }

      const validation = await api.production.validateItem(code, projectId, 'pintura');
      if (!validation.isValid || !validation.item) {
        throw new Error(validation.message);
      }

      setBatchItems([...batchItems, { code, id: validation.item.id }]);
      setInputCode('');
    } catch (error: any) {
      alert(`Erro: ${error.message}`);
    } finally {
      setIsValidating(false);
      inputRef.current?.focus();
    }
  };

  const handleRemoveItem = (code: string) => {
    setBatchItems(batchItems.filter(i => i.code !== code));
  };

  const logStage = async (action: 'START' | 'FINISH' | 'PAUSE', stageName: string) => {
    try {
        await Promise.all(batchItems.map(item => {
            const match = item.code.match(/^(\d+-\d+)\//);
            const projectId = match ? match[1] : '';
            return api.production.logProduction({
                sessionId: logic.sessionId || undefined,
                stationId: 'pintura',
                operatorId: logic.selectedOperator?.id,
                projectId,
                action,
                status: action === 'FINISH' ? 'OK' : undefined,
                itemCode: item.code,
                notes: `${action === 'START' ? 'Iniciando' : action === 'FINISH' ? 'Finalizando' : 'Pausando'} etapa: ${stageName}`
            });
        }));
    } catch (error) {
        console.error(`Erro ao logar etapa ${stageName}:`, error);
    }
  };

  const handleNextStage = async () => {
    if (batchItems.length === 0) return;

    try {
        if (stage === 'setup') {
            // 1. Iniciar Batch Global
            const batch = await api.batch.start({
                stationId: 'pintura',
                operatorId: logic.selectedOperator?.id, // Opcional
                workItemIds: batchItems.map(i => i.id)
            });
            setBatchId(batch.id);

            // 2. Registrar Início Primer
            await logStage('START', 'Primer');
            
            setStage('primer');
        } else if (stage === 'primer') {
            await logStage('PAUSE', 'Primer');
            await logStage('START', 'Pintura');
            setStage('pintura');
        } else if (stage === 'pintura') {
            await logStage('PAUSE', 'Pintura');
            await logStage('START', 'Secagem');
            setStage('secagem');
        } else if (stage === 'secagem') {
            await logStage('FINISH', 'Secagem');
            
            // Finalizar Batch Global -> Move para Embalagem
            if (batchId) {
                // ✅ PINTURA: Pular atualização de contador da estação pois logProduction já contabilizou
                await api.batch.finish(batchId, { skipStationUpdate: true });
            }
            
            setStage('finished');
        }
        
        updateRhythm(stage);
    } catch (error: any) {
        alert(`Erro ao avançar etapa: ${error.message}`);
    }
  };

  const handleFinish = () => {
    setStage('setup');
    setBatchItems([]);
    setBatchId(null);
    setStartTime(null);
    setCumulativeActualTime(0);
    setCumulativeTargetTime(0);
    setCurrentRate(TARGET_RATE);
  };

  const currentStageInfo = STAGES.find(s => s.id === stage);

  return (
    <StationLayout
      title="Pintura"
      stationId="pintura"
      logic={logic}
      hideMachineSelection={true}
      skipProjectSelection={true}
      hideFooterActions={true}
      alwaysShowBackButton={true}
      metrics={
        <RhythmMonitor 
          currentRate={currentRate} 
          targetRate={TARGET_RATE} 
          label="Ritmo do Lote (Lotes/Hora)" 
        />
      }
    >
      <div className="h-full flex flex-col gap-6">
        
        {/* Stepper */}
        {stage !== 'finished' && (
          <div className="bg-[#2a2a2a] p-8 rounded-xl border border-[#3a3a3a]">
            <div className="max-w-3xl mx-auto relative flex justify-between">
              {/* Progress Bar Background */}
              <div className="absolute top-5 left-0 w-full h-1 bg-[#3a3a3a] -z-10"></div>
              <div className="absolute top-5 left-0 h-1 bg-[#00ff88] -z-10 transition-all duration-500"
                   style={{ width: `${(STAGES.findIndex(s => s.id === stage) / (STAGES.length - 1)) * 100}%` }}
              ></div>

              {STAGES.map((s, idx) => {
                const isActive = s.id === stage;
                const isCompleted = STAGES.findIndex(step => step.id === stage) > idx;
                const Icon = s.icon;

                return (
                  <div key={s.id} className="flex flex-col items-center gap-3 relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                      isActive ? 'bg-[#00ff88] border-[#00ff88] text-[#1a1a1a] scale-125 shadow-[0_0_20px_rgba(0,255,136,0.4)]' :
                      isCompleted ? 'bg-[#1a1a1a] border-[#00ff88] text-[#00ff88]' :
                      'bg-[#1a1a1a] border-[#3a3a3a] text-[#555]'
                    }`}>
                      {isCompleted ? <CheckCircle className="w-6 h-6" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <span className={`text-xs font-bold uppercase ${
                      isActive ? 'text-[#00ff88]' : 
                      isCompleted ? 'text-[#00ff88]/70' : 
                      'text-[#555]'
                    }`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 bg-[#2a2a2a] rounded-xl border border-[#3a3a3a] p-6 flex flex-col overflow-hidden">
          
          {stage === 'setup' && (
            <div className="max-w-4xl mx-auto w-full flex flex-col h-full animate-fade-in">
              <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6 border border-[#3a3a3a] flex justify-between items-center">
                <div className="text-[#a0a0a0]">
                  Pintor: <span className="text-white font-bold">{logic.selectedOperator?.name || 'Não selecionado'}</span>
                </div>
              </div>

              <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-3">
                <Package className="w-8 h-8 text-[#00ff88]" />
                Carregamento do Varal
              </h2>

              {/* Manual Input */}
              <div className="mb-4">
                <form onSubmit={handleAddItem} className="flex gap-2">
                  <input 
                    ref={inputRef}
                    type="text" 
                    value={inputCode} 
                    onChange={e => setInputCode(e.target.value)} 
                    placeholder="Escaneie a peça..." 
                    className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-sm"
                    disabled={isValidating}
                    autoFocus
                  />
                  <button 
                    type="submit" 
                    disabled={isValidating || !inputCode.trim()}
                    className={`px-6 py-3 rounded-lg font-bold flex items-center gap-2 transition-colors ${
                      isValidating || !inputCode.trim() 
                        ? 'bg-[#3a3a3a] text-[#555] cursor-not-allowed'
                        : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'
                    }`}
                  >
                    {isValidating ? '...' : <Plus className="w-5 h-5" />}
                  </button>
                </form>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 border border-[#3a3a3a] rounded-lg p-2 bg-[#1f1f1f]">
                 {batchItems.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[#555] italic">
                        Nenhuma peça carregada
                    </div>
                 ) : (
                    batchItems.map(item => (
                        <div key={item.code} className="flex items-center justify-between bg-[#2a2a2a] px-4 py-3 rounded-lg border border-[#3a3a3a]">
                            <span className="text-white font-mono font-bold">{item.code}</span>
                            <button onClick={() => handleRemoveItem(item.code)} className="text-[#ff4444] hover:text-[#ff6666]">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    ))
                 )}
              </div>

              <div className="mt-6">
                <button 
                  onClick={handleNextStage} 
                  disabled={batchItems.length === 0}
                  className={`w-full py-6 rounded-xl font-bold text-xl transition-all flex items-center justify-center gap-3 ${
                    batchItems.length > 0
                      ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] shadow-lg shadow-[#00ff88]/20' 
                      : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed opacity-50'
                  }`}
                >
                  <ArrowRight className="w-6 h-6" />
                  INICIAR PROCESSO
                </button>
              </div>
            </div>
          )}

          {(stage === 'primer' || stage === 'pintura' || stage === 'secagem') && (
            <div className="max-w-4xl mx-auto w-full flex flex-col h-full items-center justify-center animate-fade-in text-center">
               
               <div className="mb-8">
                  <div className={`w-24 h-24 rounded-full flex items-center justify-center border-4 mb-4 mx-auto ${
                    stage === 'primer' ? 'border-[#ffd700] text-[#ffd700] bg-[#ffd700]/10' :
                    stage === 'pintura' ? 'border-[#0066ff] text-[#0066ff] bg-[#0066ff]/10' :
                    'border-[#ff4444] text-[#ff4444] bg-[#ff4444]/10'
                  }`}>
                     {React.createElement(currentStageInfo?.icon || Package, { className: "w-12 h-12" })}
                  </div>
                  <h2 className="text-4xl font-bold text-white mb-2">{currentStageInfo?.label}</h2>
                  <p className="text-[#a0a0a0]">{batchItems.length} itens no varal</p>
               </div>

               <div className="mb-12">
                  <TimerDisplay startTime={startTime} />
               </div>

               <button 
                  onClick={handleNextStage}
                  className="w-full max-w-md py-6 rounded-xl font-bold text-xl bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] shadow-lg shadow-[#00ff88]/20 flex items-center justify-center gap-3"
               >
                  <CheckCircle className="w-6 h-6" />
                  CONCLUIR {currentStageInfo?.label.toUpperCase()}
               </button>
            </div>
          )}

          {stage === 'finished' && (
            <div className="max-w-4xl mx-auto w-full flex flex-col h-full items-center justify-center animate-fade-in text-center">
               <div className="w-32 h-32 rounded-full bg-[#00ff88]/10 flex items-center justify-center border-4 border-[#00ff88] mb-6">
                 <CheckCircle className="w-16 h-16 text-[#00ff88]" />
               </div>
               
               <h2 className="text-4xl font-bold text-white mb-4">Processo Concluído!</h2>
               <p className="text-[#a0a0a0] text-xl mb-12">
                 O varal com {batchItems.length} peças finalizou o ciclo de pintura e foi enviado para Embalagem.
               </p>

               <button
                 onClick={handleFinish}
                 className="w-full max-w-md py-6 rounded-xl font-bold text-[#1a1a1a] bg-[#00ff88] hover:bg-[#00dd77] transition-all shadow-[0_0_30px_rgba(0,255,136,0.3)]"
               >
                 LIBERAR VARAL
               </button>
            </div>
          )}

        </div>
      </div>
    </StationLayout>
  );
}
