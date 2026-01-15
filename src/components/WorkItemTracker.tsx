/**
 * RASTREADOR DE WORK ITEMS
 * 
 * Exibe informações detalhadas de um capacitor/item rastreado
 * com destaque visual e histórico de postos completados
 */

import { X } from 'lucide-react';
import type { WorkItemLocation } from '../types';

interface WorkItemTrackerProps {
  itemCode: string;
  location: WorkItemLocation;
  onClose: () => void;
}

export function WorkItemTracker({ itemCode, location, onClose }: WorkItemTrackerProps) {
  // Mapa de nomes amigáveis para as estações
  const stationNames: Record<string, string> = {
    'bobinagem': 'Bobinagem',
    'solda-elo': 'Solda Elo',
    'montagem-nucleo': 'Montagem Núcleo',
    'solda-aluminio': 'Solda Alumínio',
    'solda-componentes': 'Solda Componentes',
    'montagem-caixa': 'Montagem Caixa',
    'teste-seco': 'Teste Seco',
    'solda-tampa': 'Solda Tampa',
    'autoclave': 'Autoclave',
    'maquina-impregnacao': 'Máq. Impregnação',
    'estufa': 'Estufa',
    'laboratorio': 'Laboratório',
    'pintura': 'Pintura',
    'embalagem': 'Embalagem'
  };

  // Determinar cor do status
  const statusColors: Record<string, { bg: string; text: string; label: string }> = {
    'in-progress': { bg: 'bg-[#0066ff]/20', text: 'text-[#0066ff]', label: 'Em Progresso' },
    'completed': { bg: 'bg-[#00ff88]/20', text: 'text-[#00ff88]', label: 'Concluído' },
    'failed': { bg: 'bg-[#ff4444]/20', text: 'text-[#ff4444]', label: 'Falhou' },
    'burned': { bg: 'bg-[#ff4444]/20', text: 'text-[#ff4444]', label: 'Queimado' }
  };

  const statusInfo = statusColors[location.status] || statusColors['in-progress'];

  return (
    <div className="bg-gradient-to-r from-[#0066ff]/10 to-[#0066ff]/5 border-2 border-[#0066ff] rounded-xl p-6 shadow-[0_0_30px_rgba(0,102,255,0.3)] animate-pulse-soft">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="text-4xl">🔍</span>
          <div>
            <h3 className="text-[#0066ff] font-bold text-lg flex items-center gap-2">
              Capacitor Encontrado
              <span className="inline-block w-2 h-2 bg-[#0066ff] rounded-full animate-ping"></span>
            </h3>
            <p className="text-white font-mono text-2xl font-bold mt-1">{itemCode}</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-[#666] hover:text-[#ff4444] transition-colors p-2 hover:bg-[#ff4444]/10 rounded-lg"
          title="Fechar rastreio"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {/* Localização Atual */}
        <div className="bg-[#1e1e1e] rounded-lg p-4 border border-[#0066ff]">
          <span className="text-[#666] text-xs uppercase tracking-wide block mb-2">Localização Atual</span>
          <p className="text-white font-bold text-lg">{location.currentStation.name}</p>
          <span className="text-[#0066ff] text-sm">📍 Posto Ativo</span>
        </div>

        {/* Projeto */}
        <div className="bg-[#1e1e1e] rounded-lg p-4 border border-[#3a3a3a]">
          <span className="text-[#666] text-xs uppercase tracking-wide block mb-2">Projeto</span>
          <p className="text-white font-bold font-mono">{location.project.piNumber}-{location.project.item}</p>
          <span className="text-[#888] text-sm">{location.project.customerName}</span>
        </div>

        {/* Status */}
        <div className="bg-[#1e1e1e] rounded-lg p-4 border border-[#3a3a3a]">
          <span className="text-[#666] text-xs uppercase tracking-wide block mb-2">Status</span>
          <div className={`${statusInfo.bg} ${statusInfo.text} px-3 py-1 rounded-full inline-flex items-center gap-2 font-bold`}>
            <span className="w-2 h-2 rounded-full bg-current"></span>
            {statusInfo.label}
          </div>
        </div>

        {/* Postos Completados */}
        <div className="bg-[#1e1e1e] rounded-lg p-4 border border-[#3a3a3a]">
          <span className="text-[#666] text-xs uppercase tracking-wide block mb-2">Progresso</span>
          <p className="text-white font-bold text-2xl">{location.completedStations.length}</p>
          <span className="text-[#888] text-sm">Postos Concluídos</span>
        </div>
      </div>

      {/* Histórico de Postos */}
      <div className="bg-[#1e1e1e] rounded-lg p-4 border border-[#3a3a3a]">
        <h4 className="text-[#888] text-xs uppercase tracking-wide mb-3 flex items-center gap-2">
          <span>✅</span> Postos Concluídos
        </h4>
        <div className="flex flex-wrap gap-2">
          {location.completedStations.length > 0 ? (
            location.completedStations.map((stationId, index) => (
              <span
                key={index}
                className="bg-[#00ff88]/20 text-[#00ff88] px-3 py-1 rounded-full text-sm font-medium border border-[#00ff88]/30 flex items-center gap-2"
              >
                <span className="text-xs">✓</span>
                {stationNames[stationId] || stationId}
              </span>
            ))
          ) : (
            <span className="text-[#666] text-sm italic">Nenhum posto concluído ainda</span>
          )}
        </div>
      </div>

      {/* Indicação Visual */}
      <div className="mt-4 flex items-center justify-center gap-2 text-[#0066ff] text-sm">
        <span className="animate-bounce">👇</span>
        <p className="font-medium">O posto do capacitor está destacado abaixo com borda azul</p>
        <span className="animate-bounce">👇</span>
      </div>
    </div>
  );
}
