import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { Calendar } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface DatePickerProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  helperText?: string;
  error?: string;
  containerClassName?: string;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(
  ({ label, helperText, error, id, required, className, containerClassName, ...rest }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const helpId = `${inputId}-help`;
    const describedBy = error ? errorId : helperText ? helpId : undefined;

    return (
      <div className={cn('flex flex-col gap-1.5', containerClassName)}>
        <label htmlFor={inputId} className="text-xs font-semibold text-ink-primary">
          {label}
          {required && (
            <span className="ml-1 text-status-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type="date"
            required={required}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            className={cn(
              'min-h-[42px] w-full rounded-control border bg-brand-surface pl-3 pr-9 py-2 text-sm text-ink-primary tabular-nums transition-colors',
              error
                ? 'border-status-danger'
                : 'border-line-strong hover:border-brand-purple-soft/60 focus:border-brand-purple',
              className
            )}
            {...rest}
          />
          <Calendar
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary opacity-65"
          />
        </div>
        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-status-danger">
            {error}
          </p>
        ) : (
          helperText && (
            <p id={helpId} className="text-xs text-ink-secondary">
              {helperText}
            </p>
          )
        )}
      </div>
    );
  }
);

DatePicker.displayName = 'DatePicker';
