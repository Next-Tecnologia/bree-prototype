import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Settings, 
  Save, 
  Factory,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { StationCapacity, CapacityCalculation } from '../types';

// Ordem correta dos postos de trabalho
const STATION_ORDER = [
  'bobinagem', 
  'solda-elo', 
  'montagem-nucleo', 
  'solda-aluminio',
  'solda-componentes', 
  'montagem-caixa', 
  'teste-seco', 
  'solda-tampa',
  'autoclave', 
  'maquina-impregnacao', 
  'estufa', 
  'laboratorio', 
  'pintura', 
  'embalagem'
];

export function CapacityConfiguration() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [capacities, setCapacities] = useState<StationCapacity[]>([]);
  const [calculations, setCalculations] = useState<CapacityCalculation[]>([]);
  const [editedCapacities, setEditedCapacities] = useState<Map<string, Partial<StationCapacity>>>(new Map());
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [capacitiesData, calculationsData] = await Promise.all([
        api.capacity.getAll(),
        api.capacity.getCalculations()
      ]);
      
      const safeCalculations = Array.isArray(calculationsData) ? calculationsData : [];
      const safeCapacities = Array.isArray(capacitiesData) ? capacitiesData : [];

      // Ordenar cálculos pela ordem definida
      const sortedCalculations = (safeCalculations as CapacityCalculation[]).sort((a, b) => {
        if (!a || !b) return 0;
        const indexA = STATION_ORDER.indexOf(a.stationId);
        const indexB = STATION_ORDER.indexOf(b.stationId);
        
        // Se não estiver na lista, vai para o final
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        
        return indexA - indexB;
      });

      setCapacities(safeCapacities);
      setCalculations(sortedCalculations);
    } catch (error) {
      console.error('Erro ao carregar capacidades:', error);
      alert('Erro ao carregar configurações');
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (stationId: string, field: string, value: any) => {
    const current = editedCapacities.get(stationId) || {};
    const updated = { ...current, [field]: value, stationId };
    
    setEditedCapacities(new Map(editedCapacities.set(stationId, updated)));
    setHasChanges(true);
  };

  const getValue = (stationId: string, field: keyof StationCapacity): any => {
    const edited = editedCapacities.get(stationId);
    if (edited && edited[field] !== undefined) {
      return edited[field];
    }
    
    const capacity = capacities.find(c => c.stationId === stationId);
    return capacity?.[field];
  };

  const handleBatchToggle = (stationId: string, newValue: boolean) => {
    const current = editedCapacities.get(stationId) || {};
    const updated: Partial<StationCapacity> = { ...current, isBatchStation: newValue, stationId };
    
    if (newValue) {
       // Definir padrões se não existirem, para evitar erro de validação ao salvar
       if (updated.batchTimeMinutes === undefined && getValue(stationId, 'batchTimeMinutes') === undefined) updated.batchTimeMinutes = 60;
       if (updated.batchCapacityType === undefined && getValue(stationId, 'batchCapacityType') === undefined) updated.batchCapacityType = 'fixed';
       if (updated.batchDefaultCapacity === undefined && getValue(stationId, 'batchDefaultCapacity') === undefined) updated.batchDefaultCapacity = 50;
       if (updated.cyclesPerDay === undefined && getValue(stationId, 'cyclesPerDay') === undefined) updated.cyclesPerDay = 1;
    }
    
    setEditedCapacities(new Map(editedCapacities.set(stationId, updated)));
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (editedCapacities.size === 0) {
      alert('Nenhuma alteração para salvar');
      return;
    }

    setSaving(true);
    try {
      // Mesclar alterações com dados originais para garantir objeto completo
      const capacitiesToSave = Array.from(editedCapacities.entries()).map(([stationId, changes]) => {
        const original = capacities.find(c => c.stationId === stationId);
        // Se não existe original (novo), usa apenas as mudanças (assumindo que api criará defaults)
        // Se existe, espalha original e sobrescreve com mudanças
        if (!original) return changes;
        
        return {
          ...original,
          ...changes
        };
      });

      await api.capacity.bulkUpdate(capacitiesToSave);
      
      alert('Configurações salvas com sucesso!');
      setEditedCapacities(new Map());
      setHasChanges(false);
      await loadData();
    } catch (error) {
      console.error('Erro ao salvar:', error);
      alert('Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (hasChanges) {
      if (confirm('Descartar alterações?')) {
        setEditedCapacities(new Map());
        setHasChanges(false);
      }
    } else {
      navigate('/production-planning');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <div className="text-white text-xl">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121212] p-6 text-gray-100">
      <div className="max-w-[1600px] mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <button 
              onClick={handleCancel}
              className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="font-medium">Voltar</span>
            </button>
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[#2a2a2a] rounded-xl border border-[#333]">
                <Settings className="w-8 h-8 text-[#00ff88]" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">Configuração de Capacidade</h1>
                <p className="text-[#a0a0a0]">Defina a capacidade produtiva de cada posto de trabalho</p>
              </div>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition-colors ${
              hasChanges && !saving
                ? 'bg-[#00ff88] text-[#1a1a1a] hover:bg-[#00dd77]'
                : 'bg-[#333] text-[#666] cursor-not-allowed'
            }`}
          >
            <Save className="w-5 h-5" />
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </button>
        </div>

        {/* Aviso de alterações */}
        {hasChanges && (
          <div className="mb-6 bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-amber-500 font-medium">Você tem alterações não salvas</p>
              <p className="text-amber-400/80 text-sm">Clique em "Salvar Configurações" para aplicar as mudanças</p>
            </div>
          </div>
        )}

        {/* Tabela de Configuração */}
        <div className="bg-[#1e1e1e] rounded-xl border border-[#333] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#222] border-b border-[#333]">
                <tr>
                  <th className="text-left p-4 font-bold text-white">Posto de Trabalho</th>
                  <th className="text-center p-4 font-bold text-white w-24">Máquinas</th>
                  <th className="text-center p-4 font-bold text-white w-24">Op/Máq</th>
                  <th className="text-center p-4 font-bold text-white w-24">Turnos</th>
                  <th className="text-center p-4 font-bold text-white w-28">Horas/Turno</th>
                  <th className="text-center p-4 font-bold text-white w-24">Efic. (%)</th>
                  <th className="text-center p-4 font-bold text-white w-32">Tipo</th>
                  <th className="text-right p-4 font-bold text-white w-32">
                    <Factory className="w-5 h-5 inline mr-2" />
                    Capacidade/Dia
                  </th>
                </tr>
              </thead>
              <tbody>
                {calculations.map((calc) => {
                  const isEdited = editedCapacities.has(calc.stationId);
                  const isBatch = getValue(calc.stationId, 'isBatchStation') || false;
                  
                  return (
                    <React.Fragment key={calc.stationId}>
                      <tr className={`border-b border-[#333] hover:bg-[#252525] transition-colors ${isEdited ? 'bg-[#00ff88]/5' : ''}`}>
                        {/* Nome do Posto */}
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${isBatch ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                            <span className="font-medium text-white">{calc.stationName}</span>
                            {isBatch && (
                              <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-400">LOTE</span>
                            )}
                          </div>
                        </td>

                        {/* Máquinas */}
                        <td className="p-4 text-center">
                          <input
                            type="number"
                            min="1"
                            value={getValue(calc.stationId, 'machinesCount') || 1}
                            onChange={(e) => handleFieldChange(calc.stationId, 'machinesCount', parseInt(e.target.value))}
                            className="w-16 bg-[#111] text-white text-center px-2 py-1.5 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                            disabled={isBatch}
                          />
                        </td>

                        {/* Operadores por Máquina */}
                        <td className="p-4 text-center">
                          <input
                            type="number"
                            min="1"
                            value={getValue(calc.stationId, 'operatorsPerMachine') || 1}
                            onChange={(e) => handleFieldChange(calc.stationId, 'operatorsPerMachine', parseInt(e.target.value))}
                            className="w-16 bg-[#111] text-white text-center px-2 py-1.5 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                            disabled={isBatch}
                          />
                        </td>

                        {/* Turnos */}
                        <td className="p-4 text-center">
                          <input
                            type="number"
                            min="1"
                            max="3"
                            value={getValue(calc.stationId, 'shiftsPerDay') || 1}
                            onChange={(e) => handleFieldChange(calc.stationId, 'shiftsPerDay', parseInt(e.target.value))}
                            className="w-16 bg-[#111] text-white text-center px-2 py-1.5 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                          />
                        </td>

                        {/* Horas por Turno */}
                        <td className="p-4 text-center">
                          <input
                            type="number"
                            min="1"
                            max="12"
                            step="0.5"
                            value={getValue(calc.stationId, 'hoursPerShift') || 8}
                            onChange={(e) => handleFieldChange(calc.stationId, 'hoursPerShift', parseFloat(e.target.value))}
                            className="w-20 bg-[#111] text-white text-center px-2 py-1.5 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                          />
                        </td>

                        {/* Eficiência */}
                        <td className="p-4 text-center">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={Math.round((getValue(calc.stationId, 'efficiencyFactor') || 0.85) * 100)}
                            onChange={(e) => handleFieldChange(calc.stationId, 'efficiencyFactor', parseInt(e.target.value) / 100)}
                            className="w-16 bg-[#111] text-white text-center px-2 py-1.5 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                            disabled={isBatch}
                          />
                        </td>

                        {/* Tipo */}
                        <td className="p-4 text-center">
                          <button
                            onClick={() => handleBatchToggle(calc.stationId, !isBatch)}
                            className={`text-xs px-3 py-1 rounded font-medium transition-colors ${
                              isBatch 
                                ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30' 
                                : 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
                            }`}
                            title="Clique para alternar o tipo"
                          >
                            {isBatch ? 'Lote' : 'Unitário'}
                          </button>
                        </td>

                        {/* Capacidade Calculada */}
                        <td className="p-4 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <span className="font-mono font-bold text-[#00ff88]">
                              {(calc.dailyCapacityHours || 0).toFixed(1)}h
                            </span>
                            <span className="text-xs text-[#666]">
                              {calc.dailyCapacityMinutes || 0}min
                            </span>
                          </div>
                        </td>
                      </tr>

                      {/* Linha Extra para Postos em Lote */}
                      {isBatch && (
                        <tr className="border-b border-[#333] bg-[#1a1a1a]">
                          <td colSpan={8} className="p-4 pl-12">
                            <div className="flex items-center gap-6 text-sm">
                              <div className="flex items-center gap-2">
                                <span className="text-[#888]">Tempo por Ciclo:</span>
                                <input
                                  type="number"
                                  min="1"
                                  value={getValue(calc.stationId, 'batchTimeMinutes') || 60}
                                  onChange={(e) => handleFieldChange(calc.stationId, 'batchTimeMinutes', parseInt(e.target.value))}
                                  className="w-20 bg-[#111] text-white text-center px-2 py-1 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                                />
                                <span className="text-[#666]">minutos</span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[#888]">Ciclos/Dia:</span>
                                <input
                                  type="number"
                                  min="1"
                                  value={getValue(calc.stationId, 'cyclesPerDay') || 1}
                                  onChange={(e) => handleFieldChange(calc.stationId, 'cyclesPerDay', parseInt(e.target.value))}
                                  className="w-16 bg-[#111] text-white text-center px-2 py-1 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                                />
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[#888]">Tipo de Capacidade:</span>
                                <select
                                  value={getValue(calc.stationId, 'batchCapacityType') || 'fixed'}
                                  onChange={(e) => handleFieldChange(calc.stationId, 'batchCapacityType', e.target.value)}
                                  className="bg-[#111] text-white px-3 py-1 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                                >
                                  <option value="fixed">Fixa</option>
                                  <option value="variable">Variável (por modelo)</option>
                                </select>
                              </div>

                              {getValue(calc.stationId, 'batchCapacityType') === 'fixed' && (
                                <div className="flex items-center gap-2">
                                  <span className="text-[#888]">Capacidade:</span>
                                  <input
                                    type="number"
                                    min="1"
                                    value={getValue(calc.stationId, 'batchDefaultCapacity') || 50}
                                    onChange={(e) => handleFieldChange(calc.stationId, 'batchDefaultCapacity', parseInt(e.target.value))}
                                    className="w-20 bg-[#111] text-white text-center px-2 py-1 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                                  />
                                  <span className="text-[#666]">peças/ciclo</span>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Legenda */}
        <div className="mt-6 bg-[#1e1e1e] rounded-lg border border-[#333] p-4">
          <h3 className="font-bold text-white mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00ff88]" />
            Como funciona o cálculo de capacidade
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[#00ff88] font-medium mb-1">Postos Unitários (Bobinagem, Soldas, etc):</p>
              <p className="text-[#aaa]">
                <span className="font-mono text-white">Capacidade = Máquinas × Op/Máq × Turnos × Horas × Eficiência</span>
              </p>
              <p className="text-[#666] text-xs mt-1">
                Exemplo: 3 máquinas × 1 op × 2 turnos × 8.5h × 85% = <span className="text-[#00ff88]">43.35h/dia</span>
              </p>
            </div>
            <div>
              <p className="text-amber-400 font-medium mb-1">Postos em Lote (Autoclave, Estufa, etc):</p>
              <p className="text-[#aaa]">
                <span className="font-mono text-white">Capacidade = Turnos × Horas</span> (tempo disponível para ciclos)
              </p>
              <p className="text-[#666] text-xs mt-1">
                Exemplo: 2 turnos × 8.5h = <span className="text-amber-400">17h/dia</span> para rodar ciclos
              </p>
            </div>
          </div>
        </div>

        {/* Info Cards */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#1e1e1e] rounded-lg border border-[#333] p-4">
            <p className="text-[#888] text-sm mb-1">Total de Postos</p>
            <p className="text-2xl font-bold text-white">{calculations.length}</p>
          </div>
          <div className="bg-[#1e1e1e] rounded-lg border border-[#333] p-4">
            <p className="text-[#888] text-sm mb-1">Postos Unitários</p>
            <p className="text-2xl font-bold text-blue-400">
              {calculations.filter(c => !c.isBatchStation).length}
            </p>
          </div>
          <div className="bg-[#1e1e1e] rounded-lg border border-[#333] p-4">
            <p className="text-[#888] text-sm mb-1">Postos em Lote</p>
            <p className="text-2xl font-bold text-amber-400">
              {calculations.filter(c => c.isBatchStation).length}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
