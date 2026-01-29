import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  TrendingUp, 
  ArrowLeft,
  Plus,
  Factory,
  ChevronDown,
  ChevronUp,
  Package,
  Grid3X3,
  BarChart3,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Settings
} from 'lucide-react';
import { api } from '../services/api';
import { Project, ProductionOrder, StationTime } from '../types';
import { useNavigate } from 'react-router-dom';
import { OccupationGrid } from '../components/OccupationGrid';

interface ProductionPlanningProps {
  onBack?: () => void;
}

// Estações e Tempos Padrão (Fallback se não tiver no projeto)
const DEFAULT_STATIONS = [
  { id: 'bobinagem', name: 'Bobinagem', color: 'bg-blue-500' },
  { id: 'solda-elo', name: 'Solda do Elo', color: 'bg-indigo-500' },
  { id: 'montagem-nucleo', name: 'Montagem Núcleo', color: 'bg-purple-500' },
  { id: 'solda-aluminio', name: 'Solda Alumínio', color: 'bg-pink-500' },
  { id: 'solda-componentes', name: 'Solda Componentes', color: 'bg-red-500' },
  { id: 'montagem-caixa', name: 'Montagem Caixa', color: 'bg-rose-500' },
  { id: 'teste-seco', name: 'Teste a Seco', color: 'bg-orange-500' },
  { id: 'solda-tampa', name: 'Solda Tampa', color: 'bg-amber-500' },
  { id: 'autoclave', name: 'Autoclave', color: 'bg-yellow-500' },
  { id: 'maquina-impregnacao', name: 'Máquina de Impregnação', color: 'bg-lime-500' },
  { id: 'estufa', name: 'Estufa', color: 'bg-green-500' },
  { id: 'laboratorio', name: 'Laboratório', color: 'bg-emerald-500' },
  { id: 'pintura', name: 'Pintura', color: 'bg-teal-500' },
  { id: 'embalagem', name: 'Embalagem', color: 'bg-cyan-500' }
];

