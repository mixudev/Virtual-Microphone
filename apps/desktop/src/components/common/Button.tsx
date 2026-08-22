import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'accent' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  active?: boolean;
  glow?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'secondary',
  size = 'md',
  active = false,
  glow = false,
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 select-none focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed';

  const sizeStyles = {
    sm: 'px-2.5 py-1 text-xs gap-1.5',
    md: 'px-3.5 py-1.5 text-sm gap-2',
    lg: 'px-5 py-2.5 text-base gap-2.5',
    icon: 'p-2 text-sm aspect-square',
  }[size];

  const variantStyles = {
    primary: 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm active:scale-98',
    accent: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold shadow-md',
    secondary: 'bg-surface hover:bg-surface-hover border border-surface-border text-gray-200 active:bg-surface-active',
    danger: 'bg-red-600 hover:bg-red-500 text-white active:scale-98',
    ghost: 'bg-transparent hover:bg-surface-hover text-gray-300 active:bg-surface-active',
    outline: 'border border-surface-border hover:border-blue-500 bg-transparent text-gray-200',
  }[variant];

  const activeStyles = active ? 'border-blue-500 bg-blue-600/20 text-blue-400 font-semibold ring-1 ring-blue-500' : '';
  const glowStyles = glow ? 'shadow-[0_0_15px_rgba(59,130,246,0.5)]' : '';

  return (
    <button
      className={twMerge(clsx(baseStyles, sizeStyles, variantStyles, activeStyles, glowStyles, className))}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};
