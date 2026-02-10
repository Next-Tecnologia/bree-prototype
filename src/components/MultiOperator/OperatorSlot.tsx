import { useEffect, useState } from 'react';
import { User, Package, Clock, CheckCircle, AlertTriangle, Zap, LogOut, FileText } from 'lucide-react';
import { OperatorSlotData } from '../../types/multiOperator';

interface OperatorSlotProps {
  slotData: OperatorSlotData;
  isActive: boolean;
  slotNumber: number;
  onLogout: (slotId: string) => void;
  onOpenDocs: (slotId: string) => void;
}

/**
 * Componente de Slot Individual do Operador
 * Mostra o estado atual e guia o operador através do processo
 */
export function OperatorSlot({ slotData, isActive, slotNumber, onLogout, onOpenDocs }: OperatorSlotProps) {
  const [elapsedTime, setElapsedTime] = useState(0);

  // Atualizar timer a cada segundo quando em welding
  useEffect(() => {
    if (slotData.state === 'welding' && slotData.startTime) {
      const interval = setInterval(() => {
        const now = Date.now();
        const start = new Date(slotData.startTime!).getTime();
        const elapsed = Math.floor((now - start) / 1000) + slotData.accumulatedTime;
        setElapsedTime(elapsed);
      }, 1000);

      return () => clearInterval(interval);
    } else {
      setElapsedTime(slotData.accumulatedTime);
    }
  }, [slotData.state, slotData.startTime, slotData.accumulatedTime]);

  // Formatar tempo (HH:MM:SS)
  const formatTime = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Determinar cor e estilo baseado no estado
  const getStateStyles = () => {
    switch (slotData.state) {
      case 'idle':
        return {
          border: 'border-gray-600',
          bg: 'bg-gray-900',
          glow: '',
          icon: User,
          iconColor: 'text-gray-500',
          title: 'AGUARDANDO',
          titleColor: 'text-gray-400',
          instruction: 'Escaneie seu badge',
          instructionColor: 'text-gray-500',
          pulse: ''
        };
      
      case 'scanning-operator':
        return {
          border: 'border-yellow-500',
          bg: 'bg-yellow-500/5',
          glow: 'shadow-[0_0_20px_rgba(234,179,8,0.3)]',
          icon: User,
          iconColor: 'text-yellow-500',
          title: 'VALIDANDO...',
          titleColor: 'text-yellow-500',
          instruction: 'Aguarde',
          instructionColor: 'text-yellow-400',
          pulse: 'animate-pulse'
        };

      case 'assigned':
        return {
          border: 'border-blue-500',
          bg: 'bg-blue-500/5',
          glow: 'shadow-[0_0_15px_rgba(59,130,246,0.2)]',
          icon: User,
          iconColor: 'text-blue-500',
          title: 'IDENTIFICADO',
          titleColor: 'text-blue-500',
          instruction: 'Escaneie crachá p/ ativar',
          instructionColor: 'text-blue-400',
          pulse: ''
        };
      
      case 'ready-for-item':
        return {
          border: 'border-blue-500',
          bg: 'bg-blue-500/5',
          glow: isActive ? 'shadow-[0_0_30px_rgba(59,130,246,0.4)]' : 'shadow-[0_0_15px_rgba(59,130,246,0.2)]',
          icon: Package,
          iconColor: 'text-blue-500',
          title: 'PRONTO',
          titleColor: 'text-blue-500',
          instruction: 'Escaneie o núcleo',
          instructionColor: 'text-blue-400',
          pulse: isActive ? 'animate-pulse' : ''
        };
      
      case 'scanning-item':
        return {
          border: 'border-blue-500',
          bg: 'bg-blue-500/5',
          glow: 'shadow-[0_0_20px_rgba(59,130,246,0.3)]',
          icon: Package,
          iconColor: 'text-blue-500',
          title: 'VALIDANDO NÚCLEO...',
          titleColor: 'text-blue-500',
          instruction: 'Aguarde',
          instructionColor: 'text-blue-400',
          pulse: 'animate-pulse'
        };
      
      case 'welding':
        return {
          border: 'border-green-500',
          bg: 'bg-green-500/10',
          glow: 'shadow-[0_0_30px_rgba(34,197,94,0.4)]',
          icon: Zap,
          iconColor: 'text-green-500',
          title: '🔥 SOLDANDO',
          titleColor: 'text-green-500',
          instruction: 'Escaneie o núcleo novamente para finalizar',
          instructionColor: 'text-green-400',
          pulse: ''
        };
      
      case 'finalizing':
        return {
          border: 'border-green-500',
          bg: 'bg-green-500/5',
          glow: 'shadow-[0_0_20px_rgba(34,197,94,0.3)]',
          icon: CheckCircle,
          iconColor: 'text-green-500',
          title: 'FINALIZANDO...',
          titleColor: 'text-green-500',
          instruction: 'Registrando produção',
          instructionColor: 'text-green-400',
          pulse: 'animate-pulse'
        };
      
      case 'error':
        return {
          border: 'border-red-500',
          bg: 'bg-red-500/10',
          glow: 'shadow-[0_0_25px_rgba(239,68,68,0.4)]',
          icon: AlertTriangle,
          iconColor: 'text-red-500',
          title: '❌ ERRO',
          titleColor: 'text-red-500',
          instruction: slotData.error || 'Erro desconhecido',
          instructionColor: 'text-red-400',
          pulse: 'animate-pulse'
        };
      
      default:
        return {
          border: 'border-gray-600',
          bg: 'bg-gray-900',
          glow: '',
          icon: User,
          iconColor: 'text-gray-500',
          title: 'AGUARDANDO',
          titleColor: 'text-gray-400',
          instruction: 'Escaneie seu badge',
          instructionColor: 'text-gray-500',
          pulse: ''
        };
    }
  };

  const styles = getStateStyles();
  const StateIcon = styles.icon;

  return (
    <div 
      className={`
        relative rounded-2xl border-4 p-6 transition-all duration-300 h-full flex flex-col
        ${styles.border} ${styles.bg} ${styles.glow}
      `}
    >
      {/* Badge do Slot */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
        <div className={`
          px-3 py-1 rounded-full text-xs font-bold border-2
          ${isActive ? 'bg-blue-500 text-white border-blue-400' : 'bg-gray-800 text-gray-400 border-gray-700'}
        `}>
          SLOT {slotNumber}
        </div>

        {slotData.operator && slotData.state !== 'welding' && slotData.state !== 'finalizing' && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onLogout(slotData.id);
            }}
            className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 hover:bg-red-500 hover:text-white transition-all"
            title="Sair do posto"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Header: Estado e Ícone */}
      <div className="flex items-center gap-4 mb-6">
        <div className={`${styles.pulse}`}>
          <StateIcon className={`w-12 h-12 ${styles.iconColor}`} />
        </div>
        <div className="flex-1">
          <div className={`text-2xl font-bold ${styles.titleColor}`}>
            {styles.title}
          </div>
          <div className={`text-sm ${styles.instructionColor} mt-1`}>
            {styles.instruction}
          </div>
        </div>
      </div>

      {/* Informações do Operador */}
      {slotData.operator && (
        <div className="mb-4 flex items-center gap-2">
          <div className="flex-1 p-3 bg-gray-800/50 rounded-lg border border-gray-700">
            <div className="flex items-center gap-2 text-sm">
              <User className="w-4 h-4 text-gray-400" />
              <div>
                <div className="text-white font-semibold">{slotData.operator.name}</div>
                <div className="text-gray-400 text-xs">{slotData.operator.badge}</div>
              </div>
            </div>
          </div>
          
          {/* Botão de Documentos (Apenas quando soldando) */}
          {slotData.state === 'welding' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenDocs(slotData.id);
              }}
              className="p-3 h-full rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500 hover:text-white transition-all flex flex-col items-center justify-center gap-1 min-w-[80px]"
              title="Ver Documentos"
            >
              <FileText className="w-5 h-5" />
              <span className="text-[10px] font-bold">DOCS</span>
            </button>
          )}
        </div>
      )}

      {/* Área Central: Conteúdo Dinâmico */}
      <div className="flex-1 flex items-center justify-center">
        {/* Estado Idle */}
        {slotData.state === 'idle' && (
          <div className="text-center opacity-50">
            <User className="w-24 h-24 mx-auto mb-4 text-gray-600" />
            <div className="text-gray-500 text-lg">Aguardando operador</div>
            <div className="text-gray-600 text-sm mt-2">Escaneie seu badge para começar</div>
          </div>
        )}

        {/* Estado Assigned (Logado mas inativo) */}
        {slotData.state === 'assigned' && (
          <div className="text-center animate-pulse">
            <User className="w-24 h-24 mx-auto mb-4 text-blue-500" />
            <div className="text-blue-400 text-xl font-bold">OPERADOR IDENTIFICADO</div>
            <div className="text-blue-500/70 text-sm mt-2">Escaneie o badge novamente para ativar o posto</div>
          </div>
        )}

        {/* Estado Ready for Item */}
        {slotData.state === 'ready-for-item' && (
          <div className={`text-center ${isActive ? 'animate-pulse' : ''}`}>
            <Package className="w-24 h-24 mx-auto mb-4 text-blue-500" />
            <div className="text-blue-400 text-xl font-bold">ESCANEIE O NÚCLEO</div>
            <div className="text-blue-500/70 text-sm mt-2">Para iniciar a solda</div>
          </div>
        )}

        {/* Estado Welding */}
        {slotData.state === 'welding' && slotData.currentItem && (
          <div className="text-center w-full">
            <div className="mb-6">
              <div className="text-gray-400 text-sm mb-2">NÚCLEO EM PROCESSO</div>
              <div className="text-3xl font-mono font-bold text-green-400 bg-green-500/10 py-3 px-6 rounded-lg border-2 border-green-500/30">
                {slotData.currentItem}
              </div>
            </div>
            
            {/* Timer Grande */}
            <div className="mb-6">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Clock className="w-5 h-5 text-gray-400" />
                <div className="text-gray-400 text-sm">TEMPO DECORRIDO</div>
              </div>
              <div className="text-6xl font-mono font-bold text-white tabular-nums">
                {formatTime(elapsedTime)}
              </div>
            </div>

            {/* Instrução de Finalização */}
            <div className="bg-green-500/10 border-2 border-green-500/30 rounded-lg p-4">
              <div className="text-green-400 text-sm font-semibold">
                💡 Escaneie o núcleo novamente para finalizar
              </div>
            </div>
          </div>
        )}

        {/* Estados de Loading */}
        {(slotData.state === 'scanning-operator' || 
          slotData.state === 'scanning-item' || 
          slotData.state === 'finalizing') && (
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 border-4 border-t-transparent rounded-full animate-spin"
                 style={{ 
                   borderColor: slotData.state === 'scanning-operator' ? '#eab308' : 
                               slotData.state === 'scanning-item' ? '#3b82f6' : '#22c55e' 
                 }}>
            </div>
            <div className="text-lg text-gray-400">Processando...</div>
          </div>
        )}

        {/* Estado Error */}
        {slotData.state === 'error' && (
          <div className="text-center">
            <AlertTriangle className="w-24 h-24 mx-auto mb-4 text-red-500 animate-pulse" />
            <div className="text-red-400 text-xl font-bold mb-2">ERRO</div>
            <div className="text-red-300 text-sm bg-red-500/10 p-4 rounded-lg border-2 border-red-500/30 max-w-md mx-auto">
              {slotData.error}
            </div>
          </div>
        )}
      </div>

      {/* Footer: Última Atividade */}
      {slotData.lastActivity && slotData.state !== 'idle' && (
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Última atividade</span>
            <span>{new Date(slotData.lastActivity).toLocaleTimeString('pt-BR')}</span>
          </div>
        </div>
      )}

      {/* Indicador de Slot Ativo */}
      {isActive && (
        <div className="absolute -top-2 left-1/2 transform -translate-x-1/2">
          <div className="bg-blue-500 text-white text-xs font-bold px-3 py-1 rounded-full animate-pulse">
            ATIVO
          </div>
        </div>
      )}
    </div>
  );
}
