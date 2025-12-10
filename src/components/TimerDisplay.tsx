import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
interface TimerDisplayProps {
  startTime: Date | null;
  initialSeconds?: number;
  isCountdown?: boolean;
  countdownSeconds?: number;
  onComplete?: () => void;
  minimal?: boolean;
}
export function TimerDisplay({
  startTime,
  initialSeconds = 0,
  isCountdown = false,
  countdownSeconds = 0,
  onComplete,
  minimal = false
}: TimerDisplayProps) {
  const [elapsed, setElapsed] = useState(initialSeconds);

  useEffect(() => {
    // Update immediately when props change
    if (startTime) {
      const now = new Date();
      const currentSessionSeconds = Math.floor((now.getTime() - startTime.getTime()) / 1000);
      setElapsed(initialSeconds + currentSessionSeconds);
    } else {
      setElapsed(initialSeconds);
    }

    if (!startTime) return;

    const interval = setInterval(() => {
      const now = new Date();
      const currentSessionSeconds = Math.floor((now.getTime() - startTime.getTime()) / 1000);
      const totalElapsed = initialSeconds + currentSessionSeconds;
      
      setElapsed(totalElapsed);
      
      if (isCountdown && countdownSeconds > 0 && totalElapsed >= countdownSeconds) {
        if (onComplete) onComplete();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime, initialSeconds, isCountdown, countdownSeconds, onComplete]);
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor(seconds % 3600 / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  const displaySeconds = isCountdown ? Math.max(0, countdownSeconds - elapsed) : elapsed;
  const isComplete = isCountdown && displaySeconds === 0;
  const isNearComplete = isCountdown && displaySeconds <= 300 && displaySeconds > 0; // Last 5 minutes

  if (minimal) {
    return (
      <span className={isComplete ? 'text-[#00ff88]' : isNearComplete ? 'text-[#ffd700]' : 'inherit'}>
        {formatTime(displaySeconds)}
      </span>
    );
  }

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
