import React, { useEffect, useState } from 'react';
import { AssemblyStation } from '../components/Station/AssemblyStation';
import { Project } from '../types';
import { api } from '../services/api';
import { useStationLogic } from '../hooks/useStationLogic';

// Tipo estendido para incluir contagem da fila
interface ProjectWithQueue extends Project {
  queueCount: number;
}

export function MontagemNucleoStationV2() {
  const logic = useStationLogic();
  const [projects, setProjects] = useState<ProjectWithQueue[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ✅ Busca dados unificados: Projetos Ativos + Fila de Itens
  const fetchData = React.useCallback(async () => {
    try {
      // 1. Buscar todos os projetos ativos e a fila da estação em paralelo
      // ✅ Filtrar fila por OP se houver uma selecionada
      const [activeProjects, queue] = await Promise.all([
        api.projects.getActive(),
        api.stations.getQueue('montagem-nucleo', logic.selectedOP?.id)
      ]);
        
      // 2. Agrupar contagem da fila por ID do projeto
      const queueCounts = (queue as any[]).reduce((acc: Record<string, number>, item: any) => {
        const projectId = item.project_id; // UUID
        acc[projectId] = (acc[projectId] || 0) + 1;
        return acc;
      }, {});

      // 3. Mapear e Filtrar e Buscar Métricas
      const projectsWithMetrics = await Promise.all(activeProjects.map(async (p: Project) => {
        const count = queueCounts[p.id!] || 0;
        
        // Buscar métricas de produção desta estação para calcular porcentagem correta
        let effectiveProducedCoils = 0;
        let effectiveTotalCoils = p.totalCoils || 0;

        try {
            const coilsPerCap = p.specifications.coilsPerCapacitor || 1;
            
            // Buscar produção real (Núcleos)
            // ✅ CORREÇÃO: Usar histórico completo em vez de OPs, pois a produção pode ser registrada sem OP
            const history = await api.production.getHistory({
                stationId: 'montagem-nucleo',
                projectId: `${p.piNumber}-${p.item}`,
                limit: 1000
            });
            
            const producedNucleos = history
                .filter((log: any) => log.action === 'FINISH' && log.quantity > 0)
                .reduce((acc: number, log: any) => acc + (log.quantity || 0), 0);
            
            // ✅ CORREÇÃO: Usar contagem real de NÚCLEOS para exibição "X / Y"
            effectiveProducedCoils = producedNucleos;
            
            // Calcular total de núcleos (container)
            effectiveTotalCoils = Math.ceil((p.totalCoils || 0) / coilsPerCap);
            
        } catch (err) {
            console.error(`Erro ao buscar métricas para ${p.piNumber}`, err);
        }

        return { 
            ...p, 
            queueCount: count,
            producedCoils: effectiveProducedCoils, // Sobrescrever com contagem de núcleos
            totalCoils: effectiveTotalCoils // Sobrescrever com total de núcleos
        } as ProjectWithQueue;
      }));

      // Filtrar projetos que têm fila OU que já têm produção iniciada
      const filtered = projectsWithMetrics.filter(p => p.queueCount > 0 || (p.producedCoils && p.producedCoils > 0));
      
      setProjects(filtered);
    } catch (error) {
      console.error('Erro ao buscar dados:', error);
    } finally {
      setIsLoading(false);
    }
  }, [logic.selectedOP]); // ✅ CORREÇÃO: Adicionar dependência para atualizar fila quando OP mudar

  // ✅ useEffect separado para polling
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const itemsPerContainer = (p: Project) => p.specifications.coilsPerCapacitor;
  
  // ✅ CORREÇÃO FINAL: Sempre buscar o projeto da lista real com queueCount
  const availableItemsCount = (p: Project) => {
    // Buscar o projeto correto na lista de projects (que tem queueCount)
    const projectWithQueue = projects.find(proj => 
      proj.piNumber === p.piNumber && 
      proj.item === p.item
    );
    
    const queueCount = projectWithQueue?.queueCount || 0;
    const coilsPerCapacitor = p.specifications.coilsPerCapacitor;
    const available = Math.floor(queueCount / coilsPerCapacitor);
    
    console.log(`🔢 Calculando disponíveis para ${p.piNumber}-${p.item}:`, {
      foundInList: !!projectWithQueue,
      queueCount,
      coilsPerCapacitor,
      available
    });
    
    return available;
  };

  // ✅ CORREÇÃO: Garantir que sempre passamos o projeto com queueCount da lista real
  const projectsToPass = React.useMemo(() => {
    if (!logic.selectedProject) {
      console.log('❌ Nenhum projeto selecionado');
      return projects;
    }
    
    // Buscar o projeto na lista de projects (que tem queueCount)
    const projectFromList = projects.find(p => 
      p.piNumber === logic.selectedProject?.piNumber && 
      p.item === logic.selectedProject?.item
    );
    
    if (projectFromList) {
      console.log('✅ Projeto encontrado na lista com queueCount:', projectFromList.queueCount);
      return projects; // Projeto já está na lista com queueCount correto
    }
    
    // Se não existe na lista (sessão recuperada antes da fila carregar)
    console.log('🔄 Sessão recuperada: projeto não está na lista ainda, incluindo temporariamente');
    
    // IMPORTANTE: Inicializar com queueCount = 0 para não mostrar disponível até polling atualizar
    const recoveredProject: ProjectWithQueue = {
      ...logic.selectedProject,
      queueCount: 0 // Vai ser atualizado pelo polling em até 10s
    };
    
    return [...projects, recoveredProject];
  }, [projects, logic.selectedProject]);

  return (
    <AssemblyStation 
      title="Montagem do Núcleo" 
      stationId="montagem-nucleo" 
      itemLabel="Bobina"
      containerLabel="Núcleo"
      itemsPerContainer={itemsPerContainer}
      availableItemsCount={availableItemsCount}
      projects={projectsToPass}
      onAssemblyComplete={fetchData}
      logic={logic} // ✅ Injetar lógica externa para manter estado compartilhado
      skipOPSelection={false} // ✅ Exigir seleção de OP na Montagem de Núcleo (Novo Requisito)
      totalIsContainerUnit={true} // ✅ Avisar que totalCoils já representa núcleos
    />
  );
}
