import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  placeholder?: string;
  helperText?: string;
  error?: string;
  containerClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    { label, options, placeholder, helperText, error, id, required, className, containerClassName, ...rest },
    ref
  ) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const errorId = `${selectId}-error`;
    const helpId = `${selectId}-help`;
    const describedBy = error ? errorId : helperText ? helpId : undefined;

    return (
      <div className={cn('flex flex-col gap-1.5', containerClassName)}>
        <label htmlFor={selectId} className="text-xs font-semibold text-ink-primary">
          {label}
          {required && (
            <span className="ml-1 text-status-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            required={required}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            className={cn(
              'min-h-[42px] w-full appearance-none rounded-control border bg-brand-surface pl-3 pr-9 py-2 text-sm text-ink-primary transition-colors',
              error
                ? 'border-status-danger'
                : 'border-line-strong hover:border-brand-purple-soft/60 focus:border-brand-purple',
              'disabled:bg-brand-cream disabled:text-ink-secondary disabled:cursor-not-allowed',
              className
            )}
            {...rest}
          >
            {placeholder && <option value="">{placeholder}</option>}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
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

Select.displayName = 'Select';
