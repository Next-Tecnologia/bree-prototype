import React from 'react';
interface ProgressBarProps {
  current: number;
  total: number;
  label?: string;
  showPercentage?: boolean;
  color?: string;
}
export function ProgressBar({
  current,
  total,
  label,
  showPercentage = true,
  color = '#00ff88'
}: ProgressBarProps) {
  const percentage = Math.min(Math.round(current / total * 100), 100);
  return <div>
      {label && <div className="flex items-center justify-between mb-2">
          <div className="text-[#a0a0a0] text-sm">{label}</div>
          {showPercentage && <div className="text-white font-bold text-sm">{percentage}%</div>}
        </div>}
      <div className="bg-[#1a1a1a] rounded-full h-3 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500 ease-out" style={{
        width: `${percentage}%`,
        backgroundColor: color
      }} />
      </div>
      <div className="flex items-center justify-between mt-1">
        <div className="text-[#a0a0a0] text-xs">
          {current.toLocaleString()} / {total.toLocaleString()}
        </div>
        <div className="text-[#a0a0a0] text-xs">
          Restam: {(total - current).toLocaleString()}
        </div>
      </div>
    </div>;
}