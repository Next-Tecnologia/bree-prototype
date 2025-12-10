import React, { useState, useEffect } from 'react';
import { Play, Square, CheckCircle, Package, ArrowRight, PaintBucket, Wind, Layers } from 'lucide-react';
import { StationLayout } from '../components/Layout/StationLayout';
import { useStationLogic } from '../hooks/useStationLogic';
import { TimerDisplay } from '../components/TimerDisplay';
import { BatchItemInput } from '../components/BatchItemInput';
import { RhythmMonitor } from '../components/RhythmMonitor';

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

export function PinturaStation() {
  const logic = useStationLogic();
  
  // Local state
  const [stage, setStage] = useState<PaintingStage>('setup');
  const [batchItems, setBatchItems] = useState<string[]>([]);
  const [startTime, setStartTime] = useState<Date | null>(null);
  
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

  const handleNextStage = () => {
    updateRhythm(stage);
    const currentIndex = STAGES.findIndex(s => s.id === stage);
    if (currentIndex < STAGES.length - 1) {
      setStage(STAGES[currentIndex + 1].id);
    } else {
      setStage('finished');
    }
  };

  const handleFinish = () => {
    setStage('setup');
    setBatchItems([]);
    setStartTime(null);
    // Reset rhythm for next batch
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
                  Pintor: <span className="text-white font-bold">{logic.selectedOperator?.name}</span>
                </div>
              </div>

              <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-3">
                <Package className="w-8 h-8 text-[#00ff88]" />
                Carregamento do Varal
              </h2>

              <div className="flex-1 overflow-hidden flex flex-col">
                 <BatchItemInput items={batchItems} onItemsChange={setBatchItems} placeholder="Escanear peça..." />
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
                  FINALIZAR CARREGAMENTO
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
                 O varal com {batchItems.length} peças finalizou o ciclo de pintura.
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
