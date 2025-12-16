import React from 'react';
import { WeldingStation } from '../components/Station/WeldingStation';
import { Project } from '../types';

export function SoldaEloStationV2() {
  const filter = (p: Project) => p.specifications.hasFuseLink;

  return (
    <WeldingStation 
      title="Solda Elo Fusível" 
      stationId="solda-elo" 
      inputLabel="Código da Bobina"
      unitLabel="bobinas"
      projectFilter={filter}
      requireManualStart={true}
    />
  );
}
