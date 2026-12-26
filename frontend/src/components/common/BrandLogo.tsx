import { cn } from '@/utils/cn';

export interface BrandLogoProps {
  compact?: boolean;
  surface?: 'dark' | 'light';
  className?: string;
}

export function BrandLogo({ compact = false, surface = 'dark', className }: BrandLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-panel border',
          surface === 'dark'
            ? 'bg-brand-gold text-ink-primary border-brand-gold/40'
            : 'bg-brand-purple text-brand-gold border-brand-purple-dark/20'
        )}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          <path
            d="M12 3.5V9.8M5.2 15.8L9.9 13.1M18.8 15.8L14.1 13.1"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <span
            className={cn(
              'block font-display text-base font-extrabold tracking-tight',
              surface === 'dark' ? 'text-white' : 'text-ink-primary'
            )}
          >
            FirstGear
          </span>
          <span
            className={cn(
              'block text-[11px] font-medium',
              surface === 'dark' ? 'text-white/70' : 'text-ink-secondary'
            )}
          >
            Driving Academy OS
          </span>
        </div>
      )}
    </div>
  );
}
