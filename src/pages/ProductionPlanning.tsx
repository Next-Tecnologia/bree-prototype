import React, { useMemo, useState } from 'react';
import { Calendar, Clock, AlertTriangle, CheckCircle, TrendingUp, ArrowLeft } from 'lucide-react';
import { Project, ProductionSchedule, StationScheduleItem } from '../types';
interface ProductionPlanningProps {
  onBack: () => void;
}
const HOURS_PER_SHIFT = 8;
const SHIFTS_PER_DAY = 2;
// Mock station processing times (minutes per unit)
const STATION_TIMES: Record<string, {
  name: string;
  timePerUnit: number;
}> = {
  bobinagem: {
    name: 'Bobinagem',
    timePerUnit: 12
  },
  'solda-elo': {
    name: 'Solda do Elo',
    timePerUnit: 8
  },
  'montagem-nucleo': {
    name: 'Montagem Núcleo',
    timePerUnit: 15
  },
  'solda-aluminio': {
    name: 'Solda Alumínio',
    timePerUnit: 60
  },
  'montagem-caixa': {
    name: 'Montagem Caixa',
    timePerUnit: 18
  },
  'teste-seco': {
    name: 'Teste a Seco',
    timePerUnit: 5
  },
  'solda-tampa': {
    name: 'Solda Tampa',
    timePerUnit: 7
  },
  autoclave: {
    name: 'Autoclave',
    timePerUnit: 45
  },
  estufa: {
    name: 'Estufa',
    timePerUnit: 360
  },
  laboratorio: {
    name: 'Laboratório',
    timePerUnit: 20
  },
  pintura: {
    name: 'Pintura',
    timePerUnit: 25
  },
  embalagem: {
    name: 'Embalagem',
    timePerUnit: 10
  }
};
const MOCK_PLANNED_PROJECTS: Project[] = [{
  piNumber: '55879',
  item: '01',
  customerName: 'Eletro Sul Ltda',
  model: 'C-440V-50kVAr',
  totalCoils: 1000,
  producedCoils: 0,
  coilsWithFuseLink: 0,
  specifications: {
    voltage: '440V',
    capacitance: '50 kVAr',
    coilsPerCapacitor: 6,
    hasFuseLink: true
  },
  startDate: new Date(),
  status: 'planned',
  deliveryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  quantity: 50
}, {
  piNumber: '56200',
  item: '03',
  customerName: 'Indústria Moderna S.A.',
  model: 'C-380V-40kVAr',
  totalCoils: 600,
  producedCoils: 0,
  coilsWithFuseLink: 0,
  specifications: {
    voltage: '380V',
    capacitance: '40 kVAr',
    coilsPerCapacitor: 5,
    hasFuseLink: true
  },
  startDate: new Date(),
  status: 'planned',
  deliveryDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
  quantity: 30
}];
export function ProductionPlanning({
  onBack
}: ProductionPlanningProps) {
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const calculateSchedule = (project: Project, start: Date): ProductionSchedule | null => {
    if (!project.quantity) return null;
    const stationSchedules: StationScheduleItem[] = [];
    let currentDate = new Date(start);
    // Calculate for each station in sequence
    const stationOrder = Object.keys(STATION_TIMES);
    for (const stationId of stationOrder) {
      const station = STATION_TIMES[stationId];
      const totalMinutes = station.timePerUnit * project.quantity;
      const totalHours = totalMinutes / 60;
      const shiftsNeeded = Math.ceil(totalHours / HOURS_PER_SHIFT);
      const daysNeeded = Math.ceil(shiftsNeeded / SHIFTS_PER_DAY);
      const endDate = new Date(currentDate);
      endDate.setDate(endDate.getDate() + daysNeeded);
      const capacityPerShift = HOURS_PER_SHIFT * 60 / station.timePerUnit;
      const capacityUsed = project.quantity / capacityPerShift / shiftsNeeded * 100;
      stationSchedules.push({
        stationId,
        stationName: station.name,
        startDate: new Date(currentDate),
        endDate: new Date(endDate),
        shiftsRequired: shiftsNeeded,
        capacityUsed: Math.min(capacityUsed, 100)
      });
      currentDate = new Date(endDate);
    }
    const estimatedEnd = stationSchedules[stationSchedules.length - 1].endDate;
    const deliveryDate = project.deliveryDate || new Date();
    const daysUntilDelivery = Math.floor((deliveryDate.getTime() - estimatedEnd.getTime()) / (1000 * 60 * 60 * 24));
    const conflicts: any[] = [];
    if (daysUntilDelivery < 0) {
      conflicts.push({
        stationId: 'all',
        date: estimatedEnd,
        reason: `Entrega atrasada em ${Math.abs(daysUntilDelivery)} dias`,
        severity: 'high'
      });
    }
    return {
      id: `${project.piNumber}-${project.item}`,
      projectId: `${project.piNumber}-${project.item}`,
      projectName: project.model,
      customerName: project.customerName,
      quantity: project.quantity,
      deliveryDate: deliveryDate,
      suggestedStartDate: start,
      estimatedEndDate: estimatedEnd,
      stationSchedules,
      status: 'planned',
      conflicts
    };
  };
  const schedule = useMemo(() => {
    if (!selectedProject) return null;
    return calculateSchedule(selectedProject, new Date(startDate));
  }, [selectedProject, startDate]);
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short'
    });
  };
  const getDaysUntilDelivery = () => {
    if (!schedule) return 0;
    return Math.floor((schedule.deliveryDate.getTime() - schedule.estimatedEndDate.getTime()) / (1000 * 60 * 60 * 24));
  };
  const getStatusColor = (days: number) => {
    if (days < 0) return 'text-[#ff4444]';
    if (days < 7) return 'text-[#ffd700]';
    return 'text-[#00ff88]';
  };
  return <div className="min-h-screen bg-[#1a1a1a] p-6">
      <div className="max-w-[1800px] mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button onClick={onBack} className="flex items-center gap-2 text-[#a0a0a0] hover:text-white mb-4 transition-colors">
            <ArrowLeft className="w-5 h-5" />
            <span className="font-medium">Voltar ao Dashboard</span>
          </button>

          <div className="flex items-center gap-6">
            <img src="/Bree_principal-RGB.png" alt="Bree" className="h-12" />
            <div className="border-l-2 border-[#3a3a3a] pl-6">
              <h1 className="text-3xl font-bold">Planejamento de Produção</h1>
              <p className="text-[#a0a0a0] mt-1">
                Cronograma inteligente com análise de capacidade
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Project Selection */}
          <div className="space-y-6">
            <div className="bg-[#2a2a2a] p-6 rounded-lg">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Calendar className="w-6 h-6 text-[#00ff88]" />
                Selecionar Projeto
              </h2>

              <div className="space-y-3">
                {MOCK_PLANNED_PROJECTS.map(project => <button key={`${project.piNumber}-${project.item}`} onClick={() => setSelectedProject(project)} className={`w-full p-4 rounded-lg text-left transition-all border-2 ${selectedProject?.piNumber === project.piNumber && selectedProject?.item === project.item ? 'bg-[#00ff88] bg-opacity-10 border-[#00ff88]' : 'bg-[#1a1a1a] border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-white font-bold font-mono">
                        {project.piNumber}-{project.item}
                      </div>
                      <div className="text-[#00ff88] text-sm font-bold">
                        {project.quantity} unid.
                      </div>
                    </div>
                    <div className="text-[#a0a0a0] text-sm mb-1">
                      {project.customerName}
                    </div>
                    <div className="text-white text-sm mb-2">
                      {project.model}
                    </div>
                    <div className="text-xs text-[#a0a0a0]">
                      Entrega:{' '}
                      {project.deliveryDate?.toLocaleDateString('pt-BR')}
                    </div>
                  </button>)}
              </div>
            </div>

            {selectedProject && <div className="bg-[#2a2a2a] p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Data de Início</h2>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none" />
                <div className="mt-4 text-[#a0a0a0] text-sm">
                  O sistema calculará automaticamente o melhor cronograma
                  considerando a capacidade de cada posto.
                </div>
              </div>}
          </div>

          {/* Right Column - Schedule Display */}
          <div className="lg:col-span-2 space-y-6">
            {!schedule ? <div className="bg-[#2a2a2a] p-12 rounded-lg text-center">
                <Calendar className="w-16 h-16 text-[#4a4a4a] mx-auto mb-4" />
                <div className="text-[#a0a0a0] text-lg">
                  Selecione um projeto para visualizar o cronograma
                </div>
              </div> : <>
                {/* Summary Cards */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-[#2a2a2a] p-4 rounded-lg border-l-4 border-[#00ff88]">
                    <div className="text-[#a0a0a0] text-sm mb-1">
                      Início Sugerido
                    </div>
                    <div className="text-white font-bold text-lg">
                      {schedule.suggestedStartDate.toLocaleDateString('pt-BR')}
                    </div>
                  </div>

                  <div className="bg-[#2a2a2a] p-4 rounded-lg border-l-4 border-[#0066ff]">
                    <div className="text-[#a0a0a0] text-sm mb-1">
                      Previsão de Término
                    </div>
                    <div className="text-white font-bold text-lg">
                      {schedule.estimatedEndDate.toLocaleDateString('pt-BR')}
                    </div>
                  </div>

                  <div className={`bg-[#2a2a2a] p-4 rounded-lg border-l-4 ${getDaysUntilDelivery() < 0 ? 'border-[#ff4444]' : getDaysUntilDelivery() < 7 ? 'border-[#ffd700]' : 'border-[#00ff88]'}`}>
                    <div className="text-[#a0a0a0] text-sm mb-1">
                      Margem p/ Entrega
                    </div>
                    <div className={`font-bold text-lg ${getStatusColor(getDaysUntilDelivery())}`}>
                      {getDaysUntilDelivery() >= 0 ? '+' : ''}
                      {getDaysUntilDelivery()} dias
                    </div>
                  </div>
                </div>

                {/* Conflicts/Alerts */}
                {schedule.conflicts && schedule.conflicts.length > 0 && <div className="bg-[#ff4444] bg-opacity-10 border-2 border-[#ff4444] p-4 rounded-lg">
                    <div className="flex items-center gap-3">
                      <AlertTriangle className="w-6 h-6 text-[#ff4444]" />
                      <div>
                        <div className="text-[#ff4444] font-bold">
                          Atenção: Conflitos Detectados
                        </div>
                        {schedule.conflicts.map((conflict, i) => <div key={i} className="text-[#a0a0a0] text-sm mt-1">
                            • {conflict.reason}
                          </div>)}
                      </div>
                    </div>
                  </div>}

                {/* Gantt Chart */}
                <div className="bg-[#2a2a2a] p-6 rounded-lg">
                  <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                    <TrendingUp className="w-6 h-6 text-[#00ff88]" />
                    Cronograma de Produção
                  </h2>

                  <div className="space-y-3">
                    {schedule.stationSchedules.map((item, index) => {
                  const duration = Math.ceil((item.endDate.getTime() - item.startDate.getTime()) / (1000 * 60 * 60 * 24));
                  return <div key={item.stationId} className="relative">
                          <div className="flex items-center gap-4 mb-2">
                            <div className="w-40 text-white font-medium text-sm">
                              {item.stationName}
                            </div>
                            <div className="flex-1 bg-[#1a1a1a] rounded-lg h-12 relative overflow-hidden">
                              <div className="absolute top-0 left-0 h-full bg-gradient-to-r from-[#00ff88] to-[#00dd77] rounded-lg flex items-center justify-between px-4" style={{
                          width: `${Math.min(item.capacityUsed, 100)}%`
                        }}>
                                <span className="text-[#1a1a1a] font-bold text-sm">
                                  {formatDate(item.startDate)}
                                </span>
                                <span className="text-[#1a1a1a] font-bold text-sm">
                                  {formatDate(item.endDate)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-4 ml-44">
                            <div className="flex items-center gap-2 text-xs text-[#a0a0a0]">
                              <Clock className="w-3 h-3" />
                              {item.shiftsRequired} turnos ({duration} dias)
                            </div>
                            <div className="text-xs text-[#a0a0a0]">
                              Capacidade: {Math.round(item.capacityUsed)}%
                            </div>
                          </div>
                        </div>;
                })}
                  </div>
                </div>

                {/* Station Details */}
                <div className="bg-[#2a2a2a] p-6 rounded-lg">
                  <h2 className="text-xl font-bold mb-4">Detalhes por Posto</h2>
                  <div className="grid grid-cols-2 gap-4">
                    {schedule.stationSchedules.map(item => <div key={item.stationId} className="bg-[#1a1a1a] p-4 rounded-lg">
                        <div className="text-white font-bold mb-2">
                          {item.stationName}
                        </div>
                        <div className="space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-[#a0a0a0]">Turnos:</span>
                            <span className="text-white font-mono">
                              {item.shiftsRequired}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#a0a0a0]">Capacidade:</span>
                            <span className="text-[#00ff88] font-bold">
                              {Math.round(item.capacityUsed)}%
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#a0a0a0]">Período:</span>
                            <span className="text-white text-xs">
                              {formatDate(item.startDate)} -{' '}
                              {formatDate(item.endDate)}
                            </span>
                          </div>
                        </div>
                      </div>)}
                  </div>
                </div>

                {/* Action Button */}
                <button className="w-full bg-[#00ff88] text-[#1a1a1a] py-6 rounded-lg font-bold text-xl hover:bg-[#00dd77] transition-colors flex items-center justify-center gap-3">
                  <CheckCircle className="w-6 h-6" />
                  CONFIRMAR PLANEJAMENTO
                </button>
              </>}
          </div>
        </div>
      </div>
    </div>;
}