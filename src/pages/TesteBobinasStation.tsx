import { useState, useEffect } from 'react';
import { CoilTestingStation } from '../components/Station/CoilTestingStation';
import { Project } from '../types';
import { api } from '../services/api';

export function TesteBobinasStation() {
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Buscar projetos ativos
        const activeProjects = await api.projects.getActive();
        
        // Buscar métricas de produção para cada projeto para este posto
        const projectsWithMetrics = await Promise.all(activeProjects.map(async (p: Project) => {
          let effectiveProducedCoils = 0;
          try {
            // Buscar histórico de produção desta estação
            const history = await api.production.getHistory({
              stationId: 'teste-bobinas',
              projectId: `${p.piNumber}-${p.item}`,
              limit: 1000
            });
            
            // Calcular total produzido (Bobinas Testadas - OK + NOK)
            // Filtramos apenas FINISH para contar tentativas finalizadas
            const produced = history
              .filter((log: any) => log.action === 'FINISH' && log.quantity > 0)
              .reduce((sum: number, log: any) => sum + (log.quantity || 0), 0);
            
            effectiveProducedCoils = produced;
          } catch (e) {
            console.error(`Erro ao buscar métricas para ${p.piNumber}`, e);
          }

          // Retornar projeto com métricas atualizadas
          // producedCoils: Sobrescrito com a produção desta estação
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
    <CoilTestingStation 
      title="Teste de Bobinas" 
      stationId="teste-bobinas" 
      inputLabel="Bobina"
      unitLabel="bobinas"
      projects={projects}
    />
  );
}
