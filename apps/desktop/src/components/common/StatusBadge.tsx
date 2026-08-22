import React from 'react';
import { clsx } from 'clsx';

interface StatusBadgeProps {
  status: 'active' | 'inactive' | 'warning' | 'error' | 'neutral';
  label: string;
  dotOnly?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, dotOnly = false }) => {
  const dotColors = {
    active: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]',
    inactive: 'bg-gray-500',
    warning: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.8)]',
    error: 'bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]',
    neutral: 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]',
  }[status];

  const badgeStyles = {
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    inactive: 'bg-gray-500/10 text-gray-400 border-gray-500/30',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    error: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
    neutral: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  }[status];

  if (dotOnly) {
    return (
      <span className="relative flex h-2.5 w-2.5" title={label}>
        <span className={clsx('animate-ping absolute inline-flex h-full w-full rounded-full opacity-75', dotColors)} />
        <span className={clsx('relative inline-flex rounded-full h-2.5 w-2.5', dotColors)} />
      </span>
    );
  }

  return (
    <span className={clsx('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border select-none', badgeStyles)}>
      <span className={clsx('w-1.5 h-1.5 rounded-full', dotColors)} />
      {label}
    </span>
  );
};
