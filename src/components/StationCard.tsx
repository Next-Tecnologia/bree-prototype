import { Station } from '../types';
import { Clock, Package, AlertTriangle, Play, Pause, Square } from 'lucide-react';

interface StationCardProps {
  station: Station;
  onClick: () => void;
  projectProgress?: {
    completed: number;
    total: number;
    percentage: number;
    projectName?: string; // Nome do projeto (ex: "55297-02")
  };
  isTrackedStation?: boolean;
}

export function StationCard({
  station,
  onClick,
  projectProgress,
  isTrackedStation = false
}: StationCardProps) {
  
  // Status Logic
  const isActive = station.status === 'active';
  const isIdle = station.status === 'idle';
  const isWaiting = station.status === 'waiting';

  const statusColor = isActive ? 'text-[#00ff88]' : isWaiting ? 'text-[#ffd700]' : 'text-[#666]';
  const statusBg = isActive ? 'bg-[#00ff88]/10' : isWaiting ? 'bg-[#ffd700]/10' : 'bg-[#333]';
  const statusBorder = isActive ? 'border-[#00ff88]/20' : isWaiting ? 'border-[#ffd700]/20' : 'border-[#444]';

  // Calculate "Health" based on Efficiency
  const efficiency = station.efficiency || 0;
  const healthColor = efficiency >= 90 ? 'bg-[#00ff88]' : efficiency >= 80 ? 'bg-[#0066ff]' : efficiency >= 60 ? 'bg-[#ffd700]' : 'bg-[#ff4444]';

  return (
    <button 
      onClick={onClick} 
      className={`relative flex flex-col w-full text-left bg-[#1e1e1e] rounded-2xl transition-all group overflow-hidden h-full shadow-sm hover:shadow-md ${
        isTrackedStation 
          ? 'border-4 border-[#0066ff] shadow-[0_0_30px_rgba(0,102,255,0.5)] animate-pulse-border' 
          : 'border border-[#333] hover:border-[#555]'
      }`}
    >
      <div className="p-5 flex-1 flex flex-col w-full">
        {/* Header */}
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1 min-w-0 pr-4">
            <h3 className="text-lg font-bold text-white leading-tight mb-2 truncate group-hover:text-[#00ff88] transition-colors">
              {station.name}
            </h3>
            
            <div className="flex flex-wrap gap-2">
              <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${statusBg} ${statusColor} ${statusBorder}`}>
                {isActive ? 'Em Operação' : isWaiting ? 'Aguardando' : 'Parado'}
              </span>
              
              {station.bottleneck && (
                <span className="flex items-center gap-1 text-[#ff4444] font-bold bg-[#ff4444]/10 px-2 py-1 rounded-md text-[10px] border border-[#ff4444]/20 animate-pulse">
                  <AlertTriangle className="w-3 h-3" /> Gargalo
                </span>
              )}
            </div>
          </div>
          
          {/* Efficiency Indicator - Circular or Badge style */}
          {isActive && (
             <div className="flex flex-col items-center justify-center bg-[#252525] rounded-xl p-2 border border-[#333] min-w-[3.5rem]">
               <div className={`text-xl font-bold leading-none ${
                 efficiency >= 90 ? 'text-[#00ff88]' : 
                 efficiency >= 80 ? 'text-[#0066ff]' : 
                 efficiency >= 60 ? 'text-[#ffd700]' : 'text-[#ff4444]'
               }`}>
                 {efficiency}%
               </div>
               <div className="text-[9px] text-[#666] uppercase mt-1 font-bold">OEE</div>
             </div>
          )}
        </div>

        {/* Current Activity */}
        <div className="mb-4 bg-[#252525] p-3 rounded-xl border border-[#333] w-full group-hover:border-[#444] transition-colors">
          <div className="flex items-center justify-between mb-1">
            <div className="text-[10px] text-[#666] uppercase font-bold">Produzindo</div>
            {isActive && <Play className="w-3 h-3 text-[#00ff88] animate-pulse" />}
            {isWaiting && <Pause className="w-3 h-3 text-[#ffd700]" />}
            {isIdle && <Square className="w-3 h-3 text-[#555]" />}
          </div>
          <div className="text-sm font-mono text-white font-medium truncate">
            {station.currentProduct || <span className="text-[#444] italic">Nenhum produto</span>}
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 mt-auto w-full">
          <div className="bg-[#252525] p-2 rounded-lg border border-[#333]">
            <div className="flex items-center gap-1.5 mb-0.5 text-[#666] text-[10px] uppercase font-bold">
              <Clock className="w-3 h-3" /> Ciclo Médio
            </div>
            <div className="text-white font-bold text-sm">
              {station.averageTime}
            </div>
          </div>
          
          <div className="bg-[#252525] p-2 rounded-lg border border-[#333]">
            <div className="flex items-center gap-1.5 mb-0.5 text-[#666] text-[10px] uppercase font-bold">
              <Package className="w-3 h-3" /> Produção
            </div>
            <div className="text-white font-bold text-sm">
              {station.productsProcessedToday} <span className="text-[#555] font-normal text-xs">un</span>
            </div>
          </div>
        </div>
        
        {/* Project Progress - Shown when project is filtered */}
        {projectProgress && projectProgress.total > 0 && (
          <div className="mt-3 pt-3 border-t border-[#333] flex justify-end">
            <span className="text-[#00ff88] font-bold text-sm font-mono">
              {projectProgress.completed}/{projectProgress.total} ({projectProgress.percentage}%)
            </span>
          </div>
        )}
        
        {/* Queue Info - Subtle */}
        <div className={`${projectProgress ? 'mt-2' : 'mt-3'} flex items-center gap-2 text-xs w-full`}>
          <div className={`h-1.5 w-1.5 rounded-full ${station.queueCount && station.queueCount > 0 ? 'bg-[#ffd700]' : 'bg-[#333]'}`}></div>
          <span className="text-[#888]">Fila: <span className="text-white font-bold">{station.queueCount || 0}</span></span>
        </div>
      </div>

      {/* Slim Health Bar Bottom */}
      {isActive && (
        <div className="h-1 bg-[#252525] w-full">
           <div 
             className={`h-full ${healthColor} opacity-80`} 
             style={{ width: `${efficiency}%` }}
           />
        </div>
      )}
    </button>
  );
}
