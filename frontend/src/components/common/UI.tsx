import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  X,
} from 'lucide-react';
import {
  animateCounter,
  animateModalEnter,
  animateToastEnter,
  FG_MOTION,
  gsap,
  prefersReducedMotion,
} from '../../utils/motion';

/* ---------- Buttons ---------- */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'purple' | 'soft';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-[#E8B94F] text-[#29242F] hover:bg-[#DDA938] active:scale-[0.98] font-semibold',
  secondary: 'bg-white text-[#29242F] border border-[#EAE5DC] hover:bg-[#FAF7ED] hover:border-[#D7CFC1]',
  ghost: 'bg-transparent text-[#49365F] hover:bg-[#49365F]/8',
  danger: 'bg-[#D66B65] text-white hover:bg-[#C35A54] active:scale-[0.98]',
  purple: 'bg-[#49365F] text-white hover:bg-[#382747] active:scale-[0.98]',
  soft: 'bg-[#F8EBC7] text-[#382747] hover:bg-[#F3DFAB] font-semibold',
};

const sizeClasses: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 font-medium transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    {...props}
  />
);

/* ---------- Cards ---------- */
export const Card: React.FC<
  React.HTMLAttributes<HTMLDivElement> & {
    children: React.ReactNode;
    className?: string;
    padding?: 'none' | 'sm' | 'md' | 'lg';
  }
> = ({ children, className = '', padding = 'md', ...props }) => {
  const pad = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' }[padding];
  return (
    <div
      className={`rounded-2xl bg-white border border-[#EAE5DC] shadow-[0_2px_10px_rgba(41,36,47,0.03)] ${pad} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

/* ---------- Status Indicator (text + subtle tint, never hue-only) ---------- */
export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral';

const toneStyles: Record<StatusTone, string> = {
  success: 'bg-[#DFF2EB] text-[#22664E]',
  warning: 'bg-[#FCECD2] text-[#8F5B0F]',
  danger: 'bg-[#FAE2E0] text-[#9C3B36]',
  info: 'bg-[#DFECF6] text-[#2C5B7D]',
  purple: 'bg-[#EDE6F5] text-[#49365F]',
  neutral: 'bg-[#F3EFE6] text-[#5B5560]',
};

export const StatusLabel: React.FC<{ label: string; tone?: StatusTone; className?: string }> = ({
  label,
  tone = 'neutral',
  className = '',
}) => (
  <span
    className={`inline-flex items-center whitespace-nowrap shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-[0.01em] ${toneStyles[tone]} ${className}`}
  >
    {label}
  </span>
);

/* ---------- Avatar with resilient fallback ---------- */
export const Avatar: React.FC<{
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ src, name, size = 'md', className = '' }) => {
  const [errored, setErrored] = useState(false);
  const dims = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-sm',
    xl: 'h-16 w-16 text-lg',
  }[size];
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (!src || errored) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full bg-[#49365F] text-[#F8EBC7] font-display font-semibold ${dims} ${className}`}
        aria-label={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`shrink-0 rounded-full object-cover object-top ring-1 ring-[#EAE5DC] ${dims} ${className}`}
    />
  );
};

/* ---------- Animated SVG Progress Ring (GSAP) ---------- */
export const ProgressRing: React.FC<{
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
}> = ({
  value,
  size = 64,
  strokeWidth = 6,
  color = '#3D9877',
  trackColor = '#EAE5DC',
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;
  const circleRef = useRef<SVGCircleElement | null>(null);
  const prevOffsetRef = useRef<number>(circumference);

  useEffect(() => {
    const node = circleRef.current;
    if (!node) return;
    if (prefersReducedMotion()) {
      node.style.strokeDashoffset = String(targetOffset);
      prevOffsetRef.current = targetOffset;
      return;
    }
    const startOffset = prevOffsetRef.current;
    prevOffsetRef.current = targetOffset;
    if (startOffset === targetOffset) return;
    const tween = gsap.fromTo(
      node,
      { strokeDashoffset: startOffset },
      { strokeDashoffset: targetOffset, duration: 0.85, ease: 'power3.out' },
    );
    return () => {
      tween.kill();
    };
  }, [circumference, targetOffset]);

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          ref={circleRef}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={targetOffset}
        />
      </svg>
      <span className="absolute font-display text-xs font-bold tabular-nums text-[#29242F]">
        {label ?? `${clamped}%`}
      </span>
    </div>
  );
};

