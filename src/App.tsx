import React, { useState } from 'react';
import { Dashboard } from './pages/Dashboard';
import { StationView } from './pages/StationView';
import { BobinagemStation } from './pages/BobinagemStation';
import { SoldaEloStation } from './pages/SoldaEloStation';
import { MontagemNucleoStation } from './pages/MontagemNucleoStation';
import { GenericTimerStation } from './pages/GenericTimerStation';
import { MontagemCaixaStation } from './pages/MontagemCaixaStation';
import { EstufaStation } from './pages/EstufaStation';
import { LaboratorioStation } from './pages/LaboratorioStation';
import { TesteSecoStation } from './pages/TesteSecoStation';
import { ProductionPlanning } from './pages/ProductionPlanning';
type ViewType = 'dashboard' | 'planning' | 'bobinagem' | 'solda-elo' | 'montagem-nucleo' | 'solda-aluminio' | 'montagem-caixa' | 'teste-seco' | 'solda-tampa' | 'autoclave' | 'estufa' | 'laboratorio' | 'pintura' | 'embalagem' | 'station';
export function App() {
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [selectedStation, setSelectedStation] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const handleStationClick = (stationId: string) => {
    const stationMap: Record<string, {
      view: ViewType;
      name: string;
    }> = {
      bobinagem: {
        view: 'bobinagem',
        name: 'Bobinagem'
      },
      'solda-elo': {
        view: 'solda-elo',
        name: 'Solda do Elo Fusível'
      },
      'montagem-nucleo': {
        view: 'montagem-nucleo',
        name: 'Montagem do Núcleo'
      },
      'solda-aluminio': {
        view: 'solda-aluminio',
        name: 'Solda do Alumínio'
      },
      'montagem-caixa': {
        view: 'montagem-caixa',
        name: 'Montagem na Caixa'
      },
      'teste-seco': {
        view: 'teste-seco',
        name: 'Teste a Seco'
      },
      'solda-tampa': {
        view: 'solda-tampa',
        name: 'Solda da Tampa'
      },
      autoclave: {
        view: 'autoclave',
        name: 'Autoclave'
      },
      estufa: {
        view: 'estufa',
        name: 'Estufa'
      },
      laboratorio: {
        view: 'laboratorio',
        name: 'Laboratório'
      },
      pintura: {
        view: 'pintura',
        name: 'Pintura'
      },
      embalagem: {
        view: 'embalagem',
        name: 'Embalagem'
      }
    };
    const station = stationMap[stationId];
    if (station) {
      setCurrentView(station.view);
      setSelectedStation({
        id: stationId,
        name: station.name
      });
    } else {
      setCurrentView('station');
      setSelectedStation({
        id: stationId,
        name: stationId
      });
    }
  };
  const handleBack = () => {
    setCurrentView('dashboard');
    setSelectedStation(null);
  };
  const handlePlanningClick = () => {
    setCurrentView('planning');
  };
  return <div className="w-full min-h-screen">
      {currentView === 'dashboard' && <Dashboard onStationClick={handleStationClick} onPlanningClick={handlePlanningClick} />}
      {currentView === 'planning' && <ProductionPlanning onBack={handleBack} />}
      {currentView === 'bobinagem' && <BobinagemStation onBack={handleBack} />}
      {currentView === 'solda-elo' && <SoldaEloStation onBack={handleBack} />}
      {currentView === 'montagem-nucleo' && <MontagemNucleoStation onBack={handleBack} />}
      {currentView === 'montagem-caixa' && <MontagemCaixaStation onBack={handleBack} />}
      {currentView === 'teste-seco' && <TesteSecoStation onBack={handleBack} />}
      {currentView === 'estufa' && <EstufaStation onBack={handleBack} />}
      {currentView === 'laboratorio' && <LaboratorioStation onBack={handleBack} />}
      {(currentView === 'solda-aluminio' || currentView === 'solda-tampa') && selectedStation && <GenericTimerStation stationId={selectedStation.id} stationName={selectedStation.name} onBack={handleBack} />}
      {(currentView === 'autoclave' || currentView === 'pintura' || currentView === 'embalagem') && selectedStation && <GenericTimerStation stationId={selectedStation.id} stationName={selectedStation.name} onBack={handleBack} />}
      {currentView === 'station' && selectedStation && <StationView stationId={selectedStation.id} onBack={handleBack} />}
    </div>;
}