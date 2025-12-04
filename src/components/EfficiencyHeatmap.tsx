import React from 'react';
import { STATIONS } from '../data/stations';
export function EfficiencyHeatmap() {
  const getEfficiencyColor = (efficiency: number) => {
    if (efficiency >= 90) return 'bg-[#00ff88]';
    if (efficiency >= 80) return 'bg-[#00dd77]';
    if (efficiency >= 70) return 'bg-[#ffd700]';
    if (efficiency >= 60) return 'bg-[#ff9900]';
    return 'bg-[#ff4444]';
  };
  const getEfficiencyLabel = (efficiency: number) => {
    if (efficiency >= 90) return 'Excelente';
    if (efficiency >= 80) return 'Bom';
    if (efficiency >= 70) return 'Regular';
    if (efficiency >= 60) return 'Baixo';
    return 'Crítico';
  };
  return <div className="bg-[#2a2a2a] p-6 rounded-lg">
      <h2 className="text-xl font-bold mb-4">Mapa de Eficiência</h2>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {STATIONS.map(station => <div key={station.id} className="bg-[#1a1a1a] p-4 rounded-lg border-2 border-[#3a3a3a] hover:border-[#4a4a4a] transition-colors">
            <div className="text-2xl mb-2">{station.icon}</div>
            <div className="text-white font-medium text-sm mb-2 line-clamp-2">
              {station.name}
            </div>
            <div className="flex items-center gap-2">
              <div className={`${getEfficiencyColor(station.efficiency || 0)} w-3 h-3 rounded-full`} />
              <div className="text-white font-bold">{station.efficiency}%</div>
            </div>
            <div className="text-[#a0a0a0] text-xs mt-1">
              {getEfficiencyLabel(station.efficiency || 0)}
            </div>
          </div>)}
      </div>

      <div className="mt-6 flex items-center justify-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <div className="bg-[#00ff88] w-3 h-3 rounded-full" />
          <span className="text-[#a0a0a0]">≥90% Excelente</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-[#ffd700] w-3 h-3 rounded-full" />
          <span className="text-[#a0a0a0]">70-89% Regular</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-[#ff4444] w-3 h-3 rounded-full" />
          <span className="text-[#a0a0a0]">&lt;70% Crítico</span>
        </div>
      </div>
    </div>;
}