import React, { useState } from 'react';
import { ArrowLeft, Play, Square, Users, AlertTriangle, X } from 'lucide-react';
import { TimerDisplay } from '../components/TimerDisplay';
import { BatchItemInput } from '../components/BatchItemInput';
import { OPERATORS } from '../data/stations';
import { Operator, FAILURE_TYPES } from '../types';
interface BurnRecord {
  itemId: string;
  failureType: string;
}
interface LaboratorioStationProps {
  onBack: () => void;
}
export function LaboratorioStation({
  onBack
}: LaboratorioStationProps) {
  const [batchItems, setBatchItems] = useState<string[]>([]);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [isOperating, setIsOperating] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [burnedItems, setBurnedItems] = useState<BurnRecord[]>([]);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [selectedFailure, setSelectedFailure] = useState<string>('');
  const handleStart = () => {
    if (batchItems.length > 0 && selectedOperator) {
      setIsOperating(true);
      setStartTime(new Date());
    }
  };
  const handleMarkBurned = () => {
    if (selectedItem && selectedFailure) {
      setBurnedItems([...burnedItems, {
        itemId: selectedItem,
        failureType: selectedFailure
      }]);
      setSelectedItem(null);
      setSelectedFailure('');
    }
  };
  const handleRemoveBurned = (itemId: string) => {
    setBurnedItems(burnedItems.filter(b => b.itemId !== itemId));
  };
  const handleFinish = () => {
    setIsOperating(false);
    setStartTime(null);
    setBatchItems([]);
    setSelectedOperator(null);
    setBurnedItems([]);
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
              <h1 className="text-3xl font-bold mb-1">Laboratório</h1>
              <div className="text-[#a0a0a0] text-sm">
                Testes finais • Registro de falhas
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
                  INICIAR TESTES
                </button>
              </div>}

            {/* Operation in Progress */}
            {isOperating && startTime && <>
                <div className="bg-[#2a2a2a] p-6 rounded-lg">
                  <h2 className="text-2xl font-bold mb-6">
                    Testes em Andamento
                  </h2>

                  <div className="mb-6">
                    <TimerDisplay startTime={startTime} />
                  </div>

                  <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
                    <div className="text-[#a0a0a0] text-xs mb-2">
                      Operador: {selectedOperator?.name}
                    </div>
                    <div className="text-[#a0a0a0] text-xs">
                      Capacitores no lote: {batchItems.length}
                    </div>
                  </div>

                  <button onClick={handleFinish} className="w-full bg-[#0066ff] text-white py-6 rounded-lg font-bold text-xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3">
                    <Square className="w-6 h-6" />
                    FINALIZAR TESTES
                  </button>
                </div>

                {/* Burn Registration */}
                <div className="bg-[#2a2a2a] p-6 rounded-lg">
                  <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <AlertTriangle className="w-6 h-6 text-[#ff4444]" />
                    Registrar Falha
                  </h2>

                  <div className="space-y-4">
                    <div>
                      <label className="text-[#a0a0a0] text-sm mb-2 block">
                        Selecionar Capacitor
                      </label>
                      <select value={selectedItem || ''} onChange={e => setSelectedItem(e.target.value)} className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none">
                        <option value="">Selecione...</option>
                        {batchItems.filter(item => !burnedItems.find(b => b.itemId === item)).map(item => <option key={item} value={item}>
                              {item}
                            </option>)}
                      </select>
                    </div>

                    <div>
                      <label className="text-[#a0a0a0] text-sm mb-2 block">
                        Tipo de Falha
                      </label>
                      <select value={selectedFailure} onChange={e => setSelectedFailure(e.target.value)} className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none" disabled={!selectedItem}>
                        <option value="">Selecione...</option>
                        {FAILURE_TYPES.map(type => <option key={type} value={type}>
                            {type}
                          </option>)}
                      </select>
                    </div>

                    <button onClick={handleMarkBurned} disabled={!selectedItem || !selectedFailure} className={`w-full py-4 rounded-lg font-bold transition-colors ${selectedItem && selectedFailure ? 'bg-[#ff4444] text-white hover:bg-[#dd3333]' : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed'}`}>
                      REGISTRAR FALHA
                    </button>
                  </div>

                  {burnedItems.length > 0 && <div className="mt-6">
                      <div className="text-[#a0a0a0] text-sm mb-3">
                        Falhas Registradas:
                      </div>
                      <div className="space-y-2">
                        {burnedItems.map(burn => <div key={burn.itemId} className="bg-[#ff4444] bg-opacity-10 border border-[#ff4444] p-3 rounded-lg">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-white font-mono text-sm">
                                  {burn.itemId}
                                </div>
                                <div className="text-[#ff4444] text-xs mt-1">
                                  {burn.failureType}
                                </div>
                              </div>
                              <button onClick={() => handleRemoveBurned(burn.itemId)} className="text-[#ff4444] hover:text-[#ff6666]">
                                <X className="w-5 h-5" />
                              </button>
                            </div>
                          </div>)}
                      </div>
                    </div>}
                </div>
              </>}
          </div>

          {/* Right Column - Batch Info */}
          {batchItems.length > 0 && <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4">Lote Atual</h2>
              <div className="space-y-4">
                <div className="bg-[#1a1a1a] p-4 rounded-lg text-center">
                  <div className="text-[#a0a0a0] text-sm mb-1">Total</div>
                  <div className="text-[#00ff88] font-bold text-3xl">
                    {batchItems.length}
                  </div>
                </div>

                {isOperating && <>
                    <div className="bg-[#1a1a1a] p-4 rounded-lg text-center">
                      <div className="text-[#a0a0a0] text-sm mb-1">
                        Aprovados
                      </div>
                      <div className="text-[#00ff88] font-bold text-2xl">
                        {batchItems.length - burnedItems.length}
                      </div>
                    </div>

                    <div className="bg-[#1a1a1a] p-4 rounded-lg text-center">
                      <div className="text-[#a0a0a0] text-sm mb-1">
                        Com Falha
                      </div>
                      <div className="text-[#ff4444] font-bold text-2xl">
                        {burnedItems.length}
                      </div>
                    </div>
                  </>}
              </div>

              <div className="mt-6 space-y-2 max-h-96 overflow-y-auto">
                {batchItems.map(item => {
              const burned = burnedItems.find(b => b.itemId === item);
              return <div key={item} className={`p-3 rounded-lg ${burned ? 'bg-[#ff4444] bg-opacity-10 border border-[#ff4444]' : 'bg-[#1a1a1a]'}`}>
                      <div className="text-white font-mono text-sm">{item}</div>
                      {burned && <div className="text-[#ff4444] text-xs mt-1">
                          {burned.failureType}
                        </div>}
                    </div>;
            })}
              </div>
            </div>}
        </div>
      </div>
    </div>;
}