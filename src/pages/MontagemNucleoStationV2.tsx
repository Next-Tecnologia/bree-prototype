import React from 'react';
import { AssemblyStation } from '../components/Station/AssemblyStation';
import { Project } from '../types';

export function MontagemNucleoStationV2() {
  const itemsPerContainer = (p: Project) => p.specifications.coilsPerCapacitor;
  const availableItemsCount = (p: Project) => Math.floor(p.coilsWithFuseLink / p.specifications.coilsPerCapacitor);
  
  // Filter: projects with enough coils
  const filter = (p: Project) => p.coilsWithFuseLink >= p.specifications.coilsPerCapacitor;

  return (
    <AssemblyStation 
      title="Montagem do Núcleo" 
      stationId="montagem-nucleo" 
      itemLabel="Bobina"
      containerLabel="Núcleo"
      itemsPerContainer={itemsPerContainer}
      availableItemsCount={availableItemsCount}
      projectFilter={filter}
    />
  );
}
