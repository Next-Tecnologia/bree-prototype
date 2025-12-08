import React from 'react';
import { Package, Clock } from 'lucide-react';
interface ProjectMonitorProps {
  completed: number;
  total: number;
  estimatedTimeRemaining?: string;
}
export function ProjectMonitor({
  completed,
  total,
  estimatedTimeRemaining
}: ProjectMonitorProps) {
  const percentage = completed / total * 100;
  return <div className="bg-[#1a1a1a] p-4 rounded-lg">
      <div className="text-[#a0a0a0] text-xs mb-2">
        Monitoramento do Projeto
      </div>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[#00ff88]" />
          <span className="text-white font-bold text-lg">
            {completed} / {total}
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