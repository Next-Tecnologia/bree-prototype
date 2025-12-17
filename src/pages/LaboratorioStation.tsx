import React, { useState } from 'react';
import { Play, Square, AlertTriangle, X, CheckCircle, Trash2, Microscope, Plus, Package } from 'lucide-react';
import { StationLayout } from '../components/Layout/StationLayout';
import { useStationLogic } from '../hooks/useStationLogic';
import { TimerDisplay } from '../components/TimerDisplay';
import { FAILURE_TYPES } from '../types';
import { api } from '../services/api';

interface BurnRecord {
  itemId: string;
  failureType: string;
}

export function LaboratorioStationV2() {
  const logic = useStationLogic();
  
  // Local state for Lab logic
  const [batchItems, setBatchItems] = useState<string[]>([]);
  const [isOperating, setIsOperating] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [burnedItems, setBurnedItems] = useState<BurnRecord[]>([]);
  const [selectedItem, setSelectedItem] = useState<string>('');
  const [selectedFailure, setSelectedFailure] = useState<string>('');
  
  // Input state
  const [inputCode, setInputCode] = useState('');
  const [isValidating, setIsValidating] = useState(false);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inputCode.trim();
    if (!code) return;
    
    if (batchItems.includes(code)) {
      alert('Item já adicionado ao lote.');
      setInputCode('');
      return;
    }

    setIsValidating(true);
    try {
      // 1. Extract Project ID
      const match = code.match(/^(\d+-\d+)\//);
      const projectId = match ? match[1] : null;

      if (!projectId) {
        throw new Error('Formato inválido. Use PI-ITEM/SEQ (ex: 55123-01/001)');
      }

      // 2. Validate Item in Backend
      const validation = await api.production.validateItem(code, projectId, 'laboratorio');
      
      if (!validation.isValid) {
        throw new Error(validation.message);
      }

      // 3. Add to batch
      setBatchItems([...batchItems, code]);
      setInputCode('');
    } catch (error: any) {
      alert(`Erro: ${error.message}`);
    } finally {
      setIsValidating(false);
    }
  };

  const handleRemoveItem = (item: string) => {
    setBatchItems(batchItems.filter(i => i !== item));
  };

  const handleStart = () => {
    if (batchItems.length > 0) {
      setIsOperating(true);
      setStartTime(new Date());
    }
  };

  const handleMarkBurned = () => {
    if (selectedItem && selectedFailure) {
      setBurnedItems([...burnedItems, {
        itemId: selectedItem,
        failureType: selectedFailure
      }]);
      setSelectedItem('');
      setSelectedFailure('');
    }
  };

  const handleRemoveBurned = (itemId: string) => {
    setBurnedItems(burnedItems.filter(b => b.itemId !== itemId));
  };

  const handleFinish = async () => {
    if (batchItems.length === 0) return;

    try {
      // Registrar resultados para cada item
      for (const itemCode of batchItems) {
        const failure = burnedItems.find(b => b.itemId === itemCode);
        const match = itemCode.match(/^(\d+-\d+)\//);
        const projectId = match ? match[1] : '';

        // Buscar operador da sessão (se houver) ou null
        const operatorId = logic.selectedOperator?.id;

        if (failure) {
          // REPROVADO (NOK)
          // 1. Log de Produção NOK
          await api.production.logProduction({
            sessionId: logic.sessionId || undefined, // Opcional no backend
            stationId: 'laboratorio',
            operatorId: operatorId,
            projectId: projectId,
            action: 'FINISH',
            status: 'NOK',
            itemCode: itemCode,
            notes: failure.failureType
          });

          // 2. Registro de Qualidade
          // Precisamos buscar o ID do work_item primeiro? 
          // O registerTest pede workItemId (UUID).
          // Vou assumir que validateItem já garantiu que existe.
          // Vou buscar workItem pelo code para pegar o ID.
          // Na verdade, logProduction já deve ter lidado com isso, mas qualityService pede ID.
          // Vou fazer um fetch rápido ou alterar registerTest para aceitar itemCode?
          // registerTest pede workItemId.
          // Vou buscar o ID.
          const validation = await api.production.validateItem(itemCode, projectId);
          if (validation.item?.id) {
             await api.quality.registerTest({
               workItemId: validation.item.id,
               stationId: 'laboratorio',
               operatorId: operatorId,
               result: 'rejected',
               failureType: failure.failureType,
               actionTaken: 'rework', // Assumindo rework por padrão conforme requisito "reparadas"
               canRecover: true
             });
          }

        } else {
          // APROVADO (OK)
          await api.production.logProduction({
            sessionId: logic.sessionId || undefined,
            stationId: 'laboratorio',
            operatorId: operatorId,
            projectId: projectId,
            action: 'FINISH',
            status: 'OK',
            itemCode: itemCode
          });
        }
      }

      alert('Testes finalizados com sucesso!');
      
      // Reset
      setIsOperating(false);
      setStartTime(null);
      setBatchItems([]);
      setBurnedItems([]);
      
    } catch (error: any) {
      console.error('Erro ao finalizar testes:', error);
      alert(`Erro ao finalizar: ${error.message}`);
    }
  };

  return (
    <StationLayout
      title="Laboratório"
      stationId="laboratorio"
      logic={logic}
      hideMachineSelection={true}
      hideOperatorSelection={true} // Sem seleção de operador
      skipProjectSelection={true}
      hideFooterActions={true}
      alwaysShowBackButton={true}
    >
      <div className="h-full flex flex-col">
        {!isOperating ? (
          /* SETUP MODE */
          <div className="max-w-4xl mx-auto w-full space-y-6 animate-fade-in">
            <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a]">
              
              <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-3">
                <Microscope className="w-8 h-8 text-[#00ff88]" />
                Montar Lote de Teste
              </h2>

              {/* Input Manual com Validação */}
              <div className="mb-4">
                <form onSubmit={handleAddItem} className="flex gap-2">
                  <input 
                    type="text" 
                    value={inputCode} 
                    onChange={e => setInputCode(e.target.value)} 
                    placeholder="Escaneie o código (ex: 55123-01/001)" 
                    className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-sm"
                    disabled={isValidating}
                    autoFocus
                  />
                  <button 
                    type="submit" 
                    disabled={isValidating || !inputCode.trim()}
                    className={`px-6 py-3 rounded-lg font-bold flex items-center gap-2 transition-colors ${
                      isValidating || !inputCode.trim() 
                        ? 'bg-[#3a3a3a] text-[#555] cursor-not-allowed'
                        : 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'
                    }`}
                  >
                    {isValidating ? 'Validando...' : <><Plus className="w-5 h-5" /> ADICIONAR</>}
                  </button>
                </form>
              </div>

              {/* Lista de Itens */}
              {batchItems.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[#a0a0a0] text-sm mb-2">
                    {batchItems.length} capacitor(es) adicionado(s):
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {batchItems.map(item => (
                      <div key={item} className="flex items-center justify-between bg-[#1a1a1a] px-4 py-3 rounded-lg border border-[#3a3a3a]">
                        <div className="flex items-center gap-3">
                          <Package className="w-4 h-4 text-[#00ff88]" />
                          <span className="text-white font-mono text-sm">{item}</span>
                        </div>
                        <button onClick={() => handleRemoveItem(item)} className="text-[#ff4444] hover:text-[#ff6666] transition-colors">
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-8">
                <button 
                  onClick={handleStart} 
                  disabled={batchItems.length === 0}
                  className={`w-full py-6 rounded-xl font-bold text-xl transition-all flex items-center justify-center gap-3 ${
                    batchItems.length > 0
                      ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77] shadow-lg shadow-[#00ff88]/20' 
                      : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed opacity-50'
                  }`}
                >
                  <Play className="w-6 h-6" />
                  INICIAR TESTES
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* RUNNING MODE */
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">
            
            {/* Left Column: Controls */}
            <div className="flex flex-col gap-6">
              {/* Timer Card */}
              <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a] text-center">
                <h3 className="text-[#a0a0a0] text-sm uppercase tracking-wider mb-2">Tempo Decorrido</h3>
                <div className="flex justify-center">
                   <TimerDisplay startTime={startTime} />
                </div>
              </div>

              {/* Failure Registration */}
              <div className="bg-[#2a2a2a] p-6 rounded-xl border border-[#3a3a3a] flex-1 flex flex-col">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-white">
                  <AlertTriangle className="w-6 h-6 text-[#ff4444]" />
                  Registrar Falha
                </h3>

                <div className="space-y-6 flex-1">
                  <div>
                    <label className="text-[#a0a0a0] text-sm mb-2 block font-bold">
                      Selecionar Capacitor
                    </label>
                    <select 
                      value={selectedItem} 
                      onChange={e => setSelectedItem(e.target.value)} 
                      className="w-full bg-[#1a1a1a] text-white px-4 py-4 rounded-xl border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none text-lg"
                    >
                      <option value="">Toque para selecionar...</option>
                      {batchItems.filter(item => !burnedItems.find(b => b.itemId === item)).map(item => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[#a0a0a0] text-sm mb-2 block font-bold">
                      Tipo de Falha
                    </label>
                    <select 
                      value={selectedFailure} 
                      onChange={e => setSelectedFailure(e.target.value)} 
                      className="w-full bg-[#1a1a1a] text-white px-4 py-4 rounded-xl border-2 border-[#3a3a3a] focus:border-[#ff4444] focus:outline-none text-lg"
                      disabled={!selectedItem}
                    >
                      <option value="">Toque para selecionar...</option>
                      {FAILURE_TYPES.map(type => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button 
                    onClick={handleMarkBurned} 
                    disabled={!selectedItem || !selectedFailure} 
                    className={`w-full py-6 rounded-xl font-bold text-lg transition-all mt-auto ${
                      selectedItem && selectedFailure 
                        ? 'bg-[#ff4444] text-white hover:bg-[#dd3333] shadow-lg shadow-[#ff4444]/20' 
                        : 'bg-[#4a4a4a] text-[#a0a0a0] cursor-not-allowed opacity-50'
                    }`}
                  >
                    REGISTRAR FALHA
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Status & List */}
            <div className="flex flex-col gap-6 min-h-0">
              
              {/* Metrics */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-[#1a1a1a] p-4 rounded-xl border border-[#3a3a3a] text-center">
                  <div className="text-[#a0a0a0] text-xs mb-1 uppercase">Total</div>
                  <div className="text-white font-bold text-3xl">{batchItems.length}</div>
                </div>
                <div className="bg-[#1a1a1a] p-4 rounded-xl border border-[#3a3a3a] text-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-[#00ff88]/5"></div>
                  <div className="text-[#a0a0a0] text-xs mb-1 uppercase relative z-10">Aprovados</div>
                  <div className="text-[#00ff88] font-bold text-3xl relative z-10">{batchItems.length - burnedItems.length}</div>
                </div>
                <div className="bg-[#1a1a1a] p-4 rounded-xl border border-[#3a3a3a] text-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-[#ff4444]/5"></div>
                  <div className="text-[#a0a0a0] text-xs mb-1 uppercase relative z-10">Falhas</div>
                  <div className="text-[#ff4444] font-bold text-3xl relative z-10">{burnedItems.length}</div>
                </div>
              </div>

              {/* List */}
              <div className="bg-[#2a2a2a] rounded-xl border border-[#3a3a3a] flex-1 flex flex-col min-h-0 overflow-hidden">
                <div className="p-4 border-b border-[#3a3a3a] bg-[#222]">
                  <h3 className="font-bold text-white">Status do Lote</h3>
                </div>
                <div className="overflow-y-auto flex-1 p-4 space-y-3">
                  {batchItems.map(item => {
                    const burned = burnedItems.find(b => b.itemId === item);
                    return (
                      <div key={item} className={`p-4 rounded-lg border flex justify-between items-center ${
                        burned 
                          ? 'bg-[#ff4444]/10 border-[#ff4444]/30' 
                          : 'bg-[#1a1a1a] border-[#3a3a3a]'
                      }`}>
                        <div className="flex items-center gap-3">
                          {burned ? (
                            <AlertTriangle className="w-5 h-5 text-[#ff4444]" />
                          ) : (
                            <CheckCircle className="w-5 h-5 text-[#00ff88]" />
                          )}
                          <div>
                            <div className="text-white font-mono font-bold">{item}</div>
                            {burned && (
                              <div className="text-[#ff4444] text-xs mt-1 font-bold">
                                {burned.failureType}
                              </div>
                            )}
                          </div>
                        </div>
                        {burned && (
                          <button 
                            onClick={() => handleRemoveBurned(item)}
                            className="p-2 text-[#a0a0a0] hover:text-[#ff4444] transition-colors"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Finish Button */}
              <button 
                onClick={handleFinish} 
                className="w-full bg-[#0066ff] text-white py-6 rounded-xl font-bold text-xl hover:bg-[#0055dd] transition-colors flex items-center justify-center gap-3 shadow-lg shadow-[#0066ff]/20"
              >
                <Square className="w-6 h-6" />
                FINALIZAR TESTES
              </button>
            </div>
          </div>
        )}
      </div>
    </StationLayout>
  );
}
