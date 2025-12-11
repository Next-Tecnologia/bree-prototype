import { useState, useEffect } from 'react';
import { FileText, X, ExternalLink, Settings } from 'lucide-react';
import { ProductionDocument, WindingSpecs } from '../types';
import { ProcessSpecs } from './ProcessSpecs';
import { CapacitorFeatures } from './CapacitorFeatures';

interface DocumentViewerProps {
  documents: ProductionDocument[];
  specs?: WindingSpecs;
  isOpen: boolean;
  onClose: () => void;
}

type ViewerItem = ProductionDocument | { id: string; title: string; type: 'SPECS'; category: string; url: string };

export function DocumentViewer({ documents, specs, isOpen, onClose }: DocumentViewerProps) {
  const [selectedItem, setSelectedItem] = useState<ViewerItem | null>(null);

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
  }, [isOpen, specs, documents]); // Adicionar dependências necessárias


  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-[#1a1a1a] w-full h-[90vh] max-w-7xl rounded-xl flex flex-col overflow-hidden border border-[#3a3a3a] shadow-2xl">
        {/* Header */}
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

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar List */}
          <div className="w-1/4 min-w-[250px] border-r border-[#3a3a3a] overflow-y-auto bg-[#222]">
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
                     {item.type === 'SPECS' && <Settings className="w-4 h-4" />}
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
                  {/* Item Header */}
                  <div className="p-3 bg-[#2a2a2a] flex justify-between items-center text-sm border-b border-[#3a3a3a] shrink-0">
                    <span className="text-white font-mono font-bold flex items-center gap-2">
                        {selectedItem.type === 'SPECS' ? <Settings className="w-4 h-4 text-[#ffd700]" /> : <FileText className="w-4 h-4 text-[#00ff88]" />}
                        {selectedItem.title}
                    </span>
                    {selectedItem.type !== 'SPECS' && (
                        <a href={selectedItem.url} target="_blank" rel="noopener noreferrer" className="text-[#00ff88] hover:underline flex items-center gap-1">
                        Abrir Externamente <ExternalLink className="w-3 h-3" />
                        </a>
                    )}
                 </div>

                 {/* Content Body */}
                 <div className="flex-1 overflow-y-auto">
                    {selectedItem.type === 'SPECS' ? (
                        <div className="p-6">
                            {specs?.capacitorFeatures && <CapacitorFeatures features={specs.capacitorFeatures} />}
                            <ProcessSpecs specs={specs!} />
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full p-8 text-[#a0a0a0]">
                            {/* Placeholder for PDF Viewer */}
                            <div className="text-center">
                                <FileText className="w-24 h-24 mx-auto mb-4 opacity-20" />
                                <h3 className="text-xl font-bold text-white mb-2">Visualização Simulada</h3>
                                <p className="max-w-md mx-auto mb-4">
                                Em um ambiente de produção, o PDF seria renderizado aqui.
                                </p>
                                <div className="bg-[#2a2a2a] p-4 rounded-lg inline-block border border-[#3a3a3a]">
                                <code className="text-[#00ff88]">{selectedItem.title}</code>
                                <div className="text-xs mt-2 text-[#a0a0a0]">{selectedItem.url}</div>
                                </div>
                            </div>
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
