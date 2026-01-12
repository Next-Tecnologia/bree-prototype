import React from 'react';
import { WeldingStation } from '../components/Station/WeldingStation';

export function SoldaTampaStation() {
  return (
    <WeldingStation 
      title="Solda da Tampa" 
      stationId="solda-tampa" 
      inputLabel="Código da Tampa"
      unitLabel="tampas"
      useScannerForSelection={true}
      unitType="nucleo" // ✅ Corrigir unidade para núcleos/tampas
    />
  );
}
