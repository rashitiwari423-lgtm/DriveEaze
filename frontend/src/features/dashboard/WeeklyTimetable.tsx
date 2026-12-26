import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CalendarX2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Filter,
  List,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import {
  canActorModifyLesson,
  formatShortDate,
  formatTime12h,
  getBookingStatusTone,
  getWeekDates,
  hasBookingConflict,
  shiftIsoDate,
  timeToMinutes,
} from '../../utils/domain';
import { animateViewSwap } from '../../utils/motion';
import type { Booking, BookingStatus, LessonType } from '../../types';
import { Button, EmptyState, Modal, StatusLabel } from '../../components/common/UI';
import { VehicleReplacementModal } from '../vehicles/VehicleReplacementModal';
import { CompleteLessonModal } from '../lessons/CompleteLessonModal';

const LESSON_STYLES: Record<LessonType, { bg: string; border: string; text: string; dot: string }> = {
  'Driving Lesson': {
    bg: 'bg-[#DFECF6]',
    border: 'border-[#BDD5E8]',
    text: 'text-[#1E4768]',
    dot: 'bg-[#5D91B7]',
  },
  Assessment: {
    bg: 'bg-[#DDF2EA]',
    border: 'border-[#B6E0D0]',
    text: 'text-[#1E5944]',
    dot: 'bg-[#3D9877]',
  },
  'Highway Lesson': {
    bg: 'bg-[#FBE7CF]',
    border: 'border-[#F0CCA3]',
    text: 'text-[#7A4712]',
    dot: 'bg-[#E7A943]',
  },
  'Theory Class': {
    bg: 'bg-[#EAE1F7]',
    border: 'border-[#D1C0EC]',
    text: 'text-[#432B66]',
    dot: 'bg-[#705987]',
  },
  'Mock Test': {
    bg: 'bg-[#F9E3E1]',
    border: 'border-[#EBBFBB]',
    text: 'text-[#84302B]',
    dot: 'bg-[#D66B65]',
  },
};

const TIME_SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
const LESSON_TYPES: LessonType[] = [
  'Driving Lesson',
  'Assessment',
  'Highway Lesson',
  'Theory Class',
  'Mock Test',
];
const STATUS_FILTERS: BookingStatus[] = ['Pending', 'Confirmed', 'Scheduled', 'Rescheduled', 'In Progress', 'Completed'];

interface PositionedBooking {
  booking: Booking;
  col: number;
  cols: number;
}

