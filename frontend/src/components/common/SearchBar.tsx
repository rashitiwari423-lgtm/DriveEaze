import { useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  label = 'Search records',
  className,
}: SearchBarProps) {
  const id = useId();
  return (
    <search className={cn('relative flex items-center', className)}>
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 h-4 w-4 text-ink-secondary"
      />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        className="min-h-[42px] w-full rounded-control border border-line-strong bg-brand-surface pl-9 pr-8 py-2 text-sm text-ink-primary placeholder:text-ink-muted hover:border-brand-purple-soft/60 focus:border-brand-purple transition-colors"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-ink-secondary hover:bg-brand-cream hover:text-ink-primary"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </search>
  );
}
