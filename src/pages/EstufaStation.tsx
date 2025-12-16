import React from 'react';
import { MultiBatchStation } from '../components/Station/MultiBatchStation';
import { Machine } from '../types';

const OVEN_MACHINES: Machine[] = [
  {
    id: 'estufa1',
    name: 'Estufa 1',
    type: 'Oven',
    status: 'available'
  },
  {
    id: 'estufa2',
    name: 'Estufa 2',
    type: 'Oven',
    status: 'available'
  },
  {
    id: 'estufa3',
    name: 'Estufa 3',
    type: 'Oven',
    status: 'available'
  }
];

export function EstufaStationV2() {
  return (
    <MultiBatchStation
      title="Estufa"
      stationId="estufa"
      machines={OVEN_MACHINES}
      hideOperationType={true}
      hideSaasAlert={true}
      isCountdown={true}
      countdownSeconds={6 * 60 * 60} // 6 hours
    />
  );
}
