import React from 'react';
import { MultiBatchStation } from '../components/Station/MultiBatchStation';
import { Machine } from '../types';

const AUTOCLAVE_MACHINES: Machine[] = [
  {
    id: 'autoclave1',
    name: 'Autoclave 1',
    type: 'Autoclave',
    status: 'available'
  },
  {
    id: 'autoclave2',
    name: 'Autoclave 2',
    type: 'Autoclave',
    status: 'available'
  },
  {
    id: 'autoclave3',
    name: 'Autoclave 3',
    type: 'Autoclave',
    status: 'available'
  }
];

export function AutoclaveStationV2() {
  return (
    <MultiBatchStation
      title="Autoclave"
      stationId="autoclave"
      machines={AUTOCLAVE_MACHINES}
    />
  );
}
