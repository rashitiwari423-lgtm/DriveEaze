import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Calendar as CalendarIcon, Clock, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { Booking } from '@/types/domain';
import { formatDate, formatShortDate, hasTimeOverlap } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const TIME_SLOTS = [
  { start: '07:00', end: '07:45' },
  { start: '08:00', end: '08:45' },
  { start: '09:00', end: '09:45' },
  { start: '10:00', end: '10:45' },
  { start: '11:00', end: '11:45' },
  { start: '15:00', end: '15:45' },
  { start: '16:00', end: '16:45' },
  { start: '17:00', end: '17:45' },
  { start: '18:00', end: '18:45' },
];

export function BookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    bookings,
    learners,
    instructors,
    vehicles,
    createBooking,
    rescheduleBooking,
    updateBookingStatus,
  } = useAppData();
  const { pushToast } = useToast();

  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [selectedDate, setSelectedDate] = useState('2026-12-26');
  const [createOpen, setCreateOpen] = useState(searchParams.get('action') === 'new');
  const [editing, setEditing] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  // Form state for new booking
  const [learnerId, setLearnerId] = useState(learners[0]?.id ?? '');
  const [instructorId, setInstructorId] = useState(instructors[0]?.id ?? '');
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '');
  const [bookDate, setBookDate] = useState('2026-12-26');
  const [slotIndex, setSlotIndex] = useState('4'); // 11:00-11:45
  const [lessonType, setLessonType] = useState<Booking['lessonType']>('Practical');

  // Reschedule form state
  const [reschedDate, setReschedDate] = useState('2026-12-27');
  const [reschedSlotIdx, setReschedSlotIdx] = useState('0');

  const chosenSlot = TIME_SLOTS[Number(slotIndex)] ?? TIME_SLOTS[0];

  const liveConflictWarning = useMemo(() => {
    const dayBookings = bookings.filter((b) => b.date === bookDate && b.status !== 'Cancelled');
    const learner = learners.find((l) => l.id === learnerId);
    const vehicle = vehicles.find((v) => v.id === vehicleId);
    const instructor = instructors.find((i) => i.id === instructorId);

    if (learner?.status === 'Frozen') return `${learner.name}'s course is Frozen.`;
    if (vehicle && (vehicle.status === 'Breakdown' || vehicle.status === 'Maintenance')) {
      return `${vehicle.name} is ${vehicle.status} and blocked from scheduling.`;
    }
    if (instructor && instructor.status !== 'Active') {
      return `${instructor.name} is currently ${instructor.status}.`;
    }
    const instOverlap = dayBookings.find(
      (b) => b.instructorId === instructorId && hasTimeOverlap(b.startTime, b.endTime, chosenSlot.start, chosenSlot.end)
    );
    if (instOverlap) {
      return `Instructor busy: ${instOverlap.instructorName} has ${instOverlap.learnerName} (${instOverlap.startTime}–${instOverlap.endTime}).`;
    }
    const vehOverlap = dayBookings.find(
      (b) => b.vehicleId === vehicleId && hasTimeOverlap(b.startTime, b.endTime, chosenSlot.start, chosenSlot.end)
    );
    if (vehOverlap) {
      return `Vehicle busy: ${vehOverlap.vehicleName} is booked (${vehOverlap.startTime}–${vehOverlap.endTime}).`;
    }
    const lrnOverlap = dayBookings.find(
      (b) => b.learnerId === learnerId && hasTimeOverlap(b.startTime, b.endTime, chosenSlot.start, chosenSlot.end)
    );
    if (lrnOverlap) {
      return `Learner busy: ${lrnOverlap.learnerName} already has a slot (${lrnOverlap.startTime}–${lrnOverlap.endTime}).`;
    }
    return null;
  }, [bookDate, bookings, chosenSlot.end, chosenSlot.start, instructorId, instructors, learnerId, learners, vehicleId, vehicles]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createBooking({
      date: bookDate,
      startTime: chosenSlot.start,
      endTime: chosenSlot.end,
      learnerId,
      instructorId,
      vehicleId,
      lessonType,
    });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Booking conflict', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Lesson scheduled',
      description: `${res.data?.learnerName} booked on ${formatShortDate(bookDate)} at ${chosenSlot.start}.`,
    });
    setCreateOpen(false);
    if (searchParams.get('action')) setSearchParams({});
  };

  const handleReschedule = () => {
    if (!editing) return;
    const slot = TIME_SLOTS[Number(reschedSlotIdx)] ?? TIME_SLOTS[0];
    const res = rescheduleBooking(editing.id, reschedDate, slot.start, slot.end);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Reschedule blocked', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Lesson rescheduled',
      description: `Moved to ${formatShortDate(reschedDate)} at ${slot.start}.`,
    });
    setEditing(null);
  };

  const handleCancelBooking = () => {
    if (!cancelTarget) return;
    updateBookingStatus(cancelTarget.id, 'Cancelled', 'Cancelled via scheduling desk.');
    pushToast({ tone: 'info', title: 'Booking cancelled', description: 'Reserved lesson credit released.' });
    setCancelTarget(null);
  };

  const visibleBookings = useMemo(() => {
    const sorted = [...bookings].sort((a, b) =>
      `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)
    );
    if (viewMode === 'daily') return sorted.filter((b) => b.date === selectedDate);
    if (viewMode === 'weekly') return sorted.filter((b) => b.date >= '2026-12-21' && b.date <= '2026-12-27');
    return sorted;
  }, [bookings, selectedDate, viewMode]);

  const monthDays = useMemo(() => {
    return Array.from({ length: 31 }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      const iso = `2026-12-${day}`;
      return {
        day: i + 1,
        iso,
        items: bookings.filter((b) => b.date === iso && b.status !== 'Cancelled'),
      };
    });
  }, [bookings]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking & Scheduling"
        subtitle="Prevent overlapping instructor, vehicle, and learner reservations automatically."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => setCreateOpen(true)}>
            Create Booking
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          activeTab={viewMode}
          onChange={(id) => setViewMode(id as 'daily' | 'weekly' | 'monthly')}
          ariaLabel="Calendar view mode"
          tabs={[
            { id: 'daily', label: 'Daily Schedule' },
            { id: 'weekly', label: 'Weekly Schedule' },
            { id: 'monthly', label: 'Monthly Overview' },
          ]}
        />
        {viewMode === 'daily' && (
          <DatePicker
            label="Selected date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            containerClassName="w-48"
          />
        )}
      </div>

      {viewMode === 'monthly' ? (
        <Card>
          <CardHeader title="December 2026" subtitle="Click any date to inspect its daily schedule" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {monthDays.map((cell) => (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  setSelectedDate(cell.iso);
                  setViewMode('daily');
                }}
                className={cn(
                  'min-h-[84px] rounded-panel border p-2.5 text-left transition-colors hover:border-brand-purple',
                  cell.iso === '2026-12-26'
                    ? 'border-brand-purple bg-brand-purple-tint/50'
                    : 'border-line bg-brand-cream-soft/50'
                )}
              >
                <span className="text-xs font-bold tabular-nums text-ink-primary">{cell.day}</span>
                <div className="mt-1.5 space-y-1">
                  {cell.items.slice(0, 2).map((b) => (
                    <div
                      key={b.id}
                      className="truncate rounded px-1.5 py-0.5 text-[10px] font-medium bg-brand-purple text-white"
                    >
                      {b.startTime} {b.learnerName.split(' ')[0]}
                    </div>
                  ))}
                  {cell.items.length > 2 && (
                    <span className="block text-[10px] font-semibold text-brand-purple">
                      +{cell.items.length - 2} more
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title={viewMode === 'daily' ? `Schedule for ${formatDate(selectedDate)}` : 'Week of 21–27 Dec 2026'}
            subtitle={`${visibleBookings.length} booking(s)`}
          />
          {visibleBookings.length === 0 ? (
            <EmptyState
              title="No sessions booked"
              description="Use Create Booking to assign an available instructor and roadworthy vehicle."
            />
          ) : (
            <div className="divide-y divide-line">
              {visibleBookings.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink-primary">{b.learnerName}</span>
                      <span className="text-xs text-ink-secondary">
                        • Lesson #{b.lessonNumber} ({b.lessonType})
                      </span>
                      <StatusBadge label={b.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatShortDate(b.date)}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {b.startTime}–{b.endTime}
                      </span>
                      <span>Instructor: {b.instructorName}</span>
                      <span>Vehicle: {b.vehicleName}</span>
                    </div>
                  </div>
                  {b.status === 'Scheduled' && (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => {
                          setEditing(b);
                          setReschedDate(b.date);
                        }}
                      >
                        Reschedule
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Trash2 className="h-3.5 w-3.5 text-status-danger" aria-hidden="true" />}
                        onClick={() => setCancelTarget(b)}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Create Booking Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          if (searchParams.get('action')) setSearchParams({});
        }}
        title="Schedule New Lesson"
        subtitle="Real-time overlap validation prevents instructor and vehicle double-booking."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-booking-form" disabled={Boolean(liveConflictWarning)}>
              Confirm Booking
            </Button>
          </>
        }
      >
        <form id="create-booking-form" onSubmit={handleCreate} className="space-y-4">
          {liveConflictWarning && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-panel border border-status-danger/40 bg-status-danger-bg p-3 text-xs font-medium text-[#993D38]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{liveConflictWarning}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Learner"
              value={learnerId}
              onChange={(e) => setLearnerId(e.target.value)}
              options={learners.map((l) => ({
                label: `${l.name} (${l.courseName} • ${l.status})`,
                value: l.id,
              }))}
            />
            <Select
              label="Lesson type"
              value={lessonType}
              onChange={(e) => setLessonType(e.target.value as Booking['lessonType'])}
              options={[
                { label: 'Practical', value: 'Practical' },
                { label: 'Theory', value: 'Theory' },
                { label: 'Simulator', value: 'Simulator' },
                { label: 'Trial', value: 'Trial' },
                { label: 'RTO Test', value: 'RTO Test' },
              ]}
            />
            <DatePicker label="Lesson date" value={bookDate} onChange={(e) => setBookDate(e.target.value)} />
            <Select
              label="Time slot (IST)"
              value={slotIndex}
              onChange={(e) => setSlotIndex(e.target.value)}
              options={TIME_SLOTS.map((s, idx) => ({
                label: `${s.start} – ${s.end}`,
                value: String(idx),
              }))}
            />
            <Select
              label="Instructor"
              value={instructorId}
              onChange={(e) => setInstructorId(e.target.value)}
              options={instructors.map((i) => ({
                label: `${i.name} (${i.status})`,
                value: i.id,
              }))}
            />
            <Select
              label="Vehicle"
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              options={vehicles.map((v) => ({
                label: `${v.name} — ${v.status}`,
                value: v.id,
              }))}
            />
          </div>
        </form>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Reschedule ${editing.learnerName}` : ''}
        subtitle={editing ? `Current: ${formatShortDate(editing.date)} ${editing.startTime}–${editing.endTime}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Close
            </Button>
            <Button onClick={handleReschedule}>Save New Slot</Button>
          </>
        }
      >
        <div className="space-y-4">
          <DatePicker label="New date" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} />
          <Select
            label="New time slot"
            value={reschedSlotIdx}
            onChange={(e) => setReschedSlotIdx(e.target.value)}
            options={TIME_SLOTS.map((s, idx) => ({
              label: `${s.start} – ${s.end}`,
              value: String(idx),
            }))}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelBooking}
        title="Cancel this lesson booking?"
        description={
          cancelTarget
            ? `Cancelling ${cancelTarget.learnerName}'s ${cancelTarget.startTime} session releases their reserved credit.`
            : ''
        }
        confirmLabel="Cancel Booking"
        variant="danger"
      />
    </div>
  );
}
