import { useState, useEffect } from 'react';
import { MultiBatchStation } from './MultiBatchStation';
import { Machine } from '../../types';
import { api } from '../../services/api';

export function AutoclaveManualStation() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchMachines = async () => {
      try {
        const data = await api.machines.getByStation('autoclave');
        setMachines(data);
      } catch (error) {
        console.error('Erro ao buscar autoclaves:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMachines();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-[#00ff88] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <MultiBatchStation
      title="Autoclave (Manual)"
      stationId="autoclave"
      machines={machines}
      hideOperationType={false}
      hideSaasAlert={true}
      isCountdown={false} // ✅ Cronômetro progressivo (Tempo Decorrido)
    />
  );
}
