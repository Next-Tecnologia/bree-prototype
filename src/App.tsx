import React from 'react';
import { Routes, Route, useNavigate, useParams } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { StationView } from './pages/StationView';
import { BobinagemStationV2 } from './pages/BobinagemStation';
import { TesteBobinasStation } from './pages/TesteBobinasStation';
import { SoldaEloStationV2 } from './pages/SoldaEloStation';
import { MontagemNucleoStationV2 } from './pages/MontagemNucleoStation';
import { SoldaAluminioStationV2 } from './pages/SoldaAluminioStation';
import { MultiOperatorSoldaAluminioStation } from './pages/MultiOperatorSoldaAluminioStation';
import { SoldaComponentesStation } from './pages/SoldaComponentesStation';
import { MultiOperatorSoldaComponentesStation } from './pages/MultiOperatorSoldaComponentesStation';
import { MontagemCaixaStationV2 } from './pages/MontagemCaixaStation';
import { TesteSecoStationV2 } from './pages/TesteSecoStation';
import { SoldaTampaStation } from './pages/SoldaTampaStation';
import { MultiOperatorSoldaTampaStation } from './pages/MultiOperatorSoldaTampaStation';
import { MaquinaImpregnacaoStationV2 } from './pages/MaquinaImpregnacaoStation';
import { AutoclaveStationV2 } from './pages/AutoclaveStation';
import { GenericTimerStation } from './pages/GenericTimerStation';
import { EstufaStationV2 } from './pages/EstufaStation';
import { LaboratorioStationV2 } from './pages/LaboratorioStation';
import { PinturaStation } from './pages/PinturaStation';
import { EmbalagemStation } from './pages/EmbalagemStation';
import { UTIStationPage } from './pages/UTIStation';
import { ProductionPlanning } from './pages/ProductionPlanning';
import { ProjectRegistration } from './pages/ProjectRegistration';
import { ProjectList } from './pages/ProjectList';
import { CapacityConfiguration } from './pages/CapacityConfiguration';
import { AutoclaveConfiguration } from './pages/AutoclaveConfiguration';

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
      'teste-bobinas': '/teste-bobinas',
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
      'embalagem': '/embalagem',
      'uti': '/uti'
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
        <Route path="/" element={<Dashboard onStationClick={handleStationClick} onPlanningClick={() => navigate('/planning')} onRegisterProjectClick={() => navigate('/projects')} />} />
        <Route path="/planning" element={<StationWrapper Component={ProductionPlanning} />} />
        <Route path="/capacity-config" element={<StationWrapper Component={CapacityConfiguration} />} />
        <Route path="/autoclave-config" element={<StationWrapper Component={AutoclaveConfiguration} />} />
        <Route path="/projects" element={<StationWrapper Component={ProjectList} />} />
        <Route path="/register-project" element={<StationWrapper Component={ProjectRegistration} />} />
        <Route path="/register-project/:id" element={<StationWrapper Component={ProjectRegistration} />} />
        
        {/* Specific Stations */}
        <Route path="/bobinagem" element={<StationWrapper Component={BobinagemStationV2} />} />
        <Route path="/teste-bobinas" element={<StationWrapper Component={TesteBobinasStation} />} />
        <Route path="/solda-elo" element={<StationWrapper Component={SoldaEloStationV2} />} />
        <Route path="/montagem-nucleo" element={<StationWrapper Component={MontagemNucleoStationV2} />} />
        <Route path="/solda-aluminio" element={<MultiOperatorSoldaAluminioStation />} />
        <Route path="/solda-aluminio-single" element={<StationWrapper Component={SoldaAluminioStationV2} />} />
        <Route path="/solda-componentes" element={<MultiOperatorSoldaComponentesStation />} />
        <Route path="/solda-componentes-single" element={<StationWrapper Component={SoldaComponentesStation} />} />
        <Route path="/montagem-caixa" element={<StationWrapper Component={MontagemCaixaStationV2} />} />
        <Route path="/teste-seco" element={<StationWrapper Component={TesteSecoStationV2} />} />
        <Route path="/solda-tampa" element={<MultiOperatorSoldaTampaStation />} />
        <Route path="/solda-tampa-single" element={<StationWrapper Component={SoldaTampaStation} />} />
        <Route path="/maquina-impregnacao" element={<StationWrapper Component={MaquinaImpregnacaoStationV2} />} />
        <Route path="/autoclave" element={<StationWrapper Component={AutoclaveStationV2} />} />
        <Route path="/estufa" element={<StationWrapper Component={EstufaStationV2} />} />
        <Route path="/laboratorio" element={<StationWrapper Component={LaboratorioStationV2} />} />
        <Route path="/pintura" element={<StationWrapper Component={PinturaStation} />} />
        <Route path="/embalagem" element={<StationWrapper Component={EmbalagemStation} />} />
        <Route path="/uti" element={<StationWrapper Component={UTIStationPage} />} />

        {/* Generic Stations */}
        <Route path="/station/:id" element={<GenericStationWrapper />} />
        <Route path="/view/:id" element={<StationViewWrapper />} />
      </Routes>
    </div>
  );
}
