import React, { useState } from 'react';
import { X, Coffee, Wrench, Utensils, AlertCircle } from 'lucide-react';
interface PauseDialogProps {
  onClose: () => void;
  onConfirm: (reason: string) => void;
}
// ✅ Categorias alinhadas com o schema do banco de dados
const PAUSE_REASONS = [{
  id: 'Setup',
  label: 'Setup',
  icon: Wrench
}, {
  id: 'Maintenance',
  label: 'Manutenção',
  icon: Wrench
}, {
  id: 'Material',
  label: 'Falta de Material',
  icon: AlertCircle
}, {
  id: 'Quality',
  label: 'Problema de Qualidade',
  icon: AlertCircle
}, {
  id: 'Other',
  label: 'Outros',
  icon: Coffee
}];
export function PauseDialog({
  onClose,
  onConfirm
}: PauseDialogProps) {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [otherReason, setOtherReason] = useState('');
  const handleConfirm = () => {
    if (selectedReason === 'Other' && otherReason.trim()) {
      // ✅ Para 'Other', enviar descrição customizada
      onConfirm(otherReason);
    } else if (selectedReason) {
      // ✅ Para outras categorias, enviar o ID (que é a category do banco)
      onConfirm(selectedReason);
    }
  };
  return <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-[#2a2a2a] rounded-lg max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">Pausar Operação</h2>
          <button onClick={onClose} className="text-[#a0a0a0] hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-3 mb-6">
          <div className="text-[#a0a0a0] text-sm mb-3">
            Selecione o motivo da pausa:
          </div>
          {PAUSE_REASONS.map(reason => {
          const Icon = reason.icon;
          return <button key={reason.id} onClick={() => setSelectedReason(reason.id)} className={`w-full p-4 rounded-lg text-left transition-all flex items-center gap-3 ${selectedReason === reason.id ? 'bg-[#ffd700] text-[#1a1a1a] border-2 border-[#ffd700]' : 'bg-[#1a1a1a] text-white border-2 border-[#3a3a3a] hover:border-[#4a4a4a]'}`}>
                <Icon className="w-5 h-5" />
                <span className="font-bold">{reason.label}</span>
              </button>;
        })}
        </div>

        {selectedReason === 'Other' && <div className="mb-6">
            <label className="text-[#a0a0a0] text-sm mb-2 block">
              Descreva o motivo:
            </label>
            <input type="text" value={otherReason} onChange={e => setOtherReason(e.target.value)} placeholder="Digite o motivo..." className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#ffd700] focus:outline-none" autoFocus />
          </div>}

        <div className="grid grid-cols-2 gap-3">
          <button onClick={onClose} className="bg-[#4a4a4a] text-white py-3 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
            CANCELAR
          </button>
          <button onClick={handleConfirm} disabled={!selectedReason || selectedReason === 'Other' && !otherReason.trim()} className={`py-3 rounded-lg font-bold transition-colors ${selectedReason && (selectedReason !== 'Other' || otherReason.trim()) ? 'bg-[#ffd700] text-[#1a1a1a] hover:bg-[#ffdd33]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
            CONFIRMAR PAUSA
          </button>
        </div>
      </div>
    </div>;
}
