import { useState, useEffect } from 'react';
import { FileText, X, ExternalLink, Settings, Maximize2, Minimize2, Video } from 'lucide-react';
import { ProductionDocument, WindingSpecs, Project } from '../types';
import { ProcessSpecs } from './ProcessSpecs';
import { CapacitorFeatures } from './CapacitorFeatures';
import { API_URL } from '../services/api';

interface DocumentViewerProps {
  documents: ProductionDocument[];
  specs?: WindingSpecs;
  project?: Project;
  isOpen: boolean;
  onClose: () => void;
}

type ViewerItem = ProductionDocument | { id: string; title: string; type: 'SPECS'; category: string; url: string };

export function DocumentViewer({ documents, specs, project, isOpen, onClose }: DocumentViewerProps) {
  const [selectedItem, setSelectedItem] = useState<ViewerItem | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Lista unificada de items
  const items: ViewerItem[] = [];
  if (specs) {
    items.push({ 
      id: 'specs', 
      title: 'Especificações do Projeto', 
      type: 'SPECS', 
      category: 'Especificação',
      url: ''
    });
  }
  if (documents && Array.isArray(documents)) {
    items.push(...documents);
  }

  // Resetar seleção quando abrir
  useEffect(() => {
    if (isOpen) {
        setIsFullScreen(false);
        if (specs) {
            setSelectedItem({ 
              id: 'specs', 
              title: 'Especificações do Projeto', 
              type: 'SPECS', 
              category: 'Especificação',
              url: ''
            });
        } else if (documents && documents.length > 0) {
            setSelectedItem(documents[0]);
        } else {
            setSelectedItem(null);
        }
    }
  }, [isOpen, specs, documents]);

  if (!isOpen) return null;

  // Detectar se é vídeo
  const isVideo = selectedItem?.type === 'Video' || selectedItem?.url?.toLowerCase().endsWith('.mp4') || selectedItem?.url?.toLowerCase().endsWith('.webm');

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className={`bg-[#1a1a1a] w-full rounded-xl flex flex-col overflow-hidden border border-[#3a3a3a] shadow-2xl transition-all duration-300 ${isFullScreen ? 'fixed inset-0 h-full max-w-none rounded-none border-0 z-50' : 'h-[90vh] max-w-7xl'}`}>
        
        {/* Header Principal - Ocultar em Tela Cheia para ganhar espaço */}
        {!isFullScreen && (
            <div className="bg-[#2a2a2a] p-4 flex items-center justify-between border-b border-[#3a3a3a]">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <FileText className="w-6 h-6 text-[#00ff88]" />
                Documentação & Processo
            </h2>
            <button 
                onClick={onClose}
                className="p-2 hover:bg-[#3a3a3a] rounded-lg transition-colors text-[#a0a0a0] hover:text-white"
            >
                <X className="w-6 h-6" />
            </button>
            </div>
        )}

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar List - Ocultar em Tela Cheia */}
          <div className={`w-1/4 min-w-[250px] border-r border-[#3a3a3a] overflow-y-auto bg-[#222] transition-all ${isFullScreen ? 'hidden' : 'block'}`}>
             <div className="p-2 space-y-2">
               {items.map(item => (
                 <button
                   key={item.id}
                   onClick={() => setSelectedItem(item)}
                   className={`w-full text-left p-3 rounded-md border transition-all relative overflow-hidden group ${
                     selectedItem?.id === item.id 
                       ? 'bg-[#00ff88] text-[#1a1a1a] border-[#00ff88]' 
                       : item.type === 'SPECS' 
                         ? 'bg-[#1a1a1a] text-white border-[#ffd700] hover:border-[#ffd700]' 
                         : 'bg-[#1a1a1a] text-white border-[#3a3a3a] hover:border-[#a0a0a0]'
                   }`}
                 >
                   {item.type === 'SPECS' && selectedItem?.id !== item.id && (
                      <div className="absolute top-0 right-0 p-1">
                        <Settings className="w-4 h-4 text-[#ffd700]" />
                      </div>
                   )}
                   
                   <div className="font-bold flex items-center gap-2">
                     {item.type === 'SPECS' ? <Settings className="w-4 h-4" /> : 
                      (item.type === 'Video' || item.url.endsWith('.mp4')) ? <Video className="w-4 h-4" /> :
                      <FileText className="w-4 h-4" />}
                     {item.title}
                   </div>
                   <div className={`text-xs mt-1 font-medium ${
                     selectedItem?.id === item.id 
                       ? 'text-[#1a1a1a]/80' 
                       : item.type === 'SPECS' ? 'text-[#ffd700]' : 'text-[#a0a0a0]'
                   }`}>
                     {item.category}
                   </div>
                 </button>
               ))}
               {items.length === 0 && (
                 <div className="text-center text-[#a0a0a0] py-8">
                   Nenhum documento disponível.
                 </div>
               )}
             </div>
          </div>

          {/* Viewer Area */}
          <div className="flex-1 bg-[#121212] flex flex-col relative overflow-hidden">
            {selectedItem ? (
              <>
                  {/* Item Header - Sempre visível, mas adapta estilo em tela cheia */}
                  <div className={`p-3 bg-[#2a2a2a] flex justify-between items-center text-sm border-b border-[#3a3a3a] shrink-0`}>
                    <span className="text-white font-mono font-bold flex items-center gap-2">
                        {selectedItem.type === 'SPECS' ? <Settings className="w-4 h-4 text-[#ffd700]" /> : 
                         isVideo ? <Video className="w-4 h-4 text-[#00ff88]" /> :
                         <FileText className="w-4 h-4 text-[#00ff88]" />}
                        {selectedItem.title}
                    </span>
                    
                    <div className="flex items-center gap-2">
                        {/* Botão Tela Cheia */}
                        {selectedItem.type !== 'SPECS' && (
                            <button 
                                onClick={() => setIsFullScreen(!isFullScreen)}
                                className={`flex items-center gap-2 px-3 py-1.5 rounded transition-all font-medium ${isFullScreen ? 'bg-[#00ff88] text-[#1a1a1a]' : 'bg-[#3a3a3a] text-white hover:bg-[#4a4a4a]'}`}
                                title={isFullScreen ? "Sair da Tela Cheia" : "Tela Cheia"}
                            >
                                {isFullScreen ? (
                                    <>
                                        <Minimize2 className="w-4 h-4" />
                                        <span>Sair</span>
                                    </>
                                ) : (
                                    <>
                                        <Maximize2 className="w-4 h-4" />
                                        <span>Tela Cheia</span>
                                    </>
                                )}
                            </button>
                        )}

                        {/* Fechar em tela cheia */}
                        {isFullScreen && (
                             <button 
                                onClick={onClose}
                                className="p-1.5 hover:bg-[#ff4444] rounded text-white transition-colors ml-2"
                                title="Fechar Visualizador"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        )}
                    </div>
                 </div>

                 {/* Content Body */}
                 <div className="flex-1 overflow-y-auto bg-[#1a1a1a] relative">
                    {selectedItem.type === 'SPECS' ? (
                        <div className="p-6">
                            {specs?.capacitorFeatures && <CapacitorFeatures features={specs.capacitorFeatures} />}
                            <ProcessSpecs specs={specs!} />
                        </div>
                    ) : (
                        <div className="w-full h-full flex flex-col">
                            {selectedItem.url && selectedItem.url !== '#' ? (
                                isVideo ? (
                                    <video 
                                        src={
                                            selectedItem.url.startsWith('http') 
                                                ? selectedItem.url 
                                                : `${API_URL}/api/documents/view?path=${encodeURIComponent(selectedItem.url)}`
                                        }
                                        className="w-full h-full object-contain bg-black"
                                        controls
                                        autoPlay={false}
                                    />
                                ) : (
                                    <iframe 
                                        src={
                                            selectedItem.url.startsWith('http') 
                                                ? selectedItem.url 
                                                : `${API_URL}/api/documents/view?path=${encodeURIComponent(selectedItem.url)}`
                                        }
                                        className="w-full h-full border-0 bg-white"
                                        title={selectedItem.title}
                                    />
                                )
                            ) : (
                                <div className="flex flex-col items-center justify-center h-full p-8 text-[#a0a0a0]">
                                    {/* Placeholder when no URL is present */}
                                    <div className="text-center">
                                        <FileText className="w-24 h-24 mx-auto mb-4 opacity-20" />
                                        <h3 className="text-xl font-bold text-white mb-2">Visualização Indisponível</h3>
                                        <p className="max-w-md mx-auto mb-4">
                                            O caminho do arquivo não foi configurado.
                                        </p>
                                        <div className="bg-[#2a2a2a] p-4 rounded-lg inline-block border border-[#3a3a3a]">
                                            <code className="text-[#00ff88]">{selectedItem.title}</code>
                                            <div className="text-xs mt-2 text-[#a0a0a0]">URL não definida</div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                 </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-full text-center text-[#a0a0a0]">
                <div>
                    <FileText className="w-16 h-16 mx-auto mb-4 opacity-20" />
                    <p>Selecione um item para visualizar</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
