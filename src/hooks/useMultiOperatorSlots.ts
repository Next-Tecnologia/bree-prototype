import { useState, useCallback, useEffect, useRef } from 'react';
import { 
  OperatorSlotData, 
  SlotState, 
  GlobalStationMetrics,
  ErrorType,
  ERROR_CONFIGS,
  TIMEOUT_CONFIG,
  SOUND_CONFIG
} from '../types/multiOperator';
import { 
  detectScanType, 
  shouldProcessScan,
  normalizeBadgeCode
} from '../utils/scanDetection';
import { Operator } from '../types';
import { api } from '../services/api';

interface UseMultiOperatorSlotsOptions {
  stationId: string;
  slotCount?: number;
  enableSound?: boolean;
}

interface UseMultiOperatorSlotsReturn {
  slots: OperatorSlotData[];
  globalMetrics: GlobalStationMetrics;
  activeSlotId: string | null;
  handleScan: (code: string) => Promise<void>;
  resetSlot: (slotId: string) => void;
  logoutSlot: (slotId: string) => void;
  pauseSlot: (slotId: string) => void;
  resumeSlot: (slotId: string) => void;
  isProcessing: boolean;
}

export function useMultiOperatorSlots({
  stationId,
  slotCount = 2,
  enableSound = true
}: UseMultiOperatorSlotsOptions): UseMultiOperatorSlotsReturn {
  
  // Estados principais
  const [slots, setSlots] = useState<OperatorSlotData[]>([]);
  const [globalMetrics, setGlobalMetrics] = useState<GlobalStationMetrics>({
    totalProducedToday: 0,
    currentRate: 0,
    queueSize: 0,
    activeOperators: 0,
    averageTimePerItem: 0
  });
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Refs para controle
  const audioRefs = useRef<Record<string, HTMLAudioElement>>({});
  const inactivityTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Inicializar slots (com recuperação de sessão via LocalStorage)
  useEffect(() => {
    const storageKey = `multi-op-slots-${stationId}`;
    const savedState = localStorage.getItem(storageKey);
    
    let initialSlots: OperatorSlotData[] = [];

    if (savedState) {
      try {
        const parsed = JSON.parse(savedState);
        const now = new Date();
        const MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 horas

        // Validar e hidratar datas
        initialSlots = parsed.map((slot: any) => ({
          ...slot,
          startTime: slot.startTime ? new Date(slot.startTime) : null,
          lastScanTime: slot.lastScanTime ? new Date(slot.lastScanTime) : null,
          lastActivity: slot.lastActivity ? new Date(slot.lastActivity) : null
        }));

        // Verificar se os dados são muito antigos (baseado na lastActivity do primeiro slot ativo)
        const activeSlot = initialSlots.find(s => s.lastActivity);
        if (activeSlot && activeSlot.lastActivity && (now.getTime() - activeSlot.lastActivity.getTime() > MAX_AGE_MS)) {
          console.warn('Estado salvo expirado. Iniciando limpo.');
          initialSlots = []; // Força reset se expirado
        } else {
          console.log('Sessão recuperada do LocalStorage');
        }
      } catch (e) {
        console.error('Erro ao recuperar sessão:', e);
        initialSlots = [];
      }
    }

    // Se não recuperou ou estava inválido/vazio, cria novos
    if (initialSlots.length === 0 || initialSlots.length !== slotCount) {
      initialSlots = Array.from({ length: slotCount }, (_, i) => ({
        id: `slot-${i + 1}`,
        state: 'idle' as SlotState,
        operator: null,
        sessionId: null,
        currentItem: null,
        projectId: null,
        startTime: null,
        accumulatedTime: 0,
        error: null,
        lastScanTime: null,
        lastActivity: null
      }));
    }

    setSlots(initialSlots);
  }, [slotCount, stationId]);

  // Persistir estado no LocalStorage
  useEffect(() => {
    if (slots.length > 0) {
      const storageKey = `multi-op-slots-${stationId}`;
      localStorage.setItem(storageKey, JSON.stringify(slots));
    }
  }, [slots, stationId]);

  // Carregar sons
  useEffect(() => {
    if (!enableSound) return;

    Object.entries(SOUND_CONFIG).forEach(([key, path]) => {
      const audio = new Audio(path);
      audio.preload = 'auto';
      audioRefs.current[key] = audio;
    });

    return () => {
      // Cleanup
      Object.values(audioRefs.current).forEach(audio => {
        audio.pause();
        audio.src = '';
      });
    };
  }, [enableSound]);

  // Atualizar métricas globais
  useEffect(() => {
    const updateMetrics = async () => {
      try {
        // Buscar fila
        const queue = await api.stations.getQueue(stationId);
        
        // Buscar produção do dia (START e FINISH para calcular tempo médio)
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const history = await api.production.getHistory({
          stationId,
          startDate: today.toISOString(),
          limit: 1000
        });
        
        // 1. Total Produzido Hoje
        const produced = history
          .filter((log: any) => log.action === 'FINISH' && log.quantity > 0)
          .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);

        // 2. Contar operadores ativos (Slots ocupados)
        const activeOps = slots.filter(s => s.state !== 'idle' && s.state !== 'error').length;

        // 3. Calcular Tempo Médio (Cycle Time Real)
        // Agrupar logs por session_id para parear START e FINISH
        const sessions: Record<string, { start?: number; end?: number }> = {};
        history.forEach((log: any) => {
             if (!log.session_id) return;
             if (!sessions[log.session_id]) sessions[log.session_id] = {};
             
             const time = new Date(log.timestamp).getTime();
             if (log.action === 'START') sessions[log.session_id].start = time;
             if (log.action === 'FINISH') sessions[log.session_id].end = time;
        });

        // Filtrar sessões completas e calcular durações
        const durations = Object.values(sessions)
             .filter(s => s.start && s.end && s.end > s.start)
             .map(s => (s.end! - s.start!) / 1000); // em segundos

        // Média aritmética das durações
        const averageTimePerItem = durations.length > 0
             ? durations.reduce((a, b) => a + b, 0) / durations.length
             : 0;

        // 4. Calcular Ritmo Atual (Janela Móvel de 20 minutos)
        // Mais responsivo, similar ao "instantâneo" da bobinagem
        const WINDOW_MINUTES = 20;
        const WINDOW_MS = WINDOW_MINUTES * 60 * 1000;
        const now = Date.now();
        const windowStart = now - WINDOW_MS;

        const recentFinishes = history.filter((log: any) => 
             log.action === 'FINISH' && 
             log.quantity > 0 && 
             new Date(log.timestamp).getTime() > windowStart
        );
        
        const recentCount = recentFinishes.reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
        
        // Extrapolar para Hora: (Qtd / Minutos) * 60
        // Ex: 5 peças em 30 min = 10 peças/hora
        const currentRate = recentCount * (60 / WINDOW_MINUTES);

        setGlobalMetrics({
          totalProducedToday: produced,
          currentRate, // Agora reflete o ritmo dos últimos 30 min
          queueSize: queue.length,
          activeOperators: activeOps,
          averageTimePerItem // Agora calculado corretamente via START/FINISH
        });
      } catch (error) {
        console.error('Erro ao atualizar métricas:', error);
      }
    };

    updateMetrics();
    const interval = setInterval(updateMetrics, 30000); // Atualizar a cada 30s
    return () => clearInterval(interval);
  }, [stationId, slots]);

  // Tocar som
  const playSound = useCallback((soundKey: keyof typeof SOUND_CONFIG) => {
    if (!enableSound) return;
    
    const audio = audioRefs.current[soundKey];
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(err => console.warn('Erro ao tocar som:', err));
    }
  }, [enableSound]);

  // Mostrar erro
  const showError = useCallback((slotId: string, errorType: ErrorType) => {
    const config = ERROR_CONFIGS[errorType];
    
    setSlots(prev => prev.map(slot => 
      slot.id === slotId
        ? { ...slot, state: 'error', error: config.message }
        : slot
    ));

    if (config.sound) {
      playSound(config.sound as keyof typeof SOUND_CONFIG);
    }

    if (config.action === 'auto-dismiss') {
      setTimeout(() => {
        setSlots(prev => prev.map(slot => 
          slot.id === slotId && slot.state === 'error'
            ? { ...slot, state: 'idle', error: null, operator: null, sessionId: null }
            : slot
        ));
      }, config.timeout || TIMEOUT_CONFIG.errorAutoDismiss);
    }
  }, [playSound]);

  // Atualizar slot
  const updateSlot = useCallback((slotId: string, updates: Partial<OperatorSlotData>) => {
    setSlots(prev => prev.map(slot => 
      slot.id === slotId
        ? { ...slot, ...updates, lastActivity: new Date() }
        : slot
    ));
  }, []);

  // Resetar slot (Logout forçado ou timeout)
  const resetSlot = useCallback((slotId: string) => {
    // Cancelar timer de inatividade
    if (inactivityTimers.current[slotId]) {
      clearTimeout(inactivityTimers.current[slotId]);
      delete inactivityTimers.current[slotId];
    }

    updateSlot(slotId, {
      state: 'idle',
      operator: null,
      sessionId: null,
      currentItem: null,
      projectId: null,
      startTime: null,
      accumulatedTime: 0,
      error: null,
      lastScanTime: null
    });
  }, [updateSlot]);

  // Logout explícito
  const logoutSlot = useCallback((slotId: string) => {
    resetSlot(slotId);
  }, [resetSlot]);

  // Configurar timeout de inatividade
  const setupInactivityTimeout = useCallback((slotId: string) => {
    // Cancelar timer existente
    if (inactivityTimers.current[slotId]) {
      clearTimeout(inactivityTimers.current[slotId]);
    }

    // Criar novo timer
    inactivityTimers.current[slotId] = setTimeout(() => {
      console.log(`⏰ Slot ${slotId} resetado por inatividade`);
      showError(slotId, 'slot-timeout');
      setTimeout(() => resetSlot(slotId), 5000);
    }, TIMEOUT_CONFIG.inactivityReset);
  }, [showError, resetSlot]);

  // Pausar slot
  const pauseSlot = useCallback((slotId: string) => {
    const slot = slots.find(s => s.id === slotId);
    if (!slot || slot.state !== 'welding') return;

    // Calcular tempo acumulado
    const elapsed = slot.startTime 
      ? Math.floor((Date.now() - slot.startTime.getTime()) / 1000)
      : 0;

    updateSlot(slotId, {
      accumulatedTime: slot.accumulatedTime + elapsed,
      startTime: null
    });
  }, [slots, updateSlot]);

  // Retomar slot
  const resumeSlot = useCallback((slotId: string) => {
    const slot = slots.find(s => s.id === slotId);
    if (!slot || slot.state !== 'welding') return;

    updateSlot(slotId, {
      startTime: new Date()
    });
  }, [slots, updateSlot]);

  // Processar scan de operador
  const procesOperatorScan = useCallback(async (code: string, targetSlotId?: string): Promise<boolean> => {
    // Normalizar badge para comparação consistente
    const normalizedScannedBadge = normalizeBadgeCode(code);
    
    // Verificar se operador já está ativo em algum slot
    const activeSlot = slots.find(s => {
      if (!s.operator || s.state === 'idle') return false;
      const normalizedOperatorBadge = normalizeBadgeCode(s.operator.badge);
      return normalizedOperatorBadge === normalizedScannedBadge;
    });
    
    // SE JÁ ESTÁ ATIVO (Logout ou Erro)
    if (activeSlot) {
      // Se temos um slot alvo (prefixo) e o operador está em OUTRO slot
      if (targetSlotId && activeSlot.id !== targetSlotId) {
         showError(targetSlotId, 'badge-already-active');
         return false;
      }

      // Se escaneou o mesmo crachá no mesmo slot (ou sem alvo específico) -> LOGOUT
      // Isso permite deslogar apenas escaneando o crachá novamente
      if (!targetSlotId || activeSlot.id === targetSlotId) {
          resetSlot(activeSlot.id);
          playSound('finishSuccess'); // Som de logout
          return true;
      }
      
      showError(activeSlot.id, 'badge-already-active');
      return false;
    }

    // SE NÃO ESTÁ ATIVO (LOGIN)
    let targetSlot;

    if (targetSlotId) {
        // Se temos um alvo específico (via prefixo)
        targetSlot = slots.find(s => s.id === targetSlotId);
        
        // Se slot alvo já está ocupado, erro
        if (targetSlot && targetSlot.state !== 'idle') {
            showError(targetSlotId, 'all-slots-occupied'); // Mensagem genérica de ocupado
            return false;
        }
        
        if (!targetSlot) {
            console.error(`Slot alvo ${targetSlotId} não existe`);
            return false;
        }
    } else {
        // Buscar slot idle (comportamento padrão)
        targetSlot = slots.find(s => s.state === 'idle');
    }

    if (!targetSlot) {
      // Criar erro temporário visual
      const tempSlotId = 'temp-error';
      showError(tempSlotId, 'all-slots-occupied');
      return false;
    }

    // Validar operador no backend
    updateSlot(targetSlot.id, { state: 'scanning-operator' });

    try {
      const operators = await api.operators.getActive(stationId);
      
      // Comparar badges normalizados
      const operator = operators.find((op: Operator) => {
        const normalizedOperatorBadge = normalizeBadgeCode(op.badge);
        return normalizedOperatorBadge === normalizedScannedBadge;
      });

      if (!operator) {
        showError(targetSlot.id, 'badge-invalid');
        return false;
      }

      // LOGIN: Vai direto para 'ready-for-item' (Sempre Ativo)
      updateSlot(targetSlot.id, {
        state: 'ready-for-item',
        operator,
        lastScanTime: new Date()
      });

      // Configurar timeout de inatividade
      setupInactivityTimeout(targetSlot.id);

      playSound('operatorScanSuccess');
      return true;

    } catch (error) {
      console.error('Erro ao validar operador:', error);
      showError(targetSlot.id, 'validation-error');
      return false;
    }
  }, [slots, stationId, showError, updateSlot, playSound, setupInactivityTimeout]);

  // Processar scan de item (iniciar ou finalizar)
  const processItemScan = useCallback(async (code: string, targetSlotId?: string, bypassAuth: boolean = false): Promise<boolean> => {
    // Verificar se é para finalizar (prioridade)
    // Se temos targetSlotId, verificamos apenas ele
    const weldingSlot = slots.find(s => 
      s.state === 'welding' && s.currentItem === code && (!targetSlotId || s.id === targetSlotId)
    );

    if (weldingSlot) {
      // FINALIZAR SOLDA
      return await finishWelding(weldingSlot.id);
    }

    // INICIAR SOLDA
    let readySlot;

    if (targetSlotId) {
        // Alvo específico (Prefixo)
        readySlot = slots.find(s => s.id === targetSlotId);
        
        // Se bypassAuth é true, aceitamos estado 'assigned' também
        const validStates = bypassAuth ? ['ready-for-item', 'assigned'] : ['ready-for-item'];
        
        if (readySlot && !validStates.includes(readySlot.state)) {
             // Se slot existe mas não está pronto (ex: idle ou ocupado com outra coisa)
             if (readySlot.state === 'idle') showError(targetSlotId, 'no-operator-ready');
             else if (readySlot.state === 'welding') showError(targetSlotId, 'item-already-processed'); // Já soldando outro
             return false;
        }
    } else {
        // Busca padrão
        readySlot = slots.find(s => s.state === 'ready-for-item');
    }
    
    if (!readySlot) {
      showError('temp-error', 'no-operator-ready');
      return false;
    }

    // Passar código original, sem normalização
    return await startWelding(readySlot.id, code);
  }, [slots, showError]);

  // Iniciar solda
  const startWelding = useCallback(async (slotId: string, itemCode: string): Promise<boolean> => {
    const slot = slots.find(s => s.id === slotId);
    if (!slot || !slot.operator) return false;

    updateSlot(slotId, { state: 'scanning-item' });

    try {
      // Buscar fila completa (igual ao WeldingStation.tsx)
      const queue = await api.stations.getQueue(stationId);
      
      if (!queue || queue.length === 0) {
        showError(slotId, 'item-not-in-queue');
        return false;
      }

      // ✅ VALIDAÇÃO LOCAL: Verificar se item existe na fila
      const itemExists = queue.find((item: any) => item.item_code === itemCode);
      
      if (!itemExists) {
        showError(slotId, 'item-not-in-queue');
        return false;
      }

      // Extrair projectId do item encontrado (formato: "PI-ITEM")
      const project = itemExists.project;
      if (!project) {
        showError(slotId, 'validation-error');
        return false;
      }
      
      // Formato correto: "55555-07" (igual ao WeldingStation.tsx)
      const projectId = `${project.pi_number}-${project.item}`;

      // ✅ Validar no backend (mesma assinatura do WeldingStation.tsx)
      const validation = await api.production.validateItem(itemCode, projectId);
      
      if (!validation.isValid) {
        showError(slotId, 'item-not-in-queue');
        return false;
      }

      // Iniciar sessão agora que temos o projectId
      const session = await api.production.startSession({
        stationId,
        operatorId: slot.operator.id,
        projectId
      });

      // Iniciar solda
      updateSlot(slotId, {
        state: 'welding',
        sessionId: session.sessionId || session.id,
        currentItem: itemCode,
        projectId: projectId, // Salvar projectId para documentos
        startTime: new Date(),
        lastScanTime: new Date()
      });

      // Resetar timeout de inatividade
      setupInactivityTimeout(slotId);

      playSound('itemScanSuccess');
      return true;

    } catch (error) {
      console.error('Erro ao validar item:', error);
      showError(slotId, 'validation-error');
      return false;
    }
  }, [slots, stationId, showError, updateSlot, playSound, setupInactivityTimeout]);

  // Finalizar solda
  const finishWelding = useCallback(async (slotId: string): Promise<boolean> => {
    const slot = slots.find(s => s.id === slotId);
    if (!slot || !slot.sessionId || !slot.currentItem) return false;

    updateSlot(slotId, { state: 'finalizing' });

    try {
      // Registrar produção
      await api.production.logProduction({
        sessionId: slot.sessionId,
        stationId,
        operatorId: slot.operator!.id,
        projectId: '', // Será extraído do itemCode no backend
        action: 'FINISH',
        quantity: 1,
        status: 'OK',
        itemCode: slot.currentItem
      });

      // Finalizar sessão
      await api.production.finishSession({
        sessionId: slot.sessionId,
        stationId
      });

      playSound('finishSuccess');

      // Voltar para estado 'ready-for-item' (Sempre Ativo)
      setTimeout(() => {
        updateSlot(slotId, {
          state: 'ready-for-item',
          sessionId: null,
          currentItem: null,
          projectId: null,
          startTime: null,
          accumulatedTime: 0,
          error: null,
          lastScanTime: new Date()
        });
        setupInactivityTimeout(slotId);
      }, 1000);
      
      return true;

    } catch (error) {
      console.error('Erro ao finalizar solda:', error);
      showError(slotId, 'validation-error');
      return false;
    }
  }, [slots, stationId, showError, updateSlot, playSound, resetSlot]);

  // Handler principal de scan
  const handleScan = useCallback(async (code: string) => {
    if (isProcessing) return;
    
    // Tratamento de prefixo (Hardware Binding)
    // Formato esperado: "SLOT-01-CODE" -> slot-1
    const prefixMatch = code.match(/^(SLOT-(\d+)-)(.*)$/i);
    let cleanCode = code;
    let targetSlotId: string | undefined;
    let bypassAuth = false;

    if (prefixMatch) {
        const slotNum = parseInt(prefixMatch[2], 10);
        targetSlotId = `slot-${slotNum}`;
        cleanCode = prefixMatch[3];
        bypassAuth = true; // Prefixo garante origem, pula verificação de 'ready'
        console.log(`🔌 Scan via hardware no ${targetSlotId}: ${cleanCode}`);
    }

    if (!shouldProcessScan(cleanCode, TIMEOUT_CONFIG.scanDebounce)) return;

    setIsProcessing(true);

    try {
      const scanType = detectScanType(cleanCode);

      if (scanType === 'operator') {
        await procesOperatorScan(cleanCode, targetSlotId);
      } else if (scanType === 'item') {
        await processItemScan(cleanCode, targetSlotId, bypassAuth);
      } else {
        console.warn('Código desconhecido:', cleanCode);
        playSound('error');
      }
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, procesOperatorScan, processItemScan, playSound]);

  // Determinar slot ativo (para indicação visual)
  const activeSlotId = slots.find(s => 
    s.state === 'ready-for-item' || s.state === 'welding'
  )?.id || null;

  return {
    slots,
    globalMetrics,
    activeSlotId,
    handleScan,
    resetSlot,
    logoutSlot,
    pauseSlot,
    resumeSlot,
    isProcessing
  };
}
