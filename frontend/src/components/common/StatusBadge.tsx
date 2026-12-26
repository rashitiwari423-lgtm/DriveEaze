import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
  icon?: ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  success: 'bg-status-success-bg text-[#246850] border-status-success/25',
  warning: 'bg-status-warning-bg text-[#8C6115] border-status-warning/30',
  danger: 'bg-status-danger-bg text-[#993D38] border-status-danger/25',
  info: 'bg-status-info-bg text-[#2E5D80] border-status-info/25',
  purple: 'bg-brand-purple-tint text-brand-purple border-brand-purple/20',
  neutral: 'bg-brand-cream text-ink-secondary border-line-strong',
};

const dotClasses: Record<BadgeTone, string> = {
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  info: 'bg-status-info',
  purple: 'bg-brand-purple',
  neutral: 'bg-ink-secondary',
};

export function inferStatusTone(status: string): BadgeTone {
  const s = status.toLowerCase();
  if (
    s.includes('active') ||
    s.includes('paid') && !s.includes('unpaid') && !s.includes('partially') ||
    s.includes('available') ||
    s.includes('completed') ||
    s.includes('passed') ||
    s.includes('verified') ||
    s.includes('resolved') ||
    s.includes('approved') ||
    s.includes('enrolled') ||
    s.includes('competent') ||
    s.includes('marked valid')
  ) {
    return 'success';
  }
  if (
    s.includes('breakdown') ||
    s.includes('expired') ||
    s.includes('failed') ||
    s.includes('high') ||
    s.includes('unpaid') ||
    s.includes('cancelled') ||
    s.includes('lost') ||
    s.includes('rejected') ||
    s.includes('flagged') ||
    s.includes('needs practice')
  ) {
    return 'danger';
  }
  if (
    s.includes('maintenance') ||
    s.includes('pending') ||
    s.includes('partially') ||
    s.includes('freeze') ||
    s.includes('frozen') ||
    s.includes('warning') ||
    s.includes('medium') ||
    s.includes('remaining') ||
    s.includes('improving') ||
    s.includes('under review') ||
    s.includes('on leave')
  ) {
    return 'warning';
  }
  if (
    s.includes('scheduled') ||
    s.includes('booked') ||
    s.includes('in progress') ||
    s.includes('eligible') ||
    s.includes('applied') ||
    s.includes('issued') ||
    s.includes('contacted') ||
    s.includes('trial') ||
    s.includes('low')
  ) {
    return 'info';
  }
  if (s.includes('new')) {
    return 'purple';
  }
  return 'neutral';
}

export function StatusBadge({
  label,
  tone,
  dot = true,
  icon,
  className,
}: StatusBadgeProps) {
  const resolvedTone = tone ?? inferStatusTone(label);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap',
        toneClasses[resolvedTone],
        className
      )}
    >
      {dot && !icon && (
        <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', dotClasses[resolvedTone])} />
      )}
      {icon}
      <span>{label}</span>
    </span>
  );
}
