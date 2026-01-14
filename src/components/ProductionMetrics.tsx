import { Activity, Target, Layers, BarChart3, TrendingUp } from 'lucide-react';
import { MetricCard } from './MetricCard';

interface ProductionMetricsProps {
  metrics: {
    averageOEE: number;
    ftt: number;
    totalProduction: number;
    capacitorsAssembled: number; // ✅ NOVO
    activeStations: number;
  } | null;
  wipCount: number;
  loading?: boolean;
}

export function ProductionMetrics({ metrics, wipCount, loading = false }: ProductionMetricsProps) {
  if (loading || !metrics) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="bg-[#1e1e1e] p-6 rounded-2xl border border-[#333] animate-pulse h-32"></div>
        ))}
      </div>
    );
  }

  const { averageOEE, ftt, totalProduction, capacitorsAssembled } = metrics;
  
  // Arredondar valores
  const oee = Math.round(averageOEE || 0);
  const fttValue = Math.round(ftt || 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 h-full">
      
      {/* OEE - The most important Lean Metric */}
      <MetricCard
        title="OEE Global"
        value={`${oee}%`}
        trend={oee >= 85 ? 'up' : 'down'}
        trendValue={oee >= 85 ? 'Meta' : 'Abaixo'}
        trendLabel="Meta: 85%"
        icon={<Activity className="w-5 h-5" />}
        color={oee >= 85 ? 'green' : oee >= 60 ? 'yellow' : 'red'}
      />

      {/* FTT - Quality Metric */}
      <MetricCard
        title="FTT (Qualidade)"
        value={`${fttValue}%`}
        subtext="Peças sem retrabalho"
        icon={<Target className="w-5 h-5" />}
        color={fttValue >= 95 ? 'blue' : 'yellow'}
      />

      {/* WIP - Flow Metric */}
      <MetricCard
        title="WIP (Em Processo)"
        value={wipCount}
        subtext="Unidades na linha"
        trend="neutral"
        trendValue="Estável"
        icon={<Layers className="w-5 h-5" />}
        color="purple"
      />

      {/* ✅ NOVO: Peças Prontas (Pintura) */}
      <MetricCard
        title="Peças Prontas"
        value={totalProduction}
        subtext="Saída da Pintura"
        trend="up"
        trendValue="Hoje"
        icon={<BarChart3 className="w-5 h-5" />}
        color="green"
      />

      {/* ✅ NOVO: Capacitores Montados (Solda Tampa) */}
      <MetricCard
        title="Capacitores Montados"
        value={capacitorsAssembled}
        subtext="Saída da Solda Tampa"
        trend="up"
        trendValue="Hoje"
        icon={<TrendingUp className="w-5 h-5" />}
        color="blue"
      />
    </div>
  );
}
