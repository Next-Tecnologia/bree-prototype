import React from 'react';
import { Activity, Target, Layers, BarChart3, TrendingUp, AlertTriangle } from 'lucide-react';
import { STATIONS } from '../data/stations';
import { MetricCard } from './MetricCard';

export function ProductionMetrics() {
  // Calculations (Mocked Logic for Lean/Six Sigma Indicators)
  
  // 1. Throughput (Output)
  const totalProcessed = STATIONS.reduce((sum, s) => sum + s.productsProcessedToday, 0);
  
  // 2. Efficiency (Average of all stations)
  const avgEfficiency = Math.round(STATIONS.reduce((sum, s) => sum + (s.efficiency || 0), 0) / STATIONS.length);
  
  // 3. WIP (Work In Process) - Estimate based on active stations + queues
  const activeStations = STATIONS.filter(s => s.status === 'active').length;
  const queueTotal = STATIONS.reduce((sum, s) => sum + (s.queueCount || 0), 0);
  const wipEstimate = activeStations + queueTotal + 42; // Base baseline
  
  // 4. OEE Calculation (Simplified)
  // Availability (Time Running / Total Time) - assumed 95% for demo
  // Performance (Actual Output / Target Output) - mapped to efficiency
  // Quality (Good Units / Total Units) - assumed 98%
  const oee = Math.round((0.95 * (avgEfficiency / 100) * 0.98) * 100);

  // 5. FTT (First Time Through)
  // Inverse of bottleneck/problems
  const bottlenecks = STATIONS.filter(s => s.bottleneck).length;
  const ftt = Math.round(100 - (bottlenecks * 2.5) - 1.5); // Mock algo

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full">
      
      {/* OEE - The most important Lean Metric */}
      <MetricCard
        title="OEE Global"
        value={`${oee}%`}
        trend={oee >= 85 ? 'up' : 'down'}
        trendValue={oee >= 85 ? '+2.1%' : '-1.4%'}
        trendLabel="vs meta (85%)"
        icon={<Activity className="w-5 h-5" />}
        color={oee >= 85 ? 'green' : oee >= 60 ? 'yellow' : 'red'}
      />

      {/* FTT - Quality Metric */}
      <MetricCard
        title="FTT (Qualidade)"
        value={`${ftt}%`}
        subtext="Peças sem retrabalho"
        icon={<Target className="w-5 h-5" />}
        color={ftt >= 95 ? 'blue' : 'yellow'}
      />

      {/* WIP - Flow Metric */}
      <MetricCard
        title="WIP (Em Processo)"
        value={wipEstimate}
        subtext="Unidades na linha"
        trend="neutral"
        trendValue="Estável"
        icon={<Layers className="w-5 h-5" />}
        color="purple"
      />

      {/* Throughput - Output Metric */}
      <MetricCard
        title="Produção Hoje"
        value={totalProcessed}
        trend="up"
        trendValue="+12%"
        trendLabel="vs ontem"
        icon={<BarChart3 className="w-5 h-5" />}
        color="green"
      />
    </div>
  );
}
