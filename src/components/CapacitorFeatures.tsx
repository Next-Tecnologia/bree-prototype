import { WindingSpecs } from '../types';
import { Zap } from 'lucide-react';

interface CapacitorFeaturesProps {
  features: WindingSpecs['capacitorFeatures'];
}

export function CapacitorFeatures({ features }: CapacitorFeaturesProps) {
  return (
    <div className="bg-[#2a2a2a] rounded-lg overflow-hidden border border-[#3a3a3a] mb-6">
      <div className="bg-[#333] p-3 border-b border-[#444] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-[#00ff88]" />
          <h3 className="font-bold text-white">Características do Capacitor</h3>
        </div>
        <div className="text-[#00ff88] font-mono bg-[#1a1a1a] px-2 py-1 rounded text-xs border border-[#00ff88]/20">{features.capacitorCode}</div>
      </div>
      <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 text-sm">
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">Tipo</div>
          <div className="text-white font-bold text-lg">{features.type}</div>
        </div>
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">Potência</div>
          <div className="text-white font-bold text-lg">{features.power}</div>
        </div>
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">Tensão</div>
          <div className="text-white font-bold text-lg">{features.voltage}</div>
        </div>
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">Frequência</div>
          <div className="text-white font-bold text-lg">{features.frequency}</div>
        </div>
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">Bucha 1</div>
          <div className="text-white font-bold text-lg">{features.bushingQty1} / {features.bushingType1}</div>
        </div>
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">Bucha 2</div>
          <div className="text-white font-bold text-lg">{features.bushingQty2 > 0 ? `${features.bushingQty2} / ${features.bushingType2}` : 'N/A'}</div>
        </div>
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">Altura da Alça</div>
          <div className="text-white font-bold text-lg">{features.handleHeight}</div>
        </div>
        <div className="bg-[#1a1a1a] p-2 rounded">
          <div className="text-[#a0a0a0] text-xs">NBI</div>
          <div className="text-white font-bold text-lg">{features.nbi}</div>
        </div>
      </div>
    </div>
  );
}
