import React, { useRef, useEffect } from 'react';
import { clsx } from 'clsx';

interface AudioMeterProps {
  peak: number; // 0.0 to 1.0 (or normalized linear)
  rms?: number;  // 0.0 to 1.0
  label?: string;
  orientation?: 'vertical' | 'horizontal';
  height?: number;
  width?: number;
  showScale?: boolean;
  isClipping?: boolean;
}

export const AudioMeter: React.FC<AudioMeterProps> = ({
  peak,
  rms = 0,
  label,
  orientation = 'vertical',
  height = 140,
  width = 16,
  showScale = true,
  isClipping = false,
}) => {
  const peakHoldRef = useRef(0);
  const peakHoldTimeRef = useRef(0);

  // Peak hold logic with smooth decay
  const currentPeak = Math.max(0, Math.min(1, peak));
  if (currentPeak >= peakHoldRef.current) {
    peakHoldRef.current = currentPeak;
    peakHoldTimeRef.current = Date.now();
  } else if (Date.now() - peakHoldTimeRef.current > 1000) {
    peakHoldRef.current = Math.max(0, peakHoldRef.current - 0.04);
  }

  const peakPct = Math.round(currentPeak * 100);
  const rmsPct = Math.round(Math.max(0, Math.min(1, rms)) * 100);
  const holdPct = Math.round(peakHoldRef.current * 100);

  if (orientation === 'horizontal') {
    return (
      <div className="flex flex-col gap-1 w-full select-none">
        {label && (
          <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono">
            <span>{label}</span>
            <span className={clsx(isClipping ? 'text-red-400 font-bold animate-pulse' : 'text-gray-300')}>
              {isClipping ? 'CLIP' : `${(20 * Math.log10(Math.max(0.001, currentPeak))).toFixed(1)} dB`}
            </span>
          </div>
        )}
        <div className="relative w-full h-3 bg-gray-950 rounded-sm overflow-hidden border border-surface-border flex items-center">
          {/* RMS Bar */}
          <div
            className="absolute left-0 h-full bg-blue-500/50 transition-all duration-75"
            style={{ width: `${rmsPct}%` }}
          />
          {/* Peak Gradient Bar */}
          <div
            className="absolute left-0 h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 opacity-90 transition-all duration-75"
            style={{ width: `${peakPct}%` }}
          />
          {/* Peak Hold Marker */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-sm transition-all duration-75"
            style={{ left: `${holdPct}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      {/* Clip Indicator LED */}
      <div
        className={clsx(
          'w-3.5 h-1.5 rounded-sm transition-all duration-150',
          isClipping || currentPeak >= 0.98
            ? 'bg-rose-500 shadow-[0_0_8px_#ef4444]'
            : 'bg-gray-800'
        )}
      />

      <div className="flex items-center gap-1.5">
        {/* Scale labels */}
        {showScale && (
          <div className="flex flex-col justify-between text-[9px] font-mono text-gray-500 select-none py-0.5 h-[140px] text-right">
            <span>0</span>
            <span>-6</span>
            <span>-12</span>
            <span>-24</span>
            <span>-36</span>
            <span>-inf</span>
          </div>
        )}

        {/* Vertical Meter Column */}
        <div
          className="relative bg-gray-950 rounded-sm overflow-hidden border border-surface-border"
          style={{ width, height }}
        >
          {/* LED segment lines overlay */}
          <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none opacity-30">
            {Array.from({ length: 24 }).map((_, i) => (
              <div key={i} className="h-0.5 bg-black w-full" />
            ))}
          </div>

          {/* RMS fill */}
          <div
            className="absolute bottom-0 w-full bg-blue-500/60 transition-all duration-75"
            style={{ height: `${rmsPct}%` }}
          />

          {/* Peak fill with multi-stop LED gradient */}
          <div
            className="absolute bottom-0 w-full bg-gradient-to-t from-emerald-500 via-amber-400 to-rose-500 opacity-90 transition-all duration-75"
            style={{ height: `${peakPct}%` }}
          />

          {/* Peak hold line */}
          <div
            className="absolute left-0 right-0 h-0.5 bg-white z-10 shadow-sm transition-all duration-75"
            style={{ bottom: `${holdPct}%` }}
          />
        </div>
      </div>

      {label && <span className="text-[10px] font-medium text-gray-400 text-center truncate max-w-[50px]">{label}</span>}
    </div>
  );
};
