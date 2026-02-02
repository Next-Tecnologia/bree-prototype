import { useState, useEffect } from 'react';
import { MultiOperatorWeldingStation } from '../components/MultiOperator';

const STORAGE_KEY = 'slotCount-solda-componentes';

/**
 * Página de Solda dos Componentes - Sistema Multi-Operador
 * Permite que múltiplos operadores trabalhem simultaneamente na mesma estação
 */
export function MultiOperatorSoldaComponentesStation() {
  // Estado com persistência em localStorage
  const [slotCount, setSlotCount] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? parseInt(saved, 10) : 2; // Default: 2 slots
  });

  // Persistir mudanças no localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, slotCount.toString());
  }, [slotCount]);

  return (
    <MultiOperatorWeldingStation
      stationId="solda-componentes"
      stationName="Solda dos Componentes"
      slotCount={slotCount}
      onSlotCountChange={setSlotCount}
      enableSound={true}
    />
  );
}
