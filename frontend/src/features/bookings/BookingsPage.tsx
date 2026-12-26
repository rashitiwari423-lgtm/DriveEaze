import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CalendarX2,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  History,
  Hourglass,
  Layers,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
  User,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import {
  formatShortDate,
  formatTime12h,
  getBookingStatusTone,
  getWeekDates,
  shiftIsoDate,
} from '../../utils/domain';
import { animateScrollSections, animateStaggerIn, animateViewSwap } from '../../utils/motion';
import type { Booking, BookingStatus } from '../../types';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  SkeletonRows,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import {
  BOOKING_STATUS_OPTIONS,
  formatDateRange,
  formatMonthHeading,
  getMonthGridDates,
  layoutDayBookings,
  LESSON_STYLES,
  shiftYearMonth,
} from './bookingShared';
import { BookingWizardModal } from './BookingWizardModal';
import { BookingDetailModal } from './BookingDetailModal';
import { VehicleReplacementModal } from '../vehicles/VehicleReplacementModal';

type CalendarView = 'day' | 'week' | 'month' | 'agenda';

const DAY_HOURS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
];

export const BookingsPage: React.FC = () => {
  const { bookings, learners, instructors, vehicles } = useApp();

  const [view, setView] = useState<CalendarView>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'agenda' : 'week',
  );
  const [selectedDate, setSelectedDate] = useState(TODAY_ISO);
  const [activeMonth, setActiveMonth] = useState(TODAY_ISO.slice(0, 7));
  const [instructorFilter, setInstructorFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [learnerFilter, setLearnerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDefaults, setWizardDefaults] = useState<{ date?: string; startTime?: string }>({});
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [replacingBooking, setReplacingBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const viewContainerRef = useRef<HTMLDivElement | null>(null);
  const hasMountedViewRef = useRef(false);

  const hasMountedStaggerRef = useRef(false);

  useEffect(() => {
    if (hasMountedStaggerRef.current) return;
    hasMountedStaggerRef.current = true;
    const ctx1 = animateStaggerIn(pageRef.current, '[data-fg-reveal]', {
      y: 10,
      stagger: 0.045,
      duration: 0.42,
    });
    const ctx2 = animateScrollSections(pageRef.current);
    return () => {
      ctx1?.revert();
      ctx2?.revert();
    };
  }, []);

  useEffect(() => {
    if (!hasMountedViewRef.current) {
      hasMountedViewRef.current = true;
      return;
    }
    const tw = animateViewSwap(viewContainerRef.current, { y: 8, duration: 0.26 });
    return () => {
      tw?.kill();
    };
  }, [view, selectedDate, activeMonth]);

  const hasFilters =
    instructorFilter !== 'all' ||
    vehicleFilter !== 'all' ||
    learnerFilter !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setInstructorFilter('all');
    setVehicleFilter('all');
    setLearnerFilter('all');
    setStatusFilter('all');
  };

  const filteredBookings = useMemo(
    () =>
      bookings
        .filter((b) => (instructorFilter === 'all' ? true : b.instructorId === instructorFilter))
        .filter((b) => (vehicleFilter === 'all' ? true : b.vehicleId === vehicleFilter))
        .filter((b) => (learnerFilter === 'all' ? true : b.learnerId === learnerFilter))
        .filter((b) => (statusFilter === 'all' ? true : b.status === statusFilter))
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [bookings, instructorFilter, vehicleFilter, learnerFilter, statusFilter],
  );

  // Full 6 KPI metrics from Phase 6 spec
  const kpis = useMemo(() => {
    const totalCount = bookings.length;
    const todayCount = bookings.filter(
      (b) => b.date === TODAY_ISO && b.status !== 'Cancelled',
    ).length;
    const upcomingCount = bookings.filter(
      (b) =>
        b.date >= TODAY_ISO &&
        b.status !== 'Cancelled' &&
        b.status !== 'Completed' &&
        b.status !== 'No Show',
    ).length;
    const completedCount = bookings.filter((b) => b.status === 'Completed').length;
    const cancelledCount = bookings.filter((b) => b.status === 'Cancelled').length;
    const pendingCount = bookings.filter(
      (b) => b.status === 'Pending' || b.status === 'Scheduled',
    ).length;
    return { totalCount, todayCount, upcomingCount, completedCount, cancelledCount, pendingCount };
  }, [bookings]);

  const todaySchedule = useMemo(
    () =>
      bookings
        .filter((b) => b.date === TODAY_ISO)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [bookings],
  );

  const upcomingSchedule = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            b.date > TODAY_ISO &&
            b.status !== 'Cancelled' &&
            b.status !== 'Completed' &&
            b.status !== 'No Show',
        )
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
        .slice(0, 6),
    [bookings],
  );

  const recentBookingActivity = useMemo(() => {
    const entries: {
      id: string;
      booking: Booking;
      action: string;
      timestamp: string;
      actor: string;
      summary: string;
    }[] = [];
    for (const b of bookings) {
      if (b.history && b.history.length > 0) {
        for (const h of b.history) {
          entries.push({
            id: `${b.id}-${h.id}`,
            booking: b,
            action: h.action,
            timestamp: h.timestamp,
            actor: h.actor,
            summary: h.summary,
          });
        }
      } else {
        entries.push({
          id: `${b.id}-seed`,
          booking: b,
          action: b.status,
          timestamp: b.createdAt ?? b.date,
          actor: 'DriveEaze',
          summary: `${b.lessonType} on ${formatShortDate(b.date)} (${formatTime12h(b.startTime)}).`,
        });
      }
    }
    return entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 6);
  }, [bookings]);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const monthCells = useMemo(() => getMonthGridDates(activeMonth), [activeMonth]);

  const dayBookings = useMemo(
    () => filteredBookings.filter((b) => b.date === selectedDate),
    [filteredBookings, selectedDate],
  );

  const agendaGroups = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of filteredBookings) {
      const list = map.get(b.date) ?? [];
      list.push(b);
      map.set(b.date, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredBookings]);

  const getLearner = (id: string) => learners.find((l) => l.id === id);
  const getInstructor = (id: string) => instructors.find((i) => i.id === id);
  const getVehicle = (id: string) => vehicles.find((v) => v.id === id);

  const navigatePrev = () => {
    if (view === 'day') {
      const next = shiftIsoDate(selectedDate, -1);
      setSelectedDate(next);
      setActiveMonth(next.slice(0, 7));
    } else if (view === 'week') {
      const next = shiftIsoDate(selectedDate, -7);
      setSelectedDate(next);
      setActiveMonth(next.slice(0, 7));
    } else if (view === 'month') {
      setActiveMonth((m) => shiftYearMonth(m, -1));
    } else {
      setSelectedDate((d) => shiftIsoDate(d, -7));
    }
  };

  const navigateNext = () => {
    if (view === 'day') {
      const next = shiftIsoDate(selectedDate, 1);
      setSelectedDate(next);
      setActiveMonth(next.slice(0, 7));
    } else if (view === 'week') {
      const next = shiftIsoDate(selectedDate, 7);
      setSelectedDate(next);
      setActiveMonth(next.slice(0, 7));
    } else if (view === 'month') {
      setActiveMonth((m) => shiftYearMonth(m, 1));
    } else {
      setSelectedDate((d) => shiftIsoDate(d, 7));
    }
  };

  const jumpToToday = () => {
    setSelectedDate(TODAY_ISO);
    setActiveMonth(TODAY_ISO.slice(0, 7));
  };

  const rangeLabel =
    view === 'day'
      ? formatShortDate(selectedDate)
      : view === 'week'
        ? formatDateRange(weekDates)
        : view === 'month'
          ? formatMonthHeading(activeMonth)
          : `${filteredBookings.length} lessons`;

  const handleRefresh = () => {
    setLoadError(null);
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
    }, 280);
  };

  const openNewWizard = (date?: string, startTime?: string) => {
    setEditingBooking(null);
    const targetDate = date && date >= TODAY_ISO ? date : selectedDate >= TODAY_ISO ? selectedDate : TODAY_ISO;
    setWizardDefaults({ date: targetDate, startTime: startTime ?? '10:00' });
    setWizardOpen(true);
  };

  const openEditWizard = (booking: Booking) => {
    setEditingBooking(booking);
    setWizardDefaults({});
    setWizardOpen(true);
  };

  const liveDetailBooking = detailBooking
    ? bookings.find((b) => b.id === detailBooking.id) ?? detailBooking
    : null;

  const emptyState = (
    <EmptyState
      icon={<CalendarX2 className="h-5 w-5" />}
      title={hasFilters ? 'No bookings match your filters' : 'No lessons scheduled for this view'}
      description={
        hasFilters
          ? 'Try clearing or adjusting your instructor, vehicle, learner, or status filters.'
          : 'Create a new lesson booking using the guided 6-step scheduler.'
      }
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasFilters && (
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => openNewWizard()}>
            <Plus className="h-3.5 w-3.5" />
            New Booking
          </Button>
        </div>
      }
    />
  );

  return (
    <div ref={pageRef} className="space-y-5">
      <PageHeader
        title="Bookings & Scheduling"
        subtitle="Manage Day, Week, Month, and Agenda schedules with live instructor, vehicle, and learner conflict checks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="md" onClick={handleRefresh} aria-label="Refresh schedule">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button variant="primary" size="md" onClick={() => openNewWizard()}>
              <Plus className="h-4 w-4" />
              Quick Booking
            </Button>
          </div>
        }
      />

      {/* 6 KPI Overview Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-label="Booking statistics">
        <button
          type="button"
          onClick={() => {
            clearFilters();
            setView('agenda');
          }}
          className="text-left focus:outline-none cursor-pointer"
        >
          <StatCard
            label="Total Bookings"
            value={kpis.totalCount}
            delta="All recorded lessons"
            deltaTone="neutral"
            icon={<Layers className="h-4 w-4" />}
            accentBg="bg-[#F2EEF7]"
            accentColor="text-[#49365F]"
          />
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setSelectedDate(TODAY_ISO);
            setActiveMonth(TODAY_ISO.slice(0, 7));
            setView('day');
          }}
          className="text-left focus:outline-none cursor-pointer"
        >
          <StatCard
            label="Today's Lessons"
            value={kpis.todayCount}
            delta={formatShortDate(TODAY_ISO)}
            deltaTone="neutral"
            icon={<CalendarDays className="h-4 w-4" />}
            accentBg="bg-[#F8EBC7]"
            accentColor="text-[#8F5B0F]"
          />
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter('Confirmed');
            setView('agenda');
          }}
          className="text-left focus:outline-none cursor-pointer"
        >
          <StatCard
            label="Upcoming"
            value={kpis.upcomingCount}
            delta="Active scheduled slots"
            deltaTone="success"
            icon={<CalendarCheck2 className="h-4 w-4" />}
            accentBg="bg-[#DFECF6]"
            accentColor="text-[#2C5B7D]"
          />
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter('Completed');
            setView('agenda');
          }}
          className="text-left focus:outline-none cursor-pointer"
        >
          <StatCard
            label="Completed"
            value={kpis.completedCount}
            delta="Finished sessions"
            deltaTone="success"
            icon={<CheckCircle2 className="h-4 w-4" />}
            accentBg="bg-[#DFF2EB]"
            accentColor="text-[#22664E]"
          />
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter('Cancelled');
            setView('agenda');
          }}
          className="text-left focus:outline-none cursor-pointer"
        >
          <StatCard
            label="Cancelled"
            value={kpis.cancelledCount}
            delta="Reasons preserved"
            deltaTone="danger"
            icon={<CalendarX2 className="h-4 w-4" />}
            accentBg="bg-[#FAE2E0]"
            accentColor="text-[#9C3B36]"
          />
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusFilter('Pending');
            setView('agenda');
          }}
          className="text-left focus:outline-none cursor-pointer"
        >
          <StatCard
            label="Pending Confirm."
            value={kpis.pendingCount}
            delta="Needs confirmation"
            deltaTone="warning"
            icon={<Hourglass className="h-4 w-4" />}
            accentBg="bg-[#FCECD2]"
            accentColor="text-[#8F5B0F]"
          />
        </button>
      </section>

      {loadError && (
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#EBBFBB] bg-[#FAE2E0] px-4 py-3 text-xs text-[#8C2F2A]"
          role="alert"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {loadError}
          </span>
          <Button size="sm" variant="secondary" onClick={handleRefresh}>
            Retry
          </Button>
        </div>
      )}

      {/* Calendar Controls & Views Card */}
      <div
        data-fg-reveal
        className="rounded-2xl border border-[#EAE5DC] bg-white shadow-[0_2px_10px_rgba(41,36,47,0.03)] overflow-hidden"
      >
        {/* Top Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#F1ECE2] px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            active={view}
            onChange={(id) => setView(id as CalendarView)}
            tabs={[
              { id: 'day', label: 'Day' },
              { id: 'week', label: 'Week' },
              { id: 'month', label: 'Month' },
              { id: 'agenda', label: 'Agenda' },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            {view !== 'agenda' && (
              <div className="inline-flex items-center rounded-full border border-[#EAE5DC] bg-[#FAF7ED] px-1 py-0.5">
                <button
                  type="button"
                  onClick={navigatePrev}
                  aria-label="Previous period"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#49365F] hover:bg-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2.5 text-xs font-semibold tabular-nums text-[#29242F] whitespace-nowrap">
                  {rangeLabel}
                </span>
                <button
                  type="button"
                  onClick={navigateNext}
                  aria-label="Next period"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#49365F] hover:bg-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <input
              type="date"
              aria-label="Select date"
              value={selectedDate}
              onChange={(e) => {
                if (!e.target.value) return;
                setSelectedDate(e.target.value);
                setActiveMonth(e.target.value.slice(0, 7));
              }}
              className="h-8 rounded-full border border-[#EAE5DC] bg-white px-3 text-xs font-medium tabular-nums text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
            />

            <Button variant="soft" size="sm" onClick={jumpToToday} className="rounded-full px-3.5">
              Today
            </Button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F1ECE2] bg-[#FAF7ED]/55 px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6E6774]">
              <Filter className="h-3.5 w-3.5 text-[#705987]" />
              Filters
            </span>

            <select
              aria-label="Filter by instructor"
              value={instructorFilter}
              onChange={(e) => setInstructorFilter(e.target.value)}
              className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
            >
              <option value="all">All instructors</option>
              {instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by vehicle"
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
            >
              <option value="all">All vehicles</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.registrationNumber})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by learner"
              value={learnerFilter}
              onChange={(e) => setLearnerFilter(e.target.value)}
              className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
            >
              <option value="all">All learners</option>
              {learners.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
            >
              <option value="all">All statuses</option>
              {BOOKING_STATUS_OPTIONS.map((st: BookingStatus) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#49365F] hover:bg-[#EDE6F5] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tabular-nums text-[#77717B]">
            <List className="h-3.5 w-3.5 text-[#705987]" />
            {filteredBookings.length} matching
          </span>
        </div>

        {/* Active View Body */}
        <div ref={viewContainerRef}>
          {loading ? (
            <div className="p-5">
              <SkeletonRows count={6} />
            </div>
          ) : view === 'day' ? (
            <div className="p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#49365F]" />
                  <h2 className="font-display text-sm font-bold text-[#29242F]">
                    {formatShortDate(selectedDate)}
                    {selectedDate === TODAY_ISO && (
                      <span className="ml-2 text-xs font-semibold text-[#8F5B0F]">· Today</span>
                    )}
                  </h2>
                </div>
                <span className="text-xs tabular-nums text-[#77717B]">
                  {dayBookings.length} {dayBookings.length === 1 ? 'lesson' : 'lessons'}
                </span>
              </div>

              {dayBookings.length === 0 ? (
                emptyState
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[520px] grid" style={{ gridTemplateColumns: '74px 1fr' }}>
                    <div>
                      {DAY_HOURS.map((h) => (
                        <div
                          key={h}
                          className="flex h-[68px] items-start justify-end border-b border-[#F3EEE4] pr-3 pt-1.5 text-[11px] font-medium tabular-nums text-[#77717B]"
                        >
                          {formatTime12h(h)}
                        </div>
                      ))}
                    </div>
                    <div className="relative border-l border-[#EAE5DC]">
                      {DAY_HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => openNewWizard(selectedDate, h)}
                          aria-label={`Schedule lesson on ${selectedDate} at ${formatTime12h(h)}`}
                          className="block h-[68px] w-full border-b border-[#F3EEE4] text-left transition-colors hover:bg-[#FAF7ED]/65 cursor-pointer"
                        />
                      ))}
                      {layoutDayBookings(dayBookings).map(({ booking, col, cols }) => {
                        const [sh, sm] = booking.startTime.split(':').map(Number);
                        const [eh, em] = booking.endTime.split(':').map(Number);
                        const top = Math.max(4, (sh + sm / 60 - 7) * 68 + 3);
                        const height = Math.max(60, (eh + em / 60 - (sh + sm / 60)) * 68 - 6);
                        const widthPct = 100 / cols;
                        const style = LESSON_STYLES[booking.lessonType];
                        const learner = getLearner(booking.learnerId);
                        const instructor = getInstructor(booking.instructorId);
                        const vehicle = getVehicle(booking.vehicleId);
                        return (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={() => setDetailBooking(booking)}
                            style={{
                              top,
                              height,
                              left: `calc(${col * widthPct}% + 6px)`,
                              width: `calc(${widthPct}% - 12px)`,
                            }}
                            className={`absolute flex flex-col justify-between overflow-hidden rounded-xl border px-3.5 py-2 text-left transition-all duration-150 hover:shadow-md hover:-translate-y-0.5 hover:z-10 cursor-pointer ${
                              booking.status === 'Cancelled'
                                ? 'bg-[#FAE2E0]/60 border-[#EBBFBB] text-[#8C2F2A] opacity-80'
                                : `${style.bg} ${style.border} ${style.text}`
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold tabular-nums opacity-90">
                                  {formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)} ·{' '}
                                  {booking.lessonType}
                                </div>
                                <div className="truncate text-xs font-bold mt-0.5">
                                  {learner?.name ?? 'Learner'} · {instructor?.name ?? 'Instructor'}
                                </div>
                              </div>
                              <StatusLabel
                                label={booking.status}
                                tone={getBookingStatusTone(booking.status)}
                              />
                            </div>
                            <div className="flex items-center gap-2 text-[10.5px] opacity-85 truncate">
                              <span>{vehicle?.name ?? 'Vehicle'}</span>
                              <span>·</span>
                              <span className="truncate">{booking.pickupLocation}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : view === 'week' ? (
            <div className="overflow-x-auto">
              <div className="min-w-[960px]">
                {/* Day Headers */}
                <div
                  className="grid border-b border-[#EAE5DC] bg-[#FAF7ED]/65"
                  style={{ gridTemplateColumns: '74px repeat(7, minmax(0, 1fr))' }}
                >
                  <div className="px-3 py-2.5 text-[11px] font-semibold text-[#77717B]">Time</div>
                  {weekDates.map((d) => {
                    const obj = new Date(`${d}T00:00:00Z`);
                    const isToday = d === TODAY_ISO;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d);
                          setView('day');
                        }}
                        className={`border-l border-[#EAE5DC] px-2 py-2.5 text-center transition-colors hover:bg-[#F2EEF7]/60 cursor-pointer ${
                          isToday ? 'bg-[#F8EBC7]/45' : ''
                        }`}
                      >
                        <div className={`text-xs font-bold ${isToday ? 'text-[#49365F]' : 'text-[#29242F]'}`}>
                          {obj.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}
                        </div>
                        <div className="text-[11px] tabular-nums text-[#77717B]">
                          {obj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Full Hourly Grid (07:00 - 19:00) */}
                <div className="grid" style={{ gridTemplateColumns: '74px repeat(7, minmax(0, 1fr))' }}>
                  <div>
                    {DAY_HOURS.map((h) => (
                      <div
                        key={h}
                        className="flex h-[60px] items-start justify-end border-b border-[#F3EEE4] pr-2.5 pt-1.5 text-[11px] font-medium tabular-nums text-[#77717B]"
                      >
                        {formatTime12h(h)}
                      </div>
                    ))}
                  </div>
                  {weekDates.map((d) => {
                    const dayItems = filteredBookings.filter((b) => b.date === d);
                    const positioned = layoutDayBookings(dayItems);
                    const isToday = d === TODAY_ISO;
                    return (
                      <div
                        key={d}
                        className={`relative border-l border-[#EAE5DC] ${isToday ? 'bg-[#F8EBC7]/15' : ''}`}
                      >
                        {DAY_HOURS.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => openNewWizard(d, h)}
                            aria-label={`Schedule lesson on ${d} at ${formatTime12h(h)}`}
                            className="block h-[60px] w-full border-b border-[#F3EEE4] transition-colors hover:bg-[#F2EEF7]/45 cursor-pointer"
                          />
                        ))}
                        {positioned.map(({ booking, col, cols }) => {
                          const [sh, sm] = booking.startTime.split(':').map(Number);
                          const [eh, em] = booking.endTime.split(':').map(Number);
                          const offsetH = sh + sm / 60 - 7;
                          if (offsetH < -0.5 || offsetH > 13) return null;
                          const top = Math.max(3, offsetH * 60 + 2);
                          const height = Math.max(54, (eh + em / 60 - (sh + sm / 60)) * 60 - 5);
                          const widthPct = 100 / cols;
                          const style = LESSON_STYLES[booking.lessonType];
                          const learner = getLearner(booking.learnerId);
                          const instructor = getInstructor(booking.instructorId);
                          const vehicle = getVehicle(booking.vehicleId);
                          return (
                            <button
                              key={booking.id}
                              type="button"
                              onClick={() => setDetailBooking(booking)}
                              style={{
                                top,
                                height,
                                left: `calc(${col * widthPct}% + 3px)`,
                                width: `calc(${widthPct}% - 6px)`,
                              }}
                              className={`absolute flex flex-col justify-start gap-0.5 overflow-hidden rounded-xl border px-2 py-1.5 text-left transition-all duration-150 hover:shadow-md hover:-translate-y-0.5 hover:z-10 cursor-pointer ${
                                booking.status === 'Cancelled'
                                  ? 'bg-[#FAE2E0]/55 border-[#EBBFBB] text-[#8C2F2A] opacity-75 line-through'
                                  : `${style.bg} ${style.border} ${style.text}`
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold tabular-nums truncate">
                                  {formatTime12h(booking.startTime)}
                                </span>
                                <span className="text-[9px] font-semibold opacity-80 truncate">
                                  {booking.status}
                                </span>
                              </div>
                              <div className="text-[11px] font-bold leading-tight truncate">
                                {learner?.name ?? 'Learner'}
                              </div>
                              <div className="text-[10px] leading-tight opacity-85 truncate">
                                {instructor?.name.split(' ')[0]} · {vehicle?.model ?? vehicle?.name}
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
          ) : view === 'month' ? (
            <div className="p-4 sm:p-5">
              <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#77717B]">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell) => {
                  const items = filteredBookings.filter((b) => b.date === cell.iso);
                  const isToday = cell.iso === TODAY_ISO;
                  return (
                    <div
                      key={cell.iso}
                      className={`group flex min-h-[96px] flex-col rounded-xl border p-1.5 transition-colors sm:p-2 ${
                        !cell.inCurrentMonth
                          ? 'border-[#F1ECE2] bg-[#FAF7ED]/40 opacity-55'
                          : isToday
                            ? 'border-[#E8B94F] bg-[#F8EBC7]/35'
                            : 'border-[#EAE5DC] bg-white hover:border-[#CFC6B8]'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDate(cell.iso);
                            setView('day');
                          }}
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold tabular-nums cursor-pointer ${
                            isToday
                              ? 'bg-[#49365F] text-white'
                              : 'text-[#29242F] hover:bg-[#F2EEF7]'
                          }`}
                          aria-label={`Open day view for ${cell.iso}`}
                        >
                          {cell.day}
                        </button>
                        <div className="flex items-center gap-1">
                          {items.length > 0 && (
                            <span className="hidden sm:inline text-[10px] font-semibold tabular-nums text-[#77717B]">
                              {items.length}
                            </span>
                          )}
                          {cell.iso >= TODAY_ISO && (
                            <button
                              type="button"
                              onClick={() => openNewWizard(cell.iso)}
                              aria-label={`Add booking on ${cell.iso}`}
                              className="hidden h-5 w-5 items-center justify-center rounded-md text-[#705987] opacity-0 transition-opacity hover:bg-[#EDE6F5] group-hover:opacity-100 sm:flex cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-1 flex-col gap-1 overflow-hidden">
                        {items.slice(0, 2).map((b) => {
                          const style = LESSON_STYLES[b.lessonType];
                          const learner = getLearner(b.learnerId);
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => setDetailBooking(b)}
                              className={`w-full truncate rounded-md px-1.5 py-0.5 text-left text-[10px] font-semibold transition-opacity hover:opacity-85 cursor-pointer ${
                                b.status === 'Cancelled'
                                  ? 'bg-[#FAE2E0] text-[#8C2F2A] line-through'
                                  : style.chipBg
                              }`}
                            >
                              <span className="hidden sm:inline tabular-nums">{b.startTime} </span>
                              {learner?.name.split(' ')[0]}
                            </button>
                          );
                        })}
                        {items.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDate(cell.iso);
                              setView('day');
                            }}
                            className="text-left text-[10px] font-semibold text-[#49365F] hover:underline px-1 cursor-pointer"
                          >
                            +{items.length - 2} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Agenda / List View */
            <div className="p-4 sm:p-5">
              {agendaGroups.length === 0 ? (
                emptyState
              ) : (
                <div className="space-y-5">
                  {agendaGroups.map(([dateIso, items]) => (
                    <div key={dateIso} className="space-y-2.5">
                      <div className="flex items-center justify-between border-b border-[#EAE5DC] pb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-bold text-[#29242F]">
                            {formatShortDate(dateIso)}
                          </span>
                          {dateIso === TODAY_ISO && (
                            <StatusLabel label="Today" tone="warning" />
                          )}
                        </div>
                        <span className="text-[11px] font-medium tabular-nums text-[#77717B]">
                          {items.length} {items.length === 1 ? 'lesson' : 'lessons'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {items.map((b) => {
                          const style = LESSON_STYLES[b.lessonType];
                          const learner = getLearner(b.learnerId);
                          const instructor = getInstructor(b.instructorId);
                          const vehicle = getVehicle(b.vehicleId);
                          return (
                            <Card
                              key={b.id}
                              padding="sm"
                              className="transition-all duration-150 hover:border-[#CFC6B8] hover:shadow-sm"
                            >
                              <button
                                type="button"
                                onClick={() => setDetailBooking(b)}
                                className="flex w-full flex-col gap-2 text-left cursor-pointer"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                                    <span className="truncate text-xs font-bold text-[#29242F]">
                                      {b.lessonType}
                                      {b.bookingCode ? ` · ${b.bookingCode}` : ''}
                                    </span>
                                  </div>
                                  <StatusLabel
                                    label={b.status}
                                    tone={getBookingStatusTone(b.status)}
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#5B5560]">
                                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[#29242F]">
                                    <Clock className="h-3 w-3 text-[#705987]" />
                                    {formatTime12h(b.startTime)} – {formatTime12h(b.endTime)}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <User className="h-3 w-3 text-[#3D9877]" />
                                    {learner?.name}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#77717B]">
                                  <span>Instructor: {instructor?.name}</span>
                                  <span className="inline-flex items-center gap-1">
                                    <Car className="h-3 w-3 text-[#5D91B7]" />
                                    {vehicle?.name}
                                  </span>
                                  {b.originalVehicleId && (
                                    <span className="font-semibold text-[#8F5B0F]">· Vehicle Replaced</span>
                                  )}
                                </div>
                              </button>
                            </Card>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Status Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1ECE2] bg-[#FAF7ED]/60 px-4 py-2.5 text-[11px] text-[#5B5560] sm:px-5">
          <div className="flex flex-wrap items-center gap-3.5">
            {Object.entries(LESSON_STYLES).map(([type, s]) => (
              <span key={type} className="inline-flex items-center gap-1.5 font-medium">
                <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                {type}
              </span>
            ))}
          </div>
          <span className="text-[10.5px] text-[#77717B]">
            Click any open slot to schedule, or select a lesson to manage history
          </span>
        </div>
      </div>

      {/* Dashboard Operational Strip: Today's Schedule, Upcoming Bookings, Recent Activity */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3" aria-label="Booking overview panels">
        {/* Today's Schedule */}
        <Card data-fg-scroll padding="md" className="flex flex-col">
          <div className="mb-3 flex items-center justify-between border-b border-[#F1ECE2] pb-2.5">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#49365F]" />
              <h2 className="font-display text-sm font-bold text-[#29242F]">Today&apos;s Schedule</h2>
            </div>
            <span className="text-[11px] font-medium tabular-nums text-[#77717B]">
              {todaySchedule.length} lessons
            </span>
          </div>
          {todaySchedule.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#77717B]">No lessons scheduled for today.</p>
          ) : (
            <ul className="divide-y divide-[#F1ECE2]">
              {todaySchedule.map((b) => {
                const learner = getLearner(b.learnerId);
                const instructor = getInstructor(b.instructorId);
                const vehicle = getVehicle(b.vehicleId);
                const canReplace = b.status !== 'Completed' && b.status !== 'Cancelled';
                return (
                  <li key={b.id} className="py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailBooking(b)}
                        className="min-w-0 flex-1 text-left transition-colors hover:bg-[#FAF7ED]/70 rounded-lg px-1.5 -mx-1.5 py-0.5 cursor-pointer"
                      >
                        <div className="text-[11px] font-bold tabular-nums text-[#49365F]">
                          {formatTime12h(b.startTime)} – {formatTime12h(b.endTime)}
                        </div>
                        <div className="truncate text-xs font-semibold text-[#29242F]">
                          {learner?.name ?? 'Learner'} · {b.lessonType}
                        </div>
                        <div className="truncate text-[11px] text-[#77717B]">
                          {instructor?.name ?? 'Instructor'} · {vehicle?.name ?? 'Vehicle'}
                        </div>
                      </button>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <StatusLabel label={b.status} tone={getBookingStatusTone(b.status)} />
                        {canReplace && (
                          <button
                            type="button"
                            onClick={() => setReplacingBooking(b)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#EAE5DC] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#49365F] hover:bg-[#EDE6F5] transition-colors cursor-pointer"
                          >
                            <RefreshCw className="h-2.5 w-2.5" />
                            Replace
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Upcoming Bookings */}
        <Card data-fg-scroll padding="md" className="flex flex-col">
          <div className="mb-3 flex items-center justify-between border-b border-[#F1ECE2] pb-2.5">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#5D91B7]" />
              <h2 className="font-display text-sm font-bold text-[#29242F]">Upcoming Bookings</h2>
            </div>
            <span className="text-[11px] font-medium tabular-nums text-[#77717B]">
              Next {upcomingSchedule.length}
            </span>
          </div>
          {upcomingSchedule.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#77717B]">No upcoming lessons queued.</p>
          ) : (
            <ul className="divide-y divide-[#F1ECE2]">
              {upcomingSchedule.map((b) => {
                const learner = getLearner(b.learnerId);
                const vehicle = getVehicle(b.vehicleId);
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => setDetailBooking(b)}
                      className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition-colors hover:bg-[#FAF7ED]/70 rounded-lg px-1.5 -mx-1.5 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold tabular-nums text-[#2C5B7D]">
                          {formatShortDate(b.date)} · {formatTime12h(b.startTime)}
                        </div>
                        <div className="truncate text-xs font-semibold text-[#29242F]">
                          {learner?.name ?? 'Learner'} · {b.lessonType}
                        </div>
                        <div className="truncate text-[11px] text-[#77717B]">
                          {vehicle?.name ?? 'Vehicle'}
                        </div>
                      </div>
                      <StatusLabel label={b.status} tone={getBookingStatusTone(b.status)} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Recent Booking Activity */}
        <Card data-fg-scroll padding="md" className="flex flex-col">
          <div className="mb-3 flex items-center justify-between border-b border-[#F1ECE2] pb-2.5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#E7A943]" />
              <h2 className="font-display text-sm font-bold text-[#29242F]">Recent Activity</h2>
            </div>
            <span className="text-[11px] font-medium text-[#77717B]">Audit log</span>
          </div>
          {recentBookingActivity.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#77717B]">No recent booking activity.</p>
          ) : (
            <ul className="divide-y divide-[#F1ECE2]">
              {recentBookingActivity.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setDetailBooking(item.booking)}
                    className="flex w-full flex-col gap-0.5 py-2.5 text-left transition-colors hover:bg-[#FAF7ED]/70 rounded-lg px-1.5 -mx-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#29242F]">
                        {item.action} · {item.booking.bookingCode ?? item.booking.id}
                      </span>
                      <span className="text-[10.5px] tabular-nums text-[#77717B] whitespace-nowrap">
                        {item.timestamp}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#5B5560] line-clamp-2">{item.summary}</span>
                    <span className="text-[10.5px] text-[#8D8593]">by {item.actor}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* Create / Edit Booking 6-Step Wizard */}
      <BookingWizardModal
        open={wizardOpen}
        onClose={() => {
          setWizardOpen(false);
          setEditingBooking(null);
        }}
        editingBooking={editingBooking}
        defaultDate={wizardDefaults.date ?? selectedDate}
        defaultStartTime={wizardDefaults.startTime ?? '10:00'}
      />

      {/* Booking Details, Reschedule, Cancel & History */}
      <BookingDetailModal
        booking={liveDetailBooking}
        onClose={() => setDetailBooking(null)}
        onEdit={(b) => openEditWizard(b)}
      />

      {/* Quick Vehicle Replacement from Today's Schedule */}
      <VehicleReplacementModal
        open={Boolean(replacingBooking)}
        booking={replacingBooking}
        onClose={() => setReplacingBooking(null)}
        onRescheduleRequest={(b) => {
          setReplacingBooking(null);
          setDetailBooking(b);
        }}
      />
    </div>
  );
};