/* ---------- Stat Card with GSAP count-up ---------- */
export const StatCard: React.FC<{
  label: string;
  value: number;
  format?: (n: number) => string;
  delta?: string;
  deltaTone?: 'success' | 'warning' | 'danger' | 'neutral';
  icon: React.ReactNode;
  accentBg?: string;
  accentColor?: string;
}> = ({
  label,
  value,
  format = (n) => String(Math.round(n)),
  delta,
  deltaTone = 'success',
  icon,
  accentBg = 'bg-[#F2EEF7]',
  accentColor = 'text-[#49365F]',
}) => {
  const numRef = useRef<HTMLDivElement | null>(null);
  const formatRef = useRef(format);
  formatRef.current = format;
  const prevValueRef = useRef<number>(0);

  useEffect(() => {
    const fromVal = prevValueRef.current;
    prevValueRef.current = value;
    const tw = animateCounter(
      numRef.current,
      value,
      (n) => formatRef.current(n),
      FG_MOTION.counter.duration,
      fromVal,
    );
    return () => {
      tw?.kill();
    };
  }, [value]);

  const deltaColor = {
    success: 'text-[#22664E]',
    warning: 'text-[#8F5B0F]',
    danger: 'text-[#9C3B36]',
    neutral: 'text-[#77717B]',
  }[deltaTone];

  return (
    <div
      data-fg-reveal
      className="flex flex-col justify-between gap-2.5 rounded-2xl bg-white border border-[#EAE5DC] px-3.5 py-3.5 shadow-[0_2px_10px_rgba(41,36,47,0.03)] transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[11.5px] font-medium text-[#77717B] whitespace-nowrap truncate">{label}</span>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${accentBg} ${accentColor}`}>
          {icon}
        </span>
      </div>
      <div>
        <div
          ref={numRef}
          className="font-display text-2xl font-bold tracking-tight tabular-nums text-[#29242F]"
        >
          {format(value)}
        </div>
        {delta && <p className={`mt-1 text-[11px] font-medium ${deltaColor}`}>{delta}</p>}
      </div>
    </div>
  );
};

/* ---------- Page Heading ---------- */
export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#29242F]">
        {title}
      </h1>
      {subtitle && <p className="mt-0.5 text-[13px] text-[#77717B]">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

/* ---------- Form Controls ---------- */
export const InputField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }
> = ({ label, error, id, className = '', ...props }) => {
  const fieldId = id || `inp-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-xs font-semibold text-[#29242F]">
        {label}
      </label>
      <input
        id={fieldId}
        className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-[#29242F] placeholder:text-[#A39CA8] transition-colors focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 ${
          error ? 'border-[#D66B65]' : 'border-[#EAE5DC]'
        } ${className}`}
        {...props}
      />
      {error && <span className="text-xs text-[#9C3B36]">{error}</span>}
    </div>
  );
};

export const SelectField: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & {
    label: string;
    error?: string;
    options: { label: string; value: string }[];
  }
> = ({ label, error, id, options, className = '', ...props }) => {
  const fieldId = id || `sel-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-xs font-semibold text-[#29242F]">
        {label}
      </label>
      <select
        id={fieldId}
        className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-[#29242F] transition-colors focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 ${
          error ? 'border-[#D66B65]' : 'border-[#EAE5DC]'
        } ${className}`}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-[#9C3B36]">{error}</span>}
    </div>
  );
};

export const TextareaField: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string }
> = ({ label, error, id, className = '', ...props }) => {
  const fieldId = id || `txt-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-xs font-semibold text-[#29242F]">
        {label}
      </label>
      <textarea
        id={fieldId}
        rows={3}
        className={`w-full rounded-xl border bg-white p-3 text-sm text-[#29242F] placeholder:text-[#A39CA8] transition-colors focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 ${
          error ? 'border-[#D66B65]' : 'border-[#EAE5DC]'
        } ${className}`}
        {...props}
      />
      {error && <span className="text-xs text-[#9C3B36]">{error}</span>}
    </div>
  );
};

/* ---------- Modal ---------- */
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-lg', children }) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    const tl = animateModalEnter(backdropRef.current, panelRef.current);
    return () => {
      window.removeEventListener('keydown', onKey);
      tl?.kill();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#29242F]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl bg-[#FAF7ED] border border-[#EAE5DC] shadow-2xl ${maxWidth}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EAE5DC] bg-white px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#29242F]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#77717B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#77717B] hover:bg-[#F3EFE6] hover:text-[#29242F] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
};

/* ---------- Confirm Dialog ---------- */
export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
}> = ({ open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', tone = 'danger' }) => (
  <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
    <p className="text-sm text-[#5B5560]">{description}</p>
    <div className="mt-5 flex justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button
        variant={tone === 'danger' ? 'danger' : 'primary'}
        onClick={() => {
          onConfirm();
          onClose();
        }}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

/* ---------- Empty State & Skeleton ---------- */
export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8D1C4] bg-[#FAF7ED]/60 px-6 py-12 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#705987] border border-[#EAE5DC]">
      {icon}
    </div>
    <h3 className="font-display text-base font-semibold text-[#29242F]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-[#77717B]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const SkeletonRows: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <div className="space-y-2.5" aria-busy="true" aria-label="Loading records">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="fg-skeleton h-12 w-full rounded-xl" />
    ))}
  </div>
);

