import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Plus, 
  Search, 
  FileText, 
  CheckCircle2, 
  Edit2, 
  Clock,
  LayoutGrid,
  List
} from 'lucide-react';
import { api } from '../services/api';
import { Project } from '../types';
import { useNavigate } from 'react-router-dom';

interface ProjectListProps {
  onBack?: () => void;
}

export function ProjectList({ onBack }: ProjectListProps) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filterStatus, setFilterStatus] = useState<'all' | 'draft' | 'planned' | 'in-progress'>('all');

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await api.projects.getAll();
      setProjects(data);
    } catch (error) {
      console.error('Erro ao carregar projetos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = () => {
    navigate('/register-project');
  };

  const handleEditProject = (id: string) => {
    navigate(`/register-project/${id}`);
  };

  const handleBack = () => {
    if (onBack) onBack();
    else navigate('/');
  };

  const filteredProjects = projects.filter(project => {
    const matchesSearch = 
      project.piNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.model?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === 'all' || project.status === filterStatus;

    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'draft': return 'bg-purple-500 text-white';
      case 'planned': return 'bg-yellow-500 text-black';
      case 'in-progress': return 'bg-blue-500 text-white';
      case 'completed': return 'bg-green-500 text-black';
      default: return 'bg-gray-700 text-gray-300';
    }
  };

  const getStatusLabel = (status: string) => {
    switch(status) {
      case 'draft': return 'ENGENHARIA';
      case 'planned': return 'PLANEJADO';
      case 'in-progress': return 'EM PRODUÇÃO';
      case 'completed': return 'CONCLUÍDO';
      default: return status.toUpperCase();
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] p-6 text-gray-100">
      <div className="max-w-[1920px] mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <button 
              onClick={handleBack} 
              className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors group"
            >
              <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
              <span className="font-medium">Voltar ao Dashboard</span>
            </button>
            <div className="flex items-center gap-4">
              <div className="p-3 bg-[#2a2a2a] rounded-xl border border-[#333]">
                <FileText className="w-8 h-8 text-[#00ff88]" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">Gerenciamento de Projetos</h1>
                <p className="text-[#a0a0a0]">Listagem e edição de projetos técnicos</p>
              </div>
            </div>
          </div>
          
          <button 
            onClick={handleCreateNew}
            className="bg-[#00ff88] text-[#1a1a1a] px-6 py-3 rounded-lg font-bold hover:bg-[#00dd77] transition-colors flex items-center gap-2 shadow-[0_0_15px_rgba(0,255,136,0.3)] hover:shadow-[0_0_20px_rgba(0,255,136,0.5)]"
          >
            <Plus className="w-5 h-5" /> Criar Novo Projeto
          </button>
        </div>

        {/* Filters & Controls */}
        <div className="bg-[#1e1e1e] p-4 rounded-xl border border-[#333] mb-8 flex flex-col md:flex-row gap-4 justify-between items-center">
          <div className="flex-1 w-full md:w-auto flex gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
              <input 
                type="text" 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar por PI, Cliente ou Modelo..."
                className="w-full bg-[#121212] text-white pl-10 pr-4 py-2.5 rounded-lg border border-[#333] focus:border-[#00ff88] focus:outline-none"
              />
            </div>
            
            <select 
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as any)}
              className="bg-[#121212] text-white px-4 py-2.5 rounded-lg border border-[#333] focus:border-[#00ff88] focus:outline-none"
            >
              <option value="all">Todos os Status</option>
              <option value="draft">ENGENHARIA</option>
              <option value="planned">PLANEJADO</option>
              <option value="in-progress">EM PRODUÇÃO</option>
            </select>
          </div>

          <div className="flex bg-[#121212] p-1 rounded-lg border border-[#333]">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-[#333] text-white' : 'text-[#666] hover:text-white'}`}
            >
              <LayoutGrid className="w-5 h-5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-[#333] text-white' : 'text-[#666] hover:text-white'}`}
            >
              <List className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="text-center py-20 text-[#666]">
            <Clock className="w-8 h-8 mx-auto mb-2 animate-spin" />
            <p>Carregando projetos...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="text-center py-20 text-[#666] bg-[#1e1e1e] rounded-xl border border-[#333] border-dashed">
            <p>Nenhum projeto encontrado.</p>
          </div>
        ) : (
          <div className={`grid gap-6 ${viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1'}`}>
            {filteredProjects.map(project => (
              <div 
                key={project.id} 
                onClick={() => handleEditProject(project.id!)}
                className={`bg-[#1e1e1e] border border-[#333] rounded-xl overflow-hidden hover:border-[#00ff88] transition-all cursor-pointer group flex ${viewMode === 'list' ? 'flex-row items-center p-4 gap-6' : 'flex-col'}`}
              >
                {/* Header Card */}
                <div className={`p-4 border-b border-[#333] bg-[#222] flex justify-between items-start ${viewMode === 'list' ? 'border-0 bg-transparent p-0 min-w-[200px]' : ''}`}>
                  <div>
                    <h3 className="font-bold text-white text-lg group-hover:text-[#00ff88] transition-colors">
                      {project.piNumber}-{project.item}
                    </h3>
                    <p className="text-[#888] text-sm">{project.customerName}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-bold uppercase tracking-wide ${getStatusColor(project.status)}`}>
                    {getStatusLabel(project.status)}
                  </span>
                </div>

                {/* Content Card */}
                <div className={`p-4 space-y-3 ${viewMode === 'list' ? 'p-0 flex-1 flex items-center justify-between space-y-0' : ''}`}>
                  <div className={viewMode === 'list' ? 'flex items-center gap-8' : 'space-y-2'}>
                    <div>
                      <span className="text-[#666] text-xs uppercase font-bold block">Modelo</span>
                      <span className="text-white font-mono">{project.model || '-'}</span>
                    </div>
                    <div>
                      <span className="text-[#666] text-xs uppercase font-bold block">Qtd. Programada</span>
                      <span className="text-white font-mono">{project.quantityPieces || project.totalCoils / (project.specifications?.coilsPerCapacitor || 1) || '-'} un</span>
                    </div>
                    {viewMode === 'list' && (
                       <div>
                        <span className="text-[#666] text-xs uppercase font-bold block">Prazo</span>
                        <span className="text-white">
                          {project.targetDate ? new Date(project.targetDate).toLocaleDateString() : '-'}
                        </span>
                      </div>
                    )}
                  </div>

                  {viewMode !== 'list' && (
                    <div className="pt-2 border-t border-[#333] mt-2 flex justify-between items-center">
                      <span className="text-[#666] text-xs">
                        {project.targetDate ? `Entrega: ${new Date(project.targetDate).toLocaleDateString()}` : 'Sem prazo'}
                      </span>
                      <Edit2 className="w-4 h-4 text-[#00ff88] opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  )}

                  {viewMode === 'list' && (
                     <div className="flex items-center gap-4">
                        <Edit2 className="w-5 h-5 text-[#666] group-hover:text-[#00ff88] transition-colors" />
                     </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
