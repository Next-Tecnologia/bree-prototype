import React, { useState } from 'react';
import { Plus, X, Package } from 'lucide-react';
interface BatchItemInputProps {
  items: string[];
  onItemsChange: (items: string[]) => void;
  placeholder?: string;
}
export function BatchItemInput({
  items,
  onItemsChange,
  placeholder = 'Escaneie ou digite PI-Item/Seq (ex: 55123-01/001)'
}: BatchItemInputProps) {
  const [input, setInput] = useState('');
  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !items.includes(input.trim())) {
      onItemsChange([...items, input.trim()]);
      setInput('');
    }
  };
  const handleRemove = (item: string) => {
    onItemsChange(items.filter(i => i !== item));
  };
  return <div>
      <form onSubmit={handleAdd} className="mb-4">
        <div className="flex gap-2">
          <input type="text" value={input} onChange={e => setInput(e.target.value)} placeholder={placeholder} className="flex-1 bg-[#1a1a1a] text-white px-4 py-3 rounded-lg border-2 border-[#3a3a3a] focus:border-[#00ff88] focus:outline-none font-mono text-sm" />
          <button type="submit" className="bg-[#00ff88] text-[#1a1a1a] px-6 py-3 rounded-lg font-bold hover:bg-[#00dd77] transition-colors flex items-center gap-2">
            <Plus className="w-5 h-5" />
            ADICIONAR
          </button>
        </div>
      </form>

      {items.length > 0 && <div className="space-y-2">
          <div className="text-[#a0a0a0] text-sm mb-2">
            {items.length} capacitor(es) adicionado(s):
          </div>
          <div className="max-h-64 overflow-y-auto space-y-2">
            {items.map(item => <div key={item} className="flex items-center justify-between bg-[#1a1a1a] px-4 py-3 rounded-lg">
                <div className="flex items-center gap-3">
                  <Package className="w-4 h-4 text-[#00ff88]" />
                  <span className="text-white font-mono text-sm">{item}</span>
                </div>
                <button onClick={() => handleRemove(item)} className="text-[#ff4444] hover:text-[#ff6666] transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>)}
          </div>
        </div>}
    </div>;
}