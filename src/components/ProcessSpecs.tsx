import { useState, ElementType } from 'react';
import { WindingSpecs } from '../types';
import { Layers, Activity, Zap, Ruler, Settings, Wrench } from 'lucide-react';

interface ProcessSpecsProps {
  specs: WindingSpecs;
}

const TABS = [
  { id: 'technical', label: 'Especificações Técnicas', icon: Zap },
  { id: 'winding', label: 'Bobinagem', icon: Layers },
  { id: 'assembly', label: 'Montagem', icon: Wrench },
];

// Helper para converter 'S'/'N' para 'Sim'/'Não'
const formatBoolean = (value: string | undefined) => {
  if (value === 'S') return 'Sim';
  if (value === 'N') return 'Não';
  return '-';
};

// Componente auxiliar para exibir valores
const DisplayValue = ({ 
  label, 
  value, 
  highlight = false, 
  unit = '' 
}: { 
  label: string, 
  value: string | number | undefined | null, 
  highlight?: boolean, 
  unit?: string 
}) => (
  <div className={`bg-[#1a1a1a] p-3 rounded-lg border ${highlight ? 'border-[#ffd700]/30' : 'border-[#3a3a3a]'}`}>
     <div className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-1">{label}</div>
     <div className={`${highlight ? 'text-[#ffd700]' : 'text-white'} font-bold text-lg`}>
        {value || '-'} {value && unit}
     </div>
  </div>
);

