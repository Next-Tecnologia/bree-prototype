import React from 'react';
import { WeldingStation } from '../components/Station/WeldingStation';

export function SoldaAluminioStationV2() {
  return (
    <WeldingStation 
      title="Solda do Alumínio" 
      stationId="solda-aluminio" 
      inputLabel="Código do Núcleo"
      unitLabel="núcleos"
      useScannerForSelection={true}
      unitType="nucleo" // ✅ Corrigir unidade para núcleos
    />
  );
}
