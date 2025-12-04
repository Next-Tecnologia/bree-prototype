import React from 'react';
import { Station } from '../types';
import { Clock, Package } from 'lucide-react';
interface StationCardProps {
  station: Station;
  onClick: () => void;
}
export function StationCard({
  station,
  onClick
}: StationCardProps) {
  const getStatusColor = () => {
    switch (station.status) {
      case 'active':
        return 'bg-[#00ff88]';
      case 'waiting':
        return 'bg-[#ffd700]';
      case 'idle':
        return 'bg-[#4a4a4a]';
    }
  };
  const getStatusText = () => {
    switch (station.status) {
      case 'active':
        return 'ATIVO';
      case 'waiting':
        return 'AGUARDANDO';
      case 'idle':
        return 'OCIOSO';
    }
  };
  return <button onClick={onClick} className="bg-[#2a2a2a] p-6 rounded-lg text-left w-full hover:bg-[#333333] transition-colors border-l-4 border-transparent hover:border-l-[#00ff88]">
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-xl font-bold">{station.name}</h3>
        <div className={`${getStatusColor()} px-3 py-1 rounded text-[#1a1a1a] text-xs font-bold`}>
          {getStatusText()}
        </div>
      </div>

      {station.currentProduct && <div className="text-sm text-[#a0a0a0] mb-4 font-mono">
          Em produção:{' '}
          <span className="text-white font-medium">
            {station.currentProduct}
          </span>
        </div>}

      <div className="grid grid-cols-3 gap-3 text-sm mb-4">
        <div>
          <div className="text-[#a0a0a0] text-xs mb-1">Processados</div>
          <div className="text-white font-bold text-lg">
            {station.productsProcessedToday}
          </div>
        </div>
        <div>
          <div className="text-[#a0a0a0] text-xs mb-1">Tempo Médio</div>
          <div className="text-white font-bold text-lg">
            {station.averageTime}
          </div>
        </div>
        <div>
          <div className="text-[#a0a0a0] text-xs mb-1">Eficiência</div>
          <div className="text-[#00ff88] font-bold text-lg">
            {station.efficiency}%
          </div>
        </div>
      </div>

      {station.queueCount !== undefined && station.queueCount > 0 && <div className="flex items-center gap-2 bg-[#1a1a1a] px-3 py-2 rounded">
          <Package className="w-4 h-4 text-[#ffd700]" />
          <span className="text-[#a0a0a0] text-xs">Na fila:</span>
          <span className="text-white font-bold">{station.queueCount}</span>
        </div>}

      {station.bottleneck && <div className="mt-3 bg-[#ff4444] bg-opacity-10 border border-[#ff4444] px-3 py-2 rounded">
          <span className="text-[#ff4444] text-xs font-bold">⚠ GARGALO</span>
        </div>}
    </button>;
}