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
    setSelectedProject(project);
    setCurrentStationId(stationId);
    setFlowStep('operation');
    setStartTime(new Date());
    setAccumulatedTime(0);
    setIsPaused(false);

    // Iniciar sessão no backend
    try {
      const response = await api.production.startSession({
        stationId,
        operatorId: selectedOperator!.id,
        machineId: selectedMachine?.id,
        projectId: `${project.piNumber}-${project.item}`, // Usar piNumber-item como ID
      });
      
      setSessionId(response.sessionId || response.id);
      console.log('✅ Sessão iniciada:', response);
    } catch (error) {
      console.error('❌ Erro ao iniciar sessão:', error);
      // Continua mesmo com erro para não bloquear operação
    }
  };

  const handleScanItem = (itemCode: string, project: Project, sequence: number) => {
    setScannedItemCode(itemCode);
    setItemSequence(sequence);
    setSelectedProject(project);
    setFlowStep('operation');
    setStartTime(new Date());
    setAccumulatedTime(0);
    setIsPaused(false);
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
    if (!sessionId || !currentStationId || !selectedOperator || !selectedProject) {
      console.warn('⚠️ Sessão não iniciada, não é possível registrar produção');
      throw new Error("Sessão não iniciada");
    }

    try {
      const response = await api.production.logProduction({
        sessionId,
        stationId: currentStationId,
        operatorId: selectedOperator.id,
        projectId: `${selectedProject.piNumber}-${selectedProject.item}`,
        action: 'FINISH',
        quantity,
        status,
        itemCode,
        notes,
      });
      console.log('✅ Produção registrada:', itemCode, quantity, status, notes);
      return response;
    } catch (error) {
      console.error('❌ Erro ao registrar produção:', error);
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
