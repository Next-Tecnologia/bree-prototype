import React, { useState, useEffect } from 'react';
import { MultiBatchStation } from '../components/Station/MultiBatchStation';
import { Machine } from '../types';
import { api } from '../services/api';

export function EstufaStationV2() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchMachines = async () => {
      try {
        const data = await api.machines.getByStation('estufa');
        setMachines(data);
      } catch (error) {
        console.error('Erro ao buscar máquinas da estufa:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMachines();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] flex items-center justify-center text-white">
        Carregando...
      </div>
    );
  }

  return (
    <MultiBatchStation
      title="Estufa"
      stationId="estufa"
      machines={machines}
      hideOperationType={true}
      hideSaasAlert={true}
      isCountdown={true}
      countdownSeconds={6 * 60 * 60} // 6 hours
    />
  );
}
