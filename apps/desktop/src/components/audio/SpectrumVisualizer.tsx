import React, { useRef, useEffect } from 'react';

interface SpectrumVisualizerProps {
  active?: boolean;
  peakLevel?: number;
  height?: number;
  barCount?: number;
}

export const SpectrumVisualizer: React.FC<SpectrumVisualizerProps> = ({
  active = true,
  peakLevel = 0.5,
  height = 80,
  barCount = 36,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const barsRef = useRef<number[]>(new Array(barCount).fill(0));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let phase = 0;

    const render = () => {
      const width = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, width, h);

      phase += 0.05;
      const barWidth = (width / barCount) - 2;

      for (let i = 0; i < barCount; i++) {
        // Calculate target height from simulated spectral distribution
        const freqWeight = Math.sin((i / barCount) * Math.PI);
        const dynamicWave = Math.sin(phase + i * 0.2) * 0.3 + 0.7;
        const target = active ? peakLevel * freqWeight * dynamicWave * h * 0.9 : 2;

        // Smooth decay interpolation
        barsRef.current[i] = barsRef.current[i] * 0.75 + target * 0.25;
        const barHeight = Math.max(2, barsRef.current[i]);

        // Gradient from blue to cyan/emerald
        const gradient = ctx.createLinearGradient(0, h, 0, h - barHeight);
        gradient.addColorStop(0, '#1e3a8a');
        gradient.addColorStop(0.5, '#3b82f6');
        gradient.addColorStop(1, '#06b6d4');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(i * (barWidth + 2), h - barHeight, barWidth, barHeight, [2, 2, 0, 0]);
        ctx.fill();
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [active, peakLevel, barCount]);

  return (
    <div className="w-full bg-background-secondary/80 rounded-lg p-2 border border-surface-border overflow-hidden">
      <canvas
        ref={canvasRef}
        width={380}
        height={height}
        className="w-full h-full block"
      />
    </div>
  );
};
