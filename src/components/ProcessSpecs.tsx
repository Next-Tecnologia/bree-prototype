import { WindingSpecs } from '../types';
import { Layers, Activity, Zap, Ruler } from 'lucide-react';
import bobinaImage from '../data/bobina.png';

interface ProcessSpecsProps {
  specs: WindingSpecs;
}

export function ProcessSpecs({ specs }: ProcessSpecsProps) {
  if (!specs) {
    return (
      <div className="text-center text-[#a0a0a0] py-8">
        Nenhuma especificação disponível
      </div>
    );
  }

  return (
    <div className="space-y-6 mt-6">
       
       {/* 1. Características da Bobina */}
       {specs.sectionFeatures && (
       <div className="bg-[#2a2a2a] rounded-lg overflow-hidden border border-[#3a3a3a]">
            <div className="bg-[#333] p-3 border-b border-[#444] flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#00ff88]" />
            <h3 className="font-bold text-white">Características da Bobina</h3>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
            {specs.aluminumLength && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Comprimento</div>
                <div className="text-white font-bold text-lg">{specs.aluminumLength}</div>
            </div>
            )}
            {specs.axisDiameter && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Diâmetro do Eixo</div>
                <div className="text-white font-bold text-lg">{specs.axisDiameter}</div>
            </div>
            )}
            {specs.sectionFeatures.turns && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Número de Voltas</div>
                <div className="text-white font-bold text-lg">{specs.sectionFeatures.turns}</div>
            </div>
            )}
            {specs.sectionFeatures.voltsPerSection && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Volts/Bobina</div>
                <div className="text-white font-bold text-lg">{specs.sectionFeatures.voltsPerSection}</div>
            </div>
            )}
            {specs.sectionFeatures.dryCapacitance && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Capacitância a Seco</div>
                <div className="text-white font-bold text-lg">{specs.sectionFeatures.dryCapacitance}</div>
            </div>
            )}
            {specs.sectionFeatures.spaceFactor && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Fator de Espaço</div>
                <div className="text-white font-bold text-lg">{specs.sectionFeatures.spaceFactor}</div>
            </div>
            )}
            </div>
        </div>
        )}

        {/* 3. Disposição Material */}
        <div className="bg-[#2a2a2a] rounded-lg overflow-hidden border border-[#3a3a3a]">
            <div className="bg-[#333] p-3 border-b border-[#444] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#00ff88]" />
            <h3 className="font-bold text-white">Disposição do Material</h3>
            </div>
            <div className="p-4">
            <table className="w-full text-sm">
                <thead>
                <tr className="text-[#a0a0a0] border-b border-[#444]">
                    <th className="text-left pb-2 font-normal">Pos</th>
                    <th className="text-left pb-2 font-normal">Material</th>
                    <th className="text-left pb-2 font-normal">Código</th>
                    <th className="text-center pb-2 font-normal">Qtd</th>
                    <th className="text-right pb-2 font-normal">Tipo</th>
                </tr>
                </thead>
                <tbody className="divide-y divide-[#444]">
                {specs.materialDisposition && Array.isArray(specs.materialDisposition) && specs.materialDisposition.map((layer) => (
                    <tr key={layer.position}>
                    <td className="py-2 text-[#a0a0a0]">#{layer.position}</td>
                    <td className="py-2 text-white font-bold">{layer.material}</td>
                    <td className="py-2 text-white font-mono">{layer.code}</td>
                    <td className="py-2 text-center text-white">{layer.quantity}</td>
                    <td className="py-2 text-right text-[#00ff88]">{layer.type}</td>
                    </tr>
                ))}
                {(!specs.materialDisposition || specs.materialDisposition.length === 0) && (
                    <tr>
                    <td colSpan={5} className="py-4 text-center text-[#a0a0a0]">
                        Nenhuma disposição de material definida
                    </td>
                    </tr>
                )}
                </tbody>
            </table>
            {specs.materialObservation && (
                <div className="mt-4 p-3 bg-[#1a1a1a] rounded border border-[#444] text-[#ffd700] text-sm">
                <span className="font-bold">Obs:</span> {specs.materialObservation}
                </div>
            )}
            </div>
        </div>

       {/* 4. Dimensional da Bobina (Imagem e Cotas) */}
       <div className="bg-[#2a2a2a] rounded-lg overflow-hidden border border-[#3a3a3a]">
          <div className="bg-[#333] p-3 border-b border-[#444] flex items-center gap-2">
             <Ruler className="w-5 h-5 text-[#00ff88]" />
             <h3 className="font-bold text-white">Dimensões da Bobina</h3>
          </div>
          <div className="p-4 flex flex-col md:flex-row items-center gap-8">
             <div className="bg-white p-2 rounded flex-shrink-0">
               <img src={bobinaImage} alt="Esquema da Bobina" className="max-w-xs" />
             </div>
             <div className="w-full text-sm overflow-x-auto">
                {specs.dimensions?.quotas && Object.keys(specs.dimensions.quotas).length > 0 ? (
                <table className="w-full border-collapse min-w-[300px]">
                  <thead>
                    <tr className="bg-[#1a1a1a]">
                      {Object.keys(specs.dimensions.quotas).map((key) => (
                        <th key={key} className="p-2 border border-[#3a3a3a] text-[#a0a0a0] font-bold">{key}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-[#222]">
                      {Object.values(specs.dimensions.quotas).map((value, index) => (
                        <td key={index} className="p-2 border border-[#3a3a3a] text-[#00ff88] font-mono text-center text-lg">{value.replace('mm', '')}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
                ) : (
                  <div className="text-center text-[#a0a0a0] py-4">
                    Nenhuma dimensão definida
                  </div>
                )}
             </div>
          </div>
       </div>

        {/* 5. Teste Tensão */}
        {specs.appliedVoltageTest && (
        <div className="bg-[#2a2a2a] rounded-lg overflow-hidden border border-[#3a3a3a]">
            <div className="bg-[#333] p-3 border-b border-[#444] flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#ffd700]" />
            <h3 className="font-bold text-white">Teste Tensão Aplicada</h3>
            </div>
            <div className="p-4 grid grid-cols-2 gap-4 text-sm">
            {specs.appliedVoltageTest.dcVoltage5s && (
            <div className="bg-[#1a1a1a] p-3 rounded border border-[#ffd700]/30">
                <div className="text-[#a0a0a0] text-xs">Tensão DC (5s)</div>
                <div className="text-[#ffd700] font-bold text-2xl">{specs.appliedVoltageTest.dcVoltage5s}</div>
            </div>
            )}
            {specs.appliedVoltageTest.maxThickness && (
            <div className="bg-[#1a1a1a] p-3 rounded border border-[#3a3a3a]">
                <div className="text-[#a0a0a0] text-xs">Espessura Máx.</div>
                <div className="text-white font-bold text-2xl">{specs.appliedVoltageTest.maxThickness}</div>
            </div>
            )}
            </div>
        </div>
        )}

        {/* 6. Características do Núcleo */}
        {specs.coreFeatures && (
        <div className="bg-[#2a2a2a] rounded-lg overflow-hidden border border-[#3a3a3a]">
            <div className="bg-[#333] p-3 border-b border-[#444] flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#00ff88]" />
            <h3 className="font-bold text-white">Características do Núcleo</h3>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
            {specs.coreFeatures.assemblyDrawing && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Desenho de Montagem</div>
                <div className="text-white font-bold text-lg">{specs.coreFeatures.assemblyDrawing}</div>
            </div>
            )}
            {specs.coreFeatures.seriesGroups && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Grupos Série</div>
                <div className="text-white font-bold text-lg">{specs.coreFeatures.seriesGroups}</div>
            </div>
            )}
            {specs.coreFeatures.parallelGroups && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Grupos Paralelo</div>
                <div className="text-white font-bold text-lg">{specs.coreFeatures.parallelGroups}</div>
            </div>
            )}
            {specs.coreFeatures.dryCapacitance && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Capacitância a Seco</div>
                <div className="text-white font-bold text-lg">{specs.coreFeatures.dryCapacitance}</div>
            </div>
            )}
            {specs.coreFeatures.sideWedge && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Calço Lateral</div>
                <div className="text-white font-bold text-lg">{specs.coreFeatures.sideWedge}</div>
            </div>
            )}
            {specs.coreFeatures.sidePlate && (
            <div className="bg-[#1a1a1a] p-2 rounded">
                <div className="text-[#a0a0a0] text-xs">Placa Lateral</div>
                <div className="text-white font-bold text-lg">{specs.coreFeatures.sidePlate}</div>
            </div>
            )}
            </div>
        </div>
        )}
    </div>
  );
}
