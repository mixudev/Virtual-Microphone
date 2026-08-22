import React, { useState, useRef, useEffect } from 'react';
import { clsx } from 'clsx';

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
  size?: number;
  color?: string;
}

export const Knob: React.FC<KnobProps> = ({
  label,
  value,
  min,
  max,
  step = 0.1,
  unit = '',
  onChange,
  size = 54,
  color = '#3b82f6',
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef(0);
  const startVal = useRef(value);

  // Map value to -135 to +135 degrees (270 deg range)
  const norm = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -135 + norm * 270;

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    startY.current = e.clientY;
    startVal.current = value;
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dy = startY.current - e.clientY;
      const range = max - min;
      const delta = (dy / 150) * range;
      let newVal = startVal.current + delta;
      newVal = Math.round(newVal / step) * step;
      newVal = Math.max(min, Math.min(max, newVal));
      onChange(newVal);
    };

    const handleMouseUp = () => setIsDragging(false);

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, max, min, onChange, step]);

  return (
    <div className="flex flex-col items-center select-none group cursor-ns-resize">
      <div
        onMouseDown={handleMouseDown}
        style={{ width: size, height: size }}
        className="relative flex items-center justify-center rounded-full bg-surface border-2 border-surface-border group-hover:border-blue-500/50 shadow-inner"
      >
        {/* Background Arc Ring */}
        <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 36 36">
          <path
            className="text-surface-border"
            strokeWidth="3"
            stroke="currentColor"
            fill="none"
            strokeDasharray="75, 100"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          />
          <path
            style={{ stroke: color }}
            strokeWidth="3.2"
            strokeDasharray={`${norm * 75}, 100`}
            strokeLinecap="round"
            fill="none"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          />
        </svg>

        {/* Center Knob Dial */}
        <div
          className="w-7 h-7 rounded-full bg-background-secondary border border-surface-border shadow-md flex items-center justify-center transition-transform duration-75"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <div className="w-1 h-2.5 bg-white rounded-full -translate-y-1.5 shadow-sm" />
        </div>
      </div>

      <span className="text-[11px] font-medium text-gray-300 mt-1.5">{label}</span>
      <span className="font-mono text-[10px] text-blue-400">
        {Number(value).toFixed(step < 1 ? 1 : 0)}{unit}
      </span>
    </div>
  );
};
