import React, { useState } from 'react';
import { ArrowLeft, CheckCircle } from 'lucide-react';
import { BarcodeScanner } from '../components/BarcodeScanner';
interface MontagemCaixaStationProps {
  onBack: () => void;
}
export function MontagemCaixaStation({
  onBack
}: MontagemCaixaStationProps) {
  const [registeredItems, setRegisteredItems] = useState<string[]>([]);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const handleScan = (code: string) => {
    setLastScanned(code);
    setRegisteredItems([code, ...registeredItems]);
    // Auto-clear after 2 seconds
    setTimeout(() => {
      setLastScanned(null);
    }, 2000);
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
              <h1 className="text-3xl font-bold mb-1">Montagem na Caixa</h1>
              <div className="text-[#a0a0a0] text-sm">
                Registro rápido de capacitores montados
              </div>
            </div>
          </div>
        </div>

        {/* Scanner */}
        <div className="mb-6">
          <BarcodeScanner onScan={handleScan} />
        </div>

        {/* Success Feedback */}
        {lastScanned && <div className="bg-[#00ff88] bg-opacity-10 border-2 border-[#00ff88] p-6 rounded-lg mb-6 animate-pulse">
            <div className="flex items-center gap-3 justify-center">
              <CheckCircle className="w-8 h-8 text-[#00ff88]" />
              <div>
                <div className="text-[#00ff88] font-bold text-lg">
                  Capacitor Registrado
                </div>
                <div className="text-white font-mono text-xl">
                  {lastScanned}
                </div>
              </div>
            </div>
          </div>}

        {/* Today's Registrations */}
        <div className="bg-[#2a2a2a] p-6 rounded-lg">
          <h2 className="text-2xl font-bold mb-4">Registros de Hoje</h2>

          <div className="bg-[#1a1a1a] p-4 rounded-lg mb-4 text-center">
            <div className="text-[#a0a0a0] text-sm mb-1">Total Montados</div>
            <div className="text-[#00ff88] font-bold text-4xl">
              {registeredItems.length}
            </div>
          </div>

          {registeredItems.length > 0 && <div className="space-y-2 max-h-96 overflow-y-auto">
              {registeredItems.map((item, index) => <div key={index} className="bg-[#1a1a1a] p-3 rounded-lg flex items-center justify-between">
                  <span className="text-white font-mono">{item}</span>
                  <span className="text-[#a0a0a0] text-xs">
                    {new Date().toLocaleTimeString('pt-BR')}
                  </span>
                </div>)}
            </div>}
        </div>
      </div>
    </div>;
}