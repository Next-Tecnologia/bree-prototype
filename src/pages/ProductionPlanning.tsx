import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  ArrowLeft,
  Plus,
  Factory,
  ChevronDown,
  ChevronUp,
  Package,
  Settings,
  Trash2
} from 'lucide-react';
import { api } from '../services/api';
import { Project, ProductionOrder } from '../types';
import { useNavigate } from 'react-router-dom';
import { OccupationGrid } from '../components/OccupationGrid';
import { LoadingSpinner } from '../components/LoadingSpinner';

interface ProductionPlanningProps {
  onBack?: () => void;
}

export function ProductionPlanning({ onBack }: ProductionPlanningProps) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [projectOrders, setProjectOrders] = useState<Record<string, ProductionOrder[]>>({});
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  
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
      const [projectsData, ordersData, schedulesData] = await Promise.all([
        api.projects.getAll(),
        api.productionOrders.getAll(),
        api.advancedScheduling.getAllSchedules()
      ]);
      setProjects((projectsData as Project[]).filter((p) => p.status === 'planned' || p.status === 'in-progress'));
      setOrders(ordersData as ProductionOrder[]);
      setSchedules(schedulesData);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    } finally {
      setLoading(false);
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

  const handleDeleteOrder = async (e: React.MouseEvent, orderId: string, orderNumber: string) => {
    e.stopPropagation();
    
    if (!confirm(`Tem certeza que deseja excluir a OP ${orderNumber}?\n\nIsso removerá todos os agendamentos associados e liberará espaço no planejamento.`)) {
      return;
    }

    try {
      await api.productionOrders.delete(orderId);
      
      // Recarregar dados
      await loadData();
      
      // Atualizar lista local de projetos expandidos
      setProjectOrders(prev => {
        const newProjectOrders = { ...prev };
        for (const pid in newProjectOrders) {
          newProjectOrders[pid] = newProjectOrders[pid].filter(o => o.id !== orderId);
        }
        return newProjectOrders;
      });

      // Se a OP excluída estava selecionada, limpar seleção
      if (selectedOrderId === orderId) {
        setSelectedOrderId(null);
      }
      
      // alert('Ordem de Produção excluída com sucesso!');
    } catch (error) {
      console.error('Erro ao excluir OP:', error);
      alert('Erro ao excluir OP');
    }
  };

  const handleBack = () => {
    if (onBack) onBack();
    else navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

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
                <p className="text-[#a0a0a0]">Gestão de Ordens e Cronograma</p>
              </div>
            </div>
          </div>
          
          <div className="flex gap-3">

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

        <div className="grid grid-cols-1 xl:grid-cols-[25%_75%] gap-6">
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
                                    
                                    const isSelected = selectedOrderId === op.id;

                                    return (
                                      <div 
                                        key={op.id} 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedOrderId(isSelected ? null : op.id!);
                                        }}
                                        className={`bg-[#111] p-3 rounded border ${
                                          isSelected ? 'border-[#00ff88] bg-[#00ff88]/5' : urgencyBorder
                                        } hover:border-[#444] transition-colors relative cursor-pointer group`}
                                      >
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
                                          <div className="flex items-center gap-2">
                                            <span className={`text-[10px] px-2 py-0.5 rounded ${
                                              op.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                                              op.status === 'in-progress' ? 'bg-blue-500/20 text-blue-400' :
                                              'bg-gray-500/20 text-gray-400'
                                            }`}>
                                              {op.status === 'planned' ? 'Planejado' :
                                              op.status === 'in-progress' ? 'Em Progresso' :
                                              op.status === 'completed' ? 'Concluído' : op.status}
                                            </span>
                                            
                                            <button 
                                              onClick={(e) => handleDeleteOrder(e, op.id!, op.orderNumber)}
                                              className="p-1 text-[#444] hover:text-red-500 hover:bg-red-500/10 rounded transition-colors"
                                              title="Excluir Ordem de Produção"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          </div>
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
            {/* Conteúdo da Tab */}
              <OccupationGrid 
                schedules={schedules}
                orders={orders}
                projects={projects}
                selectedOrderId={selectedOrderId}
              />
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
