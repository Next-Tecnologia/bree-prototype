/**
 * GRID DE OCUPAÇÃO - Visualização de ocupação por posto/dia
 * 
 * Mostra a % de ocupação de cada posto em cada dia do período selecionado.
 * Cores indicam o nível de carga:
 * - 🟢 Verde: <70% (Folga)
 * - 🟡 Amarelo: 70-90% (Adequado)
 * - 🔴 Vermelho: 90-100% (Crítico)
 * - 🟣 Roxo: >100% (Sobrecarga)
 */

import { useState, useEffect, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Loader2,
  Info,
  Factory
} from 'lucide-react';
import { api } from '../services/api';
import { OccupationGrid as OccupationGridType, DailyStationLoad, ProjectForDay } from '../types';

interface OccupationGridProps {
  onDayClick?: (stationId: string, date: string, projects: ProjectForDay[]) => void;
  onViewGantt?: (orderId: string) => void;
  schedules?: any[];
  orders?: any[];
  projects?: any[];
  selectedOrderId?: string | null;
}

// Configuração de postos BASE (sem autoclaves individuais)
const BASE_STATIONS = [
  { id: 'bobinagem', name: 'Bobinagem', order: 0 },
  { id: 'solda-elo', name: 'Solda do Elo', order: 1 },
  { id: 'montagem-nucleo', name: 'Montagem Núcleo', order: 2 },
  { id: 'solda-aluminio', name: 'Solda Alumínio', order: 3 },
  { id: 'solda-componentes', name: 'Solda Componentes', order: 4 },
  { id: 'montagem-caixa', name: 'Montagem Caixa', order: 5 },
  { id: 'teste-seco', name: 'Teste a Seco', order: 6 },
  { id: 'solda-tampa', name: 'Solda Tampa', order: 7 },
  // 'autoclave' será substituído por autoclaves individuais dinamicamente
  { id: 'maquina-impregnacao', name: 'Máq. Impregnação', order: 9 },
  { id: 'estufa', name: 'Estufa', order: 10 },
  { id: 'laboratorio', name: 'Laboratório', order: 11 },
  { id: 'pintura', name: 'Pintura', order: 12 },
  { id: 'embalagem', name: 'Embalagem', order: 13 }
];

