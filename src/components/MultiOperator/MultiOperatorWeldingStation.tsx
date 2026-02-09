import React, { useRef, useState, useEffect } from 'react';
import { ArrowLeft, ScanLine } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useMultiOperatorSlots } from '../../hooks/useMultiOperatorSlots';
import { OperatorSlot } from './OperatorSlot';
import { GlobalMetrics } from './GlobalMetrics';
import { DocumentViewer } from '../DocumentViewer';
import { api } from '../../services/api';
import { Project } from '../../types';

interface MultiOperatorWeldingStationProps {
  stationId: string;
  stationName: string;
  slotCount?: number;
  onSlotCountChange?: (count: number) => void;
  enableSound?: boolean;
}

/**
 * Componente Principal da Estação Multi-Operador
 * Container que gerencia múltiplos slots de operadores trabalhando simultaneamente
 */
export function MultiOperatorWeldingStation({
  stationId,
  stationName,
  slotCount = 2,
  onSlotCountChange,
  enableSound = true
}: MultiOperatorWeldingStationProps) {
  
  const navigate = useNavigate();
  const scannerInputRef = useRef<HTMLInputElement>(null);
  const [scanInput, setScanInput] = useState('');
  
  // Hook principal com toda a lógica
  const {
    slots,
    globalMetrics,
    activeSlotId,
    handleScan,
    logoutSlot,
    isProcessing
  } = useMultiOperatorSlots({
    stationId,
    slotCount,
    enableSound
  });

  // Estado para visualizador de documentos
  const [selectedProject, setSelectedProject] = useState<Project | undefined>(undefined);
  const [isDocsOpen, setIsDocsOpen] = useState(false);

  // Handler para Logout
  const handleLogout = (slotId: string) => {
    if (window.confirm('Tem certeza que deseja deslogar deste posto?')) {
      logoutSlot(slotId);
    }
  };

  // Handler para Documentos
  const handleOpenDocs = async (slotId: string) => {
    const slot = slots.find(s => s.id === slotId);
    if (!slot || !slot.projectId) return;

    try {
      // Buscar projeto completo para ter acesso aos documentos
      // projectId no slot está no formato "PI-ITEM" (ex: 55555-07)
      // Precisamos buscar o ID interno ou buscar pelo código
      // O endpoint api.projects.getActive retorna lista, podemos filtrar
      const activeProjects = await api.projects.getActive();
      const project = activeProjects.find((p: any) => `${p.piNumber}-${p.item}` === slot.projectId);
      
      if (project) {
        // Adapter para o tipo Project (similar ao TestingStation)
        const projectAdapter: Project = {
            id: project.id,
            piNumber: project.piNumber,
            item: project.item,
            customerName: project.customerName,
            model: project.model,
            totalCoils: project.totalCoils,
            producedCoils: project.producedCoils || 0,
            status: project.status,
            startDate: new Date(project.startDate),
            coilsWithFuseLink: project.coilsWithFuseLink || 0,
            specifications: {
              voltage: project.specifications?.voltage || 'N/A',
              capacitance: project.specifications?.capacitance || 'N/A',
              coilsPerCapacitor: project.specifications?.coilsPerCapacitor || 0,
              hasFuseLink: project.specifications?.hasFuseLink || false
            },
            windingSpecs: project.windingSpecs,
            documents: project.documents // Garante que documentos venham
        };
        
        setSelectedProject(projectAdapter);
        setIsDocsOpen(true);
      } else {
        alert('Projeto não encontrado.');
      }
    } catch (error) {
      console.error('Erro ao buscar documentos:', error);
      alert('Erro ao carregar documentos.');
    }
  };

  // Auto-focus no scanner ao montar
  useEffect(() => {
    scannerInputRef.current?.focus();
  }, []);

  // Re-focus após qualquer scan
  useEffect(() => {
    if (!isProcessing) {
      setTimeout(() => scannerInputRef.current?.focus(), 100);
    }
  }, [isProcessing]);

  // Handler do scanner
  const handleScannerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const code = scanInput.trim();
    if (!code) return;

    console.log('🔍 [Scanner] Código capturado:', code);
    
    // Limpar input imediatamente
    setScanInput('');
    
    // Processar scan
    await handleScan(code);
  };

  // Determinar grid layout baseado no slotCount
  const getGridClass = () => {
    switch (slotCount) {
      case 1:
        return 'grid-cols-1';
      case 2:
        return 'grid-cols-1 lg:grid-cols-2';
      case 3:
        return 'grid-cols-1 lg:grid-cols-3';
      case 4:
        return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4';
      default:
        return 'grid-cols-1 lg:grid-cols-2';
    }
  };

  // Altura consistente para todos os slots
  const getSlotHeight = () => 'min-h-[400px]';

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="bg-gray-900/50 border-b border-gray-800 p-4 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-screen-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/')}
              className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors border border-gray-700"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl font-bold">{stationName}</h1>
              <p className="text-sm text-gray-400">Sistema Multi-Operador</p>
            </div>
          </div>

          {/* Controle de Slots */}
          {onSlotCountChange && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-400 font-medium mr-1">Slots:</span>
              {[1, 2, 4].map((count) => (
                <button
                  key={count}
                  onClick={() => onSlotCountChange(count)}
                  className={`
                    px-4 py-2 rounded-lg font-bold text-sm transition-all
                    ${slotCount === count
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/50 scale-105'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white border border-gray-700'
                    }
                  `}
                >
                  {count}
                </button>
              ))}
            </div>
          )}
          
          {/* Indicador de Scanner Ativo */}
          <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/30 px-4 py-2 rounded-lg">
            <ScanLine className="w-5 h-5 text-green-500 animate-pulse" />
            <span className="text-green-400 text-sm font-semibold">Scanner Ativo</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-screen-2xl mx-auto p-4 space-y-4">
        
        {/* Métricas Globais */}
        <div className="animate-fade-in">
          <GlobalMetrics metrics={globalMetrics} stationName={stationName} />
        </div>

        {/* Grid de Slots */}
        <div className={`grid ${getGridClass()} gap-4 md:gap-6 animate-slide-in-up`}>
          {slots.map((slot, index) => (
            <div 
              key={slot.id}
              className={getSlotHeight()}
            >
              <OperatorSlot
                slotData={slot}
                isActive={slot.id === activeSlotId}
                slotNumber={index + 1}
                onLogout={handleLogout}
                onOpenDocs={handleOpenDocs}
              />
            </div>
          ))}
        </div>
      </main>

      {/* Document Viewer Modal */}
      <DocumentViewer
        isOpen={isDocsOpen}
        onClose={() => setIsDocsOpen(false)}
        documents={selectedProject?.documents || []}
        specs={selectedProject?.windingSpecs}
        project={selectedProject}
      />

      {/* Scanner Input Global (Invisível mas funcional) */}
      <form 
        onSubmit={handleScannerSubmit}
        className="fixed bottom-0 left-0 right-0 p-3 bg-gray-900/95 border-t border-gray-800 backdrop-blur-sm z-40"
      >
        <div className="max-w-screen-2xl mx-auto">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <ScanLine className="h-5 w-5 text-green-500 animate-pulse" />
            </div>
            <input
              ref={scannerInputRef}
              type="text"
              value={scanInput}
              onChange={e => setScanInput(e.target.value)}
              placeholder="Scanner ativo - aguardando leitura..."
              className="w-full bg-gray-800 border-2 border-green-500/30 rounded-xl py-3 pl-12 pr-4 text-white text-base font-mono placeholder-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition-all"
              autoFocus
              autoComplete="off"
              disabled={isProcessing}
            />
            <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
              <div className={`
                px-3 py-1 rounded-full text-xs font-bold
                ${isProcessing 
                  ? 'bg-yellow-500/20 text-yellow-400 animate-pulse' 
                  : 'bg-green-500/20 text-green-400'}
              `}>
                {isProcessing ? 'PROCESSANDO...' : 'PRONTO'}
              </div>
            </div>
          </div>
          
          {/* Dica de Teste */}
          <div className="mt-2 text-center text-xs text-gray-500">
            <span>Para testes, você pode digitar códigos manualmente: </span>
            <code className="bg-gray-800 px-2 py-1 rounded text-gray-400">OP-001</code>
            <span> ou </span>
            <code className="bg-gray-800 px-2 py-1 rounded text-gray-400">55879-01-NUC-0042</code>
          </div>
        </div>
      </form>

      {/* Loading Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-gray-900 border-2 border-blue-500 rounded-2xl p-8 flex flex-col items-center gap-4">
            <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <div className="text-xl font-bold text-blue-400">Processando...</div>
            <div className="text-sm text-gray-400">Aguarde</div>
          </div>
        </div>
      )}
    </div>
  );
}
