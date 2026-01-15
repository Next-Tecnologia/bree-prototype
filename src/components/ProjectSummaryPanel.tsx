/**
 * PAINEL DE RESUMO DO PROJETO
 * 
 * Exibe as 4 métricas principais do projeto quando filtrado no dashboard:
 * - % Bobinas Produzidas
 * - Capacitores Aguardando Autoclave
 * - Capacitores Impregnados
 * - Capacitores Prontos
 */

import { useState, useEffect } from 'react';
import { api } from '../services/api';
import type { ProjectSummaryMetrics } from '../types';

interface ProjectSummaryPanelProps {
  projectId: string;
  piNumber: string;
  item: string;
}

interface MetricCardProps {
  label: string;
  value: string;
  color?: string;
}

function MetricCard({ label, value, color = 'text-white' }: MetricCardProps) {
  return (
    <div className="bg-[#2a2a2a] rounded-lg p-4 border border-[#3a3a3a] hover:border-[#00ff88] transition-all">
      <div className="flex flex-col">
        <p className="text-[#888] text-xs uppercase tracking-wide mb-2">{label}</p>
        <p className={`text-2xl font-bold ${color} font-mono`}>{value}</p>
      </div>
    </div>
  );
}

export function ProjectSummaryPanel({ projectId }: ProjectSummaryPanelProps) {
  const [metrics, setMetrics] = useState<ProjectSummaryMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function fetchMetrics() {
      try {
        setLoading(true);
        setError(null);
        const data = await api.projects.getSummaryMetrics(projectId);
        if (mounted) {
          setMetrics(data);
        }
      } catch (err) {
        console.error('Erro ao buscar métricas do projeto:', err);
        if (mounted) {
          setError('Erro ao carregar métricas do projeto');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchMetrics();

    // Auto-refresh a cada 30 segundos
    const interval = setInterval(fetchMetrics, 30000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [projectId]);

  if (loading && !metrics) {
    return (
      <div className="bg-[#1e1e1e] p-6 rounded-xl border border-[#333] animate-pulse">
        <div className="h-8 bg-[#333] rounded w-64 mb-4"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="bg-[#2a2a2a] rounded-lg p-4 h-24"></div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#ff4444]/10 border border-[#ff4444] rounded-xl p-4 flex items-center gap-3">
        <span className="text-[#ff4444] text-xl">⚠️</span>
        <p className="text-[#ff4444]">{error}</p>
      </div>
    );
  }

  if (!metrics) {
    return null;
  }

  return (
    <div className="bg-[#1e1e1e] p-6 rounded-xl border border-[#333] shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold text-white">
          Resumo do Projeto
        </h3>
        {loading && (
          <span className="text-xs text-[#666] flex items-center gap-2">
            <div className="w-2 h-2 bg-[#00ff88] rounded-full animate-pulse"></div>
            Atualizando...
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="BOBINAS PRODUZIDAS"
          value={`${metrics.coilsPercentage.toFixed(1)}%`}
          color="text-[#4da6ff]"
        />
        <MetricCard
          label="CAPACITORES MONTADOS"
          value={`${metrics.assembledPercentage.toFixed(1)}%`}
          color="text-[#ffcc00]"
        />
        <MetricCard
          label="CAPACITORES IMPREGNADOS"
          value={`${metrics.impregnatedPercentage.toFixed(1)}%`}
          color="text-[#00ff88]"
        />
        <MetricCard
          label="CAPACITORES PRONTOS PARA ENTREGA"
          value={`${metrics.readyPercentage.toFixed(1)}%`}
          color="text-[#00ff66]"
        />
      </div>

      {/* Entrega Estimada */}
      {metrics.estimatedDeliveryDate && metrics.daysRemaining !== null && (
        <div className="mt-4 bg-[#252525] rounded-lg p-4 border border-[#3a3a3a]">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-[#888] text-xs uppercase tracking-wide mb-1">ENTREGA ESTIMADA</p>
              <p className="text-[#00ff88] text-lg font-bold font-mono">
                {new Date(metrics.estimatedDeliveryDate).toLocaleDateString('pt-BR')}
                {metrics.daysRemaining > 0 && (
                  <span className="text-[#888] text-sm ml-2">
                    ({metrics.daysRemaining} {metrics.daysRemaining === 1 ? 'dia' : 'dias'})
                  </span>
                )}
              </p>
            </div>
            {metrics.productionRate > 0 && (
              <div className="text-right">
                <p className="text-[#666] text-xs uppercase">RITMO</p>
                <p className="text-white text-sm font-mono">
                  {metrics.productionRate.toFixed(1)} cap/dia
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
