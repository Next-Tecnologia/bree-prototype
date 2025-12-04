import React, { useState } from 'react';
import { ArrowLeft, Play, Square, Users } from 'lucide-react';
import { TimerDisplay } from '../components/TimerDisplay';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { OPERATORS } from '../data/stations';
import { Operator } from '../types';
interface GenericTimerStationProps {
  stationId: string;
  stationName: string;
  onBack: () => void;
}
export function GenericTimerStation({
  stationId,
  stationName,
  onBack
}: GenericTimerStationProps) {
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [isOperating, setIsOperating] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const handleScan = (code: string) => {
    setScannedCode(code);
  };
  const handleStart = () => {
    if (scannedCode && selectedOperator) {
      setIsOperating(true);
      setStartTime(new Date());
    }
  };
  const handleFinish = () => {
    setIsOperating(false);
    setStartTime(null);
    setScannedCode(null);
    setSelectedOperator(null);
  };
  return <div className="min-h-screen bg-[#1a1a1a] p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button onClick={onBack} className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>

          <div className="flex items-center gap-6">
            <img src="/Bree_principal-RGB.png" alt="Bree" className="h-10" />
            <div className="border-l-2 border-[#3a3a3a] pl-6">
              <h1 className="text-3xl font-bold mb-1">{stationName}</h1>
              <div className="text-[#a0a0a0] text-sm">
                Registro de operação com timer
              </div>
            </div>
          </div>
        </div>

        {/* Scanner */}
        {!scannedCode && <div className="mb-6">
            <BarcodeScanner onScan={handleScan} />
          </div>}

        {/* Operator Selection */}
        {scannedCode && !isOperating && <div className="bg-[#2a2a2a] p-6 rounded-lg mb-6">
            <h2 className="text-2xl font-bold mb-4">Capacitor Escaneado</h2>
            <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
              <div className="text-[#a0a0a0] text-xs mb-1">Código</div>
              <div className="text-white font-bold text-2xl font-mono">
                {scannedCode}
              </div>
            </div>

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
              INICIAR OPERAÇÃO
            </button>
          </div>}

        {/* Operation in Progress */}
        {isOperating && startTime && <div className="bg-[#2a2a2a] p-6 rounded-lg">
            <h2 className="text-2xl font-bold mb-6">Operação em Andamento</h2>

            <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
              <div className="text-[#a0a0a0] text-xs mb-1">Capacitor</div>
              <div className="text-white font-bold text-xl font-mono">
                {scannedCode}
              </div>
              <div className="text-[#a0a0a0] text-xs mt-2">
                Operador: {selectedOperator?.name}
              </div>
            </div>

            <div className="mb-6">
              <TimerDisplay startTime={startTime} />
            </div>

            <button onClick={handleFinish} className="w-full bg-[#0066ff] text-white py-6 rounded-lg font-bold text-xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3">
              <Square className="w-6 h-6" />
              FINALIZAR OPERAÇÃO
            </button>
          </div>}
      </div>
    </div>;
}