/* ---------- Reusable Tabs ---------- */
export const Tabs: React.FC<{
  tabs: { id: string; label: string; count?: number }[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
}> = ({ tabs, active, onChange, className = '' }) => (
  <div
    className={`inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-[#F0EBDD] p-1 ${className}`}
    role="tablist"
  >
    {tabs.map((tab) => {
      const isActive = tab.id === active;
      return (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={isActive}
          onClick={() => onChange(tab.id)}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
            isActive
              ? 'bg-white text-[#29242F] shadow-sm'
              : 'text-[#6A6370] hover:text-[#29242F]'
          }`}
        >
          <span>{tab.label}</span>
          {tab.count !== undefined && (
            <span className={`tabular-nums ${isActive ? 'text-[#49365F]' : 'text-[#8D8593]'}`}>
              {tab.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

/* ---------- Reusable DataTable (Sorting + Pagination) ---------- */
export interface DataTableColumn<T extends object> {
  id?: string;
  header: string;
  accessorKey?: keyof T;
  sortable?: boolean;
  cell: (row: T) => React.ReactNode;
}

export function DataTable<T extends object>({
  data,
  columns,
  pageSize = 7,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  onRowClick,
}: {
  data: T[];
  columns: DataTableColumn<T>[];
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
}) {
  const [sortKey, setSortKey] = useState<keyof T | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [pageIndex, setPageIndex] = useState(0);

  const sorted = useMemo(() => {
    if (!sortKey) return data;
    return [...data].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av ?? '').localeCompare(String(bv ?? ''));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(pageIndex, pageCount - 1);
  const pageRows = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const toggleSort = (key: keyof T) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPageIndex(0);
  };

  if (data.length === 0) {
    return (
      <EmptyState
        icon={<Info className="h-5 w-5" />}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#EAE5DC] bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#EAE5DC] bg-[#FAF7ED]">
              {columns.map((col, idx) => {
                const key = col.accessorKey;
                const canSort = Boolean(key) && col.sortable !== false;
                return (
                  <th
                    key={col.id ?? String(key ?? idx)}
                    className="px-2.5 py-2.5 text-[11px] font-semibold text-[#6E6774] whitespace-nowrap"
                  >
                    {canSort && key ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(key)}
                        className="inline-flex items-center gap-1 hover:text-[#29242F] cursor-pointer"
                      >
                        {col.header}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1ECE2]">
            {pageRows.map((row, rowIdx) => (
              <tr
                key={(row as { id?: string }).id ?? rowIdx}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors hover:bg-[#FAF7ED]/80 ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((col, colIdx) => (
                  <td
                    key={col.id ?? String(col.accessorKey ?? colIdx)}
                    className="px-2.5 py-2.5 text-[12.5px] text-[#29242F] align-middle"
                  >
                    {col.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <div className="flex items-center justify-between border-t border-[#EAE5DC] bg-[#FAF7ED]/50 px-4 py-2.5 text-xs text-[#77717B]">
          <span className="tabular-nums">
            Page {safePage + 1} of {pageCount} · {data.length} records
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={safePage === 0}
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={safePage >= pageCount - 1}
              onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Toast Container ---------- */
const ToastItem: React.FC<{
  toast: { id: string; title: string; description?: string; tone: 'success' | 'warning' | 'danger' | 'info' };
  onDismiss: (id: string) => void;
}> = ({ toast: t, onDismiss }) => {
  const itemRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const tw = animateToastEnter(itemRef.current);
    return () => {
      tw?.kill();
    };
  }, []);

  const icon =
    t.tone === 'success' ? (
      <CheckCircle2 className="h-4 w-4 text-[#3D9877]" />
    ) : t.tone === 'danger' ? (
      <AlertTriangle className="h-4 w-4 text-[#D66B65]" />
    ) : t.tone === 'warning' ? (
      <AlertTriangle className="h-4 w-4 text-[#E7A943]" />
    ) : (
      <Info className="h-4 w-4 text-[#5D91B7]" />
    );

  return (
    <div
      ref={itemRef}
      className="flex items-start gap-2.5 rounded-xl bg-[#29242F] px-4 py-3 text-white shadow-xl ring-1 ring-white/10"
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">{t.title}</p>
        {t.description && <p className="mt-0.5 text-[11px] text-white/75">{t.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(t.id)}
        aria-label="Dismiss notification"
        className="text-white/60 hover:text-white transition-colors cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export const ToastContainer: React.FC<{
  toasts: { id: string; title: string; description?: string; tone: 'success' | 'warning' | 'danger' | 'info' }[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
};
