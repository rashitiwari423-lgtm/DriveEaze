import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface DropdownItem {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onClick: () => void;
}

export interface DropdownProps {
  label: ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  triggerClassName?: string;
  showChevron?: boolean;
  ariaLabel?: string;
}

export function Dropdown({
  label,
  items,
  align = 'right',
  triggerClassName,
  showChevron = true,
  ariaLabel,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex min-h-[40px] items-center gap-2 rounded-control border border-line-strong bg-brand-surface px-3.5 py-2 text-sm font-medium text-ink-primary hover:bg-brand-cream-soft transition-colors',
          triggerClassName
        )}
      >
        {label}
        {showChevron && (
          <ChevronDown
            aria-hidden="true"
            className={cn('h-4 w-4 text-ink-secondary transition-transform', open && 'rotate-180')}
          />
        )}
      </button>

      {open && (
        <ul
          id={menuId}
          role="menu"
          className={cn(
            'absolute z-40 mt-2 min-w-[200px] rounded-panel border border-line bg-brand-surface p-1.5 shadow-elevated',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {items.map((item) => (
            <li key={item.id} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-left text-sm transition-colors',
                  item.danger
                    ? 'text-status-danger hover:bg-status-danger-bg'
                    : 'text-ink-primary hover:bg-brand-purple-tint/60'
                )}
              >
                {item.icon && <span className="shrink-0">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
