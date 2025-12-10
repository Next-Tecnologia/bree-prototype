import React from 'react';
import { AlertTriangle, AlertCircle, Info, Wrench } from 'lucide-react';
import { Alert } from '../types';
interface AlertsPanelProps {
  alerts: Alert[];
}
export function AlertsPanel({
  alerts
}: AlertsPanelProps) {
  const getAlertIcon = (type: Alert['type']) => {
    switch (type) {
      case 'bottleneck':
        return <AlertTriangle className="w-5 h-5" />;
      case 'delay':
        return <AlertCircle className="w-5 h-5" />;
      case 'maintenance':
        return <Wrench className="w-5 h-5" />;
      default:
        return <Info className="w-5 h-5" />;
    }
  };
  const getSeverityColor = (severity: Alert['severity']) => {
    switch (severity) {
      case 'high':
        return 'border-l-[#ff4444] bg-[#ff4444] bg-opacity-5';
      case 'medium':
        return 'border-l-[#ffd700] bg-[#ffd700] bg-opacity-5';
      case 'low':
        return 'border-l-[#0066ff] bg-[#0066ff] bg-opacity-5';
    }
  };
  const getSeverityTextColor = (severity: Alert['severity']) => {
    switch (severity) {
      case 'high':
        return 'text-[#ff4444]';
      case 'medium':
        return 'text-[#ffd700]';
      case 'low':
        return 'text-[#0066ff]';
    }
  };
  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000 / 60);
    if (diff < 1) return 'Agora';
    if (diff < 60) return `${diff}min atrás`;
    const hours = Math.floor(diff / 60);
    return `${hours}h atrás`;
  };
  return <div className="bg-[#1e1e1e] p-6 rounded-2xl border border-[#333]">
      <h2 className="text-lg font-bold mb-6 flex items-center gap-2 text-white">
        <span className="w-2 h-2 rounded-full bg-[#ffd700] shadow-[0_0_8px_rgba(255,215,0,0.4)]"></span>
        Alertas e Notificações
      </h2>

      {alerts.length === 0 ? <div className="text-center py-8 text-[#a0a0a0]">
          <Info className="w-12 h-12 mx-auto mb-3 opacity-20" />
          <p>Nenhum alerta no momento</p>
        </div> : <div className="space-y-3">
          {alerts.map(alert => <div key={alert.id} className={`border-l-2 ${getSeverityColor(alert.severity).replace('border-l-4', '').trim()} p-4 rounded-r-lg transition-all hover:bg-opacity-10`}>
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 ${getSeverityTextColor(alert.severity)}`}>
                  {getAlertIcon(alert.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="font-bold text-white text-sm truncate pr-2">{alert.station}</div>
                    <div className="text-[#666] text-[10px] whitespace-nowrap font-mono">
                      {formatTime(alert.timestamp)}
                    </div>
                  </div>
                  <div className="text-xs text-[#999] leading-relaxed">{alert.message}</div>
                </div>
              </div>
            </div>)}
        </div>}
    </div>;
}
