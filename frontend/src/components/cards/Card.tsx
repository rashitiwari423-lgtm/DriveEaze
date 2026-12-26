import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: 'white' | 'cream' | 'purple';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const toneMap = {
  white: 'bg-brand-surface border border-line shadow-card',
  cream: 'bg-brand-cream-soft border border-line shadow-card',
  purple: 'bg-brand-purple text-white border border-brand-purple-dark shadow-card',
};

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-7',
};

export function Card({
  tone = 'white',
  padding = 'md',
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={cn('rounded-card transition-colors duration-150', toneMap[tone], paddingMap[padding], className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, action, className }: CardHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 mb-4', className)}>
      <div className="min-w-0">
        <h2 className="font-display text-base font-semibold text-ink-primary tracking-tight">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-ink-secondary">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}
