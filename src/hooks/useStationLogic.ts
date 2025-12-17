import { useState, useEffect } from 'react';
import { Operator, Machine, Project } from '../types';
import { api } from '../services/api';

export type FlowStep = 'select-operator' | 'select-project' | 'scan-item' | 'operation';

export function useStationLogic() {
  const [flowStep, setFlowStep] = useState<FlowStep>('select-operator');
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [scannedItemCode, setScannedItemCode] = useState<string | null>(null);
  const [itemSequence, setItemSequence] = useState<number | null>(null);
  
  // Timer State
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [accumulatedTime, setAccumulatedTime] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Session ID para rastrear a sessão no backend
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [currentStationId, setCurrentStationId] = useState<string | null>(null);
  
  // ✅ NOVO: Armazenar ID do evento de downtime para retomada
  const [currentDowntimeEventId, setCurrentDowntimeEventId] = useState<string | null>(null);

  const handleOperatorSelect = (op: Operator) => setSelectedOperator(op);
  const handleMachineSelect = (mac: Machine) => setSelectedMachine(mac);
  
  const handleOperatorMachineNext = () => {
    // If machine is not selected but we are calling next, it implies machine is optional or selected
    if (selectedOperator) {
      setFlowStep('select-project');
    }
  };

  const handleProjectSelect = async (project: Project, stationId: string) => {
    console.log('🎯 [handleProjectSelect] INÍCIO', {
      project: `${project.piNumber}-${project.item}`,
      stationId,
      selectedOperator: selectedOperator?.id,
      selectedMachine: selectedMachine?.id
    });
    
    // ✅ CRÍTICO: NÃO avançar para operação até sessão ser criada
    // Manter no estado atual durante o processo
    
    // Iniciar sessão no backend PRIMEIRO
    const sessionData = {
      stationId,
      operatorId: selectedOperator!.id,
      machineId: selectedMachine?.id,
      projectId: `${project.piNumber}-${project.item}`,
    };
    
    console.log('🔄 [handleProjectSelect] Iniciando sessão no backend...', sessionData);
    
    try {
      const response = await api.production.startSession(sessionData);
      
      console.log('📥 [handleProjectSelect] Resposta recebida:', response);
      
      // Verificar se recebeu o sessionId
      if (!response.sessionId && !response.id) {
        console.error('❌ [handleProjectSelect] ERRO CRÍTICO: Backend não retornou sessionId!', response);
        alert(`❌ Erro ao iniciar sessão:\n\nO servidor não retornou um ID de sessão válido.\n\nPor favor, verifique:\n- Conexão com o servidor\n- Se o projeto ${project.piNumber}-${project.item} existe no banco de dados`);
        return; // Não avança
      }
      
      const sessionId = response.sessionId || response.id;
      console.log('✅ [handleProjectSelect] SessionId recebido:', sessionId);
      
      // ✅ AGORA SIM: Com sessão criada, atualizar estados
      setSessionId(sessionId);
      setSelectedProject(project);
      setCurrentStationId(stationId);
      setStartTime(new Date());
      setAccumulatedTime(0);
      setIsPaused(false);
      setFlowStep('operation');
      
      console.log('✅ [handleProjectSelect] Sessão iniciada com sucesso!', {
        sessionId,
        project: `${project.piNumber}-${project.item}`,
        flowStep: 'operation'
      });
      
    } catch (error: any) {
      console.error('❌ [handleProjectSelect] Erro ao iniciar sessão:', error);
      console.error('❌ [handleProjectSelect] Stack trace:', error.stack);
      
      // Mostrar erro detalhado para o usuário
      const errorMessage = error?.message || 'Erro desconhecido ao iniciar sessão';
      alert(`❌ Erro ao iniciar sessão:\n\n${errorMessage}\n\nPor favor:\n1. Verifique sua conexão com a internet\n2. Certifique-se de que o servidor está rodando (porta 3001)\n3. Verifique se o projeto existe no banco de dados\n\nDetalhes técnicos:\n${error.stack || error.toString()}`);
      
      // NÃO avança para operação em caso de erro
      console.log('❌ [handleProjectSelect] Operação cancelada devido ao erro');
    }
  };

  const handleScanItem = async (itemCode: string, project: Project, sequence: number, stationId: string): Promise<boolean> => {
    console.log('🎯 [handleScanItem] INÍCIO', {
      itemCode,
      project: `${project.piNumber}-${project.item}`,
      sequence,
      stationId,
      selectedOperator: selectedOperator?.id
    });
    
    // ✅ VALIDAÇÃO 1: Verificar se o núcleo existe no banco de dados
    try {
      console.log('🔍 [handleScanItem] Validando núcleo no banco...');
      const validation = await api.production.validateItem(
        itemCode,
        `${project.piNumber}-${project.item}`,
        stationId // ✅ Passar stationId para validar duplicidade
      );
      
      if (!validation.isValid) {
        console.error('❌ [handleScanItem] Núcleo inválido:', validation.message);
        alert(`❌ ${validation.message}\n\nCódigo escaneado: ${itemCode}\nProjeto: ${project.piNumber}-${project.item}`);
        return false; // Bloqueia o avanço
      }
      
      console.log('✅ [handleScanItem] Núcleo validado:', validation);
    } catch (error: any) {
      console.error('❌ [handleScanItem] Erro ao validar núcleo:', error);
      alert(`❌ Erro ao validar núcleo:\n${error.message}\n\nCódigo: ${itemCode}`);
      return false; // Bloqueia o avanço
    }
    
    // ✅ INICIAR SESSÃO NO BACKEND (igual ao handleProjectSelect)
    const sessionData = {
      stationId,
      operatorId: selectedOperator!.id,
      machineId: selectedMachine?.id,
      projectId: `${project.piNumber}-${project.item}`,
    };
    
    console.log('🔄 [handleScanItem] Iniciando sessão no backend...', sessionData);
    
    try {
      const response = await api.production.startSession(sessionData);
      
      console.log('📥 [handleScanItem] Resposta recebida:', response);
      
      // Verificar se recebeu o sessionId
      if (!response.sessionId && !response.id) {
        console.error('❌ [handleScanItem] ERRO CRÍTICO: Backend não retornou sessionId!', response);
        alert(`❌ Erro ao iniciar sessão:\n\nO servidor não retornou um ID de sessão válido.\n\nVerifique se o projeto ${project.piNumber}-${project.item} existe no banco de dados.`);
        return false; // Não avança
      }
      
      const newSessionId = response.sessionId || response.id;
      console.log('✅ [handleScanItem] SessionId recebido:', newSessionId);
      
      // ✅ AGORA SIM: Com sessão criada e núcleo validado, atualizar estados
      setSessionId(newSessionId);
      setCurrentStationId(stationId);
      setScannedItemCode(itemCode);
      setItemSequence(sequence);
      setSelectedProject(project);
      setStartTime(new Date());
      setAccumulatedTime(0);
      setIsPaused(false);
      setFlowStep('operation');
      
      console.log('✅ [handleScanItem] Sessão iniciada com sucesso!', {
        sessionId: newSessionId,
        itemCode,
        project: `${project.piNumber}-${project.item}`,
        flowStep: 'operation'
      });
      return true;
      
    } catch (error: any) {
      console.error('❌ [handleScanItem] Erro ao iniciar sessão:', error);
      alert(`❌ Erro ao iniciar sessão:\n\n${error.message}\n\nVerifique sua conexão e se o servidor está rodando.`);
      return false;
    }
  };

  const handlePause = async (reason: string) => {
    if (startTime) {
      const now = new Date();
      const elapsed = Math.floor((now.getTime() - startTime.getTime()) / 1000);
      setAccumulatedTime(prev => prev + elapsed);
      setStartTime(null);
    }
    setIsPaused(true);

    // Registrar pausa no backend
    if (sessionId && currentStationId && selectedOperator) {
      try {
        // ✅ Mapear reason para category válida do banco
        // Se reason for uma das categorias válidas, usar como category
        // Senão, usar 'Other' como category e reason como comment
        const validCategories = ['Setup', 'Maintenance', 'Material', 'Quality', 'Other'];
        const category = validCategories.includes(reason) ? reason : 'Other';
        const comment = validCategories.includes(reason) ? reason : reason;
        
        const response = await api.production.pause({
          sessionId,
          stationId: currentStationId,
          operatorId: selectedOperator.id,
          reason: comment,  // Descrição detalhada
          category,  // ✅ Categoria válida do banco
        });
        
        // ✅ Armazenar ID do evento de downtime retornado
        if (response && response.id) {
          setCurrentDowntimeEventId(response.id);
          console.log('✅ Pausa registrada, downtime event ID:', response.id);
        } else {
          console.log('✅ Pausa registrada');
        }
      } catch (error) {
        console.error('❌ Erro ao registrar pausa:', error);
      }
    }
  };

  const handleResume = async () => {
    setStartTime(new Date());
    setIsPaused(false);

    // Registrar retomada no backend
    if (sessionId && currentDowntimeEventId) {
      try {
        // ✅ CORRIGIDO: Usar o ID do evento de downtime armazenado
        await api.production.resume({
          sessionId,
          downtimeEventId: currentDowntimeEventId,  // ✅ Usar ID correto
        });
        console.log('✅ Retomada registrada, downtime event ID:', currentDowntimeEventId);
        
        // Limpar o ID após retomar
        setCurrentDowntimeEventId(null);
      } catch (error) {
        console.error('❌ Erro ao registrar retomada:', error);
      }
    } else {
      console.warn('⚠️ Não há evento de downtime ativo para retomar');
    }
  };

  const handleFinishSession = async () => {
    // Finalizar sessão no backend
    if (sessionId && currentStationId) {
      try {
        await api.production.finishSession({
          sessionId,
          stationId: currentStationId,
        });
        console.log('✅ Sessão finalizada');
      } catch (error) {
        console.error('❌ Erro ao finalizar sessão:', error);
      }
    }

    // Limpar estados locais
    setFlowStep('select-operator');
    setSelectedOperator(null);
    setSelectedMachine(null);
    setSelectedProject(null);
    setScannedItemCode(null);
    setItemSequence(null);
    setStartTime(null);
    setAccumulatedTime(0);
    setIsPaused(false);
    setSessionId(null);
    setCurrentStationId(null);
  };

  const handleBackToOperator = () => {
      setFlowStep('select-operator');
      setSelectedOperator(null);
      setSelectedMachine(null);
  };

  const resetTimer = () => {
      setStartTime(new Date());
      setAccumulatedTime(0);
      setIsPaused(false);
  };

  const stopTimer = () => {
      setStartTime(null);
      setAccumulatedTime(0);
      setIsPaused(false);
  };

  // Método para registrar produção (usado pelas estações)
  const logProduction = async (itemCode?: string, quantity: number = 1, status: 'OK' | 'NOK' | 'REWORK' = 'OK', notes: string = '') => {
    // ✅ VALIDAÇÃO DETALHADA: Verificar todos os dados necessários
    if (!sessionId) {
      console.error('❌ ERRO: sessionId não definido', {
        sessionId,
        currentStationId,
        selectedOperator,
        selectedProject
      });
      throw new Error("Sessão não iniciada - sessionId ausente");
    }
    
    if (!currentStationId) {
      console.error('❌ ERRO: currentStationId não definido');
      throw new Error("Estação não definida");
    }
    
    if (!selectedOperator) {
      console.error('❌ ERRO: selectedOperator não definido');
      throw new Error("Operador não selecionado");
    }
    
    if (!selectedProject) {
      console.error('❌ ERRO: selectedProject não definido');
      throw new Error("Projeto não selecionado");
    }

    const productionData = {
      sessionId,
      stationId: currentStationId,
      operatorId: selectedOperator.id,
      projectId: `${selectedProject.piNumber}-${selectedProject.item}`,
      action: 'FINISH' as const,
      quantity,
      status,
      itemCode,
      notes,
    };
    
    console.log('🔄 Registrando produção...', productionData);

    try {
      const response = await api.production.logProduction(productionData);
      console.log('✅ Produção registrada com sucesso:', {
        itemCode,
        quantity,
        status,
        response
      });
      return response;
    } catch (error: any) {
      console.error('❌ Erro ao registrar produção:', error);
      console.error('📋 Dados enviados:', productionData);
      throw error; // ✅ Re-throw para que o frontend possa tratar o erro
    }
  };

  return {
    flowStep,
    setFlowStep, // Allow manual override if needed
    selectedOperator,
    selectedMachine,
    selectedProject,
    scannedItemCode,
    setScannedItemCode,
    itemSequence,
    startTime,
    accumulatedTime,
    isPaused,
    sessionId,
    currentStationId,
    
    // Setters expostos para recuperação de sessão
    setSessionId,
    setSelectedProject,
    setSelectedMachine,
    setStartTime,
    setAccumulatedTime,
    setCurrentStationId,
    
    handleOperatorSelect,
    handleMachineSelect,
    handleOperatorMachineNext,
    handleProjectSelect,
    handleScanItem,
    handlePause,
    handleResume,
    handleFinishSession,
    handleBackToOperator,
    resetTimer,
    stopTimer,
    logProduction,
    getElapsedSeconds: () => {
        const current = startTime ? (Date.now() - startTime.getTime()) / 1000 : 0;
        return accumulatedTime + current;
    }
  };
}
