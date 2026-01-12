import React from 'react';
import { WeldingStation } from '../components/Station/WeldingStation';

export function SoldaComponentesStation() {
  return (
    <WeldingStation 
      title="Solda dos Componentes" 
      stationId="solda-componentes" 
      inputLabel="Código do Núcleo Soldado"
      unitLabel="núcleos soldados"
      useScannerForSelection={true}
      unitType="nucleo" // ✅ Corrigir unidade para núcleos
    />
  );
}
