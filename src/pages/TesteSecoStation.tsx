import React from 'react';
import { TestingStation } from '../components/Station/TestingStation';

export function TesteSecoStationV2() {
  return (
    <TestingStation 
      title="Teste a Seco" 
      stationId="teste-seco" 
      inputLabel="Capacitor"
      unitLabel="capacitores"
      useScannerForSelection={true}
    />
  );
}
