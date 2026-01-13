import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle, 
  TrendingUp, 
  ArrowLeft,
  Plus,
  Filter,
  MoreVertical,
  Factory
} from 'lucide-react';
import { api } from '../services/api';
import { Project, ProductionOrder, StationTime } from '../types';
import { useNavigate } from 'react-router-dom';

interface ProductionPlanningProps {
  onBack?: () => void;
}

// Configurações de Turno
const HOURS_PER_SHIFT = 8;
const SHIFTS_PER_DAY = 2;
const MINUTES_PER_DAY = HOURS_PER_SHIFT * SHIFTS_PER_DAY * 60;

// Estações e Tempos Padrão (Fallback se não tiver no projeto)
const DEFAULT_STATIONS = [
  { id: 'bobinagem', name: 'Bobinagem', color: 'bg-blue-500' },
  { id: 'solda-elo', name: 'Solda do Elo', color: 'bg-indigo-500' },
  { id: 'montagem-nucleo', name: 'Montagem Núcleo', color: 'bg-purple-500' },
  { id: 'solda-aluminio', name: 'Solda Alumínio', color: 'bg-pink-500' },
  { id: 'teste-seco', name: 'Teste a Seco', color: 'bg-orange-500' },
  { id: 'montagem-caixa', name: 'Montagem Caixa', color: 'bg-rose-500' },
  { id: 'solda-tampa', name: 'Solda Tampa', color: 'bg-amber-500' },
  { id: 'autoclave', name: 'Autoclave', color: 'bg-yellow-500' },
  { id: 'estufa', name: 'Estufa', color: 'bg-lime-500' },
  { id: 'laboratorio', name: 'Laboratório', color: 'bg-green-500' },
  { id: 'pintura', name: 'Pintura', color: 'bg-emerald-500' },
  { id: 'embalagem', name: 'Embalagem', color: 'bg-teal-500' }
];

const BATCH_STATIONS = ['autoclave', 'maquina-impregnacao', 'estufa', 'laboratorio', 'pintura'];

