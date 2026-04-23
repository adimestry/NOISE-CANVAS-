import { useEffect, useRef, useState } from 'react';

export type DrawingStyle = 'Lines' | 'Circles' | 'Particles' | 'Waveform' | 'Ink Blot';

export function useAudioAnalyzer() {
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState(1.0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const droneRef = useRef<OscillatorNode | null>(null);
  const droneGainRef = useRef<GainNode | null>(null);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      
      // Resume context if suspended (browser policy)
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      
      audioContextRef.current = ctx;

      const analyzer = ctx.createAnalyser();
      analyzer.fftSize = 256;
      analyzer.smoothingTimeConstant = 0.8;
      analyzerRef.current = analyzer;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyzer);
      sourceRef.current = source;

      // Ambient Drone
      const drone = ctx.createOscillator();
      const droneGain = ctx.createGain();
      drone.type = 'sine';
      drone.frequency.setValueAtTime(40, ctx.currentTime);
      droneGain.gain.setValueAtTime(0.01, ctx.currentTime); // Barely audible
      
      drone.connect(droneGain);
      droneGain.connect(ctx.destination);
      drone.start();
      
      droneRef.current = drone;
      droneGainRef.current = droneGain;

      setIsActive(true);
      setError(null);
    } catch (err) {
      console.error('Mic access error:', err);
      setError('Microphone access denied or not supported.');
    }
  };

  const stop = () => {
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (droneRef.current) {
      try {
        droneRef.current.stop();
      } catch (e) {
        // Ignore if already stopped
      }
      droneRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.mediaStream.getTracks().forEach(track => track.stop());
      sourceRef.current = null;
    }
    analyzerRef.current = null;
    setIsActive(false);
  };

  const getByteFrequencyData = () => {
    if (!analyzerRef.current) return new Uint8Array(0);
    const data = new Uint8Array(analyzerRef.current.frequencyBinCount);
    analyzerRef.current.getByteFrequencyData(data);
    
    // Apply sensitivity
    if (sensitivity !== 1.0) {
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.min(255, data[i] * sensitivity);
      }
    }
    return data;
  };

  const getByteTimeDomainData = () => {
    if (!analyzerRef.current) return new Uint8Array(0);
    const data = new Uint8Array(analyzerRef.current.frequencyBinCount);
    analyzerRef.current.getByteTimeDomainData(data);
    return data;
  };

  return { start, stop, isActive, error, sensitivity, setSensitivity, getByteFrequencyData, getByteTimeDomainData };
}
