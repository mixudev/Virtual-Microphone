import React from 'react';
import { clsx } from 'clsx';

interface ToggleProps {
  label?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  activeColor?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  label,
  checked,
  onChange,
  disabled = false,
  size = 'md',
}) => {
  return (
    <label className={clsx('inline-flex items-center gap-2.5 cursor-pointer select-none', disabled && 'opacity-50 cursor-not-allowed')}>
      <div className="relative">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <div
          className={clsx(
            'rounded-full transition-colors duration-200 border',
            size === 'sm' ? 'w-8 h-4.5' : 'w-10 h-5.5',
            checked
              ? 'bg-blue-600 border-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]'
              : 'bg-surface border-surface-border'
          )}
        />
        <div
          className={clsx(
            'absolute top-0.5 bg-white rounded-full transition-transform duration-200 shadow-sm',
            size === 'sm' ? 'w-3.5 h-3.5' : 'w-4.5 h-4.5',
            checked
              ? size === 'sm' ? 'translate-x-3.5' : 'translate-x-4.5'
              : 'translate-x-0.5'
          )}
        />
      </div>
      {label && <span className="text-xs font-medium text-gray-200">{label}</span>}
    </label>
  );
};
