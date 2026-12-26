import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  isLoading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-gold text-ink-primary font-semibold hover:bg-brand-gold-hover active:scale-[0.98] shadow-sm border border-transparent',
  secondary:
    'bg-brand-purple text-white font-semibold hover:bg-brand-purple-dark active:scale-[0.98] border border-transparent',
  outline:
    'bg-brand-surface text-ink-primary font-medium border border-line-strong hover:bg-brand-cream-soft hover:border-brand-purple-soft/50',
  ghost:
    'bg-transparent text-ink-primary font-medium hover:bg-brand-purple-tint/70 border border-transparent',
  danger:
    'bg-status-danger text-white font-semibold hover:bg-[#c35953] active:scale-[0.98] border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-control gap-1.5',
  md: 'min-h-[42px] px-4 py-2 text-sm rounded-control gap-2',
  lg: 'min-h-[48px] px-5 py-2.5 text-sm rounded-panel gap-2',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      leftIcon,
      rightIcon,
      isLoading = false,
      disabled,
      className,
      type = 'button',
      children,
      ...rest
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 disabled:opacity-55 disabled:pointer-events-none select-none',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...rest}
      >
        {isLoading ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        ) : (
          leftIcon
        )}
        <span>{children}</span>
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
