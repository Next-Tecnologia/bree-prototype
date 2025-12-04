import React, { useState } from 'react';
import { StationCard } from '../components/StationCard';
import { ProductionMetrics } from '../components/ProductionMetrics';
import { AlertsPanel } from '../components/AlertsPanel';
import { STATIONS, MOCK_ALERTS, MOCK_PROJECTS } from '../data/stations';
import { Filter, X, Calendar } from 'lucide-react';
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
  const filteredStations = STATIONS.filter(station => {
    const matchesStatus = statusFilter === 'all' || station.status === statusFilter;
    const matchesSearch = searchTerm === '' || station.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPiItem = piItemFilter === 'all' || station.currentProduct && station.currentProduct.includes(piItemFilter);
    return matchesStatus && matchesSearch && matchesPiItem;
  });
  const activeFiltersCount = (statusFilter !== 'all' ? 1 : 0) + (searchTerm !== '' ? 1 : 0) + (piItemFilter !== 'all' ? 1 : 0);
  const clearFilters = () => {
    setStatusFilter('all');
    setSearchTerm('');
    setPiItemFilter('all');
  };
  const piItems = Array.from(new Set(MOCK_PROJECTS.map(p => `${p.piNumber}-${p.item}`)));
  return <div className="min-h-screen bg-[#1a1a1a] p-6">
      <div className="max-w-[1800px] mx-auto">
        {/* Header with Logo */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-6">
              <img src="/Bree_principal-RGB.png" alt="Bree" className="h-12" />
              <div className="border-l-2 border-[#3a3a3a] pl-6">
                <h1 className="text-3xl font-bold">Centro de Controle</h1>
                <p className="text-[#a0a0a0] mt-1">
                  Sistema de Apontamento de Produção
                </p>
              </div>
            </div>

            <button onClick={onPlanningClick} className="bg-[#00ff88] text-[#1a1a1a] px-6 py-3 rounded-lg font-bold hover:bg-[#00dd77] transition-colors flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              PLANEJAMENTO
            </button>
          </div>

          {/* Production Metrics */}
          <ProductionMetrics />
        </div>

        {/* Filters */}
        <div className="bg-[#2a2a2a] p-4 rounded-lg mb-6">
          <div className="flex items-start gap-4">
            <Filter className="w-5 h-5 text-[#00ff88] mt-6" />
            <div className="flex-1">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                <div>
                  <label className="text-[#a0a0a0] text-xs mb-2 block">
                    Buscar Posto
                  </label>
                  <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Digite o nome do posto..." className="w-full bg-[#1a1a1a] text-white px-4 py-2 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none text-sm" />
                </div>
                <div>
                  <label className="text-[#a0a0a0] text-xs mb-2 block">
                    Filtrar por Status
                  </label>
                  <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-full bg-[#1a1a1a] text-white px-4 py-2 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none text-sm">
                    <option value="all">Todos os Status</option>
                    <option value="active">Ativos</option>
                    <option value="idle">Ociosos</option>
                    <option value="waiting">Aguardando</option>
                  </select>
                </div>
                <div>
                  <label className="text-[#a0a0a0] text-xs mb-2 block">
                    Filtrar por PI-Item
                  </label>
                  <select value={piItemFilter} onChange={e => setPiItemFilter(e.target.value)} className="w-full bg-[#1a1a1a] text-white px-4 py-2 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none text-sm font-mono">
                    <option value="all">Todos os Projetos</option>
                    {piItems.map(piItem => <option key={piItem} value={piItem}>
                        {piItem}
                      </option>)}
                  </select>
                </div>
              </div>

              {activeFiltersCount > 0 && <div className="flex items-center gap-2">
                  <span className="text-[#a0a0a0] text-xs">
                    {activeFiltersCount} filtro(s) ativo(s)
                  </span>
                  <button onClick={clearFilters} className="text-[#00ff88] hover:text-[#00dd77] text-xs flex items-center gap-1 transition-colors">
                    <X className="w-3 h-3" />
                    Limpar filtros
                  </button>
                </div>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Stations Grid */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold">Postos de Trabalho</h2>
              <div className="text-[#a0a0a0] text-sm">
                {filteredStations.length} de {STATIONS.length} postos
              </div>
            </div>
            {filteredStations.length === 0 ? <div className="bg-[#2a2a2a] p-12 rounded-lg text-center">
                <Filter className="w-12 h-12 text-[#4a4a4a] mx-auto mb-4" />
                <div className="text-[#a0a0a0] mb-2">
                  Nenhum posto encontrado com os filtros aplicados
                </div>
                <button onClick={clearFilters} className="text-[#00ff88] hover:text-[#00dd77] text-sm transition-colors">
                  Limpar filtros
                </button>
              </div> : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredStations.map(station => <StationCard key={station.id} station={station} onClick={() => onStationClick(station.id)} />)}
              </div>}
          </div>

          {/* Alerts Panel */}
          <div>
            <AlertsPanel alerts={MOCK_ALERTS} />
          </div>
        </div>
      </div>
    </div>;
}