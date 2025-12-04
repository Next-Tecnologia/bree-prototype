import React, { useState } from 'react';
import { ArrowLeft, Play, Square, Users, AlertTriangle, RotateCcw, CheckCircle } from 'lucide-react';
import { TimerDisplay } from '../components/TimerDisplay';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { OPERATORS } from '../data/stations';
import { Operator } from '../types';
interface TestRecord {
  timestamp: Date;
  result: 'approved' | 'rejected';
  operator: string;
}
interface TesteSecoStationProps {
  onBack: () => void;
}
export function TesteSecoStation({
  onBack
}: TesteSecoStationProps) {
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [isOperating, setIsOperating] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [testHistory, setTestHistory] = useState<Record<string, TestRecord[]>>({});
  const [showResult, setShowResult] = useState(false);
  const [lastResult, setLastResult] = useState<'approved' | 'rejected' | null>(null);
  const handleScan = (code: string) => {
    setScannedCode(code);
    setShowResult(false);
    setLastResult(null);
  };
  const handleStart = () => {
    if (scannedCode && selectedOperator) {
      setIsOperating(true);
      setStartTime(new Date());
    }
  };
  const handleResult = (result: 'approved' | 'rejected') => {
    if (scannedCode && selectedOperator) {
      const record: TestRecord = {
        timestamp: new Date(),
        result,
        operator: selectedOperator.name
      };
      setTestHistory({
        ...testHistory,
        [scannedCode]: [...(testHistory[scannedCode] || []), record]
      });
      setLastResult(result);
      setShowResult(true);
      setIsOperating(false);
      setStartTime(null);
    }
  };
  const handleNewTest = () => {
    setScannedCode(null);
    setSelectedOperator(null);
    setShowResult(false);
    setLastResult(null);
  };
  const handleRetest = () => {
    setShowResult(false);
    setLastResult(null);
    setIsOperating(false);
    setStartTime(null);
  };
  const currentHistory = scannedCode ? testHistory[scannedCode] || [] : [];
  const previousTests = currentHistory.length;
  const canRecover = lastResult === 'rejected';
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
              <h1 className="text-3xl font-bold mb-1">Teste a Seco</h1>
              <div className="text-[#a0a0a0] text-sm">
                Teste de capacitores • Recuperação e reteste
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Scanner */}
            {!scannedCode && <div className="mb-6">
                <BarcodeScanner onScan={handleScan} />
              </div>}

            {/* Test Result Display */}
            {showResult && lastResult && <div className={`p-8 rounded-lg border-2 ${lastResult === 'approved' ? 'bg-[#00ff88] bg-opacity-10 border-[#00ff88]' : 'bg-[#ff4444] bg-opacity-10 border-[#ff4444]'}`}>
                <div className="text-center">
                  {lastResult === 'approved' ? <CheckCircle className="w-16 h-16 text-[#00ff88] mx-auto mb-4" /> : <AlertTriangle className="w-16 h-16 text-[#ff4444] mx-auto mb-4" />}
                  <div className={`font-bold text-4xl mb-2 ${lastResult === 'approved' ? 'text-[#00ff88]' : 'text-[#ff4444]'}`}>
                    {lastResult === 'approved' ? 'APROVADO' : 'REPROVADO'}
                  </div>
                  <div className="text-white font-mono text-xl mb-6">
                    {scannedCode}
                  </div>

                  {canRecover && <div className="bg-[#1a1a1a] p-4 rounded-lg mb-4">
                      <div className="text-[#ffd700] text-sm mb-2">
                        ⚠ Peça pode ser recuperada e testada novamente
                      </div>
                    </div>}

                  <div className="grid grid-cols-2 gap-3">
                    {canRecover && <button onClick={handleRetest} className="bg-[#ffd700] text-[#1a1a1a] py-4 rounded-lg font-bold hover:bg-[#ffdd33] transition-colors flex items-center justify-center gap-2">
                        <RotateCcw className="w-5 h-5" />
                        TESTAR NOVAMENTE
                      </button>}
                    <button onClick={handleNewTest} className={`bg-[#0066ff] text-white py-4 rounded-lg font-bold hover:bg-[#0055dd] transition-colors ${canRecover ? '' : 'col-span-2'}`}>
                      NOVO TESTE
                    </button>
                  </div>
                </div>
              </div>}

            {/* Operator Selection */}
            {scannedCode && !isOperating && !showResult && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-4">Capacitor Escaneado</h2>
                <div className="bg-[#1a1a1a] p-4 rounded-lg mb-6">
                  <div className="text-[#a0a0a0] text-xs mb-1">Código</div>
                  <div className="text-white font-bold text-2xl font-mono">
                    {scannedCode}
                  </div>
                  {previousTests > 0 && <div className="text-[#ffd700] text-xs mt-2">
                      ⚠ {previousTests} teste(s) anterior(es)
                    </div>}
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
                  INICIAR TESTE
                </button>
              </div>}

            {/* Test in Progress */}
            {isOperating && startTime && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-2xl font-bold mb-6">Teste em Andamento</h2>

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

                <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => handleResult('approved')} className="bg-[#00ff88] text-[#1a1a1a] py-8 rounded-lg font-bold text-xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-3">
                    <CheckCircle className="w-6 h-6" />
                    APROVAR
                  </button>
                  <button onClick={() => handleResult('rejected')} className="bg-[#ff4444] text-white py-8 rounded-lg font-bold text-xl hover:bg-[#dd3333] transition-colors flex items-center justify-center gap-3">
                    <AlertTriangle className="w-6 h-6" />
                    REPROVAR
                  </button>
                </div>
              </div>}
          </div>

          {/* Right Column - Test History */}
          {scannedCode && currentHistory.length > 0 && <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4">Histórico de Testes</h2>
              <div className="space-y-3">
                {currentHistory.map((test, index) => <div key={index} className={`p-4 rounded-lg border-2 ${test.result === 'approved' ? 'bg-[#00ff88] bg-opacity-5 border-[#00ff88]' : 'bg-[#ff4444] bg-opacity-5 border-[#ff4444]'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className={`font-bold ${test.result === 'approved' ? 'text-[#00ff88]' : 'text-[#ff4444]'}`}>
                        {test.result === 'approved' ? '✓ APROVADO' : '✗ REPROVADO'}
                      </div>
                      <div className="text-[#a0a0a0] text-xs">
                        Teste #{currentHistory.length - index}
                      </div>
                    </div>
                    <div className="text-[#a0a0a0] text-xs">
                      {test.timestamp.toLocaleString('pt-BR')}
                    </div>
                    <div className="text-[#a0a0a0] text-xs mt-1">
                      Operador: {test.operator}
                    </div>
                  </div>)}
              </div>
            </div>}
        </div>
      </div>
    </div>;
}