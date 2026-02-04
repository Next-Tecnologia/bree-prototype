import { useState, useEffect } from 'react';
import { ArrowLeft, Scan, Package, AlertCircle, CheckCircle2, Clock, Layers, ChevronDown, ChevronUp, RefreshCw, Settings2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Machine } from '../types';
import { AutoclaveManualStation } from '../components/Station/AutoclaveManualStation';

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

interface CartData {
  id: string;
  slotId: string;
  heightGroup: string;
  railPosition: number;
  cartPosition: number;
  maxCapacity: number;
  currentOccupancy: number;
  items: {
    id: string;
    productionOrderId: string;
    quantity: number;
    orderNumber: string;
    piNumber: string;
    model: string;
    color: string;
  }[];
  totalQuantity: number;
  primaryColor: string;
  primaryOrderNumber: string | null;
}

interface CartsSummary {
  totalCarts: number;
  totalCapacitors: number;
  orders: {
    id: string;
    orderNumber: string;
    piNumber: string;
    model: string;
    color: string;
    totalInSlot: number;
  }[];
}

export function AutoclaveStationV2() {
  const navigate = useNavigate();
  const [isManualMode, setIsManualMode] = useState(false);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [activeSlots, setActiveSlots] = useState<AutoclaveSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AutoclaveSlot | null>(null);
  const [scanInput, setScanInput] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);
  
  // Estado para carrinhos
  const [slotCarts, setSlotCarts] = useState<CartData[]>([]);
  const [cartsSummary, setCartsSummary] = useState<CartsSummary | null>(null);
  const [loadingCarts, setLoadingCarts] = useState(false);
  
  // Estado para expandir/colapsar seções
  const [showOrders, setShowOrders] = useState(false);

  useEffect(() => {
    loadData();
  }, []);
  
  useEffect(() => {
    if (selectedSlot) {
      loadCarts(selectedSlot.id);
    } else {
      setSlotCarts([]);
      setCartsSummary(null);
    }
  }, [selectedSlot?.id]);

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

  const loadCarts = async (slotId: string) => {
    setLoadingCarts(true);
    try {
      const response = await fetch(`http://localhost:3001/api/autoclave-slots/${slotId}/carts`);
      if (!response.ok) throw new Error('Erro ao buscar carrinhos');
      
      const data = await response.json();
      setSlotCarts(data.carts || []);
      setCartsSummary(data.summary || null);
    } catch (error) {
      console.error('Erro ao carregar carrinhos:', error);
      setSlotCarts([]);
      setCartsSummary(null);
    } finally {
      setLoadingCarts(false);
    }
  };

  const loadSlots = async (machineId: string) => {
    try {
      const response = await fetch(`http://localhost:3001/api/machines/${machineId}/autoclave-slots`);
      if (!response.ok) throw new Error('Erro ao buscar slots');
      
      const data = await response.json();
      setActiveSlots(data.filter((s: AutoclaveSlot) => s.status === 'planned' || s.status === 'active'));
      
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
      const scannedOrderNumber = scanInput.trim();
      const item = selectedSlot.items.find(i => i.order?.orderNumber === scannedOrderNumber);

      if (!item) {
        setScanResult({ success: false, message: `OP "${scannedOrderNumber}" não está neste slot!` });
        setTimeout(() => setScanResult(null), 5000);
        return;
      }

      if (item.scannedQuantity >= item.plannedQuantity) {
        setScanResult({ success: false, message: `Cota completa! ${item.scannedQuantity}/${item.plannedQuantity}` });
        setTimeout(() => setScanResult(null), 5000);
        return;
      }

      const response = await fetch(`http://localhost:3001/api/autoclave-slots/${selectedSlot.id}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.id, quantity: 1 })
      });

      if (!response.ok) throw new Error('Erro ao registrar scan');

      const updatedItem = await response.json();

      setSelectedSlot(prev => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map(i => i.id === item.id ? { ...i, scannedQuantity: updatedItem.scannedQuantity } : i)
        };
      });

      setActiveSlots(prev => prev.map(slot =>
        slot.id === selectedSlot.id
          ? { ...slot, items: slot.items.map(i => i.id === item.id ? { ...i, scannedQuantity: updatedItem.scannedQuantity } : i) }
          : slot
      ));

      setScanResult({ success: true, message: `✅ ${updatedItem.scannedQuantity}/${item.plannedQuantity} (${item.order?.orderNumber})` });
      setScanInput('');
      setTimeout(() => setScanResult(null), 3000);

    } catch (error) {
      console.error('Erro ao processar scan:', error);
      setScanResult({ success: false, message: 'Erro ao processar. Tente novamente.' });
      setTimeout(() => setScanResult(null), 5000);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'planned': return 'bg-blue-500';
      case 'completed': return 'bg-gray-500';
      default: return 'bg-gray-400';
    }
  };

  // ✅ Modo Manual (Piloto)
  if (isManualMode) {
    return (
      <div className="min-h-screen bg-[#121212]">
        <div className="p-4 border-b border-[#333] flex justify-between items-center bg-[#1a1a1a]">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-[#888] hover:text-white p-2"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Voltar</span>
          </button>
          
          <div className="flex items-center gap-4">
            <span className="text-[#00ff88] font-bold bg-[#00ff88]/10 px-3 py-1 rounded-lg border border-[#00ff88]/30">
              MODO PILOTO (MANUAL)
            </span>
            <button
              onClick={() => setIsManualMode(false)}
              className="flex items-center gap-2 bg-[#333] hover:bg-[#444] text-white px-4 py-2 rounded-lg transition-colors border border-[#555]"
            >
              <RefreshCw className="w-4 h-4" />
              Alternar para Planejamento
            </button>
          </div>
        </div>
        <div className="p-4">
          <AutoclaveManualStation />
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center text-white">
        <div className="text-center">
          <div className="w-20 h-20 border-4 border-[#00ff88] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-xl">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121212] p-4">
      <div className="max-w-4xl mx-auto">
        
        {/* ========== HEADER COMPACTO ========== */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-[#888] hover:text-white p-2 -ml-2"
          >
            <ArrowLeft className="w-6 h-6" />
            <span className="text-lg font-medium">Voltar</span>
          </button>
          
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsManualMode(true)}
              className="flex items-center gap-2 bg-[#2a2a2a] hover:bg-[#333] text-[#a0a0a0] hover:text-white px-4 py-2 rounded-lg transition-colors border border-[#444]"
            >
              <Settings2 className="w-4 h-4" />
              Modo Manual
            </button>
            <div className="text-right">
              <h1 className="text-2xl font-bold text-white">AUTOCLAVE</h1>
              <div className="text-[#00ff88] text-sm font-mono">
                {selectedMachine?.name || 'Selecione'}
              </div>
            </div>
          </div>
        </div>

        {/* ========== SELEÇÃO DE MÁQUINA ========== */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {machines.map(machine => (
            <button
              key={machine.id}
              onClick={() => handleMachineChange(machine)}
              className={`py-4 rounded-xl font-bold text-lg transition-all ${
                selectedMachine?.id === machine.id
                  ? 'bg-[#00ff88] text-[#1a1a1a] shadow-lg shadow-[#00ff88]/30'
                  : 'bg-[#2a2a2a] text-white border-2 border-[#444]'
              }`}
            >
              {machine.name}
            </button>
          ))}
        </div>

        {/* ========== CICLOS AGENDADOS (SCROLL HORIZONTAL) ========== */}
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-5 h-5 text-[#00ff88]" />
            <span className="text-base font-bold text-[#888]">Ciclos Agendados</span>
            <span className="text-sm text-[#666]">({activeSlots.length})</span>
          </div>
          
          {activeSlots.length === 0 ? (
            <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-4 text-center text-[#666]">
              Nenhum ciclo agendado
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-[#444] scrollbar-track-transparent">
              {activeSlots.map(slot => (
                <button
                  key={slot.id}
                  onClick={() => setSelectedSlot(slot)}
                  className={`flex-shrink-0 min-w-[200px] p-4 rounded-xl border-2 transition-all ${
                    selectedSlot?.id === slot.id
                      ? 'bg-[#00ff88]/10 border-[#00ff88]'
                      : 'bg-[#1e1e1e] border-[#333] hover:border-[#555]'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-3 h-3 rounded-full ${getStatusColor(slot.status)}`}></div>
                    <span className="font-bold text-white uppercase">{slot.cycleType}</span>
                    {slot.status === 'active' && (
                      <span className="text-xs bg-green-500 text-white px-2 py-0.5 rounded font-bold">ATIVO</span>
                    )}
                  </div>
                  <div className="text-sm text-[#888]">
                    <div>{new Date(slot.startTime).toLocaleDateString('pt-BR')}</div>
                    <div className="font-mono">{new Date(slot.startTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} - {new Date(slot.endTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ========== SCANNER (PRINCIPAL) ========== */}
        <div className="bg-[#1e1e1e] rounded-2xl border-2 border-[#333] p-5 mb-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-[#00ff88] p-2 rounded-lg">
              <Scan className="w-7 h-7 text-[#1a1a1a]" />
            </div>
            <h2 className="text-2xl font-bold text-white">Scanner</h2>
          </div>

          <form onSubmit={handleScan}>
            <input
              type="text"
              value={scanInput}
              onChange={e => setScanInput(e.target.value)}
              placeholder="Escanear código da OP..."
              className="w-full bg-[#121212] text-white px-5 py-5 rounded-xl border-2 border-[#444] focus:border-[#00ff88] focus:outline-none font-mono text-2xl mb-3 placeholder:text-[#555]"
              autoFocus
              disabled={!selectedSlot}
            />

            <button
              type="submit"
              disabled={!scanInput || !selectedSlot}
              className="w-full bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] font-bold py-5 rounded-xl text-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-3"
            >
              <Scan className="w-6 h-6" />
              REGISTRAR PEÇA
            </button>
          </form>

          {/* Resultado do Scan */}
          {scanResult && (
            <div className={`mt-4 p-5 rounded-xl border-2 text-lg font-bold ${
              scanResult.success
                ? 'bg-green-500/20 border-green-500 text-green-400'
                : 'bg-red-500/20 border-red-500 text-red-400'
            }`}>
              <div className="flex items-center gap-3">
                {scanResult.success ? <CheckCircle2 className="w-7 h-7" /> : <AlertCircle className="w-7 h-7" />}
                <span>{scanResult.message}</span>
              </div>
            </div>
          )}
        </div>

        {/* ========== MAPA DE CARRINHOS (GRANDE) ========== */}
        <div className="bg-[#1e1e1e] rounded-2xl border-2 border-[#333] p-5 mb-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-[#00ff88] p-2 rounded-lg">
              <Layers className="w-7 h-7 text-[#1a1a1a]" />
            </div>
            <h2 className="text-2xl font-bold text-white">Mapa de Carrinhos</h2>
            {cartsSummary && (
              <div className="ml-auto text-right">
                <div className="text-3xl font-bold text-[#00ff88]">{cartsSummary.totalCapacitors}</div>
                <div className="text-sm text-[#888]">peças total</div>
              </div>
            )}
          </div>

          {loadingCarts ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-12 h-12 border-4 border-[#00ff88] border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : slotCarts.length === 0 ? (
            <div className="text-center text-[#666] py-12">
              <Package className="w-16 h-16 mx-auto mb-3 opacity-50" />
              <p className="text-xl">Nenhum carrinho alocado</p>
            </div>
          ) : (
            <>
              {/* Grid de Carrinhos */}
              <div className="border-2 border-[#333] rounded-xl overflow-hidden">
                {/* Header */}
                <div className="bg-[#2a2a2a] p-3 flex">
                  <div className="w-20 text-base text-[#888] font-bold">Trilho</div>
                  <div className="flex-1 grid grid-cols-3 gap-3 text-center text-base text-[#888] font-bold">
                    <span>Fundo</span>
                    <span>Meio</span>
                    <span>Porta</span>
                  </div>
                </div>

                {/* Trilhos */}
                {(() => {
                  const railPositions = [...new Set(slotCarts.map(c => c.railPosition))].sort((a, b) => b - a);
                  
                  return railPositions.map(railPos => {
                    const cartsInRail = slotCarts.filter(c => c.railPosition === railPos);
                    const railHeight = selectedMachine?.configuration?.railPositions?.[railPos] || railPos;
                    
                    return (
                      <div key={railPos} className="flex border-t-2 border-[#333]">
                        {/* Indicador de trilho */}
                        <div className="w-20 bg-[#1a1a1a] p-3 flex flex-col justify-center items-center border-r-2 border-[#333]">
                          <div className="text-lg text-[#00ff88] font-mono font-bold">T{railPos}</div>
                          <div className="text-xs text-[#666]">{railHeight}mm</div>
                        </div>

                        {/* Grid 3 colunas */}
                        <div className="flex-1 grid grid-cols-3 gap-3 p-3">
                          {[0, 1, 2].map(colPos => {
                            const cart = cartsInRail.find(c => c.cartPosition === colPos);
                            
                            if (!cart) {
                              return (
                                <div
                                  key={colPos}
                                  className="min-h-[180px] bg-[#1a1a1a] rounded-xl border-2 border-dashed border-[#333] flex items-center justify-center"
                                >
                                  <span className="text-xl text-[#444]">Vazio</span>
                                </div>
                              );
                            }

                            const isMixed = cart.items && cart.items.length > 1;

                            return (
                              <div
                                key={colPos}
                                className="min-h-[180px] rounded-xl p-4 flex flex-col transition-all"
                                style={{ 
                                  borderColor: isMixed ? '#888' : cart.primaryColor,
                                  borderWidth: '4px',
                                  borderStyle: 'solid',
                                  backgroundColor: isMixed ? '#1a1a1a' : `${cart.primaryColor}15`
                                }}
                              >
                                {/* Header */}
                                <div className="flex justify-between items-start mb-3">
                                  <div 
                                    className="text-base font-bold px-3 py-1 rounded"
                                    style={{ 
                                      backgroundColor: isMixed ? '#666' : cart.primaryColor, 
                                      color: isMixed ? '#fff' : '#000' 
                                    }}
                                  >
                                    {cart.heightGroup}
                                  </div>
                                  {isMixed && (
                                    <div className="text-sm bg-yellow-500 text-black px-3 py-1 rounded font-bold">
                                      MISTO
                                    </div>
                                  )}
                                </div>

                                {isMixed ? (
                                  <>
                                    {/* Barra de proporções */}
                                    <div className="flex h-4 rounded-lg overflow-hidden mb-3">
                                      {cart.items.map((item, idx) => {
                                        const percentage = (item.quantity / cart.totalQuantity) * 100;
                                        return (
                                          <div
                                            key={idx}
                                            className="h-full"
                                            style={{ backgroundColor: item.color, width: `${percentage}%` }}
                                          />
                                        );
                                      })}
                                    </div>
                                    
                                    {/* Lista de TODAS as OPs */}
                                    <div className="flex-1 flex flex-col gap-2 overflow-auto">
                                      {cart.items.map((item, idx) => (
                                        <div key={idx} className="flex items-center gap-3">
                                          <div 
                                            className="w-4 h-4 rounded flex-shrink-0"
                                            style={{ backgroundColor: item.color }}
                                          />
                                          <span className="text-[#ccc] truncate font-mono text-sm flex-1">
                                            {item.orderNumber?.replace('OP-', '')}
                                          </span>
                                          <span className="font-bold text-xl" style={{ color: item.color }}>
                                            {item.quantity}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                    
                                    {/* Total */}
                                    <div className="text-center border-t-2 border-[#333] pt-2 mt-2">
                                      <span className="text-xl font-bold text-white">
                                        Total: {cart.totalQuantity}
                                      </span>
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    {/* Carrinho único */}
                                    <div className="flex-1 flex flex-col justify-center text-center">
                                      <div className="text-5xl font-bold" style={{ color: cart.primaryColor }}>
                                        {cart.totalQuantity}
                                      </div>
                                      <div className="text-lg text-[#888]">peças</div>
                                    </div>

                                    <div className="text-base text-[#aaa] truncate text-center font-mono">
                                      {cart.primaryOrderNumber?.replace('OP-', '') || '?'}
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>

              {/* Legenda */}
              {cartsSummary && cartsSummary.orders.length > 0 && (
                <div className="mt-4 p-4 bg-[#121212] rounded-xl border border-[#333]">
                  <div className="text-base text-[#888] mb-3 font-bold">Legenda por OP:</div>
                  <div className="flex flex-wrap gap-3">
                    {cartsSummary.orders.map(order => (
                      <div 
                        key={order.id}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-base"
                        style={{ backgroundColor: `${order.color}25`, borderLeft: `4px solid ${order.color}` }}
                      >
                        <span className="font-mono font-bold" style={{ color: order.color }}>
                          {order.orderNumber}
                        </span>
                        <span className="text-[#888] font-bold">
                          ({order.totalInSlot} pçs)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* ========== SEÇÕES COLAPSÁVEIS ========== */}
        
        {/* Ordens no Slot */}
        {selectedSlot && (
          <div className="bg-[#1e1e1e] rounded-2xl border-2 border-[#333] mb-4 overflow-hidden">
            <button 
              onClick={() => setShowOrders(!showOrders)}
              className="w-full p-4 flex items-center justify-between text-white hover:bg-[#252525] transition-colors"
            >
              <div className="flex items-center gap-3">
                <Package className="w-6 h-6 text-[#00ff88]" />
                <span className="text-xl font-bold">PI's do Ciclo</span>
                <span className="bg-[#333] text-[#888] px-3 py-1 rounded-full text-sm font-bold">
                  {selectedSlot.items.length}
                </span>
              </div>
              {showOrders ? <ChevronUp className="w-6 h-6" /> : <ChevronDown className="w-6 h-6" />}
            </button>
            
            {showOrders && (
              <div className="p-4 pt-0 space-y-3">
                {selectedSlot.items.map(item => {
                  const progress = item.plannedQuantity > 0 ? (item.scannedQuantity / item.plannedQuantity) * 100 : 0;
                  const isComplete = item.scannedQuantity >= item.plannedQuantity;

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border-2 ${
                        isComplete ? 'bg-green-500/10 border-green-500' : 'bg-[#121212] border-[#333]'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <div className="font-mono text-[#00ff88] font-bold text-lg">
                            {item.order?.orderNumber || 'OP Desconhecida'}
                          </div>
                          {item.order?.project && (
                            <div className="text-sm text-[#888] mt-1">
                              {item.order.project.piNumber} • {item.order.project.model}
                            </div>
                          )}
                        </div>
                        {isComplete && <CheckCircle2 className="w-8 h-8 text-green-500" />}
                      </div>

                      <div className="flex justify-between text-base text-[#888] mb-2">
                        <span>Progresso</span>
                        <span className="font-bold text-white text-lg">
                          {item.scannedQuantity}/{item.plannedQuantity}
                        </span>
                      </div>
                      <div className="h-4 bg-[#222] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${isComplete ? 'bg-green-500' : 'bg-[#00ff88]'}`}
                          style={{ width: `${Math.min(progress, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}


      </div>
    </div>
  );
}
