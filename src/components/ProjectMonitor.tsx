import React from 'react';
import { Package, Clock, Battery } from 'lucide-react';
interface ProjectMonitorProps {
  completed: number;
  total: number;
  label?: string;
  type?: 'coils' | 'capacitors';
  estimatedTimeRemaining?: string;
}
export function ProjectMonitor({
  completed,
  total,
  label = 'Monitoramento do Projeto',
  type = 'coils',
  estimatedTimeRemaining
}: ProjectMonitorProps) {
  const percentage = Math.min(100, Math.max(0, completed / total * 100));
  
  return <div className="bg-[#1a1a1a] p-4 rounded-lg h-full flex flex-col justify-between">
      <div className="text-[#a0a0a0] text-xs mb-2 uppercase tracking-wide">
        {label}
      </div>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {type === 'capacitors' ? (
             <Battery className="w-4 h-4 text-[#ffd700]" />
          ) : (
             <Package className="w-4 h-4 text-[#00ff88]" />
          )}
          <span className="text-white font-bold text-lg font-mono">
            {completed} <span className="text-[#555] text-sm">/ {total}</span>
          </span>
        </div>
        <div className="text-[#00ff88] font-bold">{percentage.toFixed(0)}%</div>
      </div>
      <div className="bg-[#2a2a2a] rounded-full h-2 overflow-hidden mb-2">
        <div className="h-full bg-[#00ff88] transition-all duration-500" style={{
        width: `${percentage}%`
      }} />
      </div>
      {estimatedTimeRemaining && <div className="flex items-center gap-2 text-[#a0a0a0] text-xs">
          <Clock className="w-3 h-3" />
          Tempo estimado: {estimatedTimeRemaining}
        </div>}
    </div>;
}
