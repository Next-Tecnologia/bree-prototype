import React, { useState } from 'react';
import { ArrowLeft, Play, Pause, CheckCircle } from 'lucide-react';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { ProductInfo } from '../components/ProductInfo';
import { STATIONS, MOCK_PROJECTS } from '../data/stations';
interface StationViewProps {
  stationId: string;
  onBack: () => void;
}
export function StationView({
  stationId,
  onBack
}: StationViewProps) {
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const station = STATIONS.find(s => s.id === stationId);
  const product = scannedCode ? MOCK_PROJECTS.find(p => `${p.piNumber}-${p.item}` === scannedCode) : null;
  const handleScan = (code: string) => {
    setScannedCode(code);
  };
  const handleStartProcess = () => {
    setIsProcessing(true);
  };
  const handleFinishProcess = () => {
    setIsProcessing(false);
    setScannedCode(null);
  };
  if (!station) {
    return <div className="min-h-screen bg-[#1a1a1a] p-6">
        <div className="max-w-4xl mx-auto">
          <button onClick={onBack} className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>
          <div className="text-white text-center py-12">
            Posto não encontrado
          </div>
        </div>
      </div>;
  }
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
              <h1 className="text-3xl font-bold mb-1">{station.name}</h1>
              <div className="text-[#a0a0a0] text-sm">
                Posto de trabalho • Status:{' '}
                <span className={station.status === 'active' ? 'text-[#00ff88]' : station.status === 'idle' ? 'text-[#ffd700]' : 'text-[#ff4444]'}>
                  {station.status === 'active' ? 'Ativo' : station.status === 'idle' ? 'Ocioso' : 'Aguardando'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Scanner */}
        {!scannedCode && <div className="mb-6">
            <BarcodeScanner onScan={handleScan} />
          </div>}

        {/* Product Info */}
        {product && <div className="mb-6">
            <ProductInfo product={product} />
          </div>}

        {/* Process Controls */}
        {scannedCode && <div className="bg-[#2a2a2a] p-6 rounded-lg">
            <h2 className="text-2xl font-bold mb-6">Controles de Processo</h2>

            {!isProcessing ? <button onClick={handleStartProcess} className="w-full bg-[#00ff88] text-[#1a1a1a] py-6 rounded-lg font-bold text-xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-3">
                <Play className="w-6 h-6" />
                INICIAR PROCESSO
              </button> : <div className="space-y-4">
                <div className="bg-[#00ff88] bg-opacity-10 border-2 border-[#00ff88] p-4 rounded-lg flex items-center gap-3">
                  <div className="animate-pulse">
                    <div className="w-3 h-3 bg-[#00ff88] rounded-full"></div>
                  </div>
                  <span className="text-[#00ff88] font-bold">
                    Processo em andamento...
                  </span>
                </div>

                <button onClick={handleFinishProcess} className="w-full bg-[#0066ff] text-white py-6 rounded-lg font-bold text-xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3">
                  <CheckCircle className="w-6 h-6" />
                  FINALIZAR PROCESSO
                </button>
              </div>}
          </div>}

        {/* Station Stats */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="bg-[#2a2a2a] p-4 rounded-lg">
            <div className="text-[#a0a0a0] text-xs mb-1">Processados Hoje</div>
            <div className="text-white font-bold text-2xl">
              {station.productsProcessedToday}
            </div>
          </div>

          <div className="bg-[#2a2a2a] p-4 rounded-lg">
            <div className="text-[#a0a0a0] text-xs mb-1">Tempo Médio</div>
            <div className="text-white font-bold text-2xl">
              {station.averageTime}
            </div>
          </div>

          <div className="bg-[#2a2a2a] p-4 rounded-lg">
            <div className="text-[#a0a0a0] text-xs mb-1">Eficiência</div>
            <div className={`font-bold text-2xl ${(station.efficiency || 0) >= 90 ? 'text-[#00ff88]' : (station.efficiency || 0) >= 70 ? 'text-[#ffd700]' : 'text-[#ff4444]'}`}>
              {station.efficiency || 0}%
            </div>
          </div>
        </div>
      </div>
    </div>;
}