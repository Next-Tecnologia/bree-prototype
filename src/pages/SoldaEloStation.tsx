import React, { useState, useEffect } from 'react';
import { WeldingStation } from '../components/Station/WeldingStation';
import { Project } from '../types';
import { api } from '../services/api';

export function SoldaEloStationV2() {
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Buscar projetos ativos
        const activeProjects = await api.projects.getActive();
        
        // Filtrar apenas projetos que requerem solda de elo
        const filteredProjects = activeProjects.filter((p: Project) => p.specifications.hasFuseLink);
        
        // ✅ NOTA: O filtro de fila por OP é feito automaticamente no WeldingStation
        // quando ele consulta api.stations.getQueue com o selectedOP?.id

        // Buscar métricas de produção para cada projeto
        const projectsWithMetrics = await Promise.all(filteredProjects.map(async (p: Project) => {
          let effectiveProducedCoils = 0;
          try {
            // Buscar histórico de produção desta estação
            const history = await api.production.getHistory({
              stationId: 'solda-elo',
              projectId: `${p.piNumber}-${p.item}`,
              limit: 1000
            });
            
            // Calcular total produzido (Bobinas Soldadas)
            const produced = history
              .filter((log: any) => log.action === 'FINISH' && log.quantity > 0)
              .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
            
            effectiveProducedCoils = produced;
          } catch (e) {
            console.error(`Erro ao buscar métricas para ${p.piNumber}`, e);
          }

          // Retornar projeto com métricas atualizadas
          // producedCoils: Sobrescrito com a produção desta estação
          // totalCoils: Mantido original (Total de Bobinas do projeto)
          return {
            ...p,
            producedCoils: effectiveProducedCoils
          };
        }));
        
        setProjects(projectsWithMetrics);
      } catch (error) {
        console.error('Erro ao buscar dados:', error);
      }
    };
    
    fetchData();
    
    // Atualizar periodicamente
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <WeldingStation 
      title="Solda Elo Fusível" 
      stationId="solda-elo" 
      inputLabel="Código da Bobina"
      unitLabel="bobinas"
      projects={projects} // ✅ Passar projetos com métricas calculadas
      requireManualStart={true}
    />
  );
}
