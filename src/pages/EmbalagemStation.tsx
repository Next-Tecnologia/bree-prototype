import React from 'react';
import { BoxAssemblyStation } from '../components/Station/BoxAssemblyStation';

export function EmbalagemStation() {
  return (
    <BoxAssemblyStation 
      title="Embalagem"
      subtitle="Registro de embalagem final"
      stationId="embalagem"
      itemLabel="Capacitor"
    />
  );
}
