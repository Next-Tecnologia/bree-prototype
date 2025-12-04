import React from 'react';
import { TrendingUp, Clock, AlertTriangle, CheckCircle } from 'lucide-react';
import { STATIONS } from '../data/stations';
export function ProductionMetrics() {
  const totalProcessed = STATIONS.reduce((sum, s) => sum + s.productsProcessedToday, 0);
  const avgEfficiency = Math.round(STATIONS.reduce((sum, s) => sum + (s.efficiency || 0), 0) / STATIONS.length);
  const bottlenecks = STATIONS.filter(s => s.bottleneck).length;
  const activeStations = STATIONS.filter(s => s.status === 'active').length;
  return <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-[#2a2a2a] p-6 rounded-lg border-l-4 border-[#00ff88]">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[#a0a0a0] text-sm">Produção Hoje</div>
          <TrendingUp className="w-5 h-5 text-[#00ff88]" />
        </div>
        <div className="text-white font-bold text-3xl mb-1">
          {totalProcessed}
        </div>
        <div className="text-[#00ff88] text-xs">+12% vs ontem</div>
      </div>

      <div className="bg-[#2a2a2a] p-6 rounded-lg border-l-4 border-[#0066ff]">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[#a0a0a0] text-sm">Eficiência Média</div>
          <CheckCircle className="w-5 h-5 text-[#0066ff]" />
        </div>
        <div className="text-white font-bold text-3xl mb-1">
          {avgEfficiency}%
        </div>
        <div className="text-[#0066ff] text-xs">Meta: 85%</div>
      </div>

      <div className="bg-[#2a2a2a] p-6 rounded-lg border-l-4 border-[#ffd700]">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[#a0a0a0] text-sm">Postos Ativos</div>
          <Clock className="w-5 h-5 text-[#ffd700]" />
        </div>
        <div className="text-white font-bold text-3xl mb-1">
          {activeStations}/12
        </div>
        <div className="text-[#ffd700] text-xs">Operação normal</div>
      </div>

      <div className="bg-[#2a2a2a] p-6 rounded-lg border-l-4 border-[#ff4444]">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[#a0a0a0] text-sm">Gargalos</div>
          <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
        </div>
        <div className="text-white font-bold text-3xl mb-1">{bottlenecks}</div>
        <div className="text-[#ff4444] text-xs">
          {bottlenecks > 0 ? 'Atenção necessária' : 'Tudo OK'}
        </div>
      </div>
    </div>;
}