import React, { useState } from 'react';
import { ArrowLeft, Play, Square, Users, AlertCircle } from 'lucide-react';
import { TimerDisplay } from '../components/TimerDisplay';
import { BatchItemInput } from '../components/BatchItemInput';
import { OPERATORS } from '../data/stations';
import { Operator } from '../types';
interface EstufaStationProps {
  onBack: () => void;
}
const ESTUFA_DURATION = 6 * 60 * 60; // 6 hours in seconds
export function EstufaStation({
  onBack
}: EstufaStationProps) {
  const [batchItems, setBatchItems] = useState<string[]>([]);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [isOperating, setIsOperating] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showCompleteAlert, setShowCompleteAlert] = useState(false);
  const handleStart = () => {
    if (batchItems.length > 0 && selectedOperator) {
      setIsOperating(true);
      setStartTime(new Date());
      setShowCompleteAlert(false);
    }
  };
  const handleComplete = () => {
    setShowCompleteAlert(true);
  };
  const handleFinish = () => {
    setIsOperating(false);
    setStartTime(null);
    setBatchItems([]);
    setSelectedOperator(null);
    setShowCompleteAlert(false);
  };
  return <div className="min-h-screen bg-[#1a1a1a] p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button onClick={onBack} className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>

          <div className="flex items-center gap-6">
            <img src="/Bree_principal-RGB.png" alt="Bree" className="h-10" />
            <div className="border-l-2 border-[#3a3a3a] pl-6">
              <h1 className="text-3xl font-bold mb-1">Estufa</h1>
              <div className="text-[#a0a0a0] text-sm">
                Processo de 6 horas • Múltiplos capacitores
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Batch Input */}
            {!isOperating && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-4">
                  Adicionar Capacitores ao Lote
                </h2>
                <BatchItemInput items={batchItems} onItemsChange={setBatchItems} />
              </div>}

            {/* Operator Selection */}
            {!isOperating && batchItems.length > 0 && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <label className="flex items-center gap-2 text-[#a0a0a0] text-sm mb-3">
                  <Users className="w-5 h-5" />
                  Selecionar Operador
                </label>
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {OPERATORS.map(operator => <button key={operator.id} onClick={() => setSelectedOperator(operator)} className={`p-4 rounded-lg text-left transition-all ${selectedOperator?.id === operator.id ? 'bg-[#00ff88] text-[#1a1a1a] border-2 border-[#00ff88]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                      <div className="font-bold">{operator.name}</div>
                      <div className={`text-xs mt-1 ${selectedOperator?.id === operator.id ? 'text-[#1a1a1a] opacity-70' : 'text-[#a0a0a0]'}`}>
                        {operator.badge}
                      </div>
                    </button>)}
                </div>

                <button onClick={handleStart} disabled={!selectedOperator} className={`w-full py-6 rounded-lg font-bold text-xl transition-colors flex items-center justify-center gap-3 ${selectedOperator ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
                  <Play className="w-6 h-6" />
                  INICIAR ESTUFA (6 HORAS)
                </button>
              </div>}

            {/* Operation in Progress */}
            {isOperating && startTime && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Estufa em Operação</h2>

                {showCompleteAlert && <div className="bg-[#00ff88] bg-opacity-10 border-2 border-[#00ff88] p-4 rounded-lg mb-6 animate-pulse">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="w-6 h-6 text-[#00ff88]" />
                      <div>
                        <div className="text-[#00ff88] font-bold">
                          Estufa Finalizada!
                        </div>
                        <div className="text-[#a0a0a0] text-sm">
                          Clique em FINALIZAR para encerrar o processo
                        </div>
                      </div>
                    </div>
                  </div>}

                <div className="mb-6">
                  <TimerDisplay startTime={startTime} isCountdown={true} countdownSeconds={ESTUFA_DURATION} onComplete={handleComplete} />
                </div>

                <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
                  <div className="text-[#a0a0a0] text-xs mb-2">
                    Operador: {selectedOperator?.name}
                  </div>
                  <div className="text-[#a0a0a0] text-xs mb-2">
                    Capacitores no lote: {batchItems.length}
                  </div>
                </div>

                <button onClick={handleFinish} className="w-full bg-[#0066ff] text-white py-6 rounded-lg font-bold text-xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3">
                  <Square className="w-6 h-6" />
                  FINALIZAR PROCESSO
                </button>
              </div>}
          </div>

          {/* Right Column - Batch Info */}
          {batchItems.length > 0 && <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4">Lote Atual</h2>
              <div className="bg-[#1a1a1a] p-4 rounded-lg mb-4 text-center">
                <div className="text-[#a0a0a0] text-sm mb-1">
                  Total de Capacitores
                </div>
                <div className="text-[#00ff88] font-bold text-3xl">
                  {batchItems.length}
                </div>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {batchItems.map((item, index) => <div key={index} className="bg-[#1a1a1a] p-3 rounded-lg text-white font-mono text-sm">
                    {item}
                  </div>)}
              </div>
            </div>}
        </div>
      </div>
    </div>;
}