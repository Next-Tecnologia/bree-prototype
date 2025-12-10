import React from 'react';
import { Routes, Route, useNavigate, useParams } from 'react-router-dom';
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
import { MaquinaImpregnacaoStationV2 } from './pages/MaquinaImpregnacaoStationV2';
import { AutoclaveStationV2 } from './pages/AutoclaveStationV2';
import { GenericTimerStation } from './pages/GenericTimerStation';
import { EstufaStationV2 } from './pages/EstufaStationV2';
import { LaboratorioStationV2 } from './pages/LaboratorioStationV2';
import { PinturaStation } from './pages/PinturaStation';
import { EmbalagemStation } from './pages/EmbalagemStation';
import { ProductionPlanning } from './pages/ProductionPlanning';

// Wrapper components to handle navigation props
const StationWrapper = ({ Component, ...props }: { Component: React.ComponentType<any> } & any) => {
  const navigate = useNavigate();
  return <Component onBack={() => navigate('/')} {...props} />;
};

const GenericStationWrapper = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  // Map IDs to names if needed, or pass ID
  const nameMap: Record<string, string> = {
    // 'embalagem': 'Embalagem' - Moved to dedicated page
  };
  return <GenericTimerStation stationId={id!} stationName={nameMap[id!] || id!} onBack={() => navigate('/')} />;
};

const StationViewWrapper = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  return <StationView stationId={id!} onBack={() => navigate('/')} />;
};

export function App() {
  const navigate = useNavigate();

  const handleStationClick = (stationId: string) => {
    const routeMap: Record<string, string> = {
      'bobinagem': '/bobinagem',
      'solda-elo': '/solda-elo',
      'montagem-nucleo': '/montagem-nucleo',
      'solda-aluminio': '/solda-aluminio',
      'solda-componentes': '/solda-componentes',
      'montagem-caixa': '/montagem-caixa',
      'teste-seco': '/teste-seco',
      'solda-tampa': '/solda-tampa',
      'maquina-impregnacao': '/maquina-impregnacao',
      'autoclave': '/autoclave',
      'estufa': '/estufa',
      'laboratorio': '/laboratorio',
      'pintura': '/pintura',
      'embalagem': '/embalagem'
    };

    const route = routeMap[stationId];
    if (route) {
      navigate(route);
    } else {
      navigate(`/view/${stationId}`);
    }
  };

  return (
    <div className="w-full min-h-screen">
      <Routes>
        <Route path="/" element={<Dashboard onStationClick={handleStationClick} onPlanningClick={() => navigate('/planning')} />} />
        <Route path="/planning" element={<StationWrapper Component={ProductionPlanning} />} />
        
        {/* Specific Stations */}
        <Route path="/bobinagem" element={<StationWrapper Component={BobinagemStationV2} />} />
        <Route path="/solda-elo" element={<StationWrapper Component={SoldaEloStationV2} />} />
        <Route path="/montagem-nucleo" element={<StationWrapper Component={MontagemNucleoStationV2} />} />
        <Route path="/solda-aluminio" element={<StationWrapper Component={SoldaAluminioStationV2} />} />
        <Route path="/solda-componentes" element={<StationWrapper Component={SoldaComponentesStation} />} />
        <Route path="/montagem-caixa" element={<StationWrapper Component={MontagemCaixaStationV2} />} />
        <Route path="/teste-seco" element={<StationWrapper Component={TesteSecoStationV2} />} />
        <Route path="/solda-tampa" element={<StationWrapper Component={SoldaTampaStation} />} />
        <Route path="/maquina-impregnacao" element={<StationWrapper Component={MaquinaImpregnacaoStationV2} />} />
        <Route path="/autoclave" element={<StationWrapper Component={AutoclaveStationV2} />} />
        <Route path="/estufa" element={<StationWrapper Component={EstufaStationV2} />} />
        <Route path="/laboratorio" element={<StationWrapper Component={LaboratorioStationV2} />} />
        <Route path="/pintura" element={<StationWrapper Component={PinturaStation} />} />
        <Route path="/embalagem" element={<StationWrapper Component={EmbalagemStation} />} />

        {/* Generic Stations */}
        <Route path="/station/:id" element={<GenericStationWrapper />} />
        <Route path="/view/:id" element={<StationViewWrapper />} />
      </Routes>
    </div>
  );
}
