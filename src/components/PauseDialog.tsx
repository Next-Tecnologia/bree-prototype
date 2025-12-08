import React, { useState } from 'react';
import { X, Coffee, Wrench, Utensils, AlertCircle } from 'lucide-react';
interface PauseDialogProps {
  onClose: () => void;
  onConfirm: (reason: string) => void;
}
const PAUSE_REASONS = [{
  id: 'bathroom',
  label: 'Banheiro',
  icon: AlertCircle
}, {
  id: 'lunch',
  label: 'Almoço',
  icon: Utensils
}, {
  id: 'maintenance',
  label: 'Manutenção',
  icon: Wrench
}, {
  id: 'break',
  label: 'Pausa',
  icon: Coffee
}, {
  id: 'other',
  label: 'Outros',
  icon: AlertCircle
}];
export function PauseDialog({
  onClose,
  onConfirm
}: PauseDialogProps) {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [otherReason, setOtherReason] = useState('');
  const handleConfirm = () => {
    if (selectedReason === 'other' && otherReason.trim()) {
      onConfirm(otherReason);
    } else if (selectedReason) {
      const reason = PAUSE_REASONS.find(r => r.id === selectedReason);
      onConfirm(reason?.label || selectedReason);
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

        {selectedReason === 'other' && <div className="mb-6">
            <label className="text-[#a0a0a0] text-sm mb-2 block">
              Descreva o motivo:
            </label>
            <input type="text" value={otherReason} onChange={e => setOtherReason(e.target.value)} placeholder="Digite o motivo..." className="w-full bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#ffd700] focus:outline-none" autoFocus />
          </div>}

        <div className="grid grid-cols-2 gap-3">
          <button onClick={onClose} className="bg-[#4a4a4a] text-white py-3 rounded-lg font-bold hover:bg-[#5a5a5a] transition-colors">
            CANCELAR
          </button>
          <button onClick={handleConfirm} disabled={!selectedReason || selectedReason === 'other' && !otherReason.trim()} className={`py-3 rounded-lg font-bold transition-colors ${selectedReason && (selectedReason !== 'other' || otherReason.trim()) ? 'bg-[#ffd700] text-[#1a1a1a] hover:bg-[#ffdd33]' : 'bg-[#3a3a3a] text-[#6a6a6a] cursor-not-allowed'}`}>
            CONFIRMAR PAUSA
          </button>
        </div>
      </div>
    </div>;
}