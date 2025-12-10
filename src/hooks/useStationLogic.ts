import { useState } from 'react';
import { Operator, Machine, Project } from '../types';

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

  const handleOperatorSelect = (op: Operator) => setSelectedOperator(op);
  const handleMachineSelect = (mac: Machine) => setSelectedMachine(mac);
  
  const handleOperatorMachineNext = () => {
    // If machine is not selected but we are calling next, it implies machine is optional or selected
    if (selectedOperator) {
      setFlowStep('select-project');
    }
  };

  const handleProjectSelect = (project: Project) => {
    setSelectedProject(project);
    setFlowStep('operation');
    setStartTime(new Date());
    setAccumulatedTime(0);
    setIsPaused(false);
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

  const handlePause = () => {
    if (startTime) {
      const now = new Date();
      const elapsed = Math.floor((now.getTime() - startTime.getTime()) / 1000);
      setAccumulatedTime(prev => prev + elapsed);
      setStartTime(null);
    }
    setIsPaused(true);
  };

  const handleResume = () => {
    setStartTime(new Date());
    setIsPaused(false);
  };

  const handleFinishSession = () => {
    setFlowStep('select-operator');
    setSelectedOperator(null);
    setSelectedMachine(null);
    setSelectedProject(null);
    setScannedItemCode(null);
    setItemSequence(null);
    setStartTime(null);
    setAccumulatedTime(0);
    setIsPaused(false);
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
    getElapsedSeconds: () => {
        const current = startTime ? (Date.now() - startTime.getTime()) / 1000 : 0;
        return accumulatedTime + current;
    }
  };
}
