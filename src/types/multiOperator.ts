import { Operator } from './index';

/**
 * Estados possíveis de um slot de operador
 */
export type SlotState = 
  | 'idle'                    // Aguardando badge do operador
  | 'scanning-operator'       // Badge escaneado, validando operador
  | 'assigned'               // Operador logado, aguardando ativação
  | 'ready-for-item'         // Operador validado, aguardando núcleo
  | 'scanning-item'          // Núcleo escaneado, validando item
  | 'welding'                // Em processo de solda
  | 'finalizing'             // Finalizando e registrando produção
  | 'error';                 // Erro (validação ou timeout)

/**
 * Dados de um slot individual de operador
 */
export interface OperatorSlotData {
  id: string;                     // Identificador do slot (slot-1, slot-2, etc)
  state: SlotState;               // Estado atual do slot
  operator: Operator | null;      // Operador ativo no slot
  sessionId: string | null;       // ID da sessão de produção
  currentItem: string | null;     // Código do núcleo em processo
  projectId: string | null;       // ID do projeto atual
  startTime: Date | null;         // Timestamp do início da solda
  accumulatedTime: number;        // Tempo acumulado em segundos
  error: string | null;           // Mensagem de erro (se houver)
  lastScanTime: Date | null;      // Timestamp do último scan
  lastActivity: Date | null;      // Timestamp da última atividade
}

/**
 * Tipo de scan detectado
 */
export type ScanType = 'operator' | 'item' | 'unknown';

/**
 * Evento de scan capturado
 */
export interface ScanEvent {
  code: string;                   // Código escaneado
  timestamp: Date;                // Momento do scan
  type: ScanType;                 // Tipo detectado
  targetSlotId?: string;          // ID do slot alvo (se identificado)
}

/**
 * Métricas globais da estação multi-operador
 */
export interface GlobalStationMetrics {
  totalProducedToday: number;     // Total produzido no dia
  currentRate: number;            // Taxa atual (unidades/hora)
  queueSize: number;              // Tamanho da fila
  activeOperators: number;        // Número de operadores ativos
  averageTimePerItem: number;     // Tempo médio por item (segundos)
}

/**
 * Configuração de erro
 */
export interface ErrorConfig {
  message: string;                // Mensagem a ser exibida
  action: 'auto-dismiss' | 'manual-dismiss'; // Ação de dismissal
  timeout?: number;               // Timeout para auto-dismiss (ms)
  sound?: string;                 // Som a ser tocado (opcional)
}

/**
 * Mapa de erros conhecidos
 */
export type ErrorType = 
  | 'badge-already-active'
  | 'badge-invalid'
  | 'item-not-in-queue'
  | 'item-already-processed'
  | 'wrong-item-for-finalize'
  | 'no-operator-ready'
  | 'all-slots-occupied'
  | 'slot-timeout'
  | 'validation-error'
  | 'unknown-error';

export const ERROR_CONFIGS: Record<ErrorType, ErrorConfig> = {
  'badge-already-active': {
    message: 'Você já está ativo em outro slot!',
    action: 'auto-dismiss',
    timeout: 3000,
    sound: 'error'
  },
  'badge-invalid': {
    message: 'Badge inválido ou operador não encontrado',
    action: 'auto-dismiss',
    timeout: 3000,
    sound: 'error'
  },
  'item-not-in-queue': {
    message: 'Núcleo não encontrado na fila desta estação',
    action: 'manual-dismiss',
    sound: 'error'
  },
  'item-already-processed': {
    message: 'Este núcleo já foi processado!',
    action: 'manual-dismiss',
    sound: 'error'
  },
  'wrong-item-for-finalize': {
    message: 'Código diferente! Escaneie o núcleo em processo.',
    action: 'auto-dismiss',
    timeout: 5000,
    sound: 'error'
  },
  'no-operator-ready': {
    message: 'Nenhum operador aguardando núcleo',
    action: 'auto-dismiss',
    timeout: 3000,
    sound: 'error'
  },
  'all-slots-occupied': {
    message: 'Todos os slots estão ocupados. Aguarde.',
    action: 'auto-dismiss',
    timeout: 3000,
    sound: 'warning'
  },
  'slot-timeout': {
    message: 'Slot resetado por inatividade',
    action: 'auto-dismiss',
    timeout: 5000,
    sound: 'warning'
  },
  'validation-error': {
    message: 'Erro ao validar. Tente novamente.',
    action: 'auto-dismiss',
    timeout: 3000,
    sound: 'error'
  },
  'unknown-error': {
    message: 'Erro desconhecido. Contate o suporte.',
    action: 'manual-dismiss',
    sound: 'error'
  }
};

/**
 * Configuração de sons
 */
export const SOUND_CONFIG = {
  operatorScanSuccess: '/sounds/beep-success.mp3',
  itemScanSuccess: '/sounds/beep-double.mp3',
  finishSuccess: '/sounds/complete.mp3',
  error: '/sounds/error-beep.mp3',
  warning: '/sounds/warning.mp3'
};

/**
 * Configurações de timeout
 */
export const TIMEOUT_CONFIG = {
  inactivityWarning: 25 * 60 * 1000,  // 25 minutos - aviso
  inactivityReset: 30 * 60 * 1000,    // 30 minutos - reset automático
  scanDebounce: 300,                   // 300ms - debounce entre scans
  errorAutoDismiss: 3000               // 3 segundos - dismiss automático de erros
};
