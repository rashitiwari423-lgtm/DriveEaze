import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import {
  canActorModifyLesson,
  formatShortDate,
  formatTime12h,
  getAccessibleBookings,
  getAttendanceTone,
  getBookingStatusTone,
  isPendingLessonReport,
} from '../../utils/domain';
import { animateStaggerIn, animateViewSwap } from '../../utils/motion';
import type { Booking, WeeklyWorkingHours } from '../../types';
import {
  Button,
  Card,
  EmptyState,
  InputField,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { VehicleReplacementModal } from '../vehicles/VehicleReplacementModal';
import { CompleteLessonModal } from '../lessons/CompleteLessonModal';

export { BookingsPage } from '../bookings/BookingsPage';

/* ---------- Availability Management Page ---------- */
export const AvailabilityPage: React.FC = () => {
  const { instructors, updateInstructorHours, addBlockedSlot, removeBlockedSlot } = useApp();
  const [selectedId, setSelectedId] = useState(instructors[0]?.id ?? '');
  const instructor = instructors.find((i) => i.id === selectedId) ?? instructors[0];
  const [draftHours, setDraftHours] = useState<WeeklyWorkingHours[]>(instructor.workingHours);
  const [blockForm, setBlockForm] = useState({
    date: '2026-12-28',
    startTime: '14:00',
    endTime: '16:00',
    reason: 'Personal appointment',
  });

  const switchInstructor = (id: string) => {
    setSelectedId(id);
    const next = instructors.find((i) => i.id === id);
    if (next) setDraftHours(next.workingHours);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Availability Management"
        subtitle="Configure weekly instructor working hours and block unavailable time slots."
        actions={
          <SelectField
            label=""
            aria-label="Select instructor"
            value={selectedId}
            onChange={(e) => switchInstructor(e.target.value)}
            options={instructors.map((i) => ({ label: i.name, value: i.id }))}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#29242F]">Weekly Working Hours</h2>
            <Button
              size="sm"
              variant="primary"
              onClick={() => updateInstructorHours(instructor.id, draftHours)}
            >
              Save Hours
            </Button>
          </div>
          <div className="divide-y divide-[#F1ECE2]">
            {draftHours.map((row, idx) => (
              <div key={row.day} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <label className="flex w-32 items-center gap-2 font-semibold text-[#29242F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) => {
                      const next = [...draftHours];
                      next[idx] = { ...row, enabled: e.target.checked };
                      setDraftHours(next);
                    }}
                    className="h-4 w-4 accent-[#49365F]"
                  />
                  {row.day}
                </label>
                {row.enabled ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={row.start}
                      onChange={(e) => {
                        const next = [...draftHours];
                        next[idx] = { ...row, start: e.target.value };
                        setDraftHours(next);
                      }}
                      className="h-8 rounded-lg border border-[#EAE5DC] px-2 tabular-nums"
                    />
                    <span className="text-[#77717B]">to</span>
                    <input
                      type="time"
                      value={row.end}
                      onChange={(e) => {
                        const next = [...draftHours];
                        next[idx] = { ...row, end: e.target.value };
                        setDraftHours(next);
                      }}
                      className="h-8 rounded-lg border border-[#EAE5DC] px-2 tabular-nums"
                    />
                  </div>
                ) : (
                  <span className="text-[#77717B]">Day Off</span>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#49365F]" />
            <h2 className="font-display text-base font-bold text-[#29242F]">Blocked Time Slots</h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addBlockedSlot(instructor.id, blockForm);
            }}
            className="space-y-2.5 rounded-xl bg-[#FAF7ED] p-3"
          >
            <InputField label="Date" type="date" value={blockForm.date} onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <InputField label="Start" type="time" value={blockForm.startTime} onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })} />
              <InputField label="End" type="time" value={blockForm.endTime} onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })} />
            </div>
            <InputField label="Reason" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} />
            <Button type="submit" size="sm" variant="purple" className="w-full">Block Slot</Button>
          </form>

          <div className="space-y-2">
            {instructor.blockedSlots.length === 0 ? (
              <p className="text-xs text-[#77717B]">No manual blocks scheduled.</p>
            ) : (
              instructor.blockedSlots.map((slot) => (
                <div key={slot.id} className="flex items-center justify-between rounded-xl border border-[#EAE5DC] bg-white p-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-[#29242F]">{slot.date}</div>
                    <div className="text-[#77717B] tabular-nums">{slot.startTime}–{slot.endTime} · {slot.reason}</div>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove blocked slot"
                    onClick={() => removeBlockedSlot(instructor.id, slot.id)}
                    className="text-[#9C3B36] hover:bg-[#FAE2E0] p-1.5 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

/* ---------- Lessons Management & Instructor Lesson Dashboard ---------- */
export const LessonsPage: React.FC = () => {
  const navigate = useNavigate();
  const { role, currentUser, bookings, learners, courses, instructors, vehicles, cancelBooking } =
    useApp();

  const [tab, setTab] = useState<'today' | 'upcoming' | 'completed' | 'pending' | 'cancelled'>(
    'today',
  );
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [instructorFilter, setInstructorFilter] = useState('all');
  const [completing, setCompleting] = useState<Booking | null>(null);
  const [replacing, setReplacing] = useState<Booking | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(rootRef.current, '[data-fg-reveal]', { y: 10, stagger: 0.045 });
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) return;
    const tw = animateViewSwap(listRef.current, { y: 8, duration: 0.24 });
    return () => {
      tw?.kill();
    };
  }, [tab]);

  const scopedBookings = useMemo(
    () => getAccessibleBookings(role, currentUser.id, bookings),
    [role, currentUser.id, bookings],
  );

  const todayList = useMemo(
    () =>
      scopedBookings.filter(
        (b) => b.date === TODAY_ISO && b.status !== 'Cancelled' && b.status !== 'No Show',
      ),
    [scopedBookings],
  );
  const upcomingList = useMemo(
    () =>
      scopedBookings.filter(
        (b) =>
          b.date > TODAY_ISO &&
          b.status !== 'Completed' &&
          b.status !== 'Cancelled' &&
          b.status !== 'No Show',
      ),
    [scopedBookings],
  );
  const completedList = useMemo(
    () => scopedBookings.filter((b) => b.status === 'Completed'),
    [scopedBookings],
  );
  const pendingReportsList = useMemo(
    () => scopedBookings.filter((b) => isPendingLessonReport(b, TODAY_ISO)),
    [scopedBookings],
  );
  const cancelledList = useMemo(
    () => scopedBookings.filter((b) => b.status === 'Cancelled' || b.status === 'No Show'),
    [scopedBookings],
  );

  const filtered = useMemo(() => {
    const base =
      tab === 'today'
        ? todayList
        : tab === 'upcoming'
          ? upcomingList
          : tab === 'completed'
            ? completedList
            : tab === 'pending'
              ? pendingReportsList
              : cancelledList;

    const q = search.trim().toLowerCase();
    return base
      .filter((b) => {
        const learner = learners.find((l) => l.id === b.learnerId);
        const courseId = b.courseId ?? learner?.courseId;
        if (courseFilter !== 'all' && courseId !== courseFilter) return false;
        if (instructorFilter !== 'all' && b.instructorId !== instructorFilter) return false;
        if (q) {
          const inst = instructors.find((i) => i.id === b.instructorId);
          const veh = vehicles.find((v) => v.id === b.vehicleId);
          const course = courses.find((c) => c.id === courseId);
          const hay = `${b.bookingCode ?? b.id} ${learner?.name ?? ''} ${course?.name ?? ''} ${inst?.name ?? ''} ${veh?.name ?? ''} ${b.lessonType}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }, [
    tab,
    todayList,
    upcomingList,
    completedList,
    pendingReportsList,
    cancelledList,
    search,
    courseFilter,
    instructorFilter,
    learners,
    courses,
    instructors,
    vehicles,
  ]);

  return (
    <div ref={rootRef} className="space-y-5">
      <div data-fg-reveal>
        <PageHeader
          title={role === 'instructor' ? 'Instructor Lesson Dashboard' : 'Lesson Progress & Reports'}
          subtitle={
            role === 'learner'
              ? 'View your scheduled lessons, attendance history, and submitted instructor feedback.'
              : 'Review assigned lessons, record attendance, update driving skills, and submit logbook reports.'
          }
        />
      </div>

      {/* KPI Row */}
      <div data-fg-reveal className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard
          label="Today's Lessons"
          value={todayList.length}
          icon={<Calendar className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="Upcoming Lessons"
          value={upcomingList.length}
          icon={<Clock className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Completed Lessons"
          value={completedList.length}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="Pending Reports"
          value={pendingReportsList.length}
          icon={<ClipboardCheck className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
      </div>

      <div data-fg-reveal>
        <Tabs
          active={tab}
          onChange={(id) => setTab(id as typeof tab)}
          tabs={[
            { id: 'today', label: "Today's Lessons", count: todayList.length },
            { id: 'upcoming', label: 'Upcoming', count: upcomingList.length },
            { id: 'pending', label: 'Pending Reports', count: pendingReportsList.length },
            { id: 'completed', label: 'Completed', count: completedList.length },
            { id: 'cancelled', label: 'Cancelled / Absent', count: cancelledList.length },
          ]}
        />
      </div>

      {/* Filters */}
      <Card data-fg-reveal padding="sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
          <div className="relative md:col-span-6">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77717B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Booking ID, learner, course, vehicle..."
              aria-label="Search lessons"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 pl-9 pr-3 text-xs text-[#29242F] focus:border-[#49365F] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            {role === 'owner' || role === 'staff' ? (
              <select
                value={instructorFilter}
                onChange={(e) => setInstructorFilter(e.target.value)}
                aria-label="Filter by instructor"
                className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
              >
                <option value="all">All Instructors</option>
                {instructors.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            ) : (
              <Button
                variant="secondary"
                className="w-full h-10"
                disabled={!search && courseFilter === 'all'}
                onClick={() => {
                  setSearch('');
                  setCourseFilter('all');
                }}
              >
                Clear Filters
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div ref={listRef} className="space-y-3">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-5 w-5" />}
            title="No lessons in this view"
            description="Switch tabs or clear your search filters to view other scheduled or completed lessons."
          />
        ) : (
          filtered.map((b) => {
            const learner = learners.find((l) => l.id === b.learnerId);
            const course = courses.find((c) => c.id === (b.courseId ?? learner?.courseId));
            const inst = instructors.find((i) => i.id === b.instructorId);
            const veh = vehicles.find((v) => v.id === b.vehicleId);
            const canModify = canActorModifyLesson(role, currentUser.id, b).allowed;
            const isFinalized = b.status === 'Completed' || b.status === 'Cancelled';
            const reportMissing = b.status === 'Completed' && !b.lessonReport;

            return (
              <Card
                key={b.id}
                className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EEF7] text-[#49365F]">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#49365F] bg-[#EDE6F5] px-1.5 py-0.5 rounded">
                        {b.bookingCode ?? b.id}
                      </span>
                      <span className="font-display text-sm font-bold text-[#29242F]">
                        {learner?.name ?? 'Learner'} — {b.lessonType}
                      </span>
                      <StatusLabel label={b.status} tone={getBookingStatusTone(b.status)} />
                      <StatusLabel
                        label={b.attendance}
                        tone={getAttendanceTone(b.attendance)}
                      />
                      {reportMissing && (
                        <StatusLabel label="Report Pending" tone="warning" />
                      )}
                    </div>
                    <p className="text-xs text-[#5B5560] mt-1 tabular-nums">
                      {course?.name ?? 'Standard Course'} · {formatShortDate(b.date)} ·{' '}
                      {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                    </p>
                    <p className="text-[11.5px] text-[#77717B] mt-0.5">
                      Instructor: {inst?.name ?? '—'} · Vehicle: {veh?.name ?? '—'}{' '}
                      {veh?.registrationNumber ? `(${veh.registrationNumber})` : ''}
                    </p>
                    {b.feedback && (
                      <p className="mt-1 text-xs text-[#4B4552] line-clamp-1">
                        Feedback: {b.feedback}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/lessons/${b.id}`)}
                  >
                    <Eye className="h-3.5 w-3.5" /> View Lesson
                  </Button>
                  {canModify && !isFinalized && (
                    <>
                      <Button size="sm" variant="primary" onClick={() => setCompleting(b)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setReplacing(b)}>
                        <RefreshCw className="h-3.5 w-3.5" /> Replace
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => cancelBooking(b.id)}>
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      <CompleteLessonModal
        open={Boolean(completing)}
        booking={completing}
        onClose={() => setCompleting(null)}
      />

      <VehicleReplacementModal
        open={Boolean(replacing)}
        booking={replacing}
        onClose={() => setReplacing(null)}
      />
    </div>
  );
};
