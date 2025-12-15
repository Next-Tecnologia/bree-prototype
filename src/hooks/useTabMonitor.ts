import { useEffect, useRef, useState } from 'react';

/**
 * Hook para monitorar abas abertas do mesmo sistema
 * Usa Broadcast Channel API para comunicação entre abas
 */
export function useTabMonitor(operatorId: string | null) {
  const [activeTabsCount, setActiveTabsCount] = useState(0);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const tabIdRef = useRef<string>(crypto.randomUUID());
  const heartbeatIntervalRef = useRef<NodeJS.Timeout>();
  const activeTabsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    if (!operatorId) {
      // Limpar se não há operador
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
      setActiveTabsCount(0);
      activeTabsRef.current.clear();
      return;
    }

    // Criar canal de broadcast específico para o operador
    const channelName = `operator-tabs-${operatorId}`;
    const channel = new BroadcastChannel(channelName);
    channelRef.current = channel;

    const myTabId = tabIdRef.current;

    // Escutar mensagens de outras abas
    channel.onmessage = (event) => {
      const { type, tabId, timestamp } = event.data;

      if (type === 'heartbeat' && tabId !== myTabId) {
        // Registrar aba ativa
        activeTabsRef.current.set(tabId, timestamp);
        updateActiveTabsCount();
      } else if (type === 'ping' && tabId !== myTabId) {
        // Responder ao ping com pong
        channel.postMessage({
          type: 'pong',
          tabId: myTabId,
          timestamp: Date.now()
        });
      } else if (type === 'pong' && tabId !== myTabId) {
        // Registrar aba que respondeu
        activeTabsRef.current.set(tabId, timestamp);
        updateActiveTabsCount();
      } else if (type === 'closing' && tabId !== myTabId) {
        // Aba sendo fechada
        activeTabsRef.current.delete(tabId);
        updateActiveTabsCount();
      }
    };

    // Atualizar contador de abas ativas
    const updateActiveTabsCount = () => {
      setActiveTabsCount(activeTabsRef.current.size);
    };

    // Enviar heartbeat a cada 2 segundos
    const sendHeartbeat = () => {
      channel.postMessage({
        type: 'heartbeat',
        tabId: myTabId,
        timestamp: Date.now()
      });
    };

    // Ping inicial para detectar abas existentes
    channel.postMessage({
      type: 'ping',
      tabId: myTabId,
      timestamp: Date.now()
    });

    // Iniciar heartbeat
    sendHeartbeat();
    heartbeatIntervalRef.current = setInterval(sendHeartbeat, 2000);

    // Cleanup periódico de abas antigas (a cada 3 segundos)
    const cleanupInterval = setInterval(() => {
      const now = Date.now();
      const timeout = 5000; // 5 segundos sem heartbeat
      let changed = false;
      
      for (const [tabId, timestamp] of activeTabsRef.current.entries()) {
        if (now - timestamp > timeout) {
          activeTabsRef.current.delete(tabId);
          changed = true;
        }
      }
      
      if (changed) {
        updateActiveTabsCount();
      }
    }, 3000);

    // Cleanup ao fechar aba
    const handleBeforeUnload = () => {
      channel.postMessage({
        type: 'closing',
        tabId: myTabId,
        timestamp: Date.now()
      });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
      clearInterval(cleanupInterval);
      handleBeforeUnload();
      channel.close();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [operatorId]);

  return {
    activeTabsCount, // Número de outras abas abertas (não inclui a atual)
    hasOtherTabs: activeTabsCount > 0
  };
}
