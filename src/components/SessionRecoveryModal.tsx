import React from 'react';
import { X, Clock, MapPin, Wrench, Package, TrendingUp } from 'lucide-react';

interface ActiveSession {
  session_id: string;
  station_id: string;
  machine_id: string;
  project_id: string;
  production_order_id?: string; // ✅ Adicionado
  timestamp: string;
  totalProduced: number;
  stations: { name: string };
  machines: { name: string };
  projects: { pi_number: string; item: string; model: string };
}

interface SessionRecoveryModalProps {
  sessions: ActiveSession[];
  onRecover: (session: ActiveSession) => void;
  onNewSession: () => void;
  onClose: () => void;
}

export function SessionRecoveryModal({ 
  sessions, 
  onRecover, 
  onNewSession,
  onClose 
}: SessionRecoveryModalProps) {
  if (sessions.length === 0) return null;

  const formatElapsedTime = (timestamp: string) => {
    const elapsed = Date.now() - new Date(timestamp).getTime();
    const hours = Math.floor(elapsed / 3600000);
    const minutes = Math.floor((elapsed % 3600000) / 60000);
    return `${hours}h ${minutes}min`;
  };

  const formatTime = (timestamp: string) => {
    console.log('🔍 DEBUG - Timestamp original (UTC):', timestamp);
    const date = new Date(timestamp);
    console.log('🔍 DEBUG - Date object:', date);
    console.log('🔍 DEBUG - Date.toString():', date.toString());
    console.log('🔍 DEBUG - Date.toISOString():', date.toISOString());
    
    const formatted = date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Sao_Paulo'
    });
    console.log('🔍 DEBUG - Formatado (Local):', formatted);
    
    return formatted;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-[#1a1a1a] w-full max-w-2xl rounded-2xl border border-[#3a3a3a] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#ffd700] to-[#ffed4e] p-6 relative">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-black/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-[#1a1a1a]" />
          </button>
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-[#1a1a1a] rounded-full flex items-center justify-center">
              <Clock className="w-6 h-6 text-[#ffd700]" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[#1a1a1a]">
                Sessão Ativa Encontrada
              </h2>
              <p className="text-[#1a1a1a]/70 text-sm">
                Você tem {sessions.length} sessão{sessions.length > 1 ? 'ões' : ''} em andamento
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[60vh] overflow-y-auto">
          {sessions.map((session, index) => (
            <div 
              key={session.session_id}
              className="bg-[#2a2a2a] rounded-xl p-5 border border-[#3a3a3a] mb-4 last:mb-0 hover:border-[#ffd700] transition-all"
            >
              {/* Session Info Grid */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-[#00ff88]/10 rounded-lg flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-[#00ff88]" />
                  </div>
                  <div>
                    <div className="text-[#a0a0a0] text-xs uppercase tracking-wider">Estação</div>
                    <div className="text-white font-bold">{session.stations?.name || 'Desconhecida'}</div>
                  </div>
                </div>

                {session.machines && (
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-[#00aaff]/10 rounded-lg flex items-center justify-center shrink-0">
                      <Wrench className="w-5 h-5 text-[#00aaff]" />
                    </div>
                    <div>
                      <div className="text-[#a0a0a0] text-xs uppercase tracking-wider">Máquina</div>
                      <div className="text-white font-bold">{session.machines?.name || 'Sem máquina'}</div>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-[#ff6b6b]/10 rounded-lg flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5 text-[#ff6b6b]" />
                  </div>
                  <div>
                    <div className="text-[#a0a0a0] text-xs uppercase tracking-wider">Projeto</div>
                    <div className="text-white font-bold">
                      {session.projects?.pi_number || '?'}-{session.projects?.item || '?'}
                    </div>
                    <div className="text-[#a0a0a0] text-xs">{session.projects?.model || 'Sem modelo'}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-[#ffd700]/10 rounded-lg flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-[#ffd700]" />
                  </div>
                  <div>
                    <div className="text-[#a0a0a0] text-xs uppercase tracking-wider">Iniciada</div>
                    <div className="text-white font-bold">{formatTime(session.timestamp)}</div>
                    <div className="text-[#ffd700] text-xs">há {formatElapsedTime(session.timestamp)}</div>
                  </div>
                </div>
              </div>

              {/* Production Stats */}
              {session.totalProduced > 0 && (
                <div className="bg-[#1a1a1a] rounded-lg p-3 mb-4 border border-[#3a3a3a]">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#00ff88]" />
                    <span className="text-[#a0a0a0] text-sm">Produzido nesta sessão:</span>
                    <span className="text-[#00ff88] font-bold text-lg ml-auto">{session.totalProduced} unidades</span>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={() => onRecover(session)}
                  className="flex-1 bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] font-bold py-3 px-4 rounded-xl transition-all active:scale-95 shadow-lg hover:shadow-[0_0_20px_rgba(0,255,136,0.3)]"
                >
                  RECUPERAR SESSÃO
                </button>
                
                {sessions.length > 1 && (
                  <button
                    onClick={onNewSession}
                    className="px-4 py-3 bg-[#3a3a3a] hover:bg-[#444] text-white rounded-xl transition-all"
                  >
                    Finalizar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="bg-[#2a2a2a] p-4 border-t border-[#3a3a3a] flex justify-between items-center">
          <p className="text-[#a0a0a0] text-sm">
            💡 Recupere sua sessão para continuar de onde parou
          </p>
          <button
            onClick={onNewSession}
            className="px-6 py-2 bg-[#3a3a3a] hover:bg-[#444] text-white rounded-lg transition-all text-sm font-medium"
          >
            Iniciar Nova Sessão
          </button>
        </div>
      </div>
    </div>
  );
}
