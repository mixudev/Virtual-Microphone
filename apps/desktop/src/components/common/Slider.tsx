import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface SliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  className?: string;
  showValue?: boolean;
  formatValue?: (v: number) => string;
  disabled?: boolean;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  className,
  showValue = true,
  formatValue,
  disabled = false,
}) => {
  const percentage = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  const displayString = formatValue
    ? formatValue(value)
    : `${Number(value).toFixed(step < 1 ? 1 : 0)}${unit}`;

  return (
    <div className={twMerge('flex flex-col gap-1.5 w-full select-none', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs">
          {label && <span className="font-medium text-gray-300">{label}</span>}
          {showValue && (
            <span className="font-mono text-xs text-blue-400 bg-surface px-1.5 py-0.5 rounded border border-surface-border">
              {displayString}
            </span>
          )}
        </div>
      )}
      <div className="relative flex items-center h-6">
        {/* Track fill indicator */}
        <div
          className="absolute left-0 h-1.5 bg-blue-500 rounded-full pointer-events-none transition-all duration-75"
          style={{ width: `${percentage}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className={clsx(
            'w-full cursor-pointer z-10 disabled:opacity-40 disabled:cursor-not-allowed',
            disabled && 'pointer-events-none'
          )}
        />
      </div>
    </div>
  );
};
