import React from 'react';
import { TrendingUp, Package, Users, Clock } from 'lucide-react';
import { GlobalStationMetrics } from '../../types/multiOperator';

interface GlobalMetricsProps {
  metrics: GlobalStationMetrics;
  stationName: string;
}

/**
 * Componente de Métricas Globais da Estação Multi-Operador
 * Exibe métricas consolidadas de todos os slots
 */
export function GlobalMetrics({ metrics, stationName }: GlobalMetricsProps) {
  
  // Formatar tempo médio
  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${minutes}m ${secs}s`;
  };

  return (
    <div className="bg-gray-900/50 border border-gray-800 rounded-2xl p-4 backdrop-blur-sm">
      {/* Header */}
      <div className="mb-4">
        <h2 className="text-xl font-bold text-white mb-1">{stationName}</h2>
        <p className="text-gray-400 text-xs">Painel de Controle Multi-Operador</p>
      </div>

      {/* Grid de Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* Produção do Dia */}
        <MetricCard
          icon={Package}
          label="Produção Hoje"
          value={metrics.totalProducedToday.toString()}
          unit="núcleos"
          color="blue"
          trend={metrics.totalProducedToday > 0 ? 'up' : 'neutral'}
        />

        {/* Ritmo Atual */}
        <MetricCard
          icon={TrendingUp}
          label="Ritmo Atual"
          value={metrics.currentRate.toFixed(1)}
          unit="núcleos/h"
          color="green"
          trend={metrics.currentRate > 0 ? 'up' : 'neutral'}
        />

        {/* Operadores Ativos */}
        <MetricCard
          icon={Users}
          label="Operadores Ativos"
          value={metrics.activeOperators.toString()}
          unit="ativos"
          color="purple"
          trend="neutral"
        />

        {/* Tempo Médio */}
        <MetricCard
          icon={Clock}
          label="Tempo Médio"
          value={formatTime(metrics.averageTimePerItem)}
          unit="por núcleo"
          color="yellow"
          trend="neutral"
        />

      </div>

      {/* Informação da Fila */}
      <div className="mt-3 pt-3 border-t border-gray-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-gray-400">
            <Package className="w-3 h-3" />
            <span className="text-xs">Fila de Espera</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-xl font-bold text-yellow-500 font-mono">
              {metrics.queueSize}
            </div>
            <div className="text-xs text-gray-500">núcleos</div>
          </div>
        </div>
        
        {/* Barra de Progresso da Fila */}
        <div className="mt-2 h-2 bg-gray-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-yellow-500 to-yellow-600 transition-all duration-500"
            style={{ width: metrics.queueSize > 0 ? '100%' : '0%' }}
          />
        </div>
      </div>
    </div>
  );
}

interface MetricCardProps {
  icon: React.ElementType;
  label: string;
  value: string;
  unit: string;
  color: 'blue' | 'green' | 'purple' | 'yellow';
  trend: 'up' | 'down' | 'neutral';
}

function MetricCard({ icon: Icon, label, value, unit, color, trend }: MetricCardProps) {
  
  const colorClasses = {
    blue: {
      icon: 'text-blue-500',
      value: 'text-blue-400',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/30'
    },
    green: {
      icon: 'text-green-500',
      value: 'text-green-400',
      bg: 'bg-green-500/10',
      border: 'border-green-500/30'
    },
    purple: {
      icon: 'text-purple-500',
      value: 'text-purple-400',
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/30'
    },
    yellow: {
      icon: 'text-yellow-500',
      value: 'text-yellow-400',
      bg: 'bg-yellow-500/10',
      border: 'border-yellow-500/30'
    }
  };

  const colors = colorClasses[color];

  return (
    <div className={`
      ${colors.bg} ${colors.border} 
      border-2 rounded-xl p-3 
      transition-all duration-300 
      hover:scale-105 hover:shadow-lg
    `}>
      <div className="flex items-start justify-between mb-2">
        <Icon className={`w-5 h-5 ${colors.icon}`} />
        {trend === 'up' && (
          <div className="flex items-center gap-1 text-green-500 text-xs">
            <TrendingUp className="w-3 h-3" />
          </div>
        )}
      </div>
      
      <div className="space-y-1">
        <div className={`text-2xl font-bold font-mono ${colors.value} leading-none`}>
          {value}
        </div>
        <div className="text-xs text-gray-500">
          {unit}
        </div>
        <div className="text-xs text-gray-400 font-medium mt-1">
          {label}
        </div>
      </div>
    </div>
  );
}
