import React, { useState, useEffect } from 'react';
import { ArrowLeft, Scan, Package, AlertCircle, CheckCircle2, Clock, Layers, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Machine } from '../types';

interface AutoclaveSlot {
  id: string;
  machineId: string;
  startTime: string;
  endTime: string;
  cycleType: string;
  status: string;
  items: AutoclaveSlotItem[];
}

interface AutoclaveSlotItem {
  id: string;
  slotId: string;
  productionOrderId: string;
  plannedQuantity: number;
  scannedQuantity: number;
  railAllocation: any;
  order?: {
    orderNumber: string;
    quantityPieces: number;
    project?: {
      piNumber: string;
      item: string;
      model: string;
    };
  };
}

interface RailVisualization {
  railIndex: number;
  position: number;
  occupied: boolean;
  itemId?: string;
  orderNumber?: string;
}

export function AutoclaveStationV2() {
  const navigate = useNavigate();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [activeSlots, setActiveSlots] = useState<AutoclaveSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AutoclaveSlot | null>(null);
  const [scanInput, setScanInput] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const machinesData = await api.machines.getByStation('autoclave');
      setMachines(machinesData);
      
      if (machinesData.length > 0 && !selectedMachine) {
        setSelectedMachine(machinesData[0]);
        await loadSlots(machinesData[0].id);
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSlots = async (machineId: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/machines/${machineId}/autoclave-slots`);
      if (!response.ok) throw new Error('Erro ao buscar slots');
      
      const data = await response.json();
      setActiveSlots(data.filter((s: AutoclaveSlot) => s.status === 'planned' || s.status === 'active'));
      
      // Auto-selecionar o primeiro slot ativo
      const activeSlot = data.find((s: AutoclaveSlot) => s.status === 'active');
      if (activeSlot) {
        setSelectedSlot(activeSlot);
      } else if (data.length > 0) {
        setSelectedSlot(data[0]);
      }
    } catch (error) {
      console.error('Erro ao carregar slots:', error);
      setActiveSlots([]);
    }
  };

  const handleMachineChange = async (machine: Machine) => {
    setSelectedMachine(machine);
    setSelectedSlot(null);
    await loadSlots(machine.id);
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanInput || !selectedSlot) return;

    setScanResult(null);

    try {
      // Extrair número da OP do código (formato: OP-XXX-XXX-XX ou similar)
      const scannedOrderNumber = scanInput.trim();
      
      // Buscar item no slot que corresponda à OP escaneada
      const item = selectedSlot.items.find(i => 
        i.order?.orderNumber === scannedOrderNumber
      );

      if (!item) {
        setScanResult({
          success: false,
          message: `OP "${scannedOrderNumber}" não está alocada neste slot!`
        });
        setTimeout(() => setScanResult(null), 5000);
        return;
      }

      // Verificar se já atingiu a cota
      if (item.scannedQuantity >= item.plannedQuantity) {
        setScanResult({
          success: false,
          message: `Cota completa! ${item.scannedQuantity}/${item.plannedQuantity} peças já escaneadas.`
        });
        setTimeout(() => setScanResult(null), 5000);
        return;
      }

      // Registrar escaneamento (incrementar contador)
      const response = await fetch(`http://localhost:3001/api/autoclave-slots/${selectedSlot.id}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: item.id,
          quantity: 1
        })
      });

      if (!response.ok) throw new Error('Erro ao registrar scan');

      const updatedItem = await response.json();

      // Atualizar estado local
      setSelectedSlot(prev => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map(i => 
            i.id === item.id 
              ? { ...i, scannedQuantity: updatedItem.scannedQuantity }
              : i
          )
        };
      });

      setActiveSlots(prev => prev.map(slot =>
        slot.id === selectedSlot.id
          ? {
              ...slot,
              items: slot.items.map(i =>
                i.id === item.id
                  ? { ...i, scannedQuantity: updatedItem.scannedQuantity }
                  : i
              )
            }
          : slot
      ));

      setScanResult({
        success: true,
        message: `✅ Peça registrada! ${updatedItem.scannedQuantity}/${item.plannedQuantity} (${item.order?.orderNumber})`
      });

      setScanInput('');
      setTimeout(() => setScanResult(null), 3000);

    } catch (error) {
      console.error('Erro ao processar scan:', error);
      setScanResult({
        success: false,
        message: 'Erro ao processar escaneamento. Tente novamente.'
      });
      setTimeout(() => setScanResult(null), 5000);
    }
  };

  const visualizeRails = (slot: AutoclaveSlot): RailVisualization[] => {
    if (!selectedMachine?.configuration?.railPositions) return [];

    const railPositions = selectedMachine.configuration.railPositions;
    const visualization: RailVisualization[] = [];

    // Criar visualização para cada trilho
    railPositions.forEach((position: number, index: number) => {
      visualization.push({
        railIndex: index,
        position,
        occupied: false
      });
    });

    // Marcar trilhos ocupados baseado em rail_allocation dos items
    slot.items.forEach(item => {
      if (item.railAllocation && item.railAllocation.railIndex !== undefined) {
        const railIdx = item.railAllocation.railIndex;
        if (visualization[railIdx]) {
          visualization[railIdx].occupied = true;
          visualization[railIdx].itemId = item.id;
          visualization[railIdx].orderNumber = item.order?.orderNumber;
        }
      }
    });

    return visualization;
  };

  const calculateSpaceHeight = (index: number): number => {
    if (!selectedMachine?.configuration?.railPositions) return 0;
    const rails = selectedMachine.configuration.railPositions;
    if (index >= rails.length - 1) return 0;
    return (rails[index + 1] || 0) - (rails[index] || 0);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'planned': return 'bg-blue-500';
      case 'completed': return 'bg-gray-500';
      default: return 'bg-gray-400';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return 'Ativo';
      case 'planned': return 'Planejado';
      case 'completed': return 'Completo';
      default: return status;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center text-white">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#00ff88] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p>Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121212] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-6 transition-colors group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>

          <div className="flex items-center gap-6">
            <div className="bg-[#2a2a2a] p-3 rounded-xl border border-[#333] shadow-lg">
              <Layers className="w-8 h-8 text-[#00ff88]" />
            </div>
            <div>
              <h1 className="text-3xl font-bold mb-1 text-white">Posto: Autoclave</h1>
              <div className="text-[#a0a0a0] text-sm flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#00ff88]"></span>
                Scanner Inteligente com Validação de Cotas
              </div>
            </div>
          </div>
        </div>

        {/* Seleção de Máquina */}
        <div className="mb-6">
          <label className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2 block">
            Selecionar Autoclave
          </label>
          <div className="flex gap-3">
            {machines.map(machine => (
              <button
                key={machine.id}
                onClick={() => handleMachineChange(machine)}
                className={`px-6 py-3 rounded-lg font-bold transition-all ${
                  selectedMachine?.id === machine.id
                    ? 'bg-[#00ff88] text-[#1a1a1a] shadow-lg'
                    : 'bg-[#2a2a2a] text-white hover:bg-[#333] border border-[#444]'
                }`}
              >
                {machine.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Coluna Esquerda: Scanner e Slots */}
          <div className="space-y-6">
            {/* Scanner */}
            <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-6">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Scan className="w-6 h-6 text-[#00ff88]" />
                Scanner de Peças
              </h2>

              <form onSubmit={handleScan} className="space-y-4">
                <div>
                  <label className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2 block">
                    Escanear Código da OP
                  </label>
                  <input
                    type="text"
                    value={scanInput}
                    onChange={e => setScanInput(e.target.value)}
                    placeholder="Ex: OP-12345-001-01"
                    className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none font-mono text-lg"
                    autoFocus
                    disabled={!selectedSlot}
                  />
                </div>

                <button
                  type="submit"
                  disabled={!scanInput || !selectedSlot}
                  className="w-full bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] font-bold py-3 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Scan className="w-5 h-5" />
                  Registrar Peça
                </button>
              </form>

              {/* Resultado do Scan */}
              {scanResult && (
                <div className={`mt-4 p-4 rounded-lg border ${
                  scanResult.success
                    ? 'bg-green-500/10 border-green-500/30 text-green-400'
                    : 'bg-red-500/10 border-red-500/30 text-red-400'
                }`}>
                  <div className="flex items-center gap-2">
                    {scanResult.success ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <AlertCircle className="w-5 h-5" />
                    )}
                    <span className="font-medium">{scanResult.message}</span>
                  </div>
                </div>
              )}

              {/* Info */}
              <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <div className="flex gap-2">
                  <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-blue-300">
                    Escaneie o código da OP. O sistema validará automaticamente se a peça pertence ao slot selecionado e se ainda há cota disponível.
                  </p>
                </div>
              </div>
            </div>

            {/* Lista de Slots */}
            <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-6">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Clock className="w-6 h-6 text-[#00ff88]" />
                Slots Agendados
              </h2>

              {activeSlots.length === 0 ? (
                <div className="text-center text-[#666] py-8">
                  <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>Nenhum slot agendado para esta autoclave</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeSlots.map(slot => (
                    <button
                      key={slot.id}
                      onClick={() => setSelectedSlot(slot)}
                      className={`w-full text-left p-4 rounded-lg border transition-all ${
                        selectedSlot?.id === slot.id
                          ? 'bg-[#00ff88]/10 border-[#00ff88] shadow-lg'
                          : 'bg-[#121212] border-[#333] hover:border-[#555]'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${getStatusColor(slot.status)}`}></div>
                          <span className="font-bold text-white text-sm uppercase">{slot.cycleType}</span>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded ${getStatusColor(slot.status)} text-white`}>
                          {getStatusLabel(slot.status)}
                        </span>
                      </div>

                      <div className="text-xs text-[#888] mb-3">
                        <div>Início: {new Date(slot.startTime).toLocaleString('pt-BR')}</div>
                        <div>Fim: {new Date(slot.endTime).toLocaleString('pt-BR')}</div>
                      </div>

                      <div className="text-xs font-bold text-[#a0a0a0]">
                        {slot.items.length} OP(s) alocada(s)
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Coluna Direita: Visualização e Detalhes */}
          <div className="space-y-6">
            {/* Detalhes do Slot Selecionado */}
            {selectedSlot && (
              <>
                <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-6">
                  <h2 className="text-xl font-bold text-white mb-4">Ordens no Slot</h2>
                  
                  <div className="space-y-3">
                    {selectedSlot.items.map(item => {
                      const progress = item.plannedQuantity > 0 
                        ? (item.scannedQuantity / item.plannedQuantity) * 100 
                        : 0;
                      const isComplete = item.scannedQuantity >= item.plannedQuantity;

                      return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-lg border ${
                            isComplete
                              ? 'bg-green-500/10 border-green-500/30'
                              : 'bg-[#121212] border-[#333]'
                          }`}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <div className="font-mono text-[#00ff88] font-bold text-sm">
                                {item.order?.orderNumber || 'OP Desconhecida'}
                              </div>
                              {item.order?.project && (
                                <div className="text-xs text-[#888] mt-1">
                                  {item.order.project.piNumber}-{item.order.project.item} • {item.order.project.model}
                                </div>
                              )}
                            </div>
                            {isComplete && (
                              <CheckCircle2 className="w-5 h-5 text-green-500" />
                            )}
                          </div>

                          <div className="mt-3">
                            <div className="flex justify-between text-xs text-[#888] mb-1">
                              <span>Progresso</span>
                              <span className="font-bold">
                                {item.scannedQuantity}/{item.plannedQuantity} peças
                              </span>
                            </div>
                            <div className="h-2 bg-[#222] rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-500 ${
                                  isComplete ? 'bg-green-500' : 'bg-[#00ff88]'
                                }`}
                                style={{ width: `${Math.min(progress, 100)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Visualização de Trilhos */}
                {selectedMachine?.configuration?.railPositions && (
                  <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-6">
                    <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                      <Layers className="w-6 h-6 text-[#00ff88]" />
                      Visualização de Trilhos
                    </h2>

                    <div className="space-y-2">
                      {visualizeRails(selectedSlot).map((rail, idx) => {
                        const spaceHeight = calculateSpaceHeight(idx);
                        
                        return (
                          <div key={idx} className="flex items-center gap-3">
                            <div className="w-16 text-xs text-[#666] font-mono">
                              Trilho {idx}
                            </div>
                            
                            <div className={`flex-1 p-3 rounded-lg border ${
                              rail.occupied
                                ? 'bg-[#00ff88]/10 border-[#00ff88]'
                                : 'bg-[#121212] border-[#333]'
                            }`}>
                              <div className="flex justify-between items-center">
                                <div>
                                  <div className="text-xs text-[#00ff88] font-mono">
                                    Posição: {rail.position}mm
                                  </div>
                                  {spaceHeight > 0 && (
                                    <div className="text-xs text-[#666]">
                                      Espaço: {spaceHeight}mm
                                    </div>
                                  )}
                                </div>
                                
                                {rail.occupied && (
                                  <div className="text-xs text-white font-bold">
                                    {rail.orderNumber || 'Ocupado'}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 p-3 bg-[#121212] rounded-lg border border-[#333]">
                      <div className="text-xs text-[#666]">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="w-3 h-3 rounded bg-[#00ff88]"></div>
                          <span>Trilho ocupado</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded bg-[#333] border border-[#555]"></div>
                          <span>Trilho disponível</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {!selectedSlot && (
              <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-12 text-center">
                <Package className="w-16 h-16 text-[#333] mx-auto mb-4" />
                <p className="text-[#666]">Selecione um slot para ver os detalhes</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
