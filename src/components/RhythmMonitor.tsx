import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
interface RhythmMonitorProps {
  currentRate: number; // units per hour
  targetRate: number; // units per hour
  label?: string;
}
export function RhythmMonitor({
  currentRate,
  targetRate,
  label = 'Ritmo do Posto'
}: RhythmMonitorProps) {
  const percentage = currentRate / targetRate * 100;
  const status = percentage >= 100 ? 'good' : percentage >= 80 ? 'warning' : 'bad';
  const getStatusColor = () => {
    switch (status) {
      case 'good':
        return 'text-[#00ff88]';
      case 'warning':
        return 'text-[#ffd700]';
      case 'bad':
        return 'text-[#ff4444]';
    }
  };
  const getStatusIcon = () => {
    switch (status) {
      case 'good':
        return <TrendingUp className="w-5 h-5" />;
      case 'warning':
        return <Minus className="w-5 h-5" />;
      case 'bad':
        return <TrendingDown className="w-5 h-5" />;
    }
  };
  return <div className="bg-[#1a1a1a] p-4 rounded-lg h-full flex flex-col justify-between">
      <div className="text-[#a0a0a0] text-xs mb-2 uppercase tracking-wide">{label}</div>
      <div className="flex items-center justify-between">
        <div>
          <div className={`${getStatusColor()} font-bold text-2xl`}>
            {currentRate.toFixed(1)}
          </div>
          <div className="text-[#a0a0a0] text-xs">
            Meta: {targetRate.toFixed(1)} un/h
          </div>
        </div>
        <div className={getStatusColor()}>{getStatusIcon()}</div>
      </div>
      <div className="mt-2 bg-[#2a2a2a] rounded-full h-2 overflow-hidden">
        <div className={`h-full transition-all duration-500 ${status === 'good' ? 'bg-[#00ff88]' : status === 'warning' ? 'bg-[#ffd700]' : 'bg-[#ff4444]'}`} style={{
        width: `${Math.min(percentage, 100)}%`
      }} />
      </div>
    </div>;
}