export function ProductionPlanning({ onBack }: ProductionPlanningProps) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Form Create Order
  const [newOrderQuantity, setNewOrderQuantity] = useState('');
  const [newOrderDate, setNewOrderDate] = useState('');

  // Carregar dados
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [projectsData, ordersData] = await Promise.all([
        api.projects.getAll(),
        api.productionOrders.getAll()
      ]);
      // Filtrar projetos planejados ou em progresso
      setProjects(projectsData.filter((p: Project) => p.status === 'planned' || p.status === 'in-progress'));
      setOrders(ordersData);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;

    try {
      await api.productionOrders.create({
        projectId: selectedProject.id!,
        quantity: parseInt(newOrderQuantity),
        dueDate: newOrderDate ? new Date(newOrderDate).toISOString() : undefined,
        priority: 'medium'
      });
      setShowCreateModal(false);
      loadData(); // Recarregar
      alert('Ordem de Produção criada com sucesso!');
    } catch (error) {
      console.error('Erro ao criar OP:', error);
      alert('Erro ao criar OP');
    }
  };

  // Cálculo do Cronograma (Fluxo Contínuo)
  const scheduledOrders = useMemo(() => {
    return orders.map(order => {
      // Encontrar projeto correspondente para tempos
      const project = projects.find(p => p.id === order.projectId) || 
                      // Se não achou na lista filtrada, tenta achar nos dados da ordem se tiver populado
                      (order.project ? { ...order.project, id: order.projectId } as any : null);
      
      const stationTimes = project?.stationTimes || [];
      const quantity = order.quantityPieces;
      
      const scheduleItems: any[] = [];
      let previousStationEnd = new Date(order.startDate || order.createdAt).getTime(); // Início da OP
      
      // Se a OP ainda não iniciou, simular início HOJE ou Data Planejada
      if (order.status === 'planned') {
        previousStationEnd = new Date().getTime(); 
      }

      // Ordenar estações (assumindo ordem do array DEFAULT_STATIONS)
      DEFAULT_STATIONS.forEach((defStation, index) => {
        const stationTime = stationTimes.find((st: StationTime) => st.stationId === defStation.id);
        const timePerUnit = stationTime?.timePerUnit || 10; // Fallback 10 min
        const setupTime = stationTime?.setupTime || 0;
        const isBatchStation = BATCH_STATIONS.includes(defStation.id);
        
        let startTime;
        let totalDurationMs;

        // Cálculo da Duração Total
        let totalDurationMinutes = 0;
        if (isBatchStation) {
            totalDurationMinutes = setupTime + timePerUnit; // Tempo Fixo (Lote)
        } else {
            totalDurationMinutes = setupTime + (quantity * timePerUnit); // Tempo Unitário * Qtd
        }
        totalDurationMs = totalDurationMinutes * 60 * 1000;

        // Lógica de Agendamento (Pipeline vs Sequencial)
        if (index === 0) {
            // Primeira estação: Começa no Início do Projeto
            startTime = previousStationEnd;
        } else {
            const prevStation = DEFAULT_STATIONS[index - 1];
            const prevIsBatch = BATCH_STATIONS.includes(prevStation.id);
            const prevItem = scheduleItems[index - 1];
            
            // Determinar Relação de Consumo (Ratio)
            let ratio = 1;
            if (defStation.id === 'montagem-nucleo') {
                 // N Bobinas -> 1 Núcleo
                 ratio = project?.specifications?.coilsPerCapacitor || 6;
            }

            if (isBatchStation || prevIsBatch) {
                // Transição envolvendo Lote: Sequencial (Espera terminar o anterior)
                // Se atual é lote: espera acumular. Se anterior era lote: libera tudo de uma vez.
                startTime = prevItem.end;
            } else {
                // Transição Unitário -> Unitário: Pipeline (Sobreposição)
                const prevStationTimeObj = stationTimes.find((st: StationTime) => st.stationId === prevStation.id);
                const prevCycleTime = prevStationTimeObj?.timePerUnit || 10;
                
                // 1. Constraint de Início (Head): Esperar a primeira peça chegar
                const lagMinutes = prevCycleTime * ratio;
                const lagMs = lagMinutes * 60 * 1000;
                const startByHead = prevItem.start + lagMs;

                // 2. Constraint de Fim (Tail): Não terminar antes da última peça chegar (evitar starvation)
                // Se o processo atual for mais rápido que o anterior, ele deve começar mais tarde para terminar junto/depois.
                // Fim Atual >= Fim Anterior + Tempo Ciclo Atual (aproximado)
                // Início Atual + Duração >= Fim Anterior
                const startByTail = prevItem.end - totalDurationMs + (timePerUnit * 60 * 1000);

                // O início efetivo deve respeitar ambas as restrições
                startTime = Math.max(startByHead, startByTail);
            }
        }
        
        const endTime = startTime + totalDurationMs;

        scheduleItems.push({
          stationId: defStation.id,
          stationName: defStation.name,
          color: defStation.color,
          start: startTime,
          end: endTime,
          durationMinutes: totalDurationMinutes
        });
      });

      return {
        ...order,
        projectName: project?.model || 'Desconhecido',
        schedule: scheduleItems,
        start: scheduleItems[0].start,
        end: scheduleItems[scheduleItems.length - 1].end
      };
    });
  }, [orders, projects]);

  // Gerar dias para o cabeçalho do Gantt (Próximos 30 dias)
  const calendarDays = useMemo(() => {
    const days = [];
    const today = new Date();
    today.setHours(0,0,0,0);
    for (let i = 0; i < 30; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }, []);

  const getBarPosition = (start: number, end: number, dayStart: number) => {
    const dayEnd = dayStart + 24 * 60 * 60 * 1000;
    // Se não intercepta o dia
    if (end < dayStart || start > dayEnd) return null;
    
    // Calcular largura e offset dentro do dia (em %)
    const effectiveStart = Math.max(start, dayStart);
    const effectiveEnd = Math.min(end, dayEnd);
    
    const left = ((effectiveStart - dayStart) / (24 * 60 * 60 * 1000)) * 100;
    const width = ((effectiveEnd - effectiveStart) / (24 * 60 * 60 * 1000)) * 100;
    
    return { left: `${left}%`, width: `${width}%` };
  };

  const handleBack = () => {
    if (onBack) onBack();
    else navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#121212] p-6 text-gray-100">
      <div className="max-w-[1920px] mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <button onClick={handleBack} className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors">
              <ArrowLeft className="w-5 h-5" />
              <span className="font-medium">Voltar ao Dashboard</span>
            </button>
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[#2a2a2a] rounded-xl border border-[#333]">
                <TrendingUp className="w-8 h-8 text-[#00ff88]" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">Planejamento de Produção</h1>
                <p className="text-[#a0a0a0]">Gestão de Ordens e Cronograma (Gantt)</p>
              </div>
            </div>
          </div>
          
          <button 
            onClick={() => { setSelectedProject(null); setShowCreateModal(true); }}
            className="hidden bg-[#00ff88] text-[#1a1a1a] px-6 py-3 rounded-lg font-bold hover:bg-[#00dd77] transition-colors items-center gap-2"
          >
            <Plus className="w-5 h-5" /> Nova Ordem (Avulsa)
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[350px_1fr] gap-6">
          {/* Coluna Esquerda: Projetos Disponíveis */}
          <div className="space-y-6">
            <div className="bg-[#1e1e1e] rounded-xl border border-[#333] overflow-hidden flex flex-col h-[calc(100vh-200px)]">
              <div className="p-4 border-b border-[#333] bg-[#222]">
                <h2 className="font-bold text-white flex items-center gap-2">
                  <Factory className="w-5 h-5 text-[#00ff88]" />
                  Projetos (PIs)
                </h2>
                <p className="text-xs text-[#666] mt-1">Selecione para criar OP</p>
              </div>
              
              <div className="overflow-y-auto flex-1 p-2 space-y-2">
                {projects.length === 0 ? (
                  <div className="text-center text-[#666] py-8">Nenhum projeto encontrado</div>
                ) : (
                  projects.map(project => {
                    const projectOrders = orders.filter(o => o.projectId === project.id);
                    const totalPlanned = projectOrders.reduce((sum, o) => sum + (o.quantityPieces || 0), 0);
                    const remaining = (project.quantityPieces || project.totalCoils / 6) - totalPlanned; // Approx calc
                    
                    return (
                      <div 
                        key={project.id} 
                        className={`p-4 rounded-lg border cursor-pointer transition-all ${selectedProject?.id === project.id ? 'bg-[#00ff88]/10 border-[#00ff88]' : 'bg-[#1a1a1a] border-[#333] hover:border-[#555]'}`}
                        onClick={() => {
                          setSelectedProject(project);
                          setNewOrderQuantity(remaining > 0 ? remaining.toString() : '0');
                        }}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-mono text-[#00ff88] font-bold text-sm">{project.piNumber}-{project.item}</span>
                          <span className="text-xs px-2 py-0.5 rounded bg-[#333] text-white">{project.status}</span>
                        </div>
                        <h3 className="text-white font-medium text-sm mb-1">{project.model}</h3>
                        <p className="text-[#888] text-xs mb-3">{project.customerName}</p>
                        
                        <div className="flex justify-between items-center text-xs pt-2 border-t border-[#333]">
                          <span className="text-[#aaa]">Qtd Total: {project.quantityPieces || '-'}</span>
                          <span className={`${
                            remaining > 0 
                              ? 'text-[#ff9900]' 
                              : remaining === 0 
                              ? 'text-[#00ff88]' 
                              : 'text-[#33ccff]'
                          }`}>
                            {remaining > 0 
                              ? `Restante: ${remaining}` 
                              : remaining === 0 
                              ? 'Restante: 0' 
                              : `Sobressalente: ${Math.abs(remaining)}`}
                          </span>
                        </div>

                        {selectedProject?.id === project.id && (
                          <button 
                            onClick={(e) => { e.stopPropagation(); setShowCreateModal(true); }}
                            className="mt-3 w-full bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] text-xs font-bold py-2 rounded flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3 h-3" /> Criar OP
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Coluna Direita: Gantt Chart */}
          <div className="bg-[#1e1e1e] rounded-xl border border-[#333] overflow-hidden flex flex-col h-[calc(100vh-200px)]">
            <div className="p-4 border-b border-[#333] bg-[#222] flex justify-between items-center">
              <div>
                <h2 className="font-bold text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#00ff88]" />
                  Cronograma Diário (Gantt)
                </h2>
                <p className="text-xs text-[#666]">Visualização de ocupação por estação</p>
              </div>
              <div className="flex gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 rounded-full bg-[#00ff88]"></div> Planejado
                  <div className="w-3 h-3 rounded-full bg-blue-500"></div> Em Produção
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-auto relative">
              <div className="min-w-[1200px]">
                {/* Header dos Dias */}
                <div className="flex border-b border-[#333] sticky top-0 bg-[#222] z-10">
                  <div className="w-48 p-3 border-r border-[#333] font-bold text-sm text-[#888] shrink-0 bg-[#222]">
                    Estação / OP
                  </div>
                  {calendarDays.map(day => (
                    <div key={day.toISOString()} className="flex-1 min-w-[100px] p-2 border-r border-[#333] text-center">
                      <div className="text-[#888] text-xs uppercase">{day.toLocaleDateString('pt-BR', { weekday: 'short' })}</div>
                      <div className="text-white font-bold text-sm">{day.getDate()}</div>
                    </div>
                  ))}
                </div>

                {/* Linhas por Estação */}
                {DEFAULT_STATIONS.map(station => (
                  <div key={station.id} className="flex border-b border-[#333] min-h-[60px] group hover:bg-[#252525]">
                    {/* Nome da Estação */}
                    <div className="w-48 p-3 border-r border-[#333] shrink-0 flex flex-col justify-center sticky left-0 bg-[#1e1e1e] group-hover:bg-[#252525] z-10">
                      <span className="font-medium text-white text-sm">{station.name}</span>
                    </div>

                    {/* Colunas dos Dias (Background) e Barras */}
                    <div className="flex-1 flex relative">
                      {/* Grid Background */}
                      {calendarDays.map(day => (
                        <div key={day.toISOString()} className="flex-1 min-w-[100px] border-r border-[#333/30] h-full"></div>
                      ))}

                      {/* Barras de OPs */}
                      <div className="absolute inset-0 top-1 bottom-1">
                        {scheduledOrders.map((order, orderIdx) => {
                           const item = order.schedule.find((s: any) => s.stationId === station.id);
                           if (!item) return null;
                           
                           // Calcular posição global
                           const dayWidth = 100; // px (min-w definido acima)
                           const startDayIndex = calendarDays.findIndex(d => {
                             const dayEnd = new Date(d); dayEnd.setHours(23,59,59,999);
                             return item.start <= dayEnd.getTime();
                           });
                           
                           if (startDayIndex === -1 && item.end < calendarDays[0].getTime()) return null; // Passado
                           if (startDayIndex === -1 && item.start > calendarDays[calendarDays.length-1].getTime()) return null; // Futuro
                           
                           const effectiveStartIndex = startDayIndex === -1 ? 0 : startDayIndex;
                           const startOffset = startDayIndex === -1 ? 0 : ((item.start - calendarDays[effectiveStartIndex].getTime()) / (24 * 60 * 60 * 1000)) * dayWidth;
                           
                           const durationDays = (item.end - item.start) / (24 * 60 * 60 * 1000);
                           const width = durationDays * dayWidth;
                           
                           // Posição vertical para empilhar se sobrepor (Simplificado: offset based on order index)
                           const topOffset = (orderIdx % 3) * 5; 

                           return (
                             <div
                                key={order.id}
                                className={`absolute h-[60%] rounded opacity-90 ${item.color} border border-white/20 flex items-center px-2 shadow-sm hover:z-50 hover:opacity-100 hover:scale-105 transition-all cursor-help`}
                                style={{
                                  left: `${(effectiveStartIndex * dayWidth) + startOffset}px`,
                                  width: `${Math.max(width, 5)}px`,
                                  top: `${10 + topOffset}%`
                                }}
                                title={`${order.orderNumber}\nModelo: ${order.projectName}\nQtd: ${order.quantityPieces}\nInício: ${new Date(item.start).toLocaleString()}\nFim: ${new Date(item.end).toLocaleString()}`}
                             >
                                <span className="text-[10px] font-bold text-white drop-shadow-md whitespace-nowrap overflow-hidden">
                                  {order.orderNumber}
                                </span>
                             </div>
                           );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Modal de Criação */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-[#1e1e1e] p-8 rounded-2xl w-full max-w-md border border-[#333] shadow-2xl">
              <h2 className="text-2xl font-bold mb-6 text-white">Criar Ordem de Produção</h2>
              
              <div className="space-y-6">
                <div>
                  <label className="text-xs font-bold text-[#888] uppercase mb-2 block">Projeto</label>
                  <div className="p-3 bg-[#111] rounded border border-[#333] text-white">
                    {selectedProject ? `${selectedProject.piNumber}-${selectedProject.item} (${selectedProject.model})` : 'Selecione um projeto na lista'}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#888] uppercase mb-2 block">Quantidade</label>
                  <input 
                    type="number" 
                    value={newOrderQuantity}
                    onChange={e => setNewOrderQuantity(e.target.value)}
                    className="w-full bg-[#111] text-white px-4 py-3 rounded border border-[#333] focus:border-[#00ff88] outline-none font-mono text-lg"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#888] uppercase mb-2 block">Prazo de Entrega (Opcional)</label>
                  <input 
                    type="date" 
                    value={newOrderDate}
                    onChange={e => setNewOrderDate(e.target.value)}
                    className="w-full bg-[#111] text-white px-4 py-3 rounded border border-[#333] focus:border-[#00ff88] outline-none"
                  />
                </div>

                <div className="flex gap-4 pt-4">
                  <button 
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 px-4 py-3 rounded bg-[#333] text-white font-medium hover:bg-[#444]"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleCreateOrder}
                    disabled={!selectedProject || !newOrderQuantity}
                    className="flex-1 px-4 py-3 rounded bg-[#00ff88] text-[#1a1a1a] font-bold hover:bg-[#00dd77] disabled:opacity-50"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
