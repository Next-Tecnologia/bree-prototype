import React from 'react';
import { Package, Zap, Layers } from 'lucide-react';
interface ProductInfoProps {
  product: {
    code: string;
    model: string;
    coilCount: number;
    specifications: {
      voltage: string;
      capacitance: string;
      fuseLink: boolean;
    };
  };
}
export function ProductInfo({
  product
}: ProductInfoProps) {
  return <div className="bg-[#2a2a2a] p-6 rounded-lg">
      <div className="flex items-center gap-3 mb-6">
        <Package className="w-8 h-8 text-[#00ff88]" />
        <h2 className="text-2xl font-bold">Informações do Produto</h2>
      </div>

      <div className="space-y-4">
        <div className="bg-[#1a1a1a] p-4 rounded-lg">
          <div className="text-[#a0a0a0] text-sm mb-1">Código</div>
          <div className="text-white font-bold text-2xl font-mono">
            {product.code}
          </div>
        </div>

        <div className="bg-[#1a1a1a] p-4 rounded-lg">
          <div className="text-[#a0a0a0] text-sm mb-1">Modelo</div>
          <div className="text-white font-bold text-xl">{product.model}</div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-[#1a1a1a] p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-5 h-5 text-[#ffd700]" />
              <div className="text-[#a0a0a0] text-sm">Tensão</div>
            </div>
            <div className="text-white font-bold text-lg">
              {product.specifications.voltage}
            </div>
          </div>

          <div className="bg-[#1a1a1a] p-4 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Layers className="w-5 h-5 text-[#ffd700]" />
              <div className="text-[#a0a0a0] text-sm">Capacitância</div>
            </div>
            <div className="text-white font-bold text-lg">
              {product.specifications.capacitance}
            </div>
          </div>
        </div>

        <div className="bg-[#1a1a1a] p-4 rounded-lg">
          <div className="text-[#a0a0a0] text-sm mb-1">
            Quantidade de Bobinas
          </div>
          <div className="text-white font-bold text-xl">
            {product.coilCount}
          </div>
        </div>

        {product.specifications.fuseLink && <div className="bg-[#00ff88] bg-opacity-10 border border-[#00ff88] p-4 rounded-lg">
            <div className="text-[#00ff88] font-bold">
              ✓ Utiliza Elo Fusível
            </div>
          </div>}
      </div>
    </div>;
}