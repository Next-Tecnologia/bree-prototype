import React, { useEffect, useState } from 'react';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { ProductInfo } from '../components/ProductInfo';
import { ArrowLeft, Play, Square, Clock } from 'lucide-react';
import { STATIONS, MOCK_PRODUCTS } from '../data/stations';
interface StationViewProps {
  stationId: string;
  onBack: () => void;
}
export function StationView({
  stationId,
  onBack
}: StationViewProps) {
  const station = STATIONS.find(s => s.id === stationId);
  const [scannedProduct, setScannedProduct] = useState<any>(null);
  const [isOperating, setIsOperating] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isOperating) {
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOperating]);
  const handleScan = (code: string) => {
    const product = MOCK_PRODUCTS[code];
    if (product) {
      setScannedProduct(product);
    } else {
      setScannedProduct({
        code,
        model: 'Produto não encontrado',
        coilCount: 0,
        specifications: {
          voltage: '-',
          capacitance: '-',
          fuseLink: false
        }
      });
    }
  };
  const handleStart = () => {
    setIsOperating(true);
    setElapsedTime(0);
  };
  const handleFinish = () => {
    setIsOperating(false);
    setElapsedTime(0);
    setScannedProduct(null);
  };
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  if (!station) return null;
  return <div className="min-h-screen bg-[#1a1a1a] p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button onClick={onBack} className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>

          <div className="flex items-center gap-4">
            <div className="text-5xl">{station.icon}</div>
            <div>
              <h1 className="text-4xl font-bold mb-2">{station.name}</h1>
              <div className="text-[#a0a0a0]">
                Processados hoje:{' '}
                <span className="text-white font-bold">
                  {station.productsProcessedToday}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Scanner */}
        <div className="mb-6">
          <BarcodeScanner onScan={handleScan} />
        </div>

        {/* Product Info */}
        {scannedProduct && <div className="mb-6">
            <ProductInfo product={scannedProduct} />
          </div>}

        {/* Operation Controls */}
        {scannedProduct && <div className="bg-[#2a2a2a] p-6 rounded-lg">
            <h2 className="text-2xl font-bold mb-6">Controle de Operação</h2>

            {isOperating && <div className="bg-[#1a1a1a] p-6 rounded-lg mb-6 text-center">
                <div className="flex items-center justify-center gap-3 mb-2">
                  <Clock className="w-6 h-6 text-[#00ff88]" />
                  <div className="text-[#a0a0a0] text-sm">Tempo Decorrido</div>
                </div>
                <div className="text-[#00ff88] font-bold text-5xl font-mono">
                  {formatTime(elapsedTime)}
                </div>
              </div>}

            <div className="grid grid-cols-2 gap-4">
              <button onClick={handleStart} disabled={isOperating} className={`flex items-center justify-center gap-3 py-6 rounded-lg font-bold text-xl transition-colors ${isOperating ? 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed' : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'}`}>
                <Play className="w-6 h-6" />
                INICIAR
              </button>

              <button onClick={handleFinish} disabled={!isOperating} className={`flex items-center justify-center gap-3 py-6 rounded-lg font-bold text-xl transition-colors ${!isOperating ? 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed' : 'bg-[#0066ff] text-white hover:bg-[#0055dd]'}`}>
                <Square className="w-6 h-6" />
                FINALIZAR
              </button>
            </div>
          </div>}
      </div>
    </div>;
}