import React, { useState, useEffect } from 'react';
import { MultiBatchStation } from '../components/Station/MultiBatchStation';
import { Machine } from '../types';
import { api } from '../services/api';

export function MaquinaImpregnacaoStationV2() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchMachines = async () => {
      try {
        const data = await api.machines.getByStation('maquina-impregnacao');
        setMachines(data);
      } catch (error) {
        console.error('Erro ao buscar máquinas de impregnação:', error);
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
      title="Máquina de Impregnação"
      stationId="maquina-impregnacao"
      machines={machines}
      hideOperationType={true}
      hideSaasAlert={true}
    />
  );
}
