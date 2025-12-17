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

  // ✅ Extrair fetchQueue para poder chamar externamente via callback
  const fetchQueue = React.useCallback(async () => {
    try {
      const queue = await api.stations.getQueue('montagem-nucleo');
        
      console.log('📦 Fila recebida:', queue.length, 'bobinas');
        
      // Agrupar itens por projeto
      const grouped = (queue as any[]).reduce((acc: Record<string, ProjectWithQueue>, item: any) => {
        const key = item.project_id;
        
        if (!acc[key]) {
          // Transformar snake_case do backend para camelCase do frontend
          const p = item.project;
          acc[key] = {
            piNumber: p.pi_number,
            item: p.item,
            customerName: p.customer_name,
            model: p.model,
            totalCoils: p.total_coils || 0, 
            producedCoils: p.produced_coils || 0,
            coilsWithFuseLink: 0,
            specifications: {
              voltage: '',
              capacitance: '',
              coilsPerCapacitor: p.coils_per_capacitor || 6,
              hasFuseLink: p.has_fuse_link
            },
            startDate: new Date(),
            status: 'in-progress',
            queueCount: 0
          } as ProjectWithQueue;
        }
        
        acc[key].queueCount++;
        return acc;
      }, {});

      console.log('📊 Projetos agrupados:', Object.keys(grouped).length);
      Object.values(grouped).forEach((p: any) => {
        console.log(`   ${p.piNumber}-${p.item}: ${p.queueCount} bobinas (precisa ${p.specifications.coilsPerCapacitor})`);
      });

      // ✅ CORREÇÃO: Não filtrar se o projeto estiver selecionado
      const allProjects = Object.values(grouped);
      const validProjects = allProjects.filter((p: ProjectWithQueue) => {
        const hasEnoughCoils = p.queueCount >= p.specifications.coilsPerCapacitor;
        const isSelected = logic.selectedProject && 
          p.piNumber === logic.selectedProject.piNumber && 
          p.item === logic.selectedProject.item;
        
        return hasEnoughCoils || isSelected;
      });

      console.log('✅ Projetos válidos:', validProjects.length);
      setProjects(validProjects);
    } catch (error) {
      console.error('Erro ao buscar fila:', error);
    } finally {
      setIsLoading(false);
    }
  }, [logic.selectedProject]);

  // ✅ useEffect separado para polling
  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 10000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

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
      onAssemblyComplete={fetchQueue} // ✅ Atualizar fila imediatamente após montagem
    />
  );
}
