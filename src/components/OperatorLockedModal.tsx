import React from 'react';
import { X, AlertTriangle, Layers } from 'lucide-react';

interface OperatorLockedModalProps {
  operatorName: string;
  activeTabsCount: number;
  onClose: () => void;
}

export function OperatorLockedModal({ 
  operatorName, 
  activeTabsCount,
  onClose 
}: OperatorLockedModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-[#1a1a1a] w-full max-w-lg rounded-2xl border border-[#ff4444] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#ff4444] to-[#ff6b6b] p-6 relative">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-black/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-white" />
          </button>
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-[#ff4444]" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white">
                Sessão Bloqueada
              </h2>
              <p className="text-white/70 text-sm">
                Você já tem o sistema aberto
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="bg-[#2a2a2a] rounded-xl p-5 border border-[#3a3a3a] mb-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-[#ff4444]/10 rounded-lg flex items-center justify-center shrink-0">
                <Layers className="w-6 h-6 text-[#ff4444]" />
              </div>
              <div className="flex-1">
                <h3 className="text-white font-bold text-lg mb-2">
                  {activeTabsCount} {activeTabsCount === 1 ? 'aba detectada' : 'abas detectadas'}
                </h3>
                <p className="text-[#a0a0a0] text-sm leading-relaxed">
                  O operador <span className="text-white font-bold">{operatorName}</span> já está 
                  usando o sistema em outra aba ou janela do navegador.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-[#ffd700]/10 border border-[#ffd700]/30 rounded-lg p-4 mb-6">
            <h4 className="text-[#ffd700] font-bold text-sm mb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Por que isso acontece?
            </h4>
            <p className="text-[#a0a0a0] text-sm leading-relaxed">
              Para evitar conflitos e garantir a integridade dos dados, apenas uma aba pode 
              estar ativa por operador.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-white font-bold text-sm">Como resolver:</h4>
            <ol className="space-y-2 text-sm text-[#a0a0a0]">
              <li className="flex items-start gap-2">
                <span className="text-[#00ff88] font-bold">1.</span>
                <span>Feche todas as outras abas ou janelas do sistema</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#00ff88] font-bold">2.</span>
                <span>Aguarde alguns segundos para o sistema detectar</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#00ff88] font-bold">3.</span>
                <span>Tente novamente selecionar o operador</span>
              </li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#2a2a2a] p-4 border-t border-[#3a3a3a]">
          <button
            onClick={onClose}
            className="w-full px-6 py-3 bg-[#ff4444] hover:bg-[#ff6b6b] text-white rounded-xl font-bold transition-all"
          >
            ENTENDI
          </button>
        </div>
      </div>
    </div>
  );
}
