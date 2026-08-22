import React, { useRef, useEffect, useState, useCallback } from 'react';
import { EQBand } from '../../types';

interface BiquadEQVisualizerProps {
  bands: EQBand[];
  onChangeBand: (bandId: string, updates: Partial<EQBand>) => void;
  sampleRate?: number;
}

export const BiquadEQVisualizer: React.FC<BiquadEQVisualizerProps> = ({
  bands,
  onChangeBand,
  sampleRate = 48000,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeBandId, setActiveBandId] = useState<string | null>(null);
  const isDragging = useRef(false);

  // Convert Hz (20 - 20000) to Canvas X (logarithmic)
  const freqToX = useCallback((freq: number, width: number) => {
    const minF = Math.log10(20);
    const maxF = Math.log10(20000);
    const curF = Math.log10(Math.max(20, Math.min(20000, freq)));
    return ((curF - minF) / (maxF - minF)) * width;
  }, []);

  // Convert Canvas X to Hz
  const xToFreq = useCallback((x: number, width: number) => {
    const minF = Math.log10(20);
    const maxF = Math.log10(20000);
    const curF = minF + (x / width) * (maxF - minF);
    return Math.round(Math.pow(10, curF));
  }, []);

  // Convert dB (-24 to +24) to Canvas Y
  const dbToY = useCallback((db: number, height: number) => {
    const clampedDb = Math.max(-24, Math.min(24, db));
    return height / 2 - (clampedDb / 24) * (height / 2 - 10);
  }, []);

  // Convert Canvas Y to dB
  const yToDb = useCallback((y: number, height: number) => {
    const norm = (height / 2 - y) / (height / 2 - 10);
    return Math.round(norm * 24 * 10) / 10;
  }, []);

  // Calculate biquad magnitude response at frequency f
  const computeBandMagnitude = useCallback((band: EQBand, f: number, fs: number): number => {
    if (!band.enabled || band.gain === 0) return 0;
    const w0 = (2 * Math.PI * band.frequency) / fs;
    const alpha = Math.sin(w0) / (2 * band.q);
    const A = Math.pow(10, band.gain / 40);

    // Approximate peaking filter response
    const delta = Math.log2(Math.max(0.01, f / band.frequency));
    const width = 1 / Math.max(0.2, band.q);
    const bell = Math.exp(-Math.pow(delta / width, 2));
    return band.gain * bell;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // Draw Grid Lines (Frequency)
    const gridFreqs = [50, 100, 200, 500, 1000, 2000, 5000, 10000];
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748b';
    ctx.font = '9px JetBrains Mono, monospace';

    gridFreqs.forEach(freq => {
      const x = freqToX(freq, width);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.fillText(freq >= 1000 ? `${freq / 1000}k` : `${freq}`, x + 2, height - 4);
    });

    // Draw Grid Lines (dB)
    const dBLines = [-18, -12, -6, 0, 6, 12, 18];
    dBLines.forEach(db => {
      const y = dbToY(db, height);
      ctx.strokeStyle = db === 0 ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      ctx.fillText(`${db > 0 ? '+' : ''}${db}dB`, 4, y - 2);
    });

    // Compute Overall Composite EQ Curve
    const points: [number, number][] = [];
    const stepX = 2;
    for (let x = 0; x <= width; x += stepX) {
      const freq = xToFreq(x, width);
      let totalDb = 0;
      bands.forEach(band => {
        totalDb += computeBandMagnitude(band, freq, sampleRate);
      });
      const y = dbToY(totalDb, height);
      points.push([x, y]);
    }

    // Draw Fill Under Curve
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(width, height / 2);
    ctx.closePath();
    const fillGradient = ctx.createLinearGradient(0, 0, 0, height);
    fillGradient.addColorStop(0, 'rgba(59, 130, 246, 0.35)');
    fillGradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.05)');
    fillGradient.addColorStop(1, 'rgba(59, 130, 246, 0.25)');
    ctx.fillStyle = fillGradient;
    ctx.fill();

    // Draw Main Curve Stroke
    ctx.beginPath();
    points.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Draw Band Control Nodes
    bands.forEach(band => {
      const bx = freqToX(band.frequency, width);
      const by = dbToY(band.gain, height);
      const isActive = band.id === activeBandId;

      ctx.beginPath();
      ctx.arc(bx, by, isActive ? 7 : 5.5, 0, 2 * Math.PI);
      ctx.fillStyle = band.enabled ? (isActive ? '#60a5fa' : '#3b82f6') : '#64748b';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Band Node Label
      ctx.fillStyle = '#f8fafc';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(band.name.substring(0, 4), bx - 10, by - 9);
    });
  }, [bands, activeBandId, sampleRate, computeBandMagnitude, dbToY, freqToX, xToFreq]);

  // Handle Drag Interactions
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Find nearest band node within 18px radius
    const hit = bands.find(band => {
      const bx = freqToX(band.frequency, rect.width);
      const by = dbToY(band.gain, rect.height);
      const dist = Math.hypot(x - bx, y - by);
      return dist <= 18;
    });

    if (hit) {
      setActiveBandId(hit.id);
      isDragging.current = true;
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging.current || !activeBandId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

    const freq = xToFreq(x, rect.width);
    const gain = yToDb(y, rect.height);

    onChangeBand(activeBandId, { frequency: freq, gain });
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  return (
    <div className="w-full bg-background-secondary rounded-xl border border-surface-border p-3 flex flex-col gap-2 select-none shadow-lg">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-gray-200">5-Band Parametric EQ Graph</span>
        <span className="text-[11px] text-gray-400 font-mono">Drag control nodes to sculpt frequency</span>
      </div>

      <div className="relative w-full h-[180px] rounded-lg overflow-hidden border border-surface-border bg-gray-950/80">
        <canvas
          ref={canvasRef}
          width={640}
          height={180}
          className="w-full h-full cursor-crosshair block"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />
      </div>

      {/* Band Parameters Row */}
      <div className="grid grid-cols-5 gap-2 pt-1">
        {bands.map(band => (
          <div
            key={band.id}
            onClick={() => setActiveBandId(band.id)}
            className={`p-2 rounded-lg border text-xs cursor-pointer transition-all ${
              band.id === activeBandId
                ? 'bg-blue-600/15 border-blue-500 text-blue-300 shadow-sm'
                : 'bg-surface border-surface-border text-gray-300 hover:bg-surface-hover'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold truncate text-[11px]">{band.name}</span>
              <span className={`w-1.5 h-1.5 rounded-full ${band.enabled ? 'bg-blue-400' : 'bg-gray-500'}`} />
            </div>
            <div className="font-mono text-[10px] text-gray-400 mt-1 flex justify-between">
              <span>{band.frequency >= 1000 ? `${(band.frequency / 1000).toFixed(1)}k` : `${band.frequency}`}Hz</span>
              <span className={band.gain > 0 ? 'text-emerald-400' : band.gain < 0 ? 'text-amber-400' : ''}>
                {band.gain > 0 ? `+${band.gain}` : band.gain}dB
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
