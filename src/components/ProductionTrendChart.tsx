import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';

interface TrendData {
  date: string;
  production: number;
  defects: number;
  oee: number;
}

interface ProductionTrendChartProps {
  trend: TrendData[];
  loading?: boolean;
}

export function ProductionTrendChart({ trend, loading = false }: ProductionTrendChartProps) {
  // Processar dados para o gráfico
  const chartData = (trend || []).map(item => {
    const date = new Date(item.date);
    const day = date.getDate();
    const month = date.toLocaleString('pt-BR', { month: 'short' });
    
    // Meta fixa de exemplo (poderia vir do backend)
    const meta = 60; 

    return {
      name: `${day}/${month}`,
      producao: item.production,
      meta: meta
    };
  });

  if (loading) {
    return (
      <div className="bg-[#1e1e1e] p-6 rounded-2xl border border-[#333] shadow-sm h-full animate-pulse">
        <div className="h-6 w-1/3 bg-[#333] mb-6 rounded"></div>
        <div className="h-[200px] w-full bg-[#333] rounded"></div>
      </div>
    );
  }

  return (
    <div className="bg-[#1e1e1e] p-6 rounded-2xl border border-[#333] shadow-sm h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#00ff88]" />
            Tendência de Produção
          </h3>
          <p className="text-sm text-[#888] mt-1">Últimos 30 dias</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#00ff88]/20 border border-[#00ff88]"></div>
            <span className="text-[#ccc]">Realizado</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#9933ff]/20 border border-[#9933ff] border-dashed"></div>
            <span className="text-[#888]">Meta</span>
          </div>
        </div>
      </div>

      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorProducao" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00ff88" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="#00ff88" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
            <XAxis 
              dataKey="name" 
              stroke="#666" 
              fontSize={10} 
              tickLine={false} 
              axisLine={false} 
              interval="preserveStartEnd"
            />
            <YAxis 
              stroke="#666" 
              fontSize={10} 
              tickLine={false} 
              axisLine={false} 
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: '#252525', 
                borderColor: '#333', 
                borderRadius: '8px',
                color: '#fff' 
              }}
              itemStyle={{ color: '#ccc' }}
            />
            <Area 
              type="monotone" 
              dataKey="producao" 
              stroke="#00ff88" 
              strokeWidth={2}
              fillOpacity={1} 
              fill="url(#colorProducao)" 
            />
            <Area 
              type="monotone" 
              dataKey="meta" 
              stroke="#9933ff" 
              strokeDasharray="5 5" 
              fill="none" 
              strokeWidth={2} 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
