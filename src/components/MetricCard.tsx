import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtext?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  trendLabel?: string;
  icon?: React.ReactNode;
  color?: 'green' | 'blue' | 'yellow' | 'red' | 'purple';
}

export function MetricCard({
  title,
  value,
  subtext,
  trend,
  trendValue,
  trendLabel,
  icon,
  color = 'green'
}: MetricCardProps) {
  
  const getColorClasses = () => {
    switch (color) {
      case 'green': return 'text-[#00ff88]';
      case 'blue': return 'text-[#0066ff]';
      case 'yellow': return 'text-[#ffd700]';
      case 'red': return 'text-[#ff4444]';
      case 'purple': return 'text-[#9933ff]';
      default: return 'text-[#00ff88]';
    }
  };

  const textClass = getColorClasses();

  return (
    <div className="bg-[#1e1e1e] p-6 rounded-2xl border border-[#333] relative overflow-hidden group hover:border-[#444] transition-all">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[#888] text-sm font-medium uppercase tracking-wider">{title}</div>
        <div className={`p-2 rounded-lg bg-opacity-10 ${textClass.replace('text-', 'bg-')} ${textClass}`}>
          {icon}
        </div>
      </div>
      
      <div className="text-white font-bold text-3xl mb-2 tracking-tight">
        {value}
      </div>

      {(subtext || trend) && (
        <div className="flex items-center gap-2 text-xs">
          {trend && (
            <div className={`flex items-center gap-1 font-bold ${
              trend === 'up' ? 'text-[#00ff88]' : 
              trend === 'down' ? 'text-[#ff4444]' : 'text-[#a0a0a0]'
            }`}>
              {trend === 'up' && <TrendingUp className="w-3 h-3" />}
              {trend === 'down' && <TrendingDown className="w-3 h-3" />}
              {trend === 'neutral' && <Minus className="w-3 h-3" />}
              <span>{trendValue}</span>
            </div>
          )}
          {trendLabel && <span className="text-[#777]">{trendLabel}</span>}
          {subtext && !trend && <span className={textClass}>{subtext}</span>}
        </div>
      )}
      
      {/* Background Glow Effect */}
      <div className={`absolute -right-6 -bottom-6 w-24 h-24 rounded-full opacity-5 blur-xl ${
        color === 'green' ? 'bg-[#00ff88]' :
        color === 'blue' ? 'bg-[#0066ff]' :
        color === 'yellow' ? 'bg-[#ffd700]' :
        color === 'red' ? 'bg-[#ff4444]' :
        'bg-[#9933ff]'
      }`}></div>
    </div>
  );
}
