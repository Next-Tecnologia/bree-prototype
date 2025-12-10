import React from 'react';
import { MultiBatchStation } from '../components/Station/MultiBatchStation';
import { Machine } from '../types';

const IMPREGNATION_STATIONS: Machine[] = [
  {
    id: 'impregnacao-estacao-1',
    name: 'Estação 1',
    type: 'Impregnation',
    status: 'available'
  },
  {
    id: 'impregnacao-estacao-2',
    name: 'Estação 2',
    type: 'Impregnation',
    status: 'available'
  },
  {
    id: 'impregnacao-estacao-3',
    name: 'Estação 3',
    type: 'Impregnation',
    status: 'available'
  }
];

export function MaquinaImpregnacaoStationV2() {
  return (
    <MultiBatchStation
      title="Máquina de Impregnação"
      stationId="maquina-impregnacao"
      machines={IMPREGNATION_STATIONS}
      hideOperationType={true}
      hideSaasAlert={true}
    />
  );
}
