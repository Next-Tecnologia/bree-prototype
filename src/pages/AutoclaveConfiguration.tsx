import React, { useState, useEffect } from 'react';
import { ArrowLeft, Settings, Plus, Trash2, Save, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

interface MachineConfiguration {
  railPositions?: number[];
  standardTimeDrying?: number;
  standardTimeImpregnation?: number;
  bufferDays?: number;
}

interface Autoclave {
  id: string;
  name: string;
  type: string;
  status: string;
  configuration?: MachineConfiguration;
}

export function AutoclaveConfiguration() {
  const navigate = useNavigate();
  const [autoclaves, setAutoclaves] = useState<Autoclave[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedAutoclave, setSelectedAutoclave] = useState<Autoclave | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  // Form state for selected autoclave
  const [railPositions, setRailPositions] = useState<string>('');
  const [standardTimeDrying, setStandardTimeDrying] = useState<string>('');
  const [standardTimeImpregnation, setStandardTimeImpregnation] = useState<string>('');
  const [bufferDays, setBufferDays] = useState<string>('');

  useEffect(() => {
    loadAutoclaves();
  }, []);

  const loadAutoclaves = async () => {
    setLoading(true);
    try {
      const response = await fetch('http://localhost:3001/api/machines');
      const result = await response.json();
      const autoclaveList = result.data.filter((m: Autoclave) => 
        m.type.toLowerCase().includes('autoclave')
      );
      setAutoclaves(autoclaveList);
      
      // Auto-select first autoclave
      if (autoclaveList.length > 0 && !selectedAutoclave) {
        selectAutoclave(autoclaveList[0]);
      }
    } catch (error) {
      console.error('Erro ao carregar autoclaves:', error);
      alert('Erro ao carregar autoclaves');
    } finally {
      setLoading(false);
    }
  };

  const selectAutoclave = (autoclave: Autoclave) => {
    setSelectedAutoclave(autoclave);
    const config = autoclave.configuration || {};
    
    setRailPositions((config.railPositions || []).join(', '));
    setStandardTimeDrying((config.standardTimeDrying || 240).toString());
    setStandardTimeImpregnation((config.standardTimeImpregnation || 360).toString());
    setBufferDays((config.bufferDays || 2).toString());
  };

  const handleSave = async () => {
    if (!selectedAutoclave) return;

    setSaving(true);
    try {
      // Parse rail positions from comma-separated string
      const railArray = railPositions
        .split(',')
        .map(s => parseFloat(s.trim()))
        .filter(n => !isNaN(n))
        .sort((a, b) => a - b); // Sort ascending

      const configuration: MachineConfiguration = {
        railPositions: railArray,
        standardTimeDrying: parseFloat(standardTimeDrying) || 240,
        standardTimeImpregnation: parseFloat(standardTimeImpregnation) || 360,
        bufferDays: parseInt(bufferDays) || 2
      };

      const response = await fetch(`http://localhost:3001/api/machines/${selectedAutoclave.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ configuration })
      });

      if (!response.ok) throw new Error('Erro ao salvar');

      // Update local state
      setAutoclaves(prev => prev.map(a => 
        a.id === selectedAutoclave.id 
          ? { ...a, configuration } 
          : a
      ));

      setSelectedAutoclave(prev => prev ? { ...prev, configuration } : null);

      // Show success message
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error('Erro ao salvar:', error);
      alert('Erro ao salvar configuração');
    } finally {
      setSaving(false);
    }
  };

  const calculateSpaces = () => {
    if (!railPositions) return [];
    
    const rails = railPositions
      .split(',')
      .map(s => parseFloat(s.trim()))
      .filter(n => !isNaN(n))
      .sort((a, b) => a - b);

    const spaces: { from: number; to: number; height: number }[] = [];
    
    for (let i = 0; i < rails.length - 1; i++) {
      spaces.push({
        from: rails[i] || 0,
        to: rails[i + 1] || 0,
        height: (rails[i + 1] || 0) - (rails[i] || 0)
      });
    }

    return spaces;
  };

  const spaces = calculateSpaces();

  return (
    <div className="min-h-screen bg-[#121212] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/production-planning')}
            className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-6 transition-colors group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="font-medium">Voltar</span>
          </button>

          <div className="flex items-center gap-6">
            <div className="bg-[#2a2a2a] p-3 rounded-xl border border-[#333] shadow-lg">
              <Settings className="w-8 h-8 text-[#00ff88]" />
            </div>
            <div>
              <h1 className="text-3xl font-bold mb-1 text-white">Configuração de Autoclaves</h1>
              <div className="text-[#a0a0a0] text-sm flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#00ff88]"></span>
                Gestão de Trilhos, Tempos e Buffer
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center text-[#666] py-12">Carregando autoclaves...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Autoclave List */}
            <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-6">
              <h2 className="text-xl font-bold text-white mb-4">Autoclaves</h2>
              <div className="space-y-3">
                {autoclaves.map((autoclave) => (
                  <button
                    key={autoclave.id}
                    onClick={() => selectAutoclave(autoclave)}
                    className={`w-full text-left p-4 rounded-lg border transition-all ${
                      selectedAutoclave?.id === autoclave.id
                        ? 'bg-[#00ff88]/10 border-[#00ff88] text-white'
                        : 'bg-[#121212] border-[#333] text-[#a0a0a0] hover:border-[#555]'
                    }`}
                  >
                    <div className="font-bold">{autoclave.name}</div>
                    <div className="text-xs mt-1">
                      {autoclave.configuration?.railPositions?.length || 0} trilhos configurados
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Configuration Form */}
            {selectedAutoclave ? (
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-[#1e1e1e] rounded-xl border border-[#333] p-6">
                  <h2 className="text-xl font-bold text-white mb-6">{selectedAutoclave.name}</h2>

                  {/* Rail Positions */}
                  <div className="space-y-4 mb-6">
                    <div>
                      <label className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2 block">
                        Posições dos Trilhos (mm)
                      </label>
                      <input
                        type="text"
                        value={railPositions}
                        onChange={(e) => setRailPositions(e.target.value)}
                        placeholder="Ex: 0, 685, 895, 1370, 1580, 1790, 2050, 2750"
                        className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none"
                      />
                      <p className="text-xs text-[#666] mt-2">
                        * Separar valores por vírgula. Os trilhos serão ordenados automaticamente.
                      </p>
                    </div>

                    {/* Visual Preview */}
                    {spaces.length > 0 && (
                      <div className="bg-[#121212] p-4 rounded-lg border border-[#333]">
                        <h3 className="text-sm font-bold text-white mb-3">Espaços Disponíveis (Preview)</h3>
                        <div className="space-y-2">
                          {spaces.map((space, idx) => (
                            <div key={idx} className="flex items-center gap-3 text-sm">
                              <div className="w-8 text-[#666]">#{idx + 1}</div>
                              <div className="flex-1 bg-[#1a1a1a] px-3 py-2 rounded border border-[#333]">
                                <span className="text-[#00ff88] font-mono">{space.from}mm</span>
                                <span className="text-[#666] mx-2">→</span>
                                <span className="text-[#00ff88] font-mono">{space.to}mm</span>
                              </div>
                              <div className="text-white font-bold">{space.height}mm</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Standard Times */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    <div>
                      <label className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2 block">
                        Tempo Padrão Secagem (min)
                      </label>
                      <input
                        type="number"
                        value={standardTimeDrying}
                        onChange={(e) => setStandardTimeDrying(e.target.value)}
                        className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2 block">
                        Tempo Padrão Impregnação (min)
                      </label>
                      <input
                        type="number"
                        value={standardTimeImpregnation}
                        onChange={(e) => setStandardTimeImpregnation(e.target.value)}
                        className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Buffer Days */}
                  <div className="mb-6">
                    <label className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2 block">
                      Buffer de Segurança (dias)
                    </label>
                    <input
                      type="number"
                      value={bufferDays}
                      onChange={(e) => setBufferDays(e.target.value)}
                      className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg border border-[#333] focus:border-[#00ff88] focus:ring-1 focus:ring-[#00ff88] focus:outline-none max-w-xs"
                    />
                    <p className="text-xs text-[#666] mt-2">
                      * Buffer adicionado ao agendamento JIT para garantir margem de segurança
                    </p>
                  </div>

                  {/* Save Button */}
                  <div className="flex items-center gap-4">
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="px-6 py-3 rounded-lg font-bold transition-all flex items-center gap-2 bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] shadow-lg disabled:opacity-50"
                    >
                      {saving ? (
                        <>
                          <div className="w-5 h-5 border-2 border-[#1a1a1a] border-t-transparent rounded-full animate-spin"></div>
                          Salvando...
                        </>
                      ) : (
                        <>
                          <Save className="w-5 h-5" />
                          Salvar Configuração
                        </>
                      )}
                    </button>

                    {showSuccess && (
                      <div className="flex items-center gap-2 text-[#00ff88] animate-fadeIn">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="font-medium">Salvo com sucesso!</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Info Card */}
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                  <div className="flex gap-3">
                    <AlertCircle className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-blue-200">
                      <div className="font-bold mb-1">Como funciona o algoritmo de alocação:</div>
                      <ul className="list-disc list-inside space-y-1 text-blue-300">
                        <li>Os trilhos definem os espaços verticais disponíveis na autoclave</li>
                        <li>O sistema calcula automaticamente os grupos de altura (G1-G8)</li>
                        <li>Algoritmo Tetris otimiza a ocupação minimizando desperdício</li>
                        <li>Best-fit escolhe a máquina com menor desperdício vertical</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="lg:col-span-2 bg-[#1e1e1e] rounded-xl border border-[#333] p-12 text-center">
                <Settings className="w-16 h-16 text-[#333] mx-auto mb-4" />
                <p className="text-[#666]">Selecione uma autoclave para configurar</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
