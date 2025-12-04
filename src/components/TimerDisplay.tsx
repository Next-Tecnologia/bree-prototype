import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
interface TimerDisplayProps {
  startTime: Date;
  isCountdown?: boolean;
  countdownSeconds?: number;
  onComplete?: () => void;
}
export function TimerDisplay({
  startTime,
  isCountdown = false,
  countdownSeconds = 0,
  onComplete
}: TimerDisplayProps) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const diff = Math.floor((now.getTime() - startTime.getTime()) / 1000);
      setElapsed(diff);
      if (isCountdown && countdownSeconds > 0 && diff >= countdownSeconds) {
        if (onComplete) onComplete();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime, isCountdown, countdownSeconds, onComplete]);
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor(seconds % 3600 / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  const displaySeconds = isCountdown ? Math.max(0, countdownSeconds - elapsed) : elapsed;
  const isComplete = isCountdown && displaySeconds === 0;
  const isNearComplete = isCountdown && displaySeconds <= 300 && displaySeconds > 0; // Last 5 minutes
  return <div className={`p-8 rounded-lg text-center ${isComplete ? 'bg-[#00ff88] bg-opacity-10 border-2 border-[#00ff88]' : isNearComplete ? 'bg-[#ffd700] bg-opacity-10 border-2 border-[#ffd700]' : 'bg-[#1a1a1a]'}`}>
      <div className="flex items-center justify-center gap-3 mb-2">
        <Clock className={`w-6 h-6 ${isComplete ? 'text-[#00ff88]' : isNearComplete ? 'text-[#ffd700]' : 'text-[#a0a0a0]'}`} />
        <div className="text-[#a0a0a0] text-sm">
          {isCountdown ? 'Tempo Restante' : 'Tempo Decorrido'}
        </div>
      </div>
      <div className={`font-bold text-6xl font-mono ${isComplete ? 'text-[#00ff88]' : isNearComplete ? 'text-[#ffd700]' : 'text-white'}`}>
        {formatTime(displaySeconds)}
      </div>
      {isComplete && <div className="mt-3 text-[#00ff88] font-bold text-sm animate-pulse">
          PROCESSO FINALIZADO
        </div>}
    </div>;
}