export function ProductionPlanning({ onBack }: ProductionPlanningProps) {
  const navigate = useNavigate();
  const ganttContainerRef = React.useRef<HTMLDivElement>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [projectOrders, setProjectOrders] = useState<Record<string, ProductionOrder[]>>({});
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Form Create Order
  const [newOrderQuantity, setNewOrderQuantity] = useState('');
  const [newOrderDate, setNewOrderDate] = useState('');
  
  // Tab ativa: 'occupation' | 'gantt'
  const [activeTab, setActiveTab] = useState<'occupation' | 'gantt'>('occupation');
  
  // OP selecionada para Gantt
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  
  // Loading para agendar OPs
  const [isScheduling, setIsScheduling] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);
  
  // Mês atual do calendário
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    today.setDate(1);
    today.setHours(0,0,0,0);
    return today;
  });

  // Drag and Drop State
  const [draggingOrder, setDraggingOrder] = useState<{
    orderId: string;
    startX: number;
    currentX: number;
    initialDate: Date;
  } | null>(null);

  // Carregar dados
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [projectsData, ordersData, schedulesData] = await Promise.all([
        api.projects.getAll(),
        api.productionOrders.getAll(),
        api.advancedScheduling.getAllSchedules()
      ]);
      // Filtrar projetos planejados ou em progresso
      setProjects(projectsData.filter((p: Project) => p.status === 'planned' || p.status === 'in-progress'));
      setOrders(ordersData);
      setSchedules(schedulesData);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    }
  };

  const handleExpandProject = async (project: Project) => {
    const projectId = project.id!;
    
    // Se já está expandido, colapsa
    if (expandedProjectId === projectId) {
      setExpandedProjectId(null);
      return;
    }
    
    // Expande e busca as OPs se ainda não foram carregadas
    setExpandedProjectId(projectId);
    
    if (!projectOrders[projectId]) {
      try {
        const ops = await api.productionOrders.getByProject(projectId);
        setProjectOrders(prev => ({ ...prev, [projectId]: ops }));
      } catch (error) {
        console.error('Erro ao buscar OPs do projeto:', error);
      }
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;

    try {
      await api.productionOrders.create({
        projectId: selectedProject.id!,
        quantityPieces: parseInt(newOrderQuantity),
        dueDate: newOrderDate ? new Date(newOrderDate).toISOString() : undefined,
        priority: 'medium'
      });
      setShowCreateModal(false);
      
      // Recarregar dados e atualizar OPs do projeto
      await loadData();
      if (selectedProject.id) {
        const ops = await api.productionOrders.getByProject(selectedProject.id);
        setProjectOrders(prev => ({ ...prev, [selectedProject.id!]: ops }));
      }
      
      alert('Ordem de Produção criada com sucesso!');
    } catch (error) {
      console.error('Erro ao criar OP:', error);
      alert('Erro ao criar OP');
    }
  };

  // Mapear dados do DB para o Gantt
  const mappedSchedules = useMemo(() => {
    // Agrupar schedules por OP
    const orderGroups: Record<string, any[]> = {};
    
    schedules.forEach(schedule => {
      if (!orderGroups[schedule.productionOrderId]) {
        orderGroups[schedule.productionOrderId] = [];
      }
      orderGroups[schedule.productionOrderId].push(schedule);
    });
    
    return orders.map(order => {
      const dbSchedules = orderGroups[order.id!] || [];
      const project = projects.find(p => p.id === order.projectId) || 
                      (order.project ? { ...order.project, id: order.projectId } as any : null);
      
      // Se tem schedules no DB, usar. Se não, marcar como não agendado.
      const hasSchedules = dbSchedules.length > 0;
      
      // Agrupar por estação para criar barras contínuas
      const stationGroups: Record<string, any[]> = {};
      dbSchedules.forEach(sch => {
         if (!stationGroups[sch.stationId]) stationGroups[sch.stationId] = [];
         stationGroups[sch.stationId].push(sch);
      });

      const scheduleItems = Object.entries(stationGroups).map(([stationId, group]) => {
        const station = DEFAULT_STATIONS.find(s => s.id === stationId);
        
        // Calcular início e fim agregados
        const starts = group.map((s: any) => new Date(s.plannedStart).getTime());
        const ends = group.map((s: any) => new Date(s.plannedEnd).getTime());
        const minStart = Math.min(...starts);
        const maxEnd = Math.max(...ends);
        
        // Soma de duração (apenas informativo)
        const totalDuration = group.reduce((sum: number, s: any) => sum + (s.plannedDurationMinutes || 0), 0);

        return {
          stationId,
          stationName: station?.name || stationId,
          color: station?.color || 'bg-gray-500',
          start: minStart,
          end: maxEnd,
          durationMinutes: totalDuration
        };
      });

      // Ordenar items por start
      scheduleItems.sort((a, b) => a.start - b.start);

      return {
        ...order,
        projectName: project?.model || 'Desconhecido',
        schedule: scheduleItems,
        isScheduled: hasSchedules,
        start: hasSchedules ? scheduleItems[0].start : null,
        end: hasSchedules ? scheduleItems[scheduleItems.length - 1].end : null
      };
    });
  }, [orders, projects, schedules]);

  // Gerar dias para o Mês Atual
  const calendarDays = useMemo(() => {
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

  const handleBack = () => {
    if (onBack) onBack();
    else navigate('/');
  };

  // Agendar todas as OPs não agendadas
  const handleScheduleAllOPs = async () => {
    setIsScheduling(true);
    try {
      const result = await api.advancedScheduling.scheduleAllUnscheduled();
      alert(`Agendamento concluído!\n✅ Agendadas: ${result.scheduled}\n❌ Falhas: ${result.failed}\nTotal: ${result.total}`);
      await loadData();
    } catch (error) {
      console.error('Erro ao agendar OPs:', error);
      alert('Erro ao agendar OPs');
    } finally {
      setIsScheduling(false);
    }
  };

  // Navegação do Calendário
  const handleMonthChange = (direction: 'prev' | 'next') => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
      return newDate;
    });
  };

  // Selecionar OP para ver no Gantt (Toggle)
  const handleSelectOP = (orderId: string) => {
    if (selectedOrderId === orderId) {
      setSelectedOrderId(null); // Desseleciona
    } else {
      setSelectedOrderId(orderId);
      setActiveTab('gantt'); // Muda para tab Gantt
    }
  };

  // Forçar visualização no Gantt (vinda do Grid de Ocupação)
  const handleViewGantt = (orderId: string) => {
    setSelectedOrderId(orderId);
    setActiveTab('gantt');
  };

  // Filtrar OPs para o Gantt (se uma está selecionada, mostra só ela)
  const filteredScheduledOrders = useMemo(() => {
    if (!selectedOrderId) return mappedSchedules;
    return mappedSchedules.filter(o => o.id === selectedOrderId);
  }, [mappedSchedules, selectedOrderId]);

  // --- Drag and Drop Handlers ---
  
  const getDayWidth = () => {
    if (ganttContainerRef.current && calendarDays.length > 0) {
      // Largura total do container / dias (descontando bordas se houver)
      return ganttContainerRef.current.scrollWidth / calendarDays.length;
    }
    return 48; // Fallback
  };

  const handleMouseDown = (e: React.MouseEvent, orderId: string, startDate: number) => {
    e.preventDefault();
    setDraggingOrder({
      orderId,
      startX: e.clientX,
      currentX: e.clientX,
      initialDate: new Date(startDate)
    });
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (draggingOrder) {
      setDraggingOrder(prev => prev ? { ...prev, currentX: e.clientX } : null);
    }
  };

  const handleMouseUp = async () => {
    if (draggingOrder) {
      const diffX = draggingOrder.currentX - draggingOrder.startX;
      const dayWidth = getDayWidth();
      const daysDiff = Math.round(diffX / dayWidth);
      
      // Limpar estado de arrasto imediatamente para soltar o card visualmente
      setDraggingOrder(null);
      
      if (daysDiff !== 0) {
        setIsRescheduling(true);
        const newDate = new Date(draggingOrder.initialDate);
        newDate.setDate(newDate.getDate() + daysDiff);
        
        try {
          await api.advancedScheduling.reschedule({
            productionOrderId: draggingOrder.orderId,
            newStartDate: newDate.toISOString()
          });
          
          await loadData(); 
        } catch (error) {
          console.error('Erro ao replanejar:', error);
          alert('Erro ao replanejar a ordem.');
        } finally {
          setIsRescheduling(false);
        }
      }
    }
  };

  useEffect(() => {
    if (draggingOrder) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingOrder]);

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
          
          <div className="flex gap-3">
            <button 
              onClick={handleScheduleAllOPs}
              disabled={isScheduling}
              className="bg-amber-600 text-white px-5 py-3 rounded-lg font-bold hover:bg-amber-700 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {isScheduling ? <Loader2 className="w-5 h-5 animate-spin" /> : <RefreshCw className="w-5 h-5" />}
              {isScheduling ? 'Agendando...' : 'Agendar OPs Existentes'}
            </button>
            <button 
              onClick={() => navigate('/autoclave-config')}
              className="bg-[#00ff88] text-[#1a1a1a] px-6 py-3 rounded-lg font-bold hover:bg-[#00dd77] transition-colors flex items-center gap-2"
            >
              <Settings className="w-5 h-5" /> Autoclaves
            </button>
            <button 
              onClick={() => navigate('/capacity-config')}
              className="bg-[#2a2a2a] text-white px-6 py-3 rounded-lg font-bold hover:bg-[#333] transition-colors flex items-center gap-2 border border-[#444]"
            >
              <Factory className="w-5 h-5" /> Capacidade
            </button>
          </div>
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
                    const allProjectOrders = orders.filter(o => o.projectId === project.id);
                    const totalPlanned = allProjectOrders.reduce((sum, o) => sum + (o.quantityPieces || 0), 0);
                    const remaining = (project.quantityPieces || project.totalCoils / 6) - totalPlanned;
                    const isExpanded = expandedProjectId === project.id;
                    const ops = projectOrders[project.id!] || [];
                    
                    return (
                      <div 
                        key={project.id} 
                        className={`rounded-lg border transition-all ${isExpanded ? 'bg-[#00ff88]/10 border-[#00ff88]' : 'bg-[#1a1a1a] border-[#333] hover:border-[#555]'}`}
                      >
                        {/* Card Header - Clicável */}
                        <div 
                          className="p-4 cursor-pointer"
                          onClick={() => handleExpandProject(project)}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <span className="font-mono text-[#00ff88] font-bold text-sm">{project.piNumber}-{project.item}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs px-2 py-0.5 rounded bg-[#333] text-white">{project.status}</span>
                              {isExpanded ? <ChevronUp className="w-4 h-4 text-[#00ff88]" /> : <ChevronDown className="w-4 h-4 text-[#888]" />}
                            </div>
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
                        </div>

                        {/* Área Expansível - OPs */}
                        {isExpanded && (
                          <div className="border-t border-[#333] animate-in slide-in-from-top duration-200">
                            <div className="p-4 space-y-3">
                              <div className="flex items-center gap-2 text-sm font-bold text-white mb-3">
                                <Package className="w-4 h-4 text-[#00ff88]" />
                                <span>Ordens de Produção ({ops.length})</span>
                              </div>

                              {ops.length === 0 ? (
                                <div className="text-center text-[#666] text-xs py-4 bg-[#111] rounded border border-[#333]">
                                  Nenhuma OP criada ainda
                                </div>
                              ) : (
                                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                  {ops.map(op => {
                                    // Buscar o projeto para pegar coilsPerCapacitor
                                    const opProject = projects.find(p => p.id === op.projectId);
                                    const coilsPerCap = opProject?.specifications?.coilsPerCapacitor || 6;
                                    
                                    // Cálculos de progresso
                                    const producedCoils = op.producedQuantity || 0;
                                    const totalCoilsNeeded = op.quantityPieces * coilsPerCap;
                                    const coilProgress = totalCoilsNeeded > 0 ? (producedCoils / totalCoilsNeeded) * 100 : 0;
                                    
                                    const completedCapacitors = Math.floor(producedCoils / coilsPerCap);
                                    const capProgress = op.quantityPieces > 0 ? (completedCapacitors / op.quantityPieces) * 100 : 0;
                                    
                                    // ✅ NOVO: Calcular prioridade e status da janela
                                    const extendedOp = op as any; // Para acessar campos novos
                                    const deadlineLatest = extendedOp.deadlineLatest ? new Date(extendedOp.deadlineLatest) : null;
                                    const deadlineEarliest = extendedOp.deadlineEarliest ? new Date(extendedOp.deadlineEarliest) : null;
                                    const schedulingPriority = extendedOp.schedulingPriority || 0;
                                    
                                    // Calcular dias até deadline
                                    const now = new Date();
                                    const daysToDeadline = deadlineLatest 
                                      ? Math.floor((deadlineLatest.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
                                      : null;
                                    
                                    // Determinar status de urgência
                                    let urgencyStatus: 'normal' | 'warning' | 'critical' | 'overdue' = 'normal';
                                    let urgencyColor = 'bg-gray-500';
                                    let urgencyBorder = 'border-[#333]';
                                    
                                    if (daysToDeadline !== null) {
                                      if (daysToDeadline < 0) {
                                        urgencyStatus = 'overdue';
                                        urgencyColor = 'bg-red-500';
                                        urgencyBorder = 'border-red-500';
                                      } else if (daysToDeadline < 2) {
                                        urgencyStatus = 'critical';
                                        urgencyColor = 'bg-orange-500';
                                        urgencyBorder = 'border-orange-500';
                                      } else if (daysToDeadline < 5) {
                                        urgencyStatus = 'warning';
                                        urgencyColor = 'bg-yellow-500';
                                        urgencyBorder = 'border-yellow-500';
                                      }
                                    }
                                    
                                    return (
                                      <div key={op.id} className={`bg-[#111] p-3 rounded border ${urgencyBorder} hover:border-[#444] transition-colors relative`}>
                                        {/* Indicador de Urgência */}
                                        {urgencyStatus !== 'normal' && (
                                          <div className={`absolute top-0 right-0 w-2 h-2 rounded-full ${urgencyColor} animate-pulse`} 
                                               title={urgencyStatus === 'overdue' ? 'ATRASADO!' : 
                                                      urgencyStatus === 'critical' ? 'CRÍTICO - Menos de 2 dias!' : 
                                                      'ATENÇÃO - Menos de 5 dias!'} />
                                        )}
                                        
                                        <div className="flex justify-between items-start mb-2">
                                          <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs text-[#00ff88] font-bold">{op.orderNumber}</span>
                                            {/* Badge de Prioridade */}
                                            {schedulingPriority > 1500 && (
                                              <span className="text-[8px] px-1 py-0.5 rounded bg-red-500 text-white font-bold animate-pulse">
                                                URGENTE
                                              </span>
                                            )}
                                          </div>
                                          <span className={`text-[10px] px-2 py-0.5 rounded ${
                                            op.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                                            op.status === 'in-progress' ? 'bg-blue-500/20 text-blue-400' :
                                            'bg-gray-500/20 text-gray-400'
                                          }`}>
                                            {op.status === 'planned' ? 'Planejado' :
                                             op.status === 'in-progress' ? 'Em Progresso' :
                                             op.status === 'completed' ? 'Concluído' : op.status}
                                          </span>
                                        </div>
                                        
                                        <div className="space-y-1 text-xs text-[#aaa]">
                                          <div className="flex justify-between">
                                            <span>Quantidade:</span>
                                            <span className="text-white font-mono">{op.quantityPieces} capacitores</span>
                                          </div>
                                          {op.dueDate && (
                                            <div className="flex justify-between">
                                              <span>Entrega Cliente:</span>
                                              <span className="text-white">{new Date(op.dueDate).toLocaleDateString('pt-BR')}</span>
                                            </div>
                                          )}
                                        </div>
                                        
                                        {/* ✅ NOVO: Janela de Produção */}
                                        {deadlineLatest && deadlineEarliest && (
                                          <div className="mt-2 p-2 bg-[#0a0a0a] rounded border border-[#222]">
                                            <div className="text-[10px] text-[#666] mb-1 font-bold uppercase">
                                              Janela de Produção
                                            </div>
                                            <div className="flex items-center gap-2 text-[10px]">
                                              <span className="text-[#888]">De:</span>
                                              <span className="text-emerald-400 font-mono">
                                                {deadlineEarliest.toLocaleDateString('pt-BR')}
                                              </span>
                                              <span className="text-[#444]">→</span>
                                              <span className="text-[#888]">Até:</span>
                                              <span className={`font-mono ${
                                                urgencyStatus === 'overdue' ? 'text-red-400' :
                                                urgencyStatus === 'critical' ? 'text-orange-400' :
                                                urgencyStatus === 'warning' ? 'text-yellow-400' :
                                                'text-blue-400'
                                              }`}>
                                                {deadlineLatest.toLocaleDateString('pt-BR')}
                                              </span>
                                            </div>
                                            
                                            {/* Indicador de dias restantes */}
                                            {daysToDeadline !== null && (
                                              <div className={`mt-1 text-[10px] font-bold ${
                                                urgencyStatus === 'overdue' ? 'text-red-400' :
                                                urgencyStatus === 'critical' ? 'text-orange-400' :
                                                urgencyStatus === 'warning' ? 'text-yellow-400' :
                                                'text-[#666]'
                                              }`}>
                                                {daysToDeadline < 0 
                                                  ? `⚠️ ATRASADO: ${Math.abs(daysToDeadline)} dias!`
                                                  : daysToDeadline === 0
                                                  ? '⏰ HOJE É O DEADLINE!'
                                                  : `⏳ ${daysToDeadline} dias restantes`
                                                }
                                              </div>
                                            )}
                                          </div>
                                        )}

                                        {/* Barra de Progresso - Bobinas */}
                                        <div className="mt-3">
                                          <div className="flex justify-between text-[10px] text-[#888] mb-1">
                                            <span>Bobinas: {producedCoils}/{totalCoilsNeeded}</span>
                                            <span>{Math.round(coilProgress)}%</span>
                                          </div>
                                          <div className="h-1.5 bg-[#222] rounded-full overflow-hidden">
                                            <div 
                                              className={`h-full transition-all duration-500 ${
                                                coilProgress === 100 ? 'bg-blue-400' :
                                                coilProgress > 0 ? 'bg-blue-500' : 'bg-gray-600'
                                              }`}
                                              style={{ width: `${Math.min(coilProgress, 100)}%` }}
                                            />
                                          </div>
                                        </div>

                                        {/* Barra de Progresso - Capacitores */}
                                        <div className="mt-2">
                                          <div className="flex justify-between text-[10px] text-[#888] mb-1">
                                            <span>Capacitores: {completedCapacitors}/{op.quantityPieces}</span>
                                            <span>{Math.round(capProgress)}%</span>
                                          </div>
                                          <div className="h-1.5 bg-[#222] rounded-full overflow-hidden">
                                            <div 
                                              className={`h-full transition-all duration-500 ${
                                                capProgress === 100 ? 'bg-green-500' :
                                                capProgress > 0 ? 'bg-emerald-500' : 'bg-gray-600'
                                              }`}
                                              style={{ width: `${Math.min(capProgress, 100)}%` }}
                                            />
                                          </div>
                                        </div>

                                        {/* Botão Ver Gantt */}
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleSelectOP(op.id!);
                                          }}
                                          className={`mt-3 w-full text-[10px] font-bold py-1.5 rounded transition-colors flex items-center justify-center gap-1 ${
                                            selectedOrderId === op.id
                                              ? 'bg-blue-500 text-white'
                                              : 'bg-[#222] text-[#aaa] hover:bg-[#333] hover:text-white'
                                          }`}
                                        >
                                          <BarChart3 className="w-3 h-3" />
                                          {selectedOrderId === op.id ? 'Selecionado ✓' : 'Ver Gantt'}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Botão Criar OP */}
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  setSelectedProject(project);
                                  setNewOrderQuantity(remaining > 0 ? remaining.toString() : '0');
                                  setShowCreateModal(true); 
                                }}
                                className="w-full bg-[#00ff88] hover:bg-[#00dd77] text-[#1a1a1a] text-xs font-bold py-2.5 rounded flex items-center justify-center gap-2 transition-colors"
                              >
                                <Plus className="w-4 h-4" /> Criar Nova OP
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Coluna Direita: Tabs de Visualização */}
          <div className="flex flex-col h-[calc(100vh-200px)]">
            {/* Tabs */}
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setActiveTab('occupation')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-colors ${
                  activeTab === 'occupation'
                    ? 'bg-[#00ff88] text-[#1a1a1a]'
                    : 'bg-[#2a2a2a] text-white hover:bg-[#333] border border-[#444]'
                }`}
              >
                <Grid3X3 className="w-4 h-4" />
                Grid de Ocupação
              </button>
              <button
                onClick={() => setActiveTab('gantt')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-colors ${
                  activeTab === 'gantt'
                    ? 'bg-[#00ff88] text-[#1a1a1a]'
                    : 'bg-[#2a2a2a] text-white hover:bg-[#333] border border-[#444]'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Gantt por OP
              </button>
            </div>

            {/* Conteúdo da Tab */}
            {activeTab === 'occupation' ? (
              <OccupationGrid 
                onViewGantt={handleViewGantt} 
                schedules={schedules}
                orders={orders}
                projects={projects}
              />
            ) : (
              <div className="bg-[#1e1e1e] rounded-xl border border-[#333] overflow-hidden flex flex-col flex-1">
                <div className="p-4 border-b border-[#333] bg-[#222] flex justify-between items-center">
                  <div>
                    <h2 className="font-bold text-white flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-[#00ff88]" />
                      Cronograma Mensal (Gantt)
                    </h2>
                    <p className="text-xs text-[#666]">
                      {selectedOrderId 
                        ? `Mostrando: ${filteredScheduledOrders[0]?.orderNumber || 'OP Selecionada'}` 
                        : `Visualização de todas as OPs`
                      }
                    </p>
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
                  
                    {selectedOrderId && (
                      <button 
                        onClick={() => setSelectedOrderId(null)}
                        className="text-xs bg-red-500/20 text-red-400 px-3 py-1.5 rounded hover:bg-red-500/30 transition-colors"
                      >
                        ✕ Limpar filtro
                      </button>
                    )}
                    <div className="flex items-center gap-2 text-xs">
                      <div className="w-3 h-3 rounded-full bg-[#00ff88]"></div> Planejado
                    </div>
                  </div>
                </div>

            <div className="flex-1 overflow-auto relative">
              {isRescheduling && (
                <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center">
                  <div className="bg-[#2a2a2a] p-4 rounded-xl flex items-center gap-3 border border-[#333] shadow-2xl">
                    <Loader2 className="w-6 h-6 text-[#00ff88] animate-spin" />
                    <span className="text-white font-medium">Replanejando Cronograma...</span>
                  </div>
                </div>
              )}
              
              <div className="min-w-[1200px]">
                {/* Header dos Dias */}
                <div className="flex border-b border-[#333] sticky top-0 bg-[#222] z-10">
                  <div className="w-48 p-2 text-left text-xs font-bold text-[#888] border-r border-[#333] shrink-0 bg-[#222] sticky left-0 z-20">
                    Posto
                  </div>
                  
                  {/* Container Flexível para Dias */}
                  <div className="flex-1 flex">
                    {calendarDays.map(day => {
                      const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                      const isToday = day.toDateString() === new Date().toDateString();
                      
                      return (
                        <div 
                          key={day.toISOString()} 
                          className={`flex-1 min-w-[40px] p-1 border-r border-[#333] text-center shrink-0 ${
                            isWeekend ? 'bg-[#1a1a1a]' : ''
                          } ${isToday ? 'bg-[#00ff88]/10' : ''}`}
                        >
                          <div className="text-[#666] text-[10px] uppercase">{day.toLocaleDateString('pt-BR', { weekday: 'short' }).substring(0, 3)}</div>
                          <div className={`font-bold text-xs ${
                            isToday ? 'text-[#00ff88]' : 'text-white'
                          }`}>{day.getDate()}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Linhas por Estação */}
                {DEFAULT_STATIONS.map(station => (
                  <div key={station.id} className="flex border-b border-[#333] min-h-[60px] group hover:bg-[#252525] transition-colors">
                    {/* Nome da Estação */}
                    <div className="w-48 p-2 border-r border-[#333] shrink-0 flex flex-col justify-center sticky left-0 bg-[#1e1e1e] group-hover:bg-[#252525] z-10">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${station.color.replace('bg-', 'bg-').split('-')[1] === 'blue' ? 'bg-blue-500' : station.color}`}></div>
                        <span className="text-xs font-medium text-white whitespace-nowrap">{station.name}</span>
                      </div>
                    </div>

                    {/* Colunas dos Dias (Background) e Barras */}
                    {/* Ref para medir largura do container */}
                    <div className="flex-1 flex relative" ref={ganttContainerRef}>
                      {/* Grid Background */}
                      {calendarDays.map(day => {
                        const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                        return (
                          <div 
                            key={day.toISOString()} 
                            className={`flex-1 min-w-[40px] border-r border-[#333/30] h-full shrink-0 ${isWeekend ? 'bg-[#151515]' : ''}`}
                          ></div>
                        );
                      })}

                      {/* Barras de OPs */}
                      <div className="absolute inset-0 top-1 bottom-1">
                        {filteredScheduledOrders.map((order, orderIdx) => {
                           if (!order.isScheduled) return null;
                           
                           const item = order.schedule.find((s: any) => s.stationId === station.id);
                           if (!item) return null;
                           
                           // Verificar se está visível no mês atual
                           const monthStart = calendarDays[0].getTime();
                           const monthDuration = calendarDays.length * 24 * 60 * 60 * 1000;
                           const monthEnd = monthStart + monthDuration;
                           
                           if (item.end < monthStart || item.start > monthEnd) return null;

                           // Calcular posição em PORCENTAGEM
                           const startDiff = Math.max(0, item.start - monthStart);
                           const startPercent = (startDiff / monthDuration) * 100;
                           
                           const durationMs = Math.min(item.end, monthEnd) - Math.max(item.start, monthStart);
                           const widthPercent = (durationMs / monthDuration) * 100;
                           
                           // Dragging Offset (pixels convertidos para %)
                           let dragOffsetPercent = 0;
                           if (draggingOrder && draggingOrder.orderId === order.id && ganttContainerRef.current) {
                             const pxOffset = draggingOrder.currentX - draggingOrder.startX;
                             const containerWidth = ganttContainerRef.current.scrollWidth;
                             dragOffsetPercent = (pxOffset / containerWidth) * 100;
                           }

                           // Posição vertical para empilhar se sobrepor
                           const topOffset = (orderIdx % 4) * 12; 

                           return (
                             <div
                                key={order.id}
                                onMouseDown={(e) => handleMouseDown(e, order.id!, order.start!)}
                                className={`absolute h-8 rounded opacity-90 ${item.color} border border-white/20 flex items-center px-2 shadow-sm hover:z-50 hover:opacity-100 hover:scale-105 transition-all cursor-grab active:cursor-grabbing`}
                                style={{
                                  left: `${Math.max(0, startPercent + dragOffsetPercent)}%`,
                                  width: `${Math.max(widthPercent, 0.5)}%`, // Mínimo de 0.5% para visibilidade
                                  top: `${5 + topOffset}px`,
                                  zIndex: draggingOrder?.orderId === order.id ? 100 : 1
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
            )}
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