function layoutDayBookings(dayBookings: Booking[]): PositionedBooking[] {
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

export const WeeklyTimetable: React.FC<{
  showFullWeek?: boolean;
  filterInstructorId?: string;
  compact?: boolean;
}> = ({ showFullWeek = false, filterInstructorId, compact = false }) => {
  const navigate = useNavigate();
  const {
    role,
    currentUser,
    bookings,
    learners,
    instructors,
    vehicles,
    cancelBooking,
    rescheduleBooking,
    setQuickBookingOpen,
  } = useApp();

  const [anchorDate, setAnchorDate] = useState(TODAY_ISO);
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [replacingBooking, setReplacingBooking] = useState<Booking | null>(null);
  const [completingBooking, setCompletingBooking] = useState<Booking | null>(null);
  const [instructorFilter, setInstructorFilter] = useState<string>(filterInstructorId ?? 'all');
  const [lessonTypeFilter, setLessonTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Inline reschedule state inside detail modal
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleStart, setRescheduleStart] = useState('');
  const [rescheduleEnd, setRescheduleEnd] = useState('');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const tw = animateViewSwap(bodyRef.current, { y: 6, duration: 0.26 });
    return () => {
      tw?.kill();
    };
  }, [anchorDate, viewMode]);

  const effectiveInstructor = filterInstructorId ?? instructorFilter;
  const hasActiveFilters =
    (!filterInstructorId && instructorFilter !== 'all') ||
    lessonTypeFilter !== 'all' ||
    statusFilter !== 'all';

  const weekDates = useMemo(() => {
    const full = getWeekDates(anchorDate);
    return showFullWeek ? full : full.slice(0, 5);
  }, [anchorDate, showFullWeek]);

  const dateRangeLabel = useMemo(() => {
    const first = new Date(`${weekDates[0]}T00:00:00Z`);
    const last = new Date(`${weekDates[weekDates.length - 1]}T00:00:00Z`);
    const fmt = (d: Date, withYear = false) =>
      d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(withYear ? { year: 'numeric' } : {}),
        timeZone: 'UTC',
      });
    return `${fmt(first)} – ${fmt(last, true)}`;
  }, [weekDates]);

  const visibleBookings = useMemo(() => {
    const setDates = new Set(weekDates);
    return bookings
      .filter((b) => setDates.has(b.date) && b.status !== 'Cancelled')
      .filter((b) => (effectiveInstructor === 'all' ? true : b.instructorId === effectiveInstructor))
      .filter((b) => (lessonTypeFilter === 'all' ? true : b.lessonType === lessonTypeFilter))
      .filter((b) => (statusFilter === 'all' ? true : b.status === statusFilter))
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }, [bookings, weekDates, effectiveInstructor, lessonTypeFilter, statusFilter]);

  const isCurrentWeek = weekDates.includes(TODAY_ISO);

  const getLearner = (id: string) => learners.find((l) => l.id === id);
  const getInstructor = (id: string) => instructors.find((i) => i.id === id);
  const getVehicle = (id: string) => vehicles.find((v) => v.id === id);

  const clearFilters = () => {
    if (!filterInstructorId) setInstructorFilter('all');
    setLessonTypeFilter('all');
    setStatusFilter('all');
  };

  const openBookingModal = (booking: Booking) => {
    setSelectedBooking(booking);
    setRescheduling(false);
    setRescheduleDate(booking.date);
    setRescheduleStart(booking.startTime);
    setRescheduleEnd(booking.endTime);
    setRescheduleError(null);
  };

  const handleSaveReschedule = () => {
    if (!selectedBooking) return;
    const conflict = hasBookingConflict(
      bookings,
      {
        date: rescheduleDate,
        startTime: rescheduleStart,
        endTime: rescheduleEnd,
        instructorId: selectedBooking.instructorId,
        vehicleId: selectedBooking.vehicleId,
        learnerId: selectedBooking.learnerId,
      },
      selectedBooking.id,
    );
    if (conflict.hasConflict) {
      setRescheduleError(conflict.reason ?? 'Schedule conflict detected.');
      return;
    }
    const res = rescheduleBooking(selectedBooking.id, {
      date: rescheduleDate,
      startTime: rescheduleStart,
      endTime: rescheduleEnd,
      reason: 'Rescheduled from weekly timetable.',
    });
    if (!res.ok) {
      setRescheduleError(res.error ?? 'Could not reschedule lesson.');
      return;
    }
    setRescheduling(false);
    setRescheduleError(null);
    setSelectedBooking(
      res.booking ?? {
        ...selectedBooking,
        date: rescheduleDate,
        startTime: rescheduleStart,
        endTime: rescheduleEnd,
        status: 'Rescheduled',
      },
    );
  };

  const emptyBlock = (
    <EmptyState
      icon={<CalendarX2 className="h-5 w-5" />}
      title={hasActiveFilters ? 'No lessons match these filters' : 'No lessons scheduled this week'}
      description={
        hasActiveFilters
          ? `No sessions match your active selection during ${dateRangeLabel}.`
          : `There are no active lessons booked between ${dateRangeLabel}.`
      }
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasActiveFilters && (
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
          {!isCurrentWeek && (
            <Button variant="soft" size="sm" onClick={() => setAnchorDate(TODAY_ISO)}>
              Jump to Today
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => setQuickBookingOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Booking
          </Button>
        </div>
      }
    />
  );

  return (
    <div className="rounded-2xl bg-white border border-[#EAE5DC] shadow-[0_2px_10px_rgba(41,36,47,0.03)] overflow-hidden">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#F1ECE2] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-bold tracking-tight text-[#29242F]">
              Weekly Lesson Timetable
            </h2>
            <span className="text-xs font-semibold tabular-nums text-[#705987]">
              · {visibleBookings.length} {visibleBookings.length === 1 ? 'lesson' : 'lessons'}
            </span>
          </div>
          <p className="text-xs text-[#77717B]">
            This week&apos;s driving lessons at a glance · Click any block to manage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-[#EAE5DC] bg-[#FAF7ED] px-1 py-0.5">
            <button
              type="button"
              onClick={() => setAnchorDate((d) => shiftIsoDate(d, -7))}
              aria-label="Previous week"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#49365F] hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold tabular-nums text-[#29242F] whitespace-nowrap">
              {dateRangeLabel}
            </span>
            <button
              type="button"
              onClick={() => setAnchorDate((d) => shiftIsoDate(d, 7))}
              aria-label="Next week"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[#49365F] hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <Button
            variant={isCurrentWeek ? 'soft' : 'secondary'}
            size="sm"
            onClick={() => setAnchorDate(TODAY_ISO)}
            className="rounded-full px-3.5"
          >
            Today
          </Button>

          <div className="inline-flex rounded-xl bg-[#F0EBDD] p-0.5" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              aria-label="Calendar grid view"
              aria-pressed={viewMode === 'calendar'}
              className={`flex h-7 w-8 items-center justify-center rounded-lg cursor-pointer transition-colors ${
                viewMode === 'calendar' ? 'bg-white text-[#29242F] shadow-sm' : 'text-[#77717B] hover:text-[#29242F]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`flex h-7 w-8 items-center justify-center rounded-lg cursor-pointer transition-colors ${
                viewMode === 'list' ? 'bg-white text-[#29242F] shadow-sm' : 'text-[#77717B] hover:text-[#29242F]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F1ECE2] bg-[#FAF7ED]/50 px-5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6774] mr-0.5">
            <Filter className="h-3.5 w-3.5 text-[#705987]" />
            Filter
          </span>

          {!filterInstructorId && (
            <select
              aria-label="Filter timetable by instructor"
              value={instructorFilter}
              onChange={(e) => setInstructorFilter(e.target.value)}
              className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] transition-colors hover:border-[#CFC6B8] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
            >
              <option value="all">All instructors</option>
              {instructors.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter timetable by lesson type"
            value={lessonTypeFilter}
            onChange={(e) => setLessonTypeFilter(e.target.value)}
            className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] transition-colors hover:border-[#CFC6B8] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
          >
            <option value="all">All lesson types</option>
            {LESSON_TYPES.map((lt) => (
              <option key={lt} value={lt}>
                {lt}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter timetable by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] transition-colors hover:border-[#CFC6B8] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
          >
            <option value="all">All statuses</option>
            {STATUS_FILTERS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#49365F] hover:bg-[#EDE6F5] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Clear filters
            </button>
          )}
        </div>

        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#77717B] tabular-nums">
          <Clock className="h-3.5 w-3.5 text-[#705987]" />
          {visibleBookings.filter((b) => b.status === 'Completed').length} completed ·{' '}
          {visibleBookings.filter((b) => b.status !== 'Completed').length} upcoming
        </span>
      </div>

      <div ref={bodyRef}>
      {viewMode === 'calendar' ? (
        visibleBookings.length === 0 ? (
          <div className="p-5">{emptyBlock}</div>
        ) : (
          <div className="overflow-x-auto">
            <div className={showFullWeek ? 'min-w-[980px]' : 'min-w-[780px]'}>
              {/* Day headers */}
              <div
                className="grid border-b border-[#EAE5DC] bg-[#FAF7ED]/60"
                style={{ gridTemplateColumns: `76px repeat(${weekDates.length}, minmax(0, 1fr))` }}
              >
                <div className="px-3 py-2.5 text-[11px] font-semibold text-[#77717B]">Time</div>
                {weekDates.map((d) => {
                  const dateObj = new Date(`${d}T00:00:00Z`);
                  const isToday = d === TODAY_ISO;
                  return (
                    <div
                      key={d}
                      className={`border-l border-[#EAE5DC] px-3 py-2.5 text-center ${
                        isToday ? 'bg-[#F8EBC7]/45' : ''
                      }`}
                    >
                      <div className={`text-xs font-bold ${isToday ? 'text-[#49365F]' : 'text-[#29242F]'}`}>
                        {dateObj.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })}
                      </div>
                      <div className="text-[11px] text-[#77717B] tabular-nums">
                        {dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
                        {isToday ? ' · Today' : ''}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Grid body with hourly rows and positioned lesson blocks */}
              <div
                className="relative grid"
                style={{ gridTemplateColumns: `76px repeat(${weekDates.length}, minmax(0, 1fr))` }}
              >
                {/* Left time rail */}
                <div>
                  {(compact ? TIME_SLOTS.slice(1, 9) : TIME_SLOTS).map((t) => (
                    <div
                      key={t}
                      className="flex h-[64px] items-start justify-end border-b border-[#F3EEE4] pr-3 pt-1.5 text-[11px] font-medium tabular-nums text-[#77717B]"
                    >
                      {formatTime12h(t)}
                    </div>
                  ))}
                </div>

                {/* Day columns */}
                {weekDates.map((d) => {
                  const daySlots = compact ? TIME_SLOTS.slice(1, 9) : TIME_SLOTS;
                  const firstHour = Number(daySlots[0].split(':')[0]);
                  const rowHeight = 64;
                  const dayPositioned = layoutDayBookings(visibleBookings.filter((b) => b.date === d));
                  const isToday = d === TODAY_ISO;

                  return (
                    <div
                      key={d}
                      className={`relative border-l border-[#EAE5DC] ${isToday ? 'bg-[#F8EBC7]/15' : ''}`}
                    >
                      {daySlots.map((slot) => (
                        <div key={slot} className="h-[64px] border-b border-[#F3EEE4]" />
                      ))}

                      {dayPositioned.map(({ booking, col, cols }) => {
                        const [sh, sm] = booking.startTime.split(':').map(Number);
                        const [eh, em] = booking.endTime.split(':').map(Number);
                        const startOffsetHours = sh + sm / 60 - firstHour;
                        const durationHours = Math.max(0.92, eh + em / 60 - (sh + sm / 60));
                        if (startOffsetHours < -0.5 || startOffsetHours > daySlots.length) return null;

                        const top = Math.max(3, startOffsetHours * rowHeight + 2);
                        const height = Math.max(58, durationHours * rowHeight - 5);
                        const widthPct = 100 / cols;
                        const leftStyle = `calc(${col * widthPct}% + 4px)`;
                        const widthStyle = `calc(${widthPct}% - 8px)`;
                        const style = LESSON_STYLES[booking.lessonType];
                        const learner = getLearner(booking.learnerId);
                        const instructor = getInstructor(booking.instructorId);

                        return (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={() => openBookingModal(booking)}
                            style={{ top, height, left: leftStyle, width: widthStyle }}
                            className={`absolute flex flex-col justify-start gap-0.5 overflow-hidden rounded-xl border px-2.5 py-1.5 text-left transition-all duration-150 hover:shadow-md hover:-translate-y-0.5 hover:z-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#49365F] cursor-pointer ${style.bg} ${style.border} ${style.text}`}
                          >
                            <div className="text-[10px] font-bold tabular-nums leading-tight opacity-90 truncate">
                              {formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)}
                            </div>
                            <div className="text-[11px] font-bold leading-snug truncate">
                              {booking.lessonType}
                            </div>
                            <div className="text-[10.5px] leading-snug opacity-85 truncate">
                              {learner?.name ?? 'Learner'} · {instructor?.name.split(' ')[0] ?? ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="divide-y divide-[#F1ECE2]">
          {visibleBookings.length === 0 ? (
            <div className="p-5">{emptyBlock}</div>
          ) : (
            visibleBookings.map((b) => {
              const style = LESSON_STYLES[b.lessonType];
              const learner = getLearner(b.learnerId);
              const instructor = getInstructor(b.instructorId);
              const vehicle = getVehicle(b.vehicleId);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => openBookingModal(b)}
                  className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition-colors hover:bg-[#FAF7ED] sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#29242F] truncate">
                        {b.lessonType} — {learner?.name ?? 'Learner'}
                      </p>
                      <p className="text-xs text-[#77717B] truncate tabular-nums">
                        {formatShortDate(b.date)} · {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} ·{' '}
                        {instructor?.name} · {vehicle?.name}
                      </p>
                    </div>
                  </div>
                  <StatusLabel
                    label={b.status}
                    tone={getBookingStatusTone(b.status)}
                  />
                </button>
              );
            })
          )}
        </div>
      )}
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1ECE2] bg-[#FAF7ED]/60 px-5 py-2.5 text-[11px] font-medium text-[#5B5560]">
        <div className="flex flex-wrap items-center gap-4">
          {(Object.keys(LESSON_STYLES) as LessonType[]).map((lt) => (
            <button
              key={lt}
              type="button"
              onClick={() => setLessonTypeFilter((cur) => (cur === lt ? 'all' : lt))}
              className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors cursor-pointer ${
                lessonTypeFilter === lt
                  ? 'bg-white text-[#29242F] font-semibold ring-1 ring-[#D7CFC1]'
                  : 'hover:text-[#29242F]'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${LESSON_STYLES[lt].dot}`} />
              {lt}
            </button>
          ))}
        </div>
        {lessonTypeFilter !== 'all' && (
          <span className="text-[11px] text-[#705987] font-semibold">Showing {lessonTypeFilter} only</span>
        )}
      </div>

      {/* Booking Quick Detail & Reschedule Modal */}
      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => {
          setSelectedBooking(null);
          setRescheduling(false);
          setRescheduleError(null);
        }}
        title={selectedBooking?.lessonType ?? 'Lesson Details'}
        subtitle={
          selectedBooking
            ? `${formatShortDate(selectedBooking.date)} · ${formatTime12h(selectedBooking.startTime)} – ${formatTime12h(selectedBooking.endTime)}`
            : ''
        }
      >
        {selectedBooking && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusLabel
                label={selectedBooking.status}
                tone={getBookingStatusTone(selectedBooking.status)}
              />
              {selectedBooking.originalVehicleId && (
                <StatusLabel label="Vehicle Replaced" tone="warning" />
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl bg-white border border-[#EAE5DC] p-4 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-xs">
                <User className="h-4 w-4 shrink-0 text-[#705987]" />
                <div>
                  <div className="text-[#77717B]">Learner</div>
                  <div className="font-semibold text-[#29242F]">
                    {getLearner(selectedBooking.learnerId)?.name ?? '—'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <User className="h-4 w-4 shrink-0 text-[#3D9877]" />
                <div>
                  <div className="text-[#77717B]">Instructor</div>
                  <div className="font-semibold text-[#29242F]">
                    {getInstructor(selectedBooking.instructorId)?.name ?? '—'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <Calendar className="h-4 w-4 shrink-0 text-[#5D91B7]" />
                <div>
                  <div className="text-[#77717B]">Vehicle</div>
                  <div className="font-semibold text-[#29242F]">
                    {getVehicle(selectedBooking.vehicleId)?.name ?? '—'} (
                    {getVehicle(selectedBooking.vehicleId)?.registrationNumber})
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <MapPin className="h-4 w-4 shrink-0 text-[#E7A943]" />
                <div>
                  <div className="text-[#77717B]">Pickup</div>
                  <div className="font-semibold text-[#29242F]">{selectedBooking.pickupLocation}</div>
                </div>
              </div>
            </div>

            {selectedBooking.notes && (
              <p className="rounded-xl bg-white border border-[#EAE5DC] p-3 text-xs text-[#5B5560]">
                {selectedBooking.notes}
              </p>
            )}

            {rescheduling && (
              <div className="space-y-3 rounded-xl border border-[#D7CFC1] bg-white p-4">
                <div className="text-xs font-bold text-[#29242F]">Reschedule Lesson</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="tt-res-date" className="text-[11px] font-semibold text-[#5B5560]">
                      Date
                    </label>
                    <input
                      id="tt-res-date"
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => {
                        setRescheduleDate(e.target.value);
                        setRescheduleError(null);
                      }}
                      className="h-9 rounded-lg border border-[#EAE5DC] px-2.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="tt-res-start" className="text-[11px] font-semibold text-[#5B5560]">
                      Start
                    </label>
                    <input
                      id="tt-res-start"
                      type="time"
                      value={rescheduleStart}
                      onChange={(e) => {
                        setRescheduleStart(e.target.value);
                        setRescheduleError(null);
                      }}
                      className="h-9 rounded-lg border border-[#EAE5DC] px-2.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="tt-res-end" className="text-[11px] font-semibold text-[#5B5560]">
                      End
                    </label>
                    <input
                      id="tt-res-end"
                      type="time"
                      value={rescheduleEnd}
                      onChange={(e) => {
                        setRescheduleEnd(e.target.value);
                        setRescheduleError(null);
                      }}
                      className="h-9 rounded-lg border border-[#EAE5DC] px-2.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                    />
                  </div>
                </div>
                {rescheduleError && (
                  <p className="rounded-lg bg-[#FAE2E0] px-3 py-2 text-xs font-medium text-[#9C3B36]">
                    {rescheduleError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setRescheduling(false)}>
                    Cancel Edit
                  </Button>
                  <Button variant="purple" size="sm" onClick={handleSaveReschedule}>
                    Save New Time
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const id = selectedBooking.id;
                  setSelectedBooking(null);
                  navigate(`/lessons/${id}`);
                }}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {selectedBooking.lessonReport ? 'View Report' : 'View Lesson'}
              </Button>
              {selectedBooking.status !== 'Completed' && selectedBooking.status !== 'Cancelled' && (
                <>
                  {!rescheduling && (
                    <>
                      <Button variant="secondary" size="sm" onClick={() => setRescheduling(true)}>
                        <Clock className="h-3.5 w-3.5" />
                        Reschedule
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setReplacingBooking(selectedBooking);
                          setSelectedBooking(null);
                        }}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Replace Vehicle
                      </Button>
                    </>
                  )}
                  {canActorModifyLesson(role, currentUser.id, selectedBooking).allowed &&
                    selectedBooking.attendance !== 'Absent' && (
                      <Button
                        variant="soft"
                        size="sm"
                        onClick={() => {
                          setCompletingBooking(selectedBooking);
                          setSelectedBooking(null);
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#22664E]" />
                        Complete Lesson
                      </Button>
                    )}
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      cancelBooking(selectedBooking.id);
                      setSelectedBooking(null);
                    }}
                  >
                    Cancel Lesson
                  </Button>
                </>
              )}
              <Button variant="secondary" size="sm" onClick={() => setSelectedBooking(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <VehicleReplacementModal
        open={Boolean(replacingBooking)}
        booking={replacingBooking}
        onClose={() => setReplacingBooking(null)}
      />
      <CompleteLessonModal
        open={Boolean(completingBooking)}
        booking={completingBooking}
        onClose={() => setCompletingBooking(null)}
      />
    </div>
  );
};

