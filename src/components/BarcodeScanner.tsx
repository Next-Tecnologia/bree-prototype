import React, { useState } from 'react';
import { ScanLine } from 'lucide-react';
interface BarcodeScannerProps {
  onScan: (code: string) => void;
}
export function BarcodeScanner({
  onScan
}: BarcodeScannerProps) {
  const [code, setCode] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim()) {
      setIsScanning(true);
      setTimeout(() => {
        onScan(code.trim());
        setCode('');
        setIsScanning(false);
      }, 300);
    }
  };
  return <div className="bg-[#2a2a2a] p-6 rounded-lg">
      <div className="flex items-center gap-3 mb-4">
        <ScanLine className="w-8 h-8 text-[#00ff88]" />
        <h2 className="text-2xl font-bold">Leitor de Código de Barras</h2>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="relative">
          <input type="text" value={code} onChange={e => setCode(e.target.value)} placeholder="Escaneie ou digite o código do produto" className="w-full bg-[#1a1a1a] text-white text-xl px-6 py-4 rounded-lg border-2 border-[#4a4a4a] focus:border-[#00ff88] focus:outline-none font-mono" autoFocus />
          {isScanning && <div className="absolute right-4 top-1/2 -translate-y-1/2">
              <div className="w-6 h-6 border-3 border-[#00ff88] border-t-transparent rounded-full animate-spin"></div>
            </div>}
        </div>

        <button type="submit" className="w-full mt-4 bg-[#00ff88] text-[#1a1a1a] py-4 rounded-lg font-bold text-lg hover:bg-[#00dd77] transition-colors">
          CONFIRMAR CÓDIGO
        </button>
      </form>
    </div>;
}