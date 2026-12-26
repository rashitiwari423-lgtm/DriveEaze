import type { Booking, BookingStatus, LessonType } from '../../types';
import { timeToMinutes } from '../../utils/domain';

export const LESSON_TYPE_OPTIONS: LessonType[] = [
  'Driving Lesson',
  'Assessment',
  'Highway Lesson',
  'Theory Class',
  'Mock Test',
];

export const DURATION_OPTIONS = [
  { label: '30 min', value: 30, desc: 'Quick evaluation or refresher' },
  { label: '45 min', value: 45, desc: 'Focused manoeuvre practice' },
  { label: '60 min', value: 60, desc: 'Standard practical lesson' },
  { label: '90 min', value: 90, desc: 'Extended city & highway block' },
  { label: '120 min', value: 120, desc: 'Full mock test & debrief' },
];

export const BOOKING_STATUS_OPTIONS: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Scheduled',
  'Rescheduled',
  'In Progress',
  'Completed',
  'Cancelled',
];

export const CANCELLATION_REASONS = [
  'Learner requested cancellation',
  'Instructor unavailable / sick leave',
  'Vehicle maintenance or breakdown',
  'Weather / unsafe road conditions',
  'Duplicate or scheduling error',
  'Other',
];

export function getBookingCreatedLabel(booking: Booking): string {
  if (booking.createdAt) return booking.createdAt;
  const createdEntry = booking.history?.find((h) => h.action === 'Created');
  if (createdEntry?.timestamp) return createdEntry.timestamp;
  return booking.date;
}

export const LESSON_STYLES: Record<
  LessonType,
  { bg: string; border: string; text: string; dot: string; chipBg: string }
> = {
  'Driving Lesson': {
    bg: 'bg-[#DFECF6]',
    border: 'border-[#BDD5E8]',
    text: 'text-[#1E4768]',
    dot: 'bg-[#5D91B7]',
    chipBg: 'bg-[#DFECF6]/90 text-[#1E4768]',
  },
  Assessment: {
    bg: 'bg-[#DDF2EA]',
    border: 'border-[#B6E0D0]',
    text: 'text-[#1E5944]',
    dot: 'bg-[#3D9877]',
    chipBg: 'bg-[#DDF2EA]/90 text-[#1E5944]',
  },
  'Highway Lesson': {
    bg: 'bg-[#FBE7CF]',
    border: 'border-[#F0CCA3]',
    text: 'text-[#7A4712]',
    dot: 'bg-[#E7A943]',
    chipBg: 'bg-[#FBE7CF]/90 text-[#7A4712]',
  },
  'Theory Class': {
    bg: 'bg-[#EAE1F7]',
    border: 'border-[#D1C0EC]',
    text: 'text-[#432B66]',
    dot: 'bg-[#705987]',
    chipBg: 'bg-[#EAE1F7]/90 text-[#432B66]',
  },
  'Mock Test': {
    bg: 'bg-[#F9E3E1]',
    border: 'border-[#EBBFBB]',
    text: 'text-[#84302B]',
    dot: 'bg-[#D66B65]',
    chipBg: 'bg-[#F9E3E1]/90 text-[#84302B]',
  },
};

export interface PositionedBooking {
  booking: Booking;
  col: number;
  cols: number;
}

export function layoutDayBookings(dayBookings: Booking[]): PositionedBooking[] {
  const sorted = [...dayBookings].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
  );
  const placed: { booking: Booking; start: number; end: number; col: number }[] = [];

  for (const booking of sorted) {
    const start = timeToMinutes(booking.startTime);
    const end = timeToMinutes(booking.endTime);
    const usedCols = new Set(
      placed.filter((p) => p.start < end && p.end > start).map((p) => p.col),
    );
    let col = 0;
    while (usedCols.has(col)) col += 1;
    placed.push({ booking, start, end, col });
  }

  return placed.map((item) => {
    const overlapping = placed.filter((p) => p.start < item.end && p.end > item.start);
    const cols = Math.max(1, ...overlapping.map((o) => o.col + 1));
    return { booking: item.booking, col: item.col, cols };
  });
}

export function getMonthGridDates(yearMonthIso: string): {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}[] {
  const [yStr, mStr] = yearMonthIso.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const firstOfMonth = new Date(Date.UTC(year, monthIdx, 1));
  const lastOfMonth = new Date(Date.UTC(year, monthIdx + 1, 0));

  // Monday-aligned grid (0 = Mon ... 6 = Sun)
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;
  const gridStart = new Date(Date.UTC(year, monthIdx, 1 - startOffset));
  const totalCells = Math.ceil((startOffset + lastOfMonth.getUTCDate()) / 7) * 7;

  const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(gridStart);
    d.setUTCDate(gridStart.getUTCDate() + i);
    cells.push({
      iso: d.toISOString().slice(0, 10),
      day: d.getUTCDate(),
      inCurrentMonth: d.getUTCMonth() === monthIdx,
    });
  }
  return cells;
}

export function shiftYearMonth(yearMonthIso: string, deltaMonths: number): string {
  const [yStr, mStr] = yearMonthIso.split('-');
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthHeading(yearMonthIso: string): string {
  const [yStr, mStr] = yearMonthIso.split('-');
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, 1));
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function formatDateRange(dates: string[]): string {
  if (!dates.length) return '';
  const first = new Date(`${dates[0]}T00:00:00Z`);
  const last = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
  const fmt = (d: Date, withYear = false) =>
    d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(withYear ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    });
  if (dates.length === 1) return fmt(first, true);
  return `${fmt(first)} – ${fmt(last, true)}`;
}
