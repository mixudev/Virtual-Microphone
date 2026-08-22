import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  headerIcon?: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  title,
  subtitle,
  action,
  headerIcon,
}) => {
  return (
    <div
      className={twMerge(
        'bg-surface border border-surface-border rounded-xl shadow-lg p-4 flex flex-col gap-3 transition-colors',
        className
      )}
    >
      {(title || subtitle || action || headerIcon) && (
        <div className="flex items-center justify-between pb-2 border-b border-surface-border/60">
          <div className="flex items-center gap-2.5">
            {headerIcon && <div className="text-blue-400">{headerIcon}</div>}
            <div>
              {title && <h3 className="text-sm font-semibold text-gray-100">{title}</h3>}
              {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
            </div>
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className="flex-1">{children}</div>
    </div>
  );
};
