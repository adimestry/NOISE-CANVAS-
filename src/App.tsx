import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mic, 
  MicOff, 
  Download, 
  Trash2, 
  Play, 
  Square, 
  Info, 
  Settings, 
  Maximize2, 
  Activity,
  Volume2,
  Cpu
} from 'lucide-react';
import { useAudioAnalyzer, DrawingStyle } from './hooks/useAudioAnalyzer';
import { nameArtwork } from './lib/ai';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [style, setStyle] = useState<DrawingStyle>('Lines');
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [artworkInfo, setArtworkInfo] = useState<{ title: string; mood: string } | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [isNaming, setIsNaming] = useState(false);
  const [persistence, setPersistence] = useState(1.0); // 1.0 = infinite, < 1.0 = decay
  const [micLevel, setMicLevel] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(true); // Always dark in studio mode
  
  const { 
    start, 
    stop, 
    isActive, 
    error, 
    sensitivity, 
    setSensitivity, 
    getByteFrequencyData, 
    getByteTimeDomainData 
  } = useAudioAnalyzer();
  
  const animationRef = useRef<number>(0);
  const audioHistoryRef = useRef<number[]>([]);
  const lastDrawTimeRef = useRef<number>(0);

  const styles: DrawingStyle[] = ['Lines', 'Circles', 'Particles', 'Waveform', 'Ink Blot'];

  // Initial canvas fill
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const rect = canvas.parentElement?.getBoundingClientRect();
        if (rect) {
          const dpr = window.devicePixelRatio || 1;
          canvas.width = rect.width * dpr;
          canvas.height = rect.height * dpr;
          canvas.style.width = `${rect.width}px`;
          canvas.style.height = `${rect.height}px`;
          ctx.scale(dpr, dpr);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, rect.width, rect.height);
        }
      }
    }
  }, []);

  // Production-ready canvas drawing with performance optimization
  useEffect(() => {
    if (isActive) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const resize = () => {
        window.requestAnimationFrame(() => {
          const rect = canvas.parentElement?.getBoundingClientRect();
          if (!rect) return;

          const dpr = window.devicePixelRatio || 1;
          const newWidth = Math.floor(rect.width * dpr);
          const newHeight = Math.floor(rect.height * dpr);
          
          if (canvas.width === newWidth && canvas.height === newHeight) return;

          // Save current content
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = canvas.width;
          tempCanvas.height = canvas.height;
          const tempCtx = tempCanvas.getContext('2d');
          if (tempCtx && canvas.width > 0 && canvas.height > 0) {
            tempCtx.drawImage(canvas, 0, 0);
          }

          canvas.width = newWidth;
          canvas.height = newHeight;
          canvas.style.width = `${rect.width}px`;
          canvas.style.height = `${rect.height}px`;
          ctx.scale(dpr, dpr);
          
          // Restore content or fill white
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, rect.width, rect.height);
          if (tempCtx && canvas.width > 0 && canvas.height > 0) {
            ctx.drawImage(tempCanvas, 0, 0, rect.width, rect.height);
          }
        });
      };
      
      resize();
      const resizeObserver = new ResizeObserver(resize);
      if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

      const draw = (time: number) => {
        // Throttle drawing to ~60fps if needed, though requestAnimationFrame handles it
        const freqData = getByteFrequencyData();
        const timeData = getByteTimeDomainData();
        
        const rect = canvas.parentElement?.getBoundingClientRect();
        if (!rect) return;
        const width = rect.width;
        const height = rect.height;

        // Calculate average volume
        const avg = freqData.reduce((a, b) => a + b, 0) / freqData.length;
        setMicLevel(avg);
        if (isRecording) {
          audioHistoryRef.current.push(avg);
        }

        // Apply decay/persistence
        if (persistence < 1.0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${0.1 * (1.0 - persistence)})`;
          ctx.fillRect(0, 0, width, height);
        }

        ctx.strokeStyle = '#000000';
        ctx.fillStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const centerX = width / 2;
        const centerY = height / 2;

        if (style === 'Lines') {
          ctx.beginPath();
          for (let i = 0; i < freqData.length; i++) {
            const amplitude = freqData[i];
            const x = (i / freqData.length) * width;
            const y = height - (amplitude / 255) * height;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        } else if (style === 'Circles') {
          for (let i = 0; i < freqData.length; i += 12) {
            const amplitude = freqData[i];
            if (amplitude > 60) {
              ctx.beginPath();
              ctx.arc(
                Math.random() * width,
                Math.random() * height,
                (amplitude / 255) * 40,
                0,
                Math.PI * 2
              );
              ctx.stroke();
            }
          }
        } else if (style === 'Particles') {
          for (let i = 0; i < freqData.length; i += 6) {
            const amplitude = freqData[i];
            if (amplitude > 120) {
              ctx.fillRect(
                Math.random() * width,
                Math.random() * height,
                1.5,
                1.5
              );
            }
          }
        } else if (style === 'Waveform') {
          ctx.beginPath();
          for (let i = 0; i < timeData.length; i++) {
            const v = timeData[i] / 128.0;
            const y = v * (height / 2);
            const x = (i / timeData.length) * width;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        } else if (style === 'Ink Blot') {
          ctx.beginPath();
          const radius = (avg / 255) * 80;
          if (radius > 4) {
            ctx.arc(
              centerX + (Math.random() - 0.5) * (width * 0.4), 
              centerY + (Math.random() - 0.5) * (height * 0.4), 
              radius, 0, Math.PI * 2
            );
            ctx.fill();
          }
        }

        animationRef.current = requestAnimationFrame(draw);
      };

      animationRef.current = requestAnimationFrame(draw);
      return () => {
        resizeObserver.disconnect();
        cancelAnimationFrame(animationRef.current);
      };
    }
  }, [isActive, style, isRecording]);

  const handleStopRecording = useCallback(async () => {
    setIsRecording(false);
    if (audioHistoryRef.current.length > 0) {
      setIsNaming(true);
      try {
        const info = await nameArtwork(audioHistoryRef.current);
        setArtworkInfo({ title: info.artwork_title, mood: info.mood_description });
      } catch (e) {
        console.error("Naming failed", e);
      } finally {
        setIsNaming(false);
      }
    }
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordTime((prev) => {
          if (prev >= 30) {
            handleStopRecording();
            return 30;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording, handleStopRecording]);

  const handleMicToggle = () => {
    if (isActive) stop();
    else start();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
    setArtworkInfo(null);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `noise-canvas-studio-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  };

  const handleStartRecording = () => {
    setIsRecording(true);
    setRecordTime(0);
    audioHistoryRef.current = [];
    setArtworkInfo(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0B] text-white font-sans selection:bg-[#00FF41] selection:text-black">
      {/* Top Navigation / Status Bar */}
      <header className="h-14 border-b border-[#2A2A2D] flex items-center justify-between px-6 bg-[#161618]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Cpu size={18} className="text-[#00FF41]" />
            <h1 className="font-mono text-sm font-bold tracking-tighter uppercase">Noise_Canvas_v2.0</h1>
          </div>
          <div className="h-4 w-[1px] bg-[#2A2A2D]" />
          <div className="flex items-center gap-2 text-[10px] font-mono text-[#8E8E93] uppercase tracking-wider">
            <Activity size={12} className={isActive ? "text-[#00FF41]" : "text-[#8E8E93]"} />
            <span>Status: {isActive ? 'Active' : 'Standby'}</span>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-mono text-[#8E8E93] uppercase">Decay</span>
            <input 
              type="range" 
              min="0" 
              max="1" 
              step="0.01" 
              value={1 - persistence}
              onChange={(e) => setPersistence(1 - parseFloat(e.target.value))}
              className="w-20 h-1 bg-[#2A2A2D] rounded-full appearance-none cursor-pointer accent-[#00FF41]"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-mono text-[#8E8E93] uppercase">Sensitivity</span>
            <input 
              type="range" 
              min="0.5" 
              max="3.0" 
              step="0.1" 
              value={sensitivity}
              onChange={(e) => setSensitivity(parseFloat(e.target.value))}
              className="w-24 h-1 bg-[#2A2A2D] rounded-full appearance-none cursor-pointer accent-[#00FF41]"
            />
            <span className="text-[10px] font-mono text-[#00FF41] w-6">{sensitivity.toFixed(1)}x</span>
          </div>
          <button 
            onClick={() => setShowInfo(!showInfo)}
            className="text-[#8E8E93] hover:text-white transition-colors"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-grow flex flex-col lg:flex-row p-4 gap-4 overflow-hidden">
        
        {/* Left Sidebar: Style Rack */}
        <aside className="lg:w-64 flex flex-col gap-4">
          <div className="studio-panel flex-grow p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] font-mono text-[#8E8E93] uppercase tracking-widest">Style_Rack</span>
              <div className="w-1.5 h-1.5 rounded-full bg-[#00FF41] shadow-[0_0_8px_#00FF41]" />
            </div>
            
            <div className="flex flex-col gap-2">
              {styles.map((s) => (
                <button
                  key={s}
                  onClick={() => setStyle(s)}
                  className={`group relative flex items-center justify-between px-4 py-3 rounded border transition-all duration-200 ${
                    style === s 
                      ? 'bg-[#00FF41]/10 border-[#00FF41] text-[#00FF41]' 
                      : 'bg-[#1A1A1C] border-[#2A2A2D] text-[#8E8E93] hover:border-[#8E8E93]'
                  }`}
                >
                  <span className="text-xs font-mono uppercase tracking-tighter">{s}</span>
                  {style === s && <div className="w-1 h-1 bg-[#00FF41] rounded-full" />}
                </button>
              ))}
            </div>

            <div className="mt-auto pt-6 border-t border-[#2A2A2D]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono text-[#8E8E93] uppercase">Master_Out</span>
                <Volume2 size={12} className="text-[#8E8E93]" />
              </div>
              <div className="h-32 bg-[#050505] rounded border border-[#2A2A2D] p-2 flex items-end gap-1">
                {/* Mock VU Meter */}
                {Array.from({ length: 12 }).map((_, i) => (
                  <motion.div 
                    key={i}
                    animate={{ height: isActive ? `${Math.random() * 100}%` : '4px' }}
                    className={`flex-grow rounded-t-sm ${i > 8 ? 'bg-[#FF3B30]' : i > 6 ? 'bg-yellow-400' : 'bg-[#00FF41]'}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Center: Main Display */}
        <section className="flex-grow flex flex-col gap-4">
          <div className="flex-grow relative studio-panel overflow-hidden lcd-screen">
            <canvas 
              ref={canvasRef}
              className="w-full h-full"
            />
            
            {/* HUD Overlays */}
            <div className="absolute top-4 left-4 flex flex-col gap-1 pointer-events-none">
              <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-2 py-1 border border-white/10 rounded">
                <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-[#00FF41]' : 'bg-red-500'}`} />
                <span className="text-[9px] font-mono uppercase tracking-widest">Signal: {isActive ? 'Locked' : 'Lost'}</span>
              </div>
              <div className="bg-black/60 backdrop-blur-md px-2 py-1 border border-white/10 rounded">
                <span className="text-[9px] font-mono uppercase tracking-widest text-[#00FF41]">Level: {micLevel.toFixed(0)}</span>
              </div>
              <div className="bg-black/60 backdrop-blur-md px-2 py-1 border border-white/10 rounded">
                <span className="text-[9px] font-mono uppercase tracking-widest">Resolution: Native_DPR</span>
              </div>
            </div>

            {/* Recording HUD */}
            <AnimatePresence>
              {isRecording && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute top-4 right-4 flex items-center gap-3 bg-[#FF3B30] text-white px-4 py-2 rounded-sm font-mono text-xs font-bold uppercase shadow-[0_0_20px_rgba(255,59,48,0.4)]"
                >
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  REC {recordTime.toString().padStart(2, '0')}:00 / 30:00
                </motion.div>
              )}
            </AnimatePresence>

            {/* AI Result HUD */}
            <AnimatePresence>
              {(artworkInfo || isNaming) && !isRecording && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                  className="absolute bottom-6 left-6 right-6 bg-black/80 backdrop-blur-xl border border-[#00FF41]/30 p-6 rounded-lg shadow-2xl"
                >
                  {isNaming ? (
                    <div className="flex items-center gap-4">
                      <div className="w-4 h-4 border-2 border-[#00FF41] border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#00FF41]">AI_Analyzing_Sonic_Signature...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-mono text-[#00FF41] uppercase mb-2 block tracking-widest">Analysis_Complete</span>
                        <h3 className="text-3xl font-bold tracking-tighter uppercase mb-1">{artworkInfo?.title}</h3>
                        <p className="text-sm text-[#8E8E93] italic max-w-xl leading-relaxed">
                          "{artworkInfo?.mood}"
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={handleDownload}
                          className="flex items-center gap-2 bg-[#00FF41] text-black px-4 py-2 rounded font-mono text-[10px] font-bold uppercase hover:bg-white transition-colors"
                        >
                          <Download size={14} /> Export_Data
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Standby Overlay */}
            {!isActive && !error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050505]/80 backdrop-blur-sm">
                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={start}
                  className="group flex flex-col items-center gap-6"
                >
                  <div className="w-24 h-24 rounded-full border-2 border-[#2A2A2D] flex items-center justify-center group-hover:border-[#00FF41] group-hover:shadow-[0_0_30px_rgba(0,255,65,0.2)] transition-all duration-500">
                    <Mic size={40} className="text-[#8E8E93] group-hover:text-[#00FF41] transition-colors" />
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs font-mono uppercase tracking-[0.4em] text-[#8E8E93] group-hover:text-white transition-colors">Initialize_System</span>
                    <div className="flex gap-1">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="w-1 h-1 bg-[#2A2A2D] rounded-full" />
                      ))}
                    </div>
                  </div>
                </motion.button>
              </div>
            )}

            {/* Error Overlay */}
            {error && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/90 p-12 text-center">
                <div className="max-w-md">
                  <div className="text-[#FF3B30] mb-4 flex justify-center">
                    <Cpu size={48} />
                  </div>
                  <h2 className="text-xl font-mono uppercase tracking-widest text-[#FF3B30] mb-2">System_Failure</h2>
                  <p className="text-sm text-[#8E8E93] font-mono leading-relaxed uppercase">{error}</p>
                  <button 
                    onClick={() => window.location.reload()}
                    className="mt-8 px-6 py-2 border border-[#FF3B30] text-[#FF3B30] font-mono text-[10px] uppercase hover:bg-[#FF3B30] hover:text-white transition-all"
                  >
                    Reboot_System
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Control Deck */}
          <div className="h-24 studio-panel flex items-center px-6 gap-8">
            <div className="flex items-center gap-4">
              <button 
                onClick={handleMicToggle}
                className={`w-12 h-12 rounded flex items-center justify-center border-2 transition-all ${
                  isActive 
                    ? 'bg-[#00FF41] border-[#00FF41] text-black shadow-[0_0_15px_rgba(0,255,65,0.3)]' 
                    : 'bg-[#1A1A1C] border-[#2A2A2D] text-[#8E8E93] hover:border-[#8E8E93]'
                }`}
              >
                {isActive ? <Mic size={20} /> : <MicOff size={20} />}
              </button>
              
              <button 
                onClick={isRecording ? handleStopRecording : handleStartRecording}
                disabled={!isActive}
                className={`w-12 h-12 rounded flex items-center justify-center border-2 transition-all disabled:opacity-20 ${
                  isRecording 
                    ? 'bg-[#FF3B30] border-[#FF3B30] text-white shadow-[0_0_15px_rgba(255,59,48,0.3)]' 
                    : 'bg-[#1A1A1C] border-[#2A2A2D] text-[#8E8E93] hover:border-[#8E8E93] hover:text-[#FF3B30]'
                }`}
              >
                {isRecording ? <Square size={20} /> : <Play size={20} />}
              </button>
            </div>

            <div className="h-8 w-[1px] bg-[#2A2A2D]" />

            <div className="flex-grow flex items-center gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[9px] font-mono text-[#8E8E93] uppercase tracking-widest">Master_Controls</span>
                <div className="flex gap-2">
                  <button 
                    onClick={handleClear}
                    className="flex items-center gap-2 px-4 py-2 bg-[#1A1A1C] border border-[#2A2A2D] text-[#8E8E93] font-mono text-[10px] uppercase hover:text-white hover:border-[#8E8E93] transition-all"
                  >
                    <Trash2 size={12} /> Wipe_Buffer
                  </button>
                  <button 
                    onClick={handleDownload}
                    className="flex items-center gap-2 px-4 py-2 bg-[#1A1A1C] border border-[#2A2A2D] text-[#8E8E93] font-mono text-[10px] uppercase hover:text-white hover:border-[#8E8E93] transition-all"
                  >
                    <Download size={12} /> Render_Output
                  </button>
                </div>
              </div>
            </div>

            <div className="hidden md:flex flex-col items-end gap-1">
              <span className="text-[9px] font-mono text-[#8E8E93] uppercase tracking-widest">System_Load</span>
              <div className="flex gap-1">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className={`w-2 h-4 rounded-sm ${i < 4 ? 'bg-[#00FF41]' : i < 7 ? 'bg-[#00FF41]/40' : 'bg-[#2A2A2D]'}`} />
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Info Modal */}
      <AnimatePresence>
        {showInfo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="studio-panel max-w-2xl w-full p-8 relative"
            >
              <button 
                onClick={() => setShowInfo(false)}
                className="absolute top-4 right-4 text-[#8E8E93] hover:text-white"
              >
                <Square size={20} />
              </button>
              
              <div className="flex items-center gap-3 mb-6">
                <Cpu size={24} className="text-[#00FF41]" />
                <h2 className="text-2xl font-mono font-bold uppercase tracking-tighter">System_Documentation</h2>
              </div>

              <div className="space-y-6 font-mono text-sm text-[#8E8E93] leading-relaxed">
                <p>
                  <span className="text-white">NOISE_CANVAS</span> is a high-fidelity sonic visualization workstation. It processes real-time audio input through a series of generative algorithms to produce unique monochrome artifacts.
                </p>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-[#050505] border border-[#2A2A2D] rounded">
                    <span className="text-[#00FF41] block mb-2 text-[10px] uppercase">Core_Engine</span>
                    <p className="text-xs">Web Audio API AnalyserNode with 256-point FFT resolution.</p>
                  </div>
                  <div className="p-4 bg-[#050505] border border-[#2A2A2D] rounded">
                    <span className="text-[#00FF41] block mb-2 text-[10px] uppercase">AI_Processor</span>
                    <p className="text-xs">Gemini 3 Flash neural engine for semantic sonic analysis.</p>
                  </div>
                </div>

                <p className="text-xs italic">
                  "Every sound is a brushstroke. Every silence is a void."
                </p>
              </div>

              <button 
                onClick={() => setShowInfo(false)}
                className="mt-8 w-full py-3 bg-[#00FF41] text-black font-mono font-bold uppercase tracking-widest hover:bg-white transition-colors"
              >
                Close_Documentation
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer Credit */}
      <footer className="h-8 flex items-center justify-center px-6 border-t border-[#2A2A2D] bg-[#050505]">
        <p className="text-[9px] font-mono text-[#8E8E93] uppercase tracking-[0.5em]">
          Studio_Session // {new Date().getFullYear()} // Your Voice. Your Art.
        </p>
      </footer>
    </div>
  );
}