const BATCH_STATIONS = ['autoclave', 'maquina-impregnacao', 'estufa', 'laboratorio', 'pintura'];

  export function OccupationGrid({ onDayClick, onViewGantt, schedules = [], orders = [], projects = [], selectedOrderId = null }: OccupationGridProps) {
  const [loading, setLoading] = useState(true);
  const [occupationData, setOccupationData] = useState<OccupationGridType>({});
  
  // Tooltip State
  const [hoveredInfo, setHoveredInfo] = useState<{
    x: number;
    y: number;
    stationId: string;
    date: string;
    items: any[];
  } | null>(null);
  
  // Mês atual do calendário
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    today.setDate(1);
    today.setHours(0,0,0,0);
    return today;
  });

  const [selectedCell, setSelectedCell] = useState<{ stationId: string; date: string } | null>(null);
  const [cellProjects, setCellProjects] = useState<ProjectForDay[]>([]);
  const [loadingCell, setLoadingCell] = useState(false);

  // ✅ OTIMIZAÇÃO: Mapa de presença da OP selecionada (StationId-Date -> Status)
  const selectedOpMap = useMemo(() => {
    const map = new Map<string, string>();
    
    if (!selectedOrderId || !schedules.length) return map;

    // Filtrar apenas uma vez
    const opSchedules = schedules.filter(s => s.productionOrderId === selectedOrderId);
    
    opSchedules.forEach(s => {
      const key = `${s.stationId}-${s.scheduledDate}`;
      // Se já existe e o novo é 'completed', mantemos. Se não, atualizamos.
      // Prioridade: completed > in-progress > planned
      const current = map.get(key);
      if (!current || s.status === 'completed' || (s.status === 'in-progress' && current === 'planned')) {
        map.set(key, s.status);
      }
    });
    
    return map;
  }, [selectedOrderId, schedules]);

  // ✅ Construir lista dinâmica de estações (incluindo autoclaves individuais)
  const STATIONS = useMemo(() => {
    // Extrair autoclaves individuais do occupationData
    const autoclaveKeys = Object.keys(occupationData).filter(k => k.startsWith('autoclave-'));
    
    const autoclaveStations = autoclaveKeys.map((key, idx) => ({
      id: key,
      name: key.replace('autoclave-', ''), // "Autoclave 01", "Autoclave 02", etc
      order: 8 + (idx * 0.1) // 8.0, 8.1, 8.2
    }));
    
    // Se não há autoclaves individuais, usar genérica
    const stations = autoclaveStations.length > 0 
      ? [...BASE_STATIONS, ...autoclaveStations]
      : [...BASE_STATIONS, { id: 'autoclave', name: 'Autoclave', order: 8 }];
    
    // Ordenar por order
    return stations.sort((a, b) => a.order - b.order);
  }, [occupationData]);

  // Gerar array de datas do Mês Atual
  const dates = useMemo(() => {
    const days = [];
    const date = new Date(currentMonth);
    const month = date.getMonth();
    
    // Iterar enquanto estiver no mesmo mês
    while (date.getMonth() === month) {
      days.push(new Date(date));
      date.setDate(date.getDate() + 1);
    }
    return days;
  }, [currentMonth]);

  // Carregar dados de ocupação
  useEffect(() => {
    loadOccupation();
  }, [currentMonth]); // Recarregar quando o mês muda

  const loadOccupation = async () => {
    setLoading(true);
    try {
      const firstDay = dates[0];
      const lastDay = dates[dates.length - 1];
      
      const startStr = firstDay.toISOString().split('T')[0];
      const endStr = lastDay.toISOString().split('T')[0];
      
      const data = await api.advancedScheduling.getOccupationGrid(startStr!, endStr!);
      setOccupationData(data);
    } catch (error) {
      console.error('Erro ao carregar ocupação:', error);
    } finally {
      setLoading(false);
    }
  };

  // Navegar Mês
  const handleMonthChange = (direction: 'prev' | 'next') => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
      return newDate;
    });
  };

  // Obter dados de ocupação de uma célula
  const getCellData = (stationId: string, date: Date): DailyStationLoad | null => {
    const dateStr = date.toISOString().split('T')[0]!;
    return occupationData[stationId]?.[dateStr] || null;
  };

  const handleMouseEnter = (e: React.MouseEvent, stationId: string, date: Date) => {
    const dateStr = date.toISOString().split('T')[0]!;
    const load = getCellData(stationId, date);
    
    // Se não tem carga, não mostrar tooltip (ou mostrar vazio?)
    if (!load || load.allocatedMinutes === 0) {
      setHoveredInfo(null);
      return;
    }

    // Filtrar schedules para esta célula
    const cellSchedules = schedules.filter(s => 
      s.stationId === stationId && 
      s.scheduledDate === dateStr &&
      (s.status === 'planned' || s.status === 'in-progress')
    );

    if (cellSchedules.length === 0) return;

    // Enriquecer com dados da ordem/projeto
    const items = cellSchedules.map(sch => {
      const order = orders.find(o => o.id === sch.productionOrderId);
      const project = projects.find(p => p.id === (order?.projectId || sch.projectId));
      return {
        ...sch,
        orderNumber: order?.orderNumber || 'OP ?',
        model: project?.model || 'Modelo ?',
        piNumber: project?.piNumber || '?'
      };
    });

    const rect = (e.target as HTMLElement).getBoundingClientRect();
    
    setHoveredInfo({
      x: rect.left + window.scrollX + rect.width / 2,
      y: rect.top + window.scrollY, // Acima da célula
      stationId,
      date: dateStr,
      items
    });
  };

  const handleMouseLeave = () => {
    setHoveredInfo(null);
  };

  // Determinar cor da célula baseado na ocupação
  const getCellColor = (occupation: number | null): string => {
    if (occupation === null || occupation === 0) return 'bg-[#1a1a1a]';
    if (occupation < 70) return 'bg-green-500/30 hover:bg-green-500/50';
    if (occupation < 90) return 'bg-yellow-500/30 hover:bg-yellow-500/50';
    if (occupation <= 100) return 'bg-red-500/30 hover:bg-red-500/50';
    return 'bg-purple-500/40 hover:bg-purple-500/60'; // Sobrecarga
  };

  // Clique na célula
  const handleCellClick = async (stationId: string, date: Date) => {
    const dateStr = date.toISOString().split('T')[0]!;
    
    if (selectedCell?.stationId === stationId && selectedCell?.date === dateStr) {
      setSelectedCell(null);
      setCellProjects([]);
      return;
    }
    
    setSelectedCell({ stationId, date: dateStr });
    setLoadingCell(true);
    
    try {
      const projects = await api.advancedScheduling.getProjectsForDay(stationId, dateStr);
      setCellProjects(projects);
      
      if (onDayClick) {
        onDayClick(stationId, dateStr, projects);
      }
    } catch (error) {
      console.error('Erro ao buscar projetos do dia:', error);
      setCellProjects([]);
    } finally {
      setLoadingCell(false);
    }
  };

  // Verificar se é fim de semana
  const isWeekend = (date: Date): boolean => {
    const day = date.getDay();
    return day === 0 || day === 6;
  };

  // Verificar se é hoje
  const isToday = (date: Date): boolean => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  return (
    <div className="bg-[#1e1e1e] rounded-xl border border-[#333] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[#333] bg-[#222] flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Factory className="w-5 h-5 text-[#00ff88]" />
          <div>
            <h3 className="font-bold text-white">Grid de Ocupação</h3>
            <p className="text-xs text-[#666]">Clique em uma célula para ver detalhes</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Navegação de Mês */}
          <div className="flex items-center gap-2 bg-[#111] p-1 rounded border border-[#333]">
            <button 
              onClick={() => handleMonthChange('prev')}
              className="p-1 hover:bg-[#333] rounded transition-colors text-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-white px-2 min-w-[120px] text-center">
              {currentMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
            </span>
            <button 
              onClick={() => handleMonthChange('next')}
              className="p-1 hover:bg-[#333] rounded transition-colors text-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Legenda */}
      <div className="px-4 py-2 border-b border-[#333] bg-[#1a1a1a] flex items-center gap-6 text-xs">
        <span className="text-[#888]">Legenda:</span>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-[#1a1a1a] border border-[#333]"></div>
          <span className="text-[#aaa]">Vazio</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-500/30"></div>
          <span className="text-green-400">&lt;70%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-yellow-500/30"></div>
          <span className="text-yellow-400">70-90%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-red-500/30"></div>
          <span className="text-red-400">90-100%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-purple-500/40"></div>
          <span className="text-purple-400">&gt;100%</span>
        </div>
      </div>

      {/* Grid */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[#00ff88]" />
          </div>
        ) : (
          <table className="w-full min-w-[1200px] border-collapse">
            {/* Header de datas */}
            <thead className="sticky top-0 bg-[#222] z-10">
              <tr>
                <th className="w-48 p-2 text-left text-xs font-bold text-[#888] border-b border-r border-[#333] sticky left-0 bg-[#222] z-20">
                  Posto
                </th>
                {dates.map(date => {
                  const weekend = isWeekend(date);
                  const today = isToday(date);
                  return (
                    <th 
                      key={date.toISOString()} 
                      className={`p-1 text-center border-b border-r border-[#333] min-w-[40px] ${
                        weekend ? 'bg-[#1a1a1a]' : ''
                      } ${today ? 'bg-[#00ff88]/10' : ''}`}
                    >
                      <div className="text-[10px] text-[#666] uppercase">
                        {date.toLocaleDateString('pt-BR', { weekday: 'short' }).substring(0, 3)}
                      </div>
                      <div className={`text-xs font-bold ${today ? 'text-[#00ff88]' : 'text-white'}`}>
                        {date.getDate()}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            {/* Linhas de postos */}
            <tbody>
              {STATIONS.map(station => {
                const isBatch = BATCH_STATIONS.includes(station.id);
                return (
                  <tr key={station.id} className="hover:bg-[#252525] transition-colors">
                    {/* Nome do posto */}
                    <td className="p-2 border-b border-r border-[#333] sticky left-0 bg-[#1e1e1e] hover:bg-[#252525] z-10">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${isBatch ? 'bg-amber-500' : 'bg-blue-500'}`}></div>
                        <span className="text-xs font-medium text-white whitespace-nowrap">{station.name}</span>
                      </div>
                    </td>

                    {/* Células de ocupação */}
                    {dates.map(date => {
                      const dateStr = date.toISOString().split('T')[0]!;
                      const load = getCellData(station.id, date);
                      const occupation = load?.occupationPercent || null;
                      const weekend = isWeekend(date);
                      const today = isToday(date);
                      const isSelected = selectedCell?.stationId === station.id && selectedCell?.date === dateStr;

                      // Highlight da OP Selecionada (Usando Map Otimizado)
                      const cellKey = `${station.id}-${dateStr}`;
                      const selectedOpStatus = selectedOpMap.get(cellKey);
                      const hasSelectedOp = !!selectedOpStatus;

                      return (
                        <td 
                          key={date.toISOString()}
                          className={`p-0 border-b border-r border-[#333] ${weekend ? 'bg-[#151515]' : ''}`}
                        >
                          <div
                            onClick={() => handleCellClick(station.id, date)}
                            onMouseEnter={(e) => handleMouseEnter(e, station.id, date)}
                            onMouseLeave={handleMouseLeave}
                            className={`
                              w-full h-10 flex items-center justify-center cursor-pointer transition-all relative
                              ${getCellColor(occupation)}
                              ${today ? 'ring-1 ring-[#00ff88]/30' : ''}
                              ${isSelected ? 'ring-2 ring-[#00ff88] scale-110 z-30' : ''}
                              ${hasSelectedOp ? 'z-20' : ''}
                            `}
                          >
                            {/* Indicador de Status da OP Selecionada */}
                            {hasSelectedOp && (
                              <div className={`absolute inset-0 border-2 pointer-events-none transition-all
                                ${selectedOpStatus === 'completed' ? 'border-green-500 bg-green-500/10' : 
                                  selectedOpStatus === 'in-progress' ? 'border-blue-500 bg-blue-500/10 animate-pulse' : 
                                  'border-white/60 border-dashed bg-white/5'}
                              `} />
                            )}
                            {occupation !== null && occupation > 0 && (
                              <span className={`text-[10px] font-bold ${
                                occupation > 100 ? 'text-purple-300' :
                                occupation >= 90 ? 'text-red-300' :
                                occupation >= 70 ? 'text-yellow-300' :
                                'text-green-300'
                              }`}>
                                {Math.round(occupation)}%
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Painel de Detalhes da Célula Selecionada */}
      {/* Tooltip Customizado */}
      {hoveredInfo && (
        <div 
          className="fixed z-50 bg-[#1e1e1e] border border-[#333] rounded-lg shadow-xl p-3 pointer-events-none min-w-[200px]"
          style={{ 
            left: hoveredInfo.x, 
            top: hoveredInfo.y - 10,
            transform: 'translate(-50%, -100%)'
          }}
        >
          <div className="text-xs font-bold text-white border-b border-[#333] pb-2 mb-2">
            {new Date(hoveredInfo.date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
            <span className="mx-2">•</span>
            {STATIONS.find(s => s.id === hoveredInfo.stationId)?.name}
          </div>
          <div className="space-y-2 max-h-[200px] overflow-y-auto custom-scrollbar">
            {hoveredInfo.items.map((item, idx) => (
              <div key={idx} className="text-xs">
                <div className="text-[#00ff88] font-bold flex justify-between">
                  <span>{item.piNumber}-{item.orderNumber}</span>
                  <span className="text-white">{item.plannedQuantity} pçs</span>
                </div>
                <div className="text-[#888] truncate max-w-[180px]">{item.model}</div>
              </div>
            ))}
          </div>
          {hoveredInfo.items.length > 5 && (
            <div className="text-[10px] text-[#666] mt-2 italic text-center">
              + {hoveredInfo.items.length - 5} outros...
            </div>
          )}
        </div>
      )}

      {selectedCell && (
        <div className="border-t border-[#333] bg-[#1a1a1a] p-4">
          <div className="flex items-center gap-3 mb-3">
            <Info className="w-4 h-4 text-[#00ff88]" />
            <span className="font-bold text-white text-sm">
              {STATIONS.find(s => s.id === selectedCell.stationId)?.name} - {new Date(selectedCell.date + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
            </span>
          </div>

          {loadingCell ? (
            <div className="flex items-center gap-2 text-[#888] text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Carregando projetos...
            </div>
          ) : cellProjects.length === 0 ? (
            <p className="text-[#666] text-sm">Nenhum projeto planejado para este dia.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {cellProjects.map((item, idx) => (
                <div key={idx} className="bg-[#111] p-3 rounded border border-[#333]">
                  <div className="flex justify-between items-start mb-2">
                    <span className="font-mono text-xs text-[#00ff88] font-bold">
                      {item.project?.piNumber || 'PI N/A'}-{item.project?.item || '?'}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded ${
                      item.schedule.status === 'in-progress' ? 'bg-blue-500/20 text-blue-400' :
                      item.schedule.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {item.schedule.status}
                    </span>
                  </div>
                  <p className="text-white text-xs mb-1">{item.project?.model || 'Modelo desconhecido'}</p>
                  <p className="text-[#888] text-[10px] mb-2">{item.project?.customerName || 'Cliente'}</p>
                  <div className="flex justify-between text-[10px] text-[#666] mb-2">
                    <span>Qtd: {item.schedule.plannedQuantity}</span>
                    <span>{Math.round(item.schedule.plannedDurationMinutes)}min</span>
                    <span>{item.schedule.capacityUsedPercent.toFixed(1)}%</span>
                  </div>
                  
                  {onViewGantt && (
                    <button
                      onClick={() => onViewGantt(item.schedule.productionOrderId)}
                      className="w-full py-1.5 bg-[#222] hover:bg-[#333] text-xs font-medium text-[#00ff88] border border-[#333] hover:border-[#00ff88]/50 rounded transition-colors flex items-center justify-center gap-1"
                    >
                      Ver no Gantt
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
