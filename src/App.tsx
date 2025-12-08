import React, { useState, Component } from 'react';
import { Dashboard } from './pages/Dashboard';
import { StationView } from './pages/StationView';
import { BobinagemStationV2 } from './pages/BobinagemStationV2';
import { SoldaEloStationV2 } from './pages/SoldaEloStationV2';
import { MontagemNucleoStationV2 } from './pages/MontagemNucleoStationV2';
import { SoldaAluminioStationV2 } from './pages/SoldaAluminioStationV2';
import { SoldaComponentesStation } from './pages/SoldaComponentesStation';
import { MontagemCaixaStationV2 } from './pages/MontagemCaixaStationV2';
import { TesteSecoStationV2 } from './pages/TesteSecoStationV2';
import { SoldaTampaStation } from './pages/SoldaTampaStation';
import { MaquinaImpregnacaoStation } from './pages/MaquinaImpregnacaoStation';
import { AutoclaveStation } from './pages/AutoclaveStation';
import { GenericTimerStation } from './pages/GenericTimerStation';
import { EstufaStation } from './pages/EstufaStation';
import { LaboratorioStation } from './pages/LaboratorioStation';
import { ProductionPlanning } from './pages/ProductionPlanning';
type ViewType = 'dashboard' | 'planning' | 'bobinagem' | 'solda-elo' | 'montagem-nucleo' | 'solda-aluminio' | 'solda-componentes' | 'montagem-caixa' | 'teste-seco' | 'solda-tampa' | 'maquina-impregnacao' | 'autoclave' | 'estufa' | 'laboratorio' | 'pintura' | 'embalagem' | 'station';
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
      'solda-componentes': {
        view: 'solda-componentes',
        name: 'Solda dos Componentes'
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
      'maquina-impregnacao': {
        view: 'maquina-impregnacao',
        name: 'Máquina de Impregnação'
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
      {currentView === 'bobinagem' && <BobinagemStationV2 onBack={handleBack} />}
      {currentView === 'solda-elo' && <SoldaEloStationV2 onBack={handleBack} />}
      {currentView === 'montagem-nucleo' && <MontagemNucleoStationV2 onBack={handleBack} />}
      {currentView === 'solda-aluminio' && <SoldaAluminioStationV2 onBack={handleBack} />}
      {currentView === 'solda-componentes' && <SoldaComponentesStation onBack={handleBack} />}
      {currentView === 'montagem-caixa' && <MontagemCaixaStationV2 onBack={handleBack} />}
      {currentView === 'teste-seco' && <TesteSecoStationV2 onBack={handleBack} />}
      {currentView === 'solda-tampa' && <SoldaTampaStation onBack={handleBack} />}
      {currentView === 'maquina-impregnacao' && <MaquinaImpregnacaoStation onBack={handleBack} />}
      {currentView === 'autoclave' && <AutoclaveStation onBack={handleBack} />}
      {currentView === 'estufa' && <EstufaStation onBack={handleBack} />}
      {currentView === 'laboratorio' && <LaboratorioStation onBack={handleBack} />}
      {(currentView === 'pintura' || currentView === 'embalagem') && selectedStation && <GenericTimerStation stationId={selectedStation.id} stationName={selectedStation.name} onBack={handleBack} />}
      {currentView === 'station' && selectedStation && <StationView stationId={selectedStation.id} onBack={handleBack} />}
    </div>;
}