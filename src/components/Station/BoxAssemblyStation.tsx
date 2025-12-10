import React, { useState, useRef, useEffect } from 'react';
import { ScanLine, CheckCircle, Package, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MOCK_PROJECTS } from '../../data/stations';

interface BoxAssemblyStationProps {
  title?: string;
  subtitle?: string;
  stationId?: string;
  itemLabel?: string;
}

export function BoxAssemblyStation({ 
  title = "Montagem na Caixa", 
  subtitle = "Registro de montagem final",
  stationId,
  itemLabel = "Núcleo"
}: BoxAssemblyStationProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  
  const [scannerInput, setScannerInput] = useState('');
  const [todayCount, setTodayCount] = useState(0);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<string[]>([]);
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  // Auto-focus on mount
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  // Calculate queue (mock: nucleos with components welded)
  const queueCount = 87; // Mock value - in real app, calculate from database

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    
    const code = scannerInput.trim();
    if (!code) return;

    // Mock validation - aceita qualquer código
    const isValid = true;

    if (isValid) {
      // Success - register box assembly
      setLastScanned(code);
      setTodayCount(prev => prev + 1);
      setRecentScans(prev => [code, ...prev.slice(0, 9)]); // Keep last 10
      setFeedbackStatus('success');
      setFeedbackMessage(`${itemLabel} registrado com sucesso!`);
      setScannerInput('');
      
      // Reset feedback after 2s
      setTimeout(() => {
        setFeedbackStatus('idle');
        setFeedbackMessage('');
      }, 2000);
    } else {
      // Error
      setFeedbackStatus('error');
      setFeedbackMessage('Código inválido!');
      
      setTimeout(() => {
        setFeedbackStatus('idle');
        setFeedbackMessage('');
        setScannerInput('');
      }, 3000);
    }
  };

  return (
    <div className="min-h-screen bg-[#1a1a1a] flex flex-col">
      {/* Header */}
      <div className="bg-[#2a2a2a] border-b border-[#3a3a3a] p-4 shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => navigate('/')} 
              className="bg-[#3a3a3a] p-3 rounded-xl text-[#a0a0a0] hover:text-white hover:bg-[#4a4a4a] transition-colors border border-[#444]"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            
            <div>
              <h1 className="text-2xl font-bold text-white leading-none">{title}</h1>
              <div className="text-sm text-[#a0a0a0] mt-1">{subtitle}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4 md:p-6">
        <div className="max-w-7xl mx-auto h-full">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
            
            {/* Left Column - Scanner Area */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              
              {/* Today Counter */}
              <div className="bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-2">
                  Montagens Hoje
                </div>
                <div className="text-[#00ff88] font-bold text-6xl font-mono">
                  {todayCount}
                </div>
              </div>

              {/* Scanner */}
              <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 flex flex-col">
                
                {/* Last Scanned */}
                {lastScanned ? (
                  <div className="mb-6 bg-[#00ff88]/10 border-2 border-[#00ff88]/30 rounded-xl p-4">
                    <div className="text-[#a0a0a0] text-xs uppercase tracking-wider mb-1">
                      Último Registrado
                    </div>
                    <div className="text-[#00ff88] font-bold text-3xl font-mono">
                      {lastScanned}
                    </div>
                  </div>
                ) : (
                  <div className="mb-6 text-center opacity-50">
                    <Package className="w-16 h-16 mx-auto mb-2 text-[#a0a0a0]" />
                    <div className="text-[#a0a0a0]">Nenhum {itemLabel.toLowerCase()} registrado ainda</div>
                  </div>
                )}

                {/* Scanner Input */}
                <div className="flex-1 flex flex-col justify-center">
                  <div className="bg-[#1a1a1a] p-8 rounded-xl border-2 border-dashed border-[#3a3a3a] text-center mb-6">
                    <ScanLine className="w-24 h-24 mx-auto mb-4 text-[#00ff88] animate-pulse" />
                    <p className="text-white text-lg mb-2">Escaneie o código do {itemLabel.toLowerCase()}</p>
                    <p className="text-[#a0a0a0] text-sm">Formato: 12345-01/005</p>
                  </div>

                  <form onSubmit={handleScan} className="space-y-4">
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <ScanLine className="h-6 w-6 text-[#00ff88] animate-pulse" />
                      </div>
                      <input 
                        ref={inputRef}
                        type="text" 
                        value={scannerInput} 
                        onChange={e => setScannerInput(e.target.value)} 
                        placeholder={`Escanear código do ${itemLabel.toLowerCase()}...`}
                        className="w-full bg-[#1a1a1a] border-2 border-[#3a3a3a] rounded-xl py-4 pl-14 pr-4 text-white text-2xl font-mono placeholder-gray-600 focus:outline-none focus:border-[#00ff88] focus:ring-2 focus:ring-[#00ff88] transition-all text-center"
                        autoFocus
                      />
                    </div>

                    {/* Feedback */}
                    {feedbackStatus === 'success' && (
                      <div className="bg-[#00ff88]/10 border border-[#00ff88]/30 p-4 rounded-lg flex items-center gap-3 text-[#00ff88] animate-fade-in">
                        <CheckCircle className="w-6 h-6 flex-shrink-0" />
                        <span className="font-medium">{feedbackMessage}</span>
                      </div>
                    )}
                    {feedbackStatus === 'error' && (
                      <div className="bg-[#ff4444]/10 border border-[#ff4444]/30 p-4 rounded-lg flex items-center gap-3 text-[#ff4444] animate-fade-in">
                        <ScanLine className="w-6 h-6 flex-shrink-0" />
                        <span className="font-medium">{feedbackMessage}</span>
                      </div>
                    )}
                  </form>
                </div>
              </div>
            </div>

            {/* Right Column - Info */}
            <div className="flex flex-col gap-6">
              
              {/* Queue */}
              <div className="bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-2">
                  Fila de Espera
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="text-[#ffd700] font-bold text-5xl font-mono">{queueCount}</div>
                  <span className="text-[#a0a0a0]">{itemLabel.toLowerCase()}s</span>
                </div>
                <div className="text-xs text-[#a0a0a0]">
                  Aguardando montagem na caixa
                </div>
              </div>

              {/* Recent Scans */}
              <div className="flex-1 bg-[#2a2a2a] rounded-2xl border border-[#3a3a3a] p-6 overflow-hidden flex flex-col">
                <div className="text-[#a0a0a0] text-sm uppercase tracking-wide mb-4">
                  Últimos Registros
                </div>
                
                <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                  {recentScans.length > 0 ? (
                    recentScans.map((code, idx) => (
                      <div 
                        key={idx} 
                        className="bg-[#1a1a1a] p-3 rounded-lg border border-[#333] font-mono text-sm text-white flex items-center gap-2"
                      >
                        <span className="text-[#555] text-xs">#{recentScans.length - idx}</span>
                        <span className="flex-1">{code}</span>
                        <CheckCircle className="w-4 h-4 text-[#00ff88]" />
                      </div>
                    ))
                  ) : (
                    <div className="h-full flex items-center justify-center text-[#a0a0a0] opacity-30">
                      <div className="text-center">
                        <Package className="w-12 h-12 mx-auto mb-2" />
                        <p className="text-sm">Nenhum registro ainda</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
