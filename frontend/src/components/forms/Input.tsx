import { forwardRef, useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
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
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={cn(
            'min-h-[42px] w-full rounded-control border bg-brand-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted transition-colors',
            error
              ? 'border-status-danger focus:border-status-danger'
              : 'border-line-strong hover:border-brand-purple-soft/60 focus:border-brand-purple',
            'disabled:bg-brand-cream disabled:text-ink-secondary disabled:cursor-not-allowed',
            className
          )}
          {...rest}
        />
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

Input.displayName = 'Input';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  helperText?: string;
  error?: string;
  containerClassName?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, helperText, error, id, required, className, containerClassName, rows = 3, ...rest }, ref) => {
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
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full rounded-control border bg-brand-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted transition-colors',
            error
              ? 'border-status-danger'
              : 'border-line-strong hover:border-brand-purple-soft/60 focus:border-brand-purple',
            className
          )}
          {...rest}
        />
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

Textarea.displayName = 'Textarea';
