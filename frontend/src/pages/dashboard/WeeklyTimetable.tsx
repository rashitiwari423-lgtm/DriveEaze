import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  List,
  Clock,
  Car,
  RotateCcw,
} from 'lucide-react';
import { Button, Card, CardHeader, EmptyState, Select, StatusBadge } from '@/components';
import type { Booking, Instructor } from '@/types/domain';
import { cn } from '@/utils/cn';
import { formatShortDate } from '@/utils/formatters';

interface WeeklyTimetableProps {
  bookings: Booking[];
  instructors?: Instructor[];
  onSelectBooking?: (booking: Booking) => void;
  onCreateBooking?: () => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TIME_BANDS = [
  { label: '06:00 – 09:00', min: 6 * 60, max: 9 * 60 },
  { label: '09:00 – 12:00', min: 9 * 60, max: 12 * 60 },
  { label: '12:00 – 15:00', min: 12 * 60, max: 15 * 60 },
  { label: '15:00 – 18:00', min: 15 * 60, max: 18 * 60 },
  { label: '18:00 – 20:00', min: 18 * 60, max: 20 * 60 },
];

const statusCardStyles: Record<Booking['status'], string> = {
  Scheduled:
    'border-status-info/35 bg-status-info-bg/80 hover:border-status-info hover:shadow-sm',
  'In Progress':
    'border-brand-purple/35 bg-brand-purple-tint hover:border-brand-purple hover:shadow-sm',
  Completed:
    'border-status-success/35 bg-status-success-bg/80 hover:border-status-success hover:shadow-sm',
  Cancelled: 'border-line-strong bg-brand-cream/85 opacity-80 hover:opacity-100',
  'Breakdown Interrupted':
    'border-status-danger/45 bg-status-danger-bg hover:border-status-danger hover:shadow-sm',
};

const LEGEND_ITEMS: Array<{ label: string; dotClass: string }> = [
  { label: 'Scheduled', dotClass: 'bg-status-info' },
  { label: 'In Progress', dotClass: 'bg-brand-purple' },
  { label: 'Completed', dotClass: 'bg-status-success' },
  { label: 'Cancelled', dotClass: 'bg-ink-secondary' },
  { label: 'Breakdown', dotClass: 'bg-status-danger' },
];

function getMonday(anchorIso: string): Date {
  const date = new Date(`${anchorIso}T00:00:00`);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return date;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function WeeklyTimetable({
  bookings,
  instructors = [],
  onSelectBooking,
  onCreateBooking,
}: WeeklyTimetableProps) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [instructorFilter, setInstructorFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const weekDays = useMemo(() => {
    const monday = getMonday('2026-12-26');
    monday.setDate(monday.getDate() + weekOffset * 7);
    return WEEKDAYS.map((label, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const iso = toIsoDate(d);
      return {
        label,
        iso,
        short: formatShortDate(iso),
        year: d.getFullYear(),
        isToday: iso === '2026-12-26',
      };
    });
  }, [weekOffset]);

  const dateRangeLabel = `${weekDays[0].short} – ${weekDays[6].short}, ${weekDays[6].year}`;

  const weekBookings = useMemo(() => {
    const daySet = new Set(weekDays.map((d) => d.iso));
    return bookings
      .filter((b) => {
        if (!daySet.has(b.date)) return false;
        if (instructorFilter !== 'ALL' && b.instructorId !== instructorFilter) return false;
        if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
        if (typeFilter !== 'ALL' && b.lessonType !== typeFilter) return false;
        return true;
      })
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  }, [bookings, instructorFilter, statusFilter, typeFilter, weekDays]);

  const hasActiveFilters =
    instructorFilter !== 'ALL' || statusFilter !== 'ALL' || typeFilter !== 'ALL';

  const resetFilters = () => {
    setInstructorFilter('ALL');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  };

  return (
    <Card padding="md" className="overflow-hidden" data-animate-card>
      <CardHeader
        title="Weekly Lesson Timetable"
        subtitle={`${dateRangeLabel} • ${weekBookings.length} matching session(s)`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-control border border-line-strong bg-brand-cream-soft p-0.5">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-secondary hover:bg-brand-surface hover:text-ink-primary transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="rounded-[8px] px-2.5 py-1 text-xs font-semibold text-ink-primary hover:bg-brand-surface transition-colors"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-secondary hover:bg-brand-surface hover:text-ink-primary transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="inline-flex rounded-control border border-line-strong bg-brand-cream-soft p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                aria-pressed={viewMode === 'calendar'}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors',
                  viewMode === 'calendar'
                    ? 'bg-brand-purple text-white'
                    : 'text-ink-secondary hover:text-ink-primary'
                )}
              >
                <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors',
                  viewMode === 'list'
                    ? 'bg-brand-purple text-white'
                    : 'text-ink-secondary hover:text-ink-primary'
                )}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>List</span>
              </button>
            </div>
          </div>
        }
      />

      {/* Filter Bar + Status Legend */}
      <div className="mb-4 flex flex-col gap-3 rounded-panel border border-line bg-brand-cream-soft/65 p-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-end lg:gap-3">
          <Select
            label="Instructor"
            value={instructorFilter}
            onChange={(e) => setInstructorFilter(e.target.value)}
            containerClassName="lg:w-44"
            className="min-h-[36px] py-1 text-xs"
            options={[
              { label: 'All Instructors', value: 'ALL' },
              ...instructors.map((i) => ({ label: i.name, value: i.id })),
            ]}
          />
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            containerClassName="lg:w-44"
            className="min-h-[36px] py-1 text-xs"
            options={[
              { label: 'All Statuses', value: 'ALL' },
              { label: 'Scheduled', value: 'Scheduled' },
              { label: 'In Progress', value: 'In Progress' },
              { label: 'Completed', value: 'Completed' },
              { label: 'Cancelled', value: 'Cancelled' },
              { label: 'Breakdown Interrupted', value: 'Breakdown Interrupted' },
            ]}
          />
          <Select
            label="Lesson type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            containerClassName="lg:w-36"
            className="min-h-[36px] py-1 text-xs"
            options={[
              { label: 'All Types', value: 'ALL' },
              { label: 'Practical', value: 'Practical' },
              { label: 'Theory', value: 'Theory' },
              { label: 'Simulator', value: 'Simulator' },
              { label: 'RTO Test', value: 'RTO Test' },
            ]}
          />
          {hasActiveFilters && (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={resetFilters}
            >
              Reset
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-secondary">
          {LEGEND_ITEMS.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', item.dotClass)} />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      </div>

      {weekBookings.length === 0 ? (
        <EmptyState
          title="No lessons match this week or filter"
          description={
            hasActiveFilters
              ? 'Clear the active timetable filters to view all scheduled sessions.'
              : `No driving lessons are scheduled for ${dateRangeLabel} yet.`
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilters && (
                <Button size="sm" variant="outline" onClick={resetFilters}>
                  Clear Filters
                </Button>
              )}
              {onCreateBooking && (
                <Button size="sm" variant="primary" onClick={onCreateBooking}>
                  Schedule Lesson
                </Button>
              )}
            </div>
          }
        />
      ) : viewMode === 'calendar' ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="Weekly timetable grid"
          className="overflow-x-auto pb-1 focus:outline-none"
        >
          <div className="min-w-[860px] rounded-panel border border-line bg-brand-cream-soft/40">
            <div className="grid grid-cols-[112px_repeat(7,minmax(0,1fr))] border-b border-line bg-brand-cream-soft">
              <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                Slot (IST)
              </div>
              {weekDays.map((day) => (
                <div
                  key={day.iso}
                  className={cn(
                    'border-l border-line px-2.5 py-2 text-center',
                    day.isToday && 'bg-brand-gold-soft/55'
                  )}
                >
                  <span className="block text-[11px] font-semibold text-ink-secondary">
                    {day.label}
                  </span>
                  <span
                    className={cn(
                      'mt-0.5 inline-flex items-center justify-center rounded-pill px-2 py-0.5 text-xs font-bold tabular-nums',
                      day.isToday ? 'bg-brand-purple text-white' : 'text-ink-primary'
                    )}
                  >
                    {day.short}
                  </span>
                </div>
              ))}
            </div>

            {TIME_BANDS.map((band) => (
              <div
                key={band.label}
                className="grid grid-cols-[112px_repeat(7,minmax(0,1fr))] border-b border-line last:border-b-0"
              >
                <div className="flex items-start px-3 py-3 text-[11px] font-medium text-ink-secondary tabular-nums">
                  {band.label}
                </div>
                {weekDays.map((day) => {
                  const slotBookings = weekBookings.filter((b) => {
                    if (b.date !== day.iso) return false;
                    const mins = timeToMinutes(b.startTime);
                    return mins >= band.min && mins < band.max;
                  });
                  return (
                    <div
                      key={`${day.iso}-${band.label}`}
                      className={cn(
                        'min-h-[86px] border-l border-line p-1.5 space-y-1.5',
                        day.isToday && 'bg-brand-gold-soft/15'
                      )}
                    >
                      {slotBookings.map((bkg) => (
                        <button
                          key={bkg.id}
                          type="button"
                          onClick={() => onSelectBooking?.(bkg)}
                          className={cn(
                            'w-full rounded-[8px] border p-2 text-left transition-all duration-150',
                            statusCardStyles[bkg.status]
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-ink-primary tabular-nums">
                              {bkg.startTime}
                            </span>
                            <span className="truncate text-[10px] font-semibold text-brand-purple">
                              {bkg.lessonType}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-ink-primary">
                            {bkg.learnerName}
                          </p>
                          <p className="truncate text-[11px] text-ink-secondary">
                            {bkg.instructorName}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-ink-secondary">
                            {bkg.vehicleName}
                          </p>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="divide-y divide-line rounded-panel border border-line">
          {weekBookings.map((bkg) => (
            <div
              key={bkg.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-brand-cream-soft/75 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink-primary">{bkg.learnerName}</span>
                  <span className="text-xs text-ink-secondary">
                    • {bkg.courseName} ({bkg.lessonType})
                  </span>
                  <StatusBadge label={bkg.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatShortDate(bkg.date)}, {bkg.startTime}–{bkg.endTime}
                  </span>
                  <span>Instructor: {bkg.instructorName}</span>
                  <span className="inline-flex items-center gap-1">
                    <Car className="h-3.5 w-3.5" aria-hidden="true" />
                    {bkg.vehicleName}
                  </span>
                </div>
              </div>
              {onSelectBooking && (
                <Button variant="outline" size="sm" onClick={() => onSelectBooking(bkg)}>
                  Inspect
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
