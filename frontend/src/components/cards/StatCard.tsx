import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface StatCardProps {
  label: string;
  value: string | number;
  delta?: string;
  deltaTone?: 'up' | 'down' | 'neutral';
  icon: ReactNode;
  accent?: 'purple' | 'gold' | 'success' | 'info';
  subtext?: string;
}

const iconWrapClasses = {
  purple: 'bg-brand-purple-tint text-brand-purple',
  gold: 'bg-brand-gold-soft text-[#8A6112]',
  success: 'bg-status-success-bg text-status-success',
  info: 'bg-status-info-bg text-status-info',
};

const deltaClasses = {
  up: 'text-[#246850] bg-status-success-bg',
  down: 'text-[#993D38] bg-status-danger-bg',
  neutral: 'text-ink-secondary bg-brand-cream',
};

export function StatCard({
  label,
  value,
  delta,
  deltaTone = 'up',
  icon,
  accent = 'purple',
  subtext,
}: StatCardProps) {
  return (
    <article
      data-animate-card
      className="rounded-card bg-brand-surface border border-line p-5 shadow-card hover:border-line-strong transition-colors duration-150"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-ink-secondary truncate">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-ink-primary tabular-nums">
            {value}
          </p>
        </div>
        <div
          aria-hidden="true"
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-panel',
            iconWrapClasses[accent]
          )}
        >
          {icon}
        </div>
      </div>
      {(delta || subtext) && (
        <div className="mt-3.5 flex items-center gap-2 text-xs">
          {delta && (
            <span
              className={cn(
                'inline-flex items-center rounded-pill px-2 py-0.5 font-medium tabular-nums',
                deltaClasses[deltaTone]
              )}
            >
              {delta}
            </span>
          )}
          {subtext && <span className="text-ink-secondary truncate">{subtext}</span>}
        </div>
      )}
    </article>
  );
}
