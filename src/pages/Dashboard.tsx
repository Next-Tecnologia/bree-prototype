import React, { useState } from 'react';
import { StationCard } from '../components/StationCard';
import { ProductionMetrics } from '../components/ProductionMetrics';
import { ProductionTrendChart } from '../components/ProductionTrendChart';
import { AlertsPanel } from '../components/AlertsPanel';
import { STATIONS, MOCK_ALERTS, MOCK_PROJECTS } from '../data/stations';
import { Filter, X, Calendar, Search, SlidersHorizontal, AlertOctagon } from 'lucide-react';

interface DashboardProps {
  onStationClick: (stationId: string) => void;
  onPlanningClick: () => void;
}

export function Dashboard({
  onStationClick,
  onPlanningClick
}: DashboardProps) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [piItemFilter, setPiItemFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'bottlenecks'>('grid');

  const filteredStations = STATIONS.filter(station => {
    const matchesStatus = statusFilter === 'all' || station.status === statusFilter;
    const matchesSearch = searchTerm === '' || station.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPiItem = piItemFilter === 'all' || (station.currentProduct && station.currentProduct.includes(piItemFilter));
    
    // Bottleneck view filter
    if (viewMode === 'bottlenecks') {
      return (matchesStatus && matchesSearch && matchesPiItem) && station.bottleneck;
    }
    
    return matchesStatus && matchesSearch && matchesPiItem;
  });

  const activeFiltersCount = (statusFilter !== 'all' ? 1 : 0) + (searchTerm !== '' ? 1 : 0) + (piItemFilter !== 'all' ? 1 : 0);
  
  const clearFilters = () => {
    setStatusFilter('all');
    setSearchTerm('');
    setPiItemFilter('all');
  };

  const piItems = Array.from(new Set(MOCK_PROJECTS.map(p => `${p.piNumber}-${p.item}`)));

  return (
    <div className="min-h-screen bg-[#121212] p-6 font-sans text-gray-100">
      <div className="max-w-[1920px] mx-auto space-y-8">
        
        {/* Header Section */}
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-[#333]">
          <div className="flex items-center gap-6">
            <img src="/Bree_principal-RGB.png" alt="Bree" className="h-10 opacity-90" />
            <div className="h-10 w-px bg-[#333]" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Centro de Controle</h1>
              <div className="flex items-center gap-2 text-sm text-[#888]">
                <span className="w-2 h-2 rounded-full bg-[#00ff88] animate-pulse" />
                Sistema Online • Turno 1
              </div>
            </div>
          </div>

          <div className="flex gap-3">
             <button 
               onClick={onPlanningClick} 
               className="bg-[#2a2a2a] hover:bg-[#333] text-white px-5 py-2.5 rounded-lg font-medium transition-all flex items-center gap-2 border border-[#444] hover:border-[#666]"
             >
              <Calendar className="w-4 h-4" />
              Planejamento
            </button>
          </div>
        </header>

        {/* KPIs & Charts Section */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="space-y-6">
            <ProductionMetrics />
          </div>
          <div>
            <ProductionTrendChart />
          </div>
        </div>

        {/* Controls & Filters Bar */}
        <section className="bg-[#1e1e1e] p-4 rounded-xl border border-[#333] flex flex-col xl:flex-row gap-4 justify-between items-start xl:items-center shadow-lg">
          
          {/* Search & Basic Filters */}
          <div className="flex-1 flex flex-col md:flex-row gap-4 w-full xl:w-auto">
             <div className="relative group w-full md:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666] group-focus-within:text-[#00ff88] transition-colors" />
                <input 
                  type="text" 
                  value={searchTerm} 
                  onChange={e => setSearchTerm(e.target.value)} 
                  placeholder="Buscar posto..." 
                  className="w-full bg-[#121212] text-white pl-10 pr-4 py-2.5 rounded-lg border border-[#333] focus:border-[#00ff88] focus:outline-none transition-all placeholder-gray-600" 
                />
             </div>

             <div className="flex gap-2 w-full md:w-auto overflow-x-auto">
               <select 
                 value={statusFilter} 
                 onChange={e => setStatusFilter(e.target.value)} 
                 className="bg-[#121212] text-white px-4 py-2.5 rounded-lg border border-[#333] focus:border-[#00ff88] focus:outline-none cursor-pointer hover:border-[#555] min-w-[140px]"
               >
                 <option value="all">Todos Status</option>
                 <option value="active">Em Operação</option>
                 <option value="waiting">Aguardando</option>
                 <option value="idle">Parado</option>
               </select>

               <select 
                 value={piItemFilter} 
                 onChange={e => setPiItemFilter(e.target.value)} 
                 className="bg-[#121212] text-white px-4 py-2.5 rounded-lg border border-[#333] focus:border-[#00ff88] focus:outline-none cursor-pointer hover:border-[#555] font-mono min-w-[160px]"
               >
                 <option value="all">Todos Projetos</option>
                 {piItems.map(piItem => (
                   <option key={piItem} value={piItem}>{piItem}</option>
                 ))}
               </select>
             </div>
          </div>

          {/* View Toggles */}
          <div className="flex items-center gap-3 w-full xl:w-auto border-t xl:border-t-0 border-[#333] pt-4 xl:pt-0">
             <div className="flex bg-[#121212] p-1 rounded-lg border border-[#333]">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${
                    viewMode === 'grid' 
                    ? 'bg-[#333] text-white shadow-sm' 
                    : 'text-[#888] hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Grid
                </button>
                <button
                  onClick={() => setViewMode('bottlenecks')}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${
                    viewMode === 'bottlenecks' 
                    ? 'bg-[#333] text-[#ff4444] shadow-sm' 
                    : 'text-[#888] hover:text-[#ff4444]'
                  }`}
                >
                  <AlertOctagon className="w-4 h-4" />
                  Gargalos
                </button>
             </div>

             {activeFiltersCount > 0 && (
                <button 
                  onClick={clearFilters} 
                  className="text-[#ff4444] hover:bg-[#ff4444]/10 px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2"
                >
                  <X className="w-4 h-4" />
                  Limpar
                </button>
             )}
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
          
          {/* Main Grid */}
          <div className="xl:col-span-3 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                {viewMode === 'bottlenecks' ? (
                  <>
                    <AlertOctagon className="w-6 h-6 text-[#ff4444]" />
                    <span className="text-[#ff4444]">Postos Críticos (Gargalos)</span>
                  </>
                ) : (
                  <>
                    <SlidersHorizontal className="w-6 h-6 text-[#00ff88]" />
                    Linha de Produção
                  </>
                )}
              </h2>
              <span className="text-[#666] text-sm font-mono">
                {filteredStations.length} posto(s) listado(s)
              </span>
            </div>

            {filteredStations.length === 0 ? (
              <div className="bg-[#1e1e1e] border-2 border-dashed border-[#333] rounded-2xl p-16 text-center">
                <Filter className="w-16 h-16 text-[#333] mx-auto mb-4" />
                <h3 className="text-xl font-bold text-[#666] mb-2">Nenhum posto encontrado</h3>
                <p className="text-[#555] mb-6">Tente ajustar os filtros de busca</p>
                <button onClick={clearFilters} className="text-[#00ff88] hover:underline">
                  Limpar todos os filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-3 gap-6">
                {filteredStations.map(station => (
                  <div key={station.id} className="h-[280px]">
                    <StationCard 
                      station={station} 
                      onClick={() => onStationClick(station.id)} 
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar (Alerts) */}
          <div className="xl:col-span-1">
            <div className="sticky top-6">
               <div className="mb-6 flex flex-wrap gap-4 items-center bg-[#1e1e1e] p-3 rounded-lg border border-[#333]">
                  <div className="flex items-center gap-2">
                     <div className="w-2 h-2 rounded-full bg-[#00ff88] shadow-[0_0_8px_rgba(0,255,136,0.4)]"></div>
                     <span className="text-xs text-[#888]">Normal</span>
                  </div>
                  <div className="flex items-center gap-2">
                     <div className="w-2 h-2 rounded-full bg-[#0066ff]"></div>
                     <span className="text-xs text-[#888]">Bom</span>
                  </div>
                  <div className="flex items-center gap-2">
                     <div className="w-2 h-2 rounded-full bg-[#ffd700]"></div>
                     <span className="text-xs text-[#888]">Atenção</span>
                  </div>
                  <div className="flex items-center gap-2">
                     <div className="w-2 h-2 rounded-full bg-[#ff4444]"></div>
                     <span className="text-xs text-[#888]">Crítico</span>
                  </div>
               </div>
               <AlertsPanel alerts={MOCK_ALERTS} />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