// Componente auxiliar para títulos de seção
const SectionTitle = ({ title, icon: Icon }: { title: string, icon: ElementType }) => (
  <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[#333]">
    <Icon className="w-5 h-5 text-[#00ff88]" />
    <h3 className="text-lg font-bold text-white">{title}</h3>
  </div>
);

export function ProcessSpecs({ specs }: ProcessSpecsProps) {
  const [activeTab, setActiveTab] = useState('technical');

  if (!specs) {
    return (
      <div className="text-center text-[#a0a0a0] py-8">
        Nenhuma especificação disponível
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
       {/* Tabs Header */}
       <div className="flex gap-2 mb-6 border-b border-[#333] overflow-x-auto pb-1">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-3 rounded-t-lg font-medium transition-all whitespace-nowrap relative ${
                  isActive 
                    ? 'text-[#00ff88] bg-[#1a1a1a] border-t-2 border-t-[#00ff88] border-x border-x-[#333]' 
                    : 'text-[#888] hover:text-white hover:bg-[#1a1a1a]/50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#00ff88]' : 'text-[#666]'}`} />
                {tab.label}
              </button>
            );
          })}
       </div>

       {/* Tab Content */}
       <div className="flex-1 overflow-y-auto pr-2 space-y-6">
          
          {/* TAB 1: ESPECIFICAÇÕES TÉCNICAS */}
          {activeTab === 'technical' && (
             <div className="space-y-6 animate-fade-in">
                
                {/* Dados Principais */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                    <SectionTitle title="Dados Elétricos Principais" icon={Zap} />
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <DisplayValue label="Potência" value={specs.technicalFeatures?.power} highlight />
                        <DisplayValue label="Tensão" value={specs.technicalFeatures?.voltage} highlight />
                        <DisplayValue label="Frequência" value={specs.technicalFeatures?.frequency} />
                        <DisplayValue label="Corrente" value={specs.technicalFeatures?.current} />
                    </div>
                </div>

                {/* Capacitância e NBI */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                    <SectionTitle title="Capacitância e Isolamento" icon={Activity} />
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        <DisplayValue label="Capacitância Nominal" value={specs.technicalFeatures?.capacitance} unit="µF" highlight />
                        <DisplayValue label="NBI" value={specs.technicalFeatures?.nbi} />
                        <div className="bg-[#1a1a1a] p-3 rounded-lg border border-[#3a3a3a]">
                           <div className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-1">Tipo Capacitor</div>
                           <div className="text-white font-bold text-lg">{specs.technicalFeatures?.type || '-'}</div>
                        </div>
                    </div>

                    {/* Tolerâncias */}
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                       <div className="bg-[#1a1a1a] p-3 rounded-lg border border-[#3a3a3a]">
                          <div className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2">Tolerância a Seco</div>
                          <div className="flex justify-between items-center text-sm">
                             <span className="text-[#666]">Mín: <span className="text-white font-mono">{specs.technicalFeatures?.dryCapacitanceRangeMin || '-'} µF</span></span>
                             <span className="text-[#666]">Máx: <span className="text-white font-mono">{specs.technicalFeatures?.dryCapacitanceRangeMax || '-'} µF</span></span>
                          </div>
                       </div>
                       <div className="bg-[#1a1a1a] p-3 rounded-lg border border-[#3a3a3a]">
                          <div className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-2">Tolerância Impregnado</div>
                          <div className="flex justify-between items-center text-sm">
                             <span className="text-[#666]">Mín: <span className="text-white font-mono">{specs.technicalFeatures?.impregnatedCapacitanceRangeMin || '-'} µF</span></span>
                             <span className="text-[#666]">Máx: <span className="text-white font-mono">{specs.technicalFeatures?.impregnatedCapacitanceRangeMax || '-'} µF</span></span>
                          </div>
                       </div>
                    </div>
                </div>

                {/* Configuração */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                   <SectionTitle title="Configuração" icon={Settings} />
                   <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      <DisplayValue label="Fases" value={specs.technicalFeatures?.phases} />
                      <DisplayValue label="Trifásico" value={formatBoolean(specs.technicalFeatures?.isThreePhase)} />
                      {specs.technicalFeatures?.isThreePhase === 'S' && (
                        <DisplayValue label="Tipo Ligação" value={specs.technicalFeatures?.connectionType} />
                      )}
                   </div>
                </div>
             </div>
          )}

          {/* TAB 2: BOBINAGEM */}
          {activeTab === 'winding' && (
             <div className="space-y-6 animate-fade-in">
                
                {/* Dados da Bobina */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                    <SectionTitle title="Dados da Bobina" icon={Layers} />
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        <DisplayValue label="Comprimento Bobina" value={specs.coilLength} />
                        <DisplayValue label="Comprimento Alumínio" value={specs.aluminumLength} />
                        <DisplayValue label="Diâmetro Eixo" value={specs.axisDiameter} />
                        <DisplayValue label="Nº Voltas" value={specs.turns} highlight />
                        <DisplayValue label="Margem Dobrada" value={formatBoolean(specs.doubleMargin)} />
                        <DisplayValue label="Fator de Espaço" value={specs.spaceFactor} />
                    </div>
                    {specs.materialObservation && (
                       <div className="mt-4 bg-[#1a1a1a] p-3 rounded border border-[#ffd700]/30 text-[#ffd700] text-sm">
                          <span className="font-bold block mb-1">Observações:</span>
                          {specs.materialObservation}
                       </div>
                    )}
                </div>

                {/* Tabela de Materiais */}
                <div className="bg-[#2a2a2a] rounded-xl border border-[#3a3a3a] overflow-hidden">
                    <div className="bg-[#333] p-3 border-b border-[#444] flex items-center gap-2">
                       <Layers className="w-5 h-5 text-[#00ff88]" />
                       <h3 className="font-bold text-white">Disposição do Material</h3>
                    </div>
                    <div className="p-4">
                        <table className="w-full text-sm">
                            <thead>
                            <tr className="text-[#a0a0a0] border-b border-[#444]">
                                <th className="text-left pb-2 font-normal w-16">Pos</th>
                                <th className="text-left pb-2 font-normal">Material</th>
                                <th className="text-left pb-2 font-normal">Código</th>
                                <th className="text-center pb-2 font-normal">Qtd</th>
                                <th className="text-right pb-2 font-normal">Tipo</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-[#444]">
                            {specs.materialDisposition && Array.isArray(specs.materialDisposition) && specs.materialDisposition.map((layer) => (
                                <tr key={layer.position} className="hover:bg-[#333]/30">
                                <td className="py-3 text-[#a0a0a0] text-center bg-[#1a1a1a] rounded m-1">#{layer.position}</td>
                                <td className="py-3 text-white font-bold pl-2">{layer.material}</td>
                                <td className="py-3 text-white font-mono opacity-70">{layer.code}</td>
                                <td className="py-3 text-center text-white">{layer.quantity}</td>
                                <td className="py-3 text-right text-[#00ff88]">{layer.type}</td>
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
                    </div>
                </div>

                {/* Dimensões (Cotas) */}
                <div className="bg-[#2a2a2a] rounded-xl border border-[#3a3a3a] overflow-hidden">
                   <div className="bg-[#333] p-3 border-b border-[#444] flex items-center gap-2">
                      <Ruler className="w-5 h-5 text-[#00ff88]" />
                      <h3 className="font-bold text-white">Dimensões da Bobina (Cotas)</h3>
                   </div>
                   <div className="p-4 flex flex-col md:flex-row items-center gap-8">
                      <div className="bg-[#1a1a1a] rounded-lg border border-[#3a3a3a] p-4 flex items-center justify-center flex-shrink-0 min-w-[300px]">
                        <img 
                           src="/Modelo Hertz - Bobina do Capacitor.png" 
                           alt="Esquema da Bobina" 
                           className="w-full h-auto max-h-[300px] object-contain" 
                        />
                      </div>
                      <div className="flex-1 grid grid-cols-3 gap-3 w-full">
                         {specs.dimensions?.quotas && Object.entries(specs.dimensions.quotas).map(([key, value]) => (
                            <div key={key} className="bg-[#1a1a1a] p-2 rounded border border-[#3a3a3a] text-center">
                               <div className="text-[#666] text-xs font-bold mb-1">{key}</div>
                               <div className="text-[#00ff88] font-mono font-bold text-lg">{typeof value === 'string' ? value.replace('mm', '') : value || '-'}</div>
                            </div>
                         ))}
                      </div>
                   </div>
                </div>
             </div>
          )}

          {/* TAB 3: MONTAGEM */}
          {activeTab === 'assembly' && (
             <div className="space-y-6 animate-fade-in">
                
                {/* Montagem do Núcleo */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                    <SectionTitle title="Montagem do Núcleo" icon={Wrench} />
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        <DisplayValue label="Bobinas Série" value={specs.assemblyFeatures?.coreSeriesCoils} />
                        <DisplayValue label="Bobinas Paralelo" value={specs.assemblyFeatures?.coreParallelCoils} />
                        <DisplayValue label="Placa Lateral" value={specs.assemblyFeatures?.sidePlate} />
                    </div>
                </div>

                {/* Componentes */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                    <SectionTitle title="Componentes" icon={Settings} />
                    <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
                        <DisplayValue label="Elo Fusível" value={specs.components?.fuseLinkModel} highlight />
                        <DisplayValue label="Cordoalha" value={specs.components?.braidModel} />
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                        <DisplayValue label="Resistor Lateral" value={formatBoolean(specs.components?.hasLateralResistor)} />
                        <DisplayValue label="Tipo Resistor" value={specs.components?.resistorType} />
                        <DisplayValue label="Série (Resistor)" value={specs.components?.resistorSeries} />
                        <DisplayValue label="Paralelo (Resistor)" value={specs.components?.resistorParallel} />
                    </div>
                    
                    {/* Buchas */}
                    {(specs.components?.bushingType1 || specs.components?.bushingType2) && (
                       <div className="mt-4 pt-4 border-t border-[#333]">
                           <div className="text-[#a0a0a0] text-xs font-medium uppercase tracking-wide mb-3">Buchas</div>
                           <div className="grid grid-cols-2 gap-4">
                               {specs.components?.bushingType1 && (
                                   <div className="bg-[#1a1a1a] p-2 rounded flex justify-between px-4 border border-[#3a3a3a]">
                                       <span className="text-white">{specs.components.bushingType1}</span>
                                       <span className="text-[#00ff88] font-bold">x{specs.components.bushingQty1}</span>
                                   </div>
                               )}
                               {specs.components?.bushingType2 && (
                                   <div className="bg-[#1a1a1a] p-2 rounded flex justify-between px-4 border border-[#3a3a3a]">
                                       <span className="text-white">{specs.components.bushingType2}</span>
                                       <span className="text-[#00ff88] font-bold">x{specs.components.bushingQty2}</span>
                                   </div>
                               )}
                           </div>
                       </div>
                    )}
                </div>

                {/* Solda */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                    <SectionTitle title="Solda do Alumínio" icon={Zap} />
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <DisplayValue label="Série (Solda)" value={specs.assemblyFeatures?.weldingSeriesCoils} />
                        <DisplayValue label="Paralelo (Solda)" value={specs.assemblyFeatures?.weldingParallelCoils} />
                        <DisplayValue label="Tipo Ligação" value={specs.assemblyFeatures?.weldingConnectionType} />
                        <DisplayValue label="Caminhos Solda" value={specs.assemblyFeatures?.weldingPaths} />
                    </div>
                </div>

                {/* Montagem Final */}
                <div className="bg-[#2a2a2a] p-4 rounded-xl border border-[#3a3a3a]">
                    <SectionTitle title="Montagem Final" icon={Settings} />
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        <DisplayValue label="Dimensões Caixa" value={specs.assemblyFeatures?.boxDimensions} />
                        <DisplayValue label="Peso" value={specs.assemblyFeatures?.capacitorWeight} unit="kg" />
                        <DisplayValue label="Altura Alça" value={specs.assemblyFeatures?.handleHeight} />
                        <DisplayValue label="Bobinas Envoltórias" value={specs.assemblyFeatures?.wrappingCoils} />
                        <DisplayValue label="Calço Lateral" value={specs.assemblyFeatures?.sideWedge} />
                    </div>
                </div>
             </div>
          )}
       </div>
    </div>
  );
}
