import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  Calendar,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  ShieldCheck,
  Star,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  AvailabilitySlot,
  Booking,
  LeaveRequest,
  WeeklyWorkingHours,
} from '../../types';
import {
  findConflictingBookingsForLeave,
  formatShortDate,
  formatTime12h,
  getDayAvailabilitySlots,
  getInstructorVehicleCategories,
  getWeekDates,
  isInstructorActive,
  shiftIsoDate,
  validateWeeklyAvailability,
} from '../../utils/domain';
import { TODAY_ISO } from '../../services/mockData';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  EmptyState,
  InputField,
  Modal,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { NewBookingModal } from '../../components/common/NewBookingModal';
import { InstructorFormModal } from './InstructorFormModal';
import { ApplyLeaveModal } from './ApplyLeaveModal';

type ProfileTab =
  | 'overview'
  | 'personal'
  | 'qualifications'
  | 'availability'
  | 'schedule'
  | 'learners'
  | 'history'
  | 'leaves';

export const InstructorProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    instructors,
    learners,
    courses,
    vehicles,
    bookings,
    leaveRequests,
    toggleInstructorStatus,
    addInstructorQualification,
    removeInstructorQualification,
    updateInstructorHours,
    addBlockedSlot,
    removeBlockedSlot,
    updateLeaveStatus,
  } = useApp();

  const instructor = instructors.find((i) => i.id === id);

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [qualOpen, setQualOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'Completed' | 'Cancelled' | 'No Show'>('all');

  // Schedule view state
  const [scheduleMode, setScheduleMode] = useState<'daily' | 'weekly'>('weekly');
  const [scheduleAnchorDate, setScheduleAnchorDate] = useState(TODAY_ISO);

  // Weekly availability editor draft state
  const [draftHours, setDraftHours] = useState<WeeklyWorkingHours[]>([]);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [availabilityDirty, setAvailabilityDirty] = useState(false);

  // Blocked date / slot form
  const [blockForm, setBlockForm] = useState({
    date: '2026-12-29',
    endDate: '2026-12-29',
    allDay: false,
    startTime: '13:00',
    endTime: '15:00',
    reason: '',
  });
  const [blockError, setBlockError] = useState<string | null>(null);

  // Add qualification form
  const [qualForm, setQualForm] = useState({
    title: '',
    authority: 'Karnataka RTO Transport Dept.',
    credentialId: '',
    issuedDate: TODAY_ISO,
    expiryDate: '',
    status: 'Verified' as 'Verified' | 'Expiring Soon' | 'Pending',
  });

  // Leave conflict modal
  const [conflictModal, setConflictModal] = useState<{
    leave: LeaveRequest;
    conflicts: Booking[];
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!instructor) return;
    setDraftHours(
      instructor.workingHours.map((d) => ({
        ...d,
        slots: getDayAvailabilitySlots(d).map((s) => ({ ...s })),
      })),
    );
    setAvailabilityDirty(false);
    setAvailabilityError(null);
  }, [instructor]);

  const instructorBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.instructorId === instructor?.id)
        .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)),
    [bookings, instructor?.id],
  );

  const upcomingLessons = useMemo(
    () =>
      instructorBookings
        .filter((b) => b.status === 'Scheduled' || b.status === 'Confirmed' || b.status === 'In Progress')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [instructorBookings],
  );

  const completedLessons = useMemo(
    () => instructorBookings.filter((b) => b.status === 'Completed'),
    [instructorBookings],
  );

  const historicalLessons = useMemo(
    () =>
      instructorBookings.filter((b) => {
        if (historyFilter === 'all') {
          return b.status === 'Completed' || b.status === 'Cancelled' || b.status === 'No Show';
        }
        return b.status === historyFilter;
      }),
    [instructorBookings, historyFilter],
  );

  const assignedLearners = useMemo(
    () => learners.filter((l) => l.instructorId === instructor?.id),
    [learners, instructor?.id],
  );

  const instructorLeaves = useMemo(
    () => leaveRequests.filter((lv) => lv.instructorId === instructor?.id),
    [leaveRequests, instructor?.id],
  );

  const weekDates = useMemo(() => getWeekDates(scheduleAnchorDate), [scheduleAnchorDate]);

  if (!instructor) {
    return (
      <Card>
        <EmptyState
          icon={<User className="h-6 w-6" />}
          title="Instructor not found"
          description="The requested instructor profile could not be found or has been removed."
          action={
            <Button variant="primary" onClick={() => navigate('/instructors')}>
              Back to Instructors
            </Button>
          }
        />
      </Card>
    );
  }

  const primaryVehicle = vehicles.find((v) => v.id === instructor.assignedVehicleId);
  const categories = getInstructorVehicleCategories(instructor);
  const active = isInstructorActive(instructor);

  const updateDayEnabled = (day: WeeklyWorkingHours['day'], enabled: boolean) => {
    setAvailabilityDirty(true);
    setAvailabilityError(null);
    setDraftHours((prev) =>
      prev.map((d) => {
        if (d.day !== day) return d;
        const slots =
          enabled && (!d.slots || d.slots.length === 0)
            ? [{ id: `s-${Date.now()}`, start: d.start || '09:00', end: d.end || '17:00' }]
            : d.slots;
        return { ...d, enabled, slots };
      }),
    );
  };

  const addShiftSlot = (day: WeeklyWorkingHours['day']) => {
    setAvailabilityDirty(true);
    setAvailabilityError(null);
    setDraftHours((prev) =>
      prev.map((d) => {
        if (d.day !== day) return d;
        const existing = d.slots ?? [];
        const newSlot: AvailabilitySlot =
          existing.length === 0
            ? { id: `s-${Date.now()}`, start: '08:00', end: '12:00' }
            : { id: `s-${Date.now()}`, start: '14:00', end: '18:00' };
        return { ...d, enabled: true, slots: [...existing, newSlot] };
      }),
    );
  };

  const editShiftSlot = (
    day: WeeklyWorkingHours['day'],
    slotId: string,
    field: 'start' | 'end',
    value: string,
  ) => {
    setAvailabilityDirty(true);
    setAvailabilityError(null);
    setDraftHours((prev) =>
      prev.map((d) =>
        d.day !== day
          ? d
          : {
              ...d,
              slots: (d.slots ?? []).map((s) => (s.id === slotId ? { ...s, [field]: value } : s)),
            },
      ),
    );
  };

  const removeShiftSlot = (day: WeeklyWorkingHours['day'], slotId: string) => {
    setAvailabilityDirty(true);
    setAvailabilityError(null);
    setDraftHours((prev) =>
      prev.map((d) => {
        if (d.day !== day) return d;
        const nextSlots = (d.slots ?? []).filter((s) => s.id !== slotId);
        return { ...d, slots: nextSlots, enabled: nextSlots.length > 0 ? d.enabled : false };
      }),
    );
  };

  const handleSaveAvailability = () => {
    const check = validateWeeklyAvailability(draftHours);
    if (!check.valid) {
      setAvailabilityError(check.errors.join(' '));
      return;
    }
    const res = updateInstructorHours(instructor.id, draftHours);
    if (!res.ok) {
      setAvailabilityError(res.error ?? 'Could not save availability.');
      return;
    }
    setAvailabilityError(null);
    setAvailabilityDirty(false);
  };

  const handleAddBlockedPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    setBlockError(null);
    if (!blockForm.reason.trim()) {
      setBlockError('Please provide a reason for blocking this period.');
      return;
    }
    const res = addBlockedSlot(instructor.id, {
      date: blockForm.date,
      endDate: blockForm.allDay ? blockForm.endDate : blockForm.date,
      allDay: blockForm.allDay,
      startTime: blockForm.allDay ? '00:00' : blockForm.startTime,
      endTime: blockForm.allDay ? '23:59' : blockForm.endTime,
      reason: blockForm.reason.trim(),
    });
    if (!res.ok) {
      setBlockError(res.error ?? 'Could not block slot.');
      return;
    }
    setBlockForm({
      date: '2026-12-29',
      endDate: '2026-12-29',
      allDay: false,
      startTime: '13:00',
      endTime: '15:00',
      reason: '',
    });
  };

  const handleLeaveAction = (lv: LeaveRequest, status: 'Approved' | 'Declined') => {
    const res = updateLeaveStatus(lv.id, status);
    if (!res.ok && res.conflicts && res.conflicts.length > 0) {
      setConflictModal({
        leave: lv,
        conflicts: res.conflicts,
        message: res.error ?? 'Booking conflicts detected.',
      });
    }
  };

  const historyColumns: DataTableColumn<Booking>[] = [
    {
      header: 'Date & Time',
      id: 'datetime',
      cell: (b) => (
        <div className="whitespace-nowrap">
          <div className="text-xs font-semibold text-[#29242F]">{formatShortDate(b.date)}</div>
          <div className="text-[11px] text-[#77717B] tabular-nums">
            {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
          </div>
        </div>
      ),
    },
    {
      header: 'Learner',
      id: 'learner',
      cell: (b) => {
        const l = learners.find((x) => x.id === b.learnerId);
        return (
          <button
            type="button"
            onClick={() => l && navigate(`/learners/${l.id}`)}
            className="text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
          >
            {l?.name ?? 'Learner'}
          </button>
        );
      },
    },
    {
      header: 'Lesson & Vehicle',
      id: 'lesson',
      cell: (b) => {
        const v = vehicles.find((x) => x.id === b.vehicleId);
        return (
          <div>
            <div className="text-xs font-medium text-[#29242F]">{b.lessonType}</div>
            <div className="text-[11px] text-[#77717B]">{v?.name ?? '—'}</div>
          </div>
        );
      },
    },
    {
      header: 'Attendance',
      accessorKey: 'attendance',
      cell: (b) => (
        <StatusLabel
          label={b.attendance}
          tone={b.attendance === 'Present' ? 'success' : b.attendance === 'Absent' ? 'danger' : 'neutral'}
        />
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (b) => (
        <StatusLabel
          label={b.status}
          tone={b.status === 'Completed' ? 'success' : b.status === 'Cancelled' ? 'danger' : 'warning'}
        />
      ),
    },
    {
      header: 'Feedback / Rating',
      id: 'feedback',
      cell: (b) => (
        <div className="max-w-[240px] text-[11px] text-[#5B5560]">
          {b.rating ? (
            <div className="mb-0.5 flex items-center gap-1 font-semibold text-[#8F5B0F]">
              <Star className="h-3 w-3 fill-[#E8B94F] text-[#E8B94F]" /> {b.rating.toFixed(1)}
            </div>
          ) : null}
          <span className="line-clamp-2">{b.feedback || b.notes || '—'}</span>
        </div>
      ),
    },
  ];

  const liveDraftCheck = validateWeeklyAvailability(draftHours);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/instructors')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B5560] hover:text-[#49365F] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Instructors
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setLeaveOpen(true)}>
            <Calendar className="h-3.5 w-3.5" /> Apply Leave
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setStatusDialogOpen(true)}>
            <Power className="h-3.5 w-3.5" /> {active ? 'Deactivate' : 'Activate'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" /> Edit Profile
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setBookingOpen(true)}
            disabled={!active}
            title={!active ? 'Inactive or on-leave instructors cannot receive new bookings' : undefined}
          >
            <Plus className="h-3.5 w-3.5" /> Assign Lesson
          </Button>
        </div>
      </div>

      {/* Hero Header */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar src={instructor.avatarUrl} name={instructor.name} size="xl" />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-[#29242F]">
                  {instructor.name}
                </h1>
                <span className="rounded-lg bg-[#F2EEF7] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#49365F]">
                  {instructor.instructorCode ?? instructor.licenseId}
                </span>
                <StatusLabel
                  label={instructor.status}
                  tone={
                    instructor.status === 'Active'
                      ? 'success'
                      : instructor.status === 'On Leave'
                        ? 'warning'
                        : 'neutral'
                  }
                />
              </div>
              <p className="max-w-2xl text-xs text-[#5B5560]">{instructor.bio}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5B5560]">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-[#77717B]" /> {instructor.phone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-[#77717B]" /> {instructor.email}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#8F5B0F]">
                  <Star className="h-3.5 w-3.5 fill-[#E8B94F] text-[#E8B94F]" />{' '}
                  {instructor.rating.toFixed(1)} rating
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF7ED] px-4 py-3 text-right">
            <div className="text-[11px] font-semibold text-[#77717B]">Assigned Vehicle</div>
            <div className="text-sm font-bold text-[#29242F]">
              {primaryVehicle?.name ?? 'Unassigned'}
            </div>
            <div className="text-[11px] text-[#77717B]">
              {primaryVehicle ? `${primaryVehicle.transmission} · ${primaryVehicle.registrationNumber}` : '—'}
            </div>
          </div>
        </div>
        {!active && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E8B94F]/50 bg-[#FCECD2]/70 px-3.5 py-2.5 text-xs text-[#6B450B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              This instructor is currently <strong>{instructor.status}</strong>. New lesson bookings are blocked while historical lessons remain preserved.
            </span>
          </div>
        )}
      </Card>

      {/* 8-Tab Navigation */}
      <div className="overflow-x-auto pb-1">
        <Tabs
          active={tab}
          onChange={(t) => setTab(t as ProfileTab)}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'personal', label: 'Personal Details' },
            { id: 'qualifications', label: 'Qualifications', count: instructor.qualifications?.length ?? 0 },
            { id: 'availability', label: 'Availability' },
            { id: 'schedule', label: 'Schedule', count: upcomingLessons.length },
            { id: 'learners', label: 'Assigned Learners', count: assignedLearners.length },
            { id: 'history', label: 'Lesson History', count: completedLessons.length },
            { id: 'leaves', label: 'Leave History', count: instructorLeaves.length },
          ]}
        />
      </div>

      {/* 1. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Assigned Learners"
              value={assignedLearners.length}
              icon={<Users className="h-4 w-4" />}
              accentBg="bg-[#F2EEF7]"
              accentColor="text-[#49365F]"
            />
            <StatCard
              label="Upcoming Lessons"
              value={upcomingLessons.length}
              icon={<Calendar className="h-4 w-4" />}
              accentBg="bg-[#DFECF6]"
              accentColor="text-[#2C5B7D]"
            />
            <StatCard
              label="Completed Lessons"
              value={completedLessons.length}
              icon={<CheckCircle2 className="h-4 w-4" />}
              accentBg="bg-[#DFF2EB]"
              accentColor="text-[#22664E]"
            />
            <StatCard
              label="Experience"
              value={instructor.experienceYears}
              format={(n) => `${Math.round(n)} yrs`}
              icon={<Award className="h-4 w-4" />}
              accentBg="bg-[#FCECD2]"
              accentColor="text-[#8F5B0F]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#29242F]">
                  Next Scheduled Lessons
                </h2>
                <Button size="sm" variant="ghost" onClick={() => setTab('schedule')}>
                  View full schedule
                </Button>
              </div>
              {upcomingLessons.length === 0 ? (
                <div className="rounded-xl bg-[#FAF7ED] p-6 text-center text-xs text-[#77717B]">
                  No upcoming lessons assigned right now.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {upcomingLessons.slice(0, 4).map((b) => {
                    const l = learners.find((x) => x.id === b.learnerId);
                    const v = vehicles.find((x) => x.id === b.vehicleId);
                    return (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7ED] p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-[#29242F]">
                            {l?.name ?? 'Learner'} · {b.lessonType}
                          </div>
                          <div className="text-[#77717B] tabular-nums">
                            {formatShortDate(b.date)} · {formatTime12h(b.startTime)}–
                            {formatTime12h(b.endTime)} · {v?.name ?? '—'}
                          </div>
                        </div>
                        <StatusLabel label={b.status} tone="info" />
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Teaching Profile
              </h2>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl bg-[#FAF7ED] p-3">
                  <div className="text-[10.5px] font-semibold text-[#77717B] mb-1">
                    Vehicle Categories
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => (
                      <span
                        key={cat}
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                          cat === 'Two-Wheeler'
                            ? 'bg-[#FCECD2] text-[#8F5B0F]'
                            : 'bg-[#F2EEF7] text-[#49365F]'
                        }`}
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7ED] p-3">
                  <div className="text-[10.5px] font-semibold text-[#77717B] mb-1">
                    Qualified Transmissions
                  </div>
                  <div className="font-semibold text-[#29242F]">
                    {instructor.vehicleSkills.join(' · ')}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7ED] p-3">
                  <div className="text-[10.5px] font-semibold text-[#77717B] mb-1">
                    Working Shift
                  </div>
                  <div className="font-semibold text-[#29242F]">
                    {instructor.shiftLabel ?? 'Standard'}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 2. PERSONAL DETAILS */}
      {tab === 'personal' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="space-y-3.5">
            <h2 className="font-display text-base font-bold text-[#29242F]">
              Contact & Identity
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Instructor ID</div>
                <div className="font-mono font-bold text-[#29242F]">
                  {instructor.instructorCode ?? instructor.licenseId}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Full Name</div>
                <div className="font-bold text-[#29242F]">{instructor.name}</div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Email</div>
                <div className="font-semibold text-[#29242F]">{instructor.email}</div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Phone</div>
                <div className="font-semibold tabular-nums text-[#29242F]">{instructor.phone}</div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Date of Birth</div>
                <div className="font-semibold text-[#29242F]">
                  {instructor.dateOfBirth ? formatShortDate(instructor.dateOfBirth) : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Joining Date</div>
                <div className="font-semibold text-[#29242F]">
                  {instructor.joiningDate ? formatShortDate(instructor.joiningDate) : '—'}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-[#FAF7ED] p-3 text-xs">
              <MapPin className="mt-0.5 h-4 w-4 text-[#49365F] shrink-0" />
              <div>
                <div className="text-[10.5px] text-[#77717B]">Residential Address</div>
                <div className="font-semibold text-[#29242F]">{instructor.address || '—'}</div>
              </div>
            </div>
          </Card>

          <Card className="space-y-3.5">
            <h2 className="font-display text-base font-bold text-[#29242F]">
              Emergency Contact & Employment
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Contact Name</div>
                <div className="font-bold text-[#29242F]">
                  {instructor.emergencyContact?.name || '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Relationship</div>
                <div className="font-semibold text-[#29242F]">
                  {instructor.emergencyContact?.relationship || '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3 sm:col-span-2">
                <div className="text-[10.5px] text-[#77717B]">Emergency Phone</div>
                <div className="font-semibold tabular-nums text-[#29242F]">
                  {instructor.emergencyContact?.phone || '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Employment Status</div>
                <div className="mt-1">
                  <StatusLabel
                    label={instructor.status}
                    tone={instructor.status === 'Active' ? 'success' : instructor.status === 'On Leave' ? 'warning' : 'neutral'}
                  />
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[10.5px] text-[#77717B]">Experience</div>
                <div className="font-bold text-[#29242F]">{instructor.experienceYears} years</div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* 3. QUALIFICATIONS */}
      {tab === 'qualifications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Driving Licences & Certifications
              </h2>
              <p className="text-xs text-[#77717B]">
                Booking assignments automatically verify vehicle qualifications against this record.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setQualOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Qualification
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Card className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#49365F]">
                <Car className="h-4 w-4" /> Approved Vehicle Skills
              </div>
              <div className="flex flex-wrap gap-2">
                {instructor.vehicleSkills.map((sk) => (
                  <span
                    key={sk}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      sk === 'Two-Wheeler'
                        ? 'bg-[#FCECD2] text-[#8F5B0F]'
                        : 'bg-[#F2EEF7] text-[#49365F]'
                    }`}
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </Card>
            <Card className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#49365F]">
                <ShieldCheck className="h-4 w-4" /> Official Instructor Licence ID
              </div>
              <div className="font-mono text-lg font-bold text-[#29242F]">
                {instructor.licenseId}
              </div>
              <div className="text-xs text-[#77717B]">
                Primary vehicle: {primaryVehicle?.name ?? 'Unassigned'}
              </div>
            </Card>
          </div>

          <div className="space-y-2.5">
            {(instructor.qualifications ?? []).length === 0 ? (
              <Card>
                <EmptyState
                  icon={<Award className="h-5 w-5" />}
                  title="No certifications recorded"
                  description="Add instructor RTO certifications or defensive driving endorsements."
                />
              </Card>
            ) : (
              (instructor.qualifications ?? []).map((q) => (
                <Card key={q.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2EEF7] text-[#49365F]">
                      <Award className="h-5 w-5" />
                    </div>
                    <div className="text-xs">
                      <div className="font-bold text-[#29242F]">{q.title}</div>
                      <div className="text-[#5B5560]">
                        {q.authority} · <span className="font-mono">{q.credentialId}</span>
                      </div>
                      <div className="text-[11px] text-[#77717B] tabular-nums">
                        Issued {formatShortDate(q.issuedDate)}
                        {q.expiryDate ? ` · Expires ${formatShortDate(q.expiryDate)}` : ' · No expiry'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusLabel
                      label={q.status}
                      tone={q.status === 'Verified' ? 'success' : q.status === 'Expiring Soon' ? 'warning' : 'neutral'}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2 text-[#8C2F2A]"
                      aria-label={`Remove ${q.title}`}
                      onClick={() => removeInstructorQualification(instructor.id, q.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* 4. AVAILABILITY EDITOR */}
      {tab === 'availability' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#29242F]">
                  Weekly Availability & Shift Editor
                </h2>
                <p className="text-xs text-[#77717B]">
                  Configure working days and multiple time slots per day. Overlapping shifts are automatically prevented.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveAvailability}
                disabled={!availabilityDirty || !liveDraftCheck.valid}
              >
                Save Availability
              </Button>
            </div>

            {(availabilityError || !liveDraftCheck.valid) && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs text-[#8C2F2A]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{availabilityError || liveDraftCheck.errors.join(' ')}</span>
              </div>
            )}

            <div className="space-y-2.5">
              {draftHours.map((day) => {
                const slots = day.slots ?? [];
                return (
                  <div
                    key={day.day}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      day.enabled
                        ? 'border-[#EAE5DC] bg-[#FAF7ED]'
                        : 'border-[#EAE5DC]/60 bg-[#F7F4EC]/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={day.enabled}
                          onChange={(e) => updateDayEnabled(day.day, e.target.checked)}
                          className="h-4 w-4 accent-[#49365F]"
                        />
                        <span className="text-xs font-bold text-[#29242F] w-24">{day.day}</span>
                        <StatusLabel
                          label={day.enabled ? 'Available' : 'Unavailable'}
                          tone={day.enabled ? 'success' : 'neutral'}
                        />
                      </label>
                      {day.enabled && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[#49365F]"
                          onClick={() => addShiftSlot(day.day)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Slot
                        </Button>
                      )}
                    </div>

                    {day.enabled && (
                      <div className="mt-3 space-y-2 pl-6">
                        {slots.map((slot) => (
                          <div key={slot.id} className="flex flex-wrap items-center gap-2 text-xs">
                            <input
                              type="time"
                              aria-label={`${day.day} start time`}
                              value={slot.start}
                              onChange={(e) =>
                                editShiftSlot(day.day, slot.id, 'start', e.target.value)
                              }
                              className="rounded-lg border border-[#EAE5DC] bg-white px-2.5 py-1.5 tabular-nums text-[#29242F] focus:border-[#49365F] focus:outline-none"
                            />
                            <span className="text-[#77717B]">to</span>
                            <input
                              type="time"
                              aria-label={`${day.day} end time`}
                              value={slot.end}
                              onChange={(e) =>
                                editShiftSlot(day.day, slot.id, 'end', e.target.value)
                              }
                              className="rounded-lg border border-[#EAE5DC] bg-white px-2.5 py-1.5 tabular-nums text-[#29242F] focus:border-[#49365F] focus:outline-none"
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="px-2 text-[#8C2F2A]"
                              aria-label={`Remove ${day.day} slot`}
                              onClick={() => removeShiftSlot(day.day, slot.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Block Dates & Slots
              </h2>
              <p className="text-xs text-[#77717B]">
                Mark unavailable days or block specific meeting hours.
              </p>
            </div>

            <form onSubmit={handleAddBlockedPeriod} className="space-y-3">
              {blockError && (
                <div className="rounded-xl bg-[#FAE2E0] p-2.5 text-xs text-[#8C2F2A]">
                  {blockError}
                </div>
              )}
              <label className="flex items-center gap-2 text-xs font-semibold text-[#29242F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={blockForm.allDay}
                  onChange={(e) => setBlockForm({ ...blockForm, allDay: e.target.checked })}
                  className="h-4 w-4 accent-[#49365F]"
                />
                Block full day / date range
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <InputField
                  label={blockForm.allDay ? 'Start Date' : 'Date'}
                  type="date"
                  value={blockForm.date}
                  onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
                />
                {blockForm.allDay && (
                  <InputField
                    label="End Date"
                    type="date"
                    value={blockForm.endDate}
                    onChange={(e) => setBlockForm({ ...blockForm, endDate: e.target.value })}
                  />
                )}
              </div>
              {!blockForm.allDay && (
                <div className="grid grid-cols-2 gap-2.5">
                  <InputField
                    label="Start Time"
                    type="time"
                    value={blockForm.startTime}
                    onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })}
                  />
                  <InputField
                    label="End Time"
                    type="time"
                    value={blockForm.endTime}
                    onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })}
                  />
                </div>
              )}
              <InputField
                label="Reason"
                placeholder="e.g. Training seminar, RTO inspection"
                value={blockForm.reason}
                onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
              />
              <Button type="submit" variant="primary" size="sm" className="w-full">
                Block Selected Period
              </Button>
            </form>

            <div className="border-t border-[#EAE5DC] pt-3 space-y-2">
              <div className="text-xs font-bold text-[#29242F]">
                Active Blocked Periods ({instructor.blockedSlots.length})
              </div>
              {instructor.blockedSlots.length === 0 ? (
                <p className="text-xs text-[#77717B]">No dates or hours blocked.</p>
              ) : (
                instructor.blockedSlots.map((blk) => (
                  <div
                    key={blk.id}
                    className="flex items-start justify-between gap-2 rounded-xl bg-[#FAF7ED] p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#29242F]">{blk.reason}</div>
                      <div className="text-[11px] text-[#77717B] tabular-nums">
                        {formatShortDate(blk.date)}
                        {blk.endDate && blk.endDate !== blk.date
                          ? ` → ${formatShortDate(blk.endDate)}`
                          : ''}{' '}
                        · {blk.allDay ? 'All day' : `${blk.startTime}–${blk.endTime}`}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2 text-[#8C2F2A]"
                      aria-label={`Remove block ${blk.reason}`}
                      onClick={() => removeBlockedSlot(instructor.id, blk.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* 5. SCHEDULE */}
      {tab === 'schedule' && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={scheduleMode === 'daily' ? 'primary' : 'secondary'}
                  onClick={() => setScheduleMode('daily')}
                >
                  Daily Schedule
                </Button>
                <Button
                  size="sm"
                  variant={scheduleMode === 'weekly' ? 'primary' : 'secondary'}
                  onClick={() => setScheduleMode('weekly')}
                >
                  Weekly Calendar
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-2"
                  aria-label="Previous period"
                  onClick={() =>
                    setScheduleAnchorDate((d) => shiftIsoDate(d, scheduleMode === 'daily' ? -1 : -7))
                  }
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-xs font-bold text-[#29242F] tabular-nums min-w-[140px] text-center">
                  {scheduleMode === 'daily'
                    ? formatShortDate(scheduleAnchorDate)
                    : `${formatShortDate(weekDates[0])} – ${formatShortDate(weekDates[6])}`}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-2"
                  aria-label="Next period"
                  onClick={() =>
                    setScheduleAnchorDate((d) => shiftIsoDate(d, scheduleMode === 'daily' ? 1 : 7))
                  }
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setScheduleAnchorDate(TODAY_ISO)}
                >
                  Today
                </Button>
              </div>
            </div>

            {scheduleMode === 'daily' ? (
              <div className="space-y-2.5">
                {instructorBookings
                  .filter((b) => b.date === scheduleAnchorDate)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime))
                  .map((b) => {
                    const l = learners.find((x) => x.id === b.learnerId);
                    const v = vehicles.find((x) => x.id === b.vehicleId);
                    return (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <div className="rounded-lg bg-[#49365F] px-2.5 py-1.5 text-center font-mono text-[11px] font-bold text-white tabular-nums">
                            {b.startTime}
                          </div>
                          <div>
                            <div className="font-bold text-[#29242F]">
                              {l?.name ?? 'Learner'} — {b.lessonType}
                            </div>
                            <div className="text-[#77717B] tabular-nums">
                              {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} ·{' '}
                              {v?.name ?? 'Vehicle'} · {b.pickupLocation}
                            </div>
                          </div>
                        </div>
                        <StatusLabel
                          label={b.status}
                          tone={
                            b.status === 'Completed'
                              ? 'success'
                              : b.status === 'Cancelled'
                                ? 'danger'
                                : 'info'
                          }
                        />
                      </div>
                    );
                  })}
                {instructorBookings.filter((b) => b.date === scheduleAnchorDate).length === 0 && (
                  <div className="rounded-xl bg-[#FAF7ED] py-8 text-center text-xs text-[#77717B]">
                    No lessons scheduled on {formatShortDate(scheduleAnchorDate)}.
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-7">
                {weekDates.map((iso) => {
                  const dayBookings = instructorBookings
                    .filter((b) => b.date === iso)
                    .sort((a, b) => a.startTime.localeCompare(b.startTime));
                  const dateObj = new Date(`${iso}T00:00:00Z`);
                  const dayLabel = dateObj.toLocaleDateString('en-US', {
                    weekday: 'short',
                    day: 'numeric',
                    timeZone: 'UTC',
                  });
                  const isToday = iso === TODAY_ISO;
                  return (
                    <div
                      key={iso}
                      className={`min-h-[150px] rounded-xl border p-2.5 space-y-2 ${
                        isToday
                          ? 'border-[#E8B94F] bg-[#FCECD2]/25'
                          : 'border-[#EAE5DC] bg-[#FAF7ED]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#29242F]">
                        <span>{dayLabel}</span>
                        {isToday && (
                          <span className="rounded bg-[#E8B94F] px-1.5 py-0.5 text-[9px] text-[#29242F]">
                            Today
                          </span>
                        )}
                      </div>
                      {dayBookings.length === 0 ? (
                        <div className="pt-4 text-center text-[10px] text-[#9B9699]">Open</div>
                      ) : (
                        dayBookings.map((b) => {
                          const l = learners.find((x) => x.id === b.learnerId);
                          const v = vehicles.find((x) => x.id === b.vehicleId);
                          return (
                            <div
                              key={b.id}
                              className={`rounded-lg p-2 text-[10px] leading-snug ${
                                b.status === 'Completed'
                                  ? 'bg-[#DFF2EB] text-[#1E4F3D]'
                                  : b.status === 'Cancelled'
                                    ? 'bg-[#FAE2E0] text-[#8C2F2A]'
                                    : 'bg-[#DFECF6] text-[#1E4663]'
                              }`}
                            >
                              <div className="font-bold tabular-nums">
                                {formatTime12h(b.startTime)}
                              </div>
                              <div className="font-semibold truncate">{l?.name ?? 'Learner'}</div>
                              <div className="opacity-80 truncate">{v?.name ?? '—'}</div>
                              <div className="mt-0.5 font-semibold opacity-90">{b.status}</div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="space-y-3">
              <h3 className="font-display text-sm font-bold text-[#29242F]">
                Upcoming Lessons ({upcomingLessons.length})
              </h3>
              <div className="space-y-2">
                {upcomingLessons.length === 0 ? (
                  <p className="text-xs text-[#77717B]">No upcoming lessons.</p>
                ) : (
                  upcomingLessons.map((b) => {
                    const l = learners.find((x) => x.id === b.learnerId);
                    const v = vehicles.find((x) => x.id === b.vehicleId);
                    return (
                      <div key={b.id} className="flex items-center justify-between rounded-xl bg-[#FAF7ED] p-3 text-xs">
                        <div>
                          <div className="font-semibold text-[#29242F]">{l?.name ?? 'Learner'}</div>
                          <div className="text-[11px] text-[#77717B] tabular-nums">
                            {formatShortDate(b.date)} · {formatTime12h(b.startTime)} · {v?.name ?? '—'}
                          </div>
                        </div>
                        <StatusLabel label={b.status} tone="info" />
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
            <Card className="space-y-3">
              <h3 className="font-display text-sm font-bold text-[#29242F]">
                Recently Completed ({completedLessons.length})
              </h3>
              <div className="space-y-2">
                {completedLessons.length === 0 ? (
                  <p className="text-xs text-[#77717B]">No completed lessons recorded.</p>
                ) : (
                  completedLessons.slice(0, 5).map((b) => {
                    const l = learners.find((x) => x.id === b.learnerId);
                    const v = vehicles.find((x) => x.id === b.vehicleId);
                    return (
                      <div key={b.id} className="flex items-center justify-between rounded-xl bg-[#FAF7ED] p-3 text-xs">
                        <div>
                          <div className="font-semibold text-[#29242F]">{l?.name ?? 'Learner'}</div>
                          <div className="text-[11px] text-[#77717B] tabular-nums">
                            {formatShortDate(b.date)} · {formatTime12h(b.startTime)} · {v?.name ?? '—'}
                          </div>
                        </div>
                        <StatusLabel label="Completed" tone="success" />
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* 6. ASSIGNED LEARNERS */}
      {tab === 'learners' && (
        <Card className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#29242F]">
            Assigned Learners ({assignedLearners.length})
          </h2>
          {assignedLearners.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No learners assigned"
              description="Learners assigned to this instructor during enrollment will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {assignedLearners.map((l) => {
                const course = courses.find((c) => c.id === l.courseId);
                const pct =
                  l.totalLessons > 0 ? Math.round((l.completedLessons / l.totalLessons) * 100) : 0;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => navigate(`/learners/${l.id}`)}
                    className="flex flex-col gap-2.5 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-4 text-left hover:border-[#49365F]/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={l.avatarUrl} name={l.name} size="sm" />
                        <div>
                          <div className="text-xs font-bold text-[#29242F]">{l.name}</div>
                          <div className="text-[11px] text-[#77717B]">
                            {l.learnerCode ?? l.id} · {course?.name ?? 'Course'}
                          </div>
                        </div>
                      </div>
                      <StatusLabel
                        label={l.courseStatus}
                        tone={l.courseStatus === 'Active' ? 'success' : 'warning'}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-[#5B5560] tabular-nums">
                        <span>Progress</span>
                        <span className="font-semibold">
                          {l.completedLessons}/{l.totalLessons} lessons ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#EAE5DC]">
                        <div
                          className="h-1.5 rounded-full bg-[#2B8A6E]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* 7. LESSON HISTORY */}
      {tab === 'history' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Preserved Lesson History
              </h2>
              <p className="text-xs text-[#77717B]">
                Completed, cancelled, and no-show records stay archived even if instructor status changes.
              </p>
            </div>
            <Tabs
              active={historyFilter}
              onChange={(f) => setHistoryFilter(f as typeof historyFilter)}
              tabs={[
                { id: 'all', label: 'All' },
                { id: 'Completed', label: 'Completed' },
                { id: 'Cancelled', label: 'Cancelled' },
                { id: 'No Show', label: 'No Show' },
              ]}
            />
          </div>
          <DataTable
            data={historicalLessons}
            columns={historyColumns}
            pageSize={8}
            emptyTitle="No historical lessons"
            emptyDescription="Completed and archived lesson logs for this instructor will appear here."
          />
        </div>
      )}

      {/* 8. LEAVE HISTORY */}
      {tab === 'leaves' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Leave History & Requests
              </h2>
              <p className="text-xs text-[#77717B]">
                Existing lesson bookings are checked automatically before any leave can be approved.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setLeaveOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Apply Leave
            </Button>
          </div>

          {instructorLeaves.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="No leave history"
              description="Submit a leave request to track upcoming or past time off."
            />
          ) : (
            <div className="space-y-2.5">
              {instructorLeaves.map((lv) => {
                const conflicts =
                  lv.status === 'Pending'
                    ? findConflictingBookingsForLeave(
                        bookings,
                        instructor.id,
                        lv.startDate,
                        lv.endDate,
                      )
                    : [];
                return (
                  <div
                    key={lv.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-[#29242F] tabular-nums">
                        {formatShortDate(lv.startDate)}
                        {lv.endDate !== lv.startDate ? ` → ${formatShortDate(lv.endDate)}` : ''}
                      </div>
                      <div className="text-[#5B5560]">{lv.reason}</div>
                      {lv.reviewedBy && (
                        <div className="text-[10.5px] text-[#77717B]">
                          Reviewed by {lv.reviewedBy} on {formatShortDate(lv.reviewedAt ?? TODAY_ISO)}
                        </div>
                      )}
                      {conflicts.length > 0 && (
                        <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#FCECD2] px-2 py-0.5 text-[10.5px] font-semibold text-[#8F5B0F]">
                          <AlertTriangle className="h-3 w-3" />
                          {conflicts.length} conflicting booking(s) overlap these dates
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusLabel
                        label={lv.status}
                        tone={
                          lv.status === 'Approved'
                            ? 'success'
                            : lv.status === 'Declined'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                      {lv.status === 'Pending' && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleLeaveAction(lv, 'Approved')}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleLeaveAction(lv, 'Declined')}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Modals */}
      <InstructorFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        instructor={instructor}
      />
      <ApplyLeaveModal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        defaultInstructorId={instructor.id}
      />
      <NewBookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        defaultInstructorId={instructor.id}
      />
      <ConfirmDialog
        open={statusDialogOpen}
        onClose={() => setStatusDialogOpen(false)}
        title={active ? `Deactivate ${instructor.name}?` : `Activate ${instructor.name}?`}
        description={
          active
            ? 'New bookings will be prevented for this instructor. Historical lessons and assigned learners remain preserved.'
            : 'Activating allows this instructor to receive new bookings again.'
        }
        confirmLabel={active ? 'Deactivate' : 'Activate'}
        onConfirm={() => {
          toggleInstructorStatus(instructor.id, active ? 'Inactive' : 'Active');
          setStatusDialogOpen(false);
        }}
      />

      {/* Add Qualification Modal */}
      <Modal
        open={qualOpen}
        onClose={() => setQualOpen(false)}
        title="Add Driving Qualification"
        subtitle="Record an RTO certificate, endorsement, or safety credential."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!qualForm.title.trim() || !qualForm.credentialId.trim()) return;
            addInstructorQualification(instructor.id, {
              title: qualForm.title.trim(),
              authority: qualForm.authority.trim() || 'State Transport Authority',
              credentialId: qualForm.credentialId.trim(),
              issuedDate: qualForm.issuedDate,
              expiryDate: qualForm.expiryDate || undefined,
              status: qualForm.status,
            });
            setQualOpen(false);
            setQualForm({
              title: '',
              authority: 'Karnataka RTO Transport Dept.',
              credentialId: '',
              issuedDate: TODAY_ISO,
              expiryDate: '',
              status: 'Verified',
            });
          }}
          className="space-y-3.5"
        >
          <InputField
            label="Qualification Title"
            required
            placeholder="e.g. Defensive Highway Driving Coach"
            value={qualForm.title}
            onChange={(e) => setQualForm({ ...qualForm, title: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Issuing Authority"
              value={qualForm.authority}
              onChange={(e) => setQualForm({ ...qualForm, authority: e.target.value })}
            />
            <InputField
              label="Credential ID"
              required
              placeholder="e.g. RTO-HW-9012"
              value={qualForm.credentialId}
              onChange={(e) => setQualForm({ ...qualForm, credentialId: e.target.value })}
            />
            <InputField
              label="Issued Date"
              type="date"
              value={qualForm.issuedDate}
              onChange={(e) => setQualForm({ ...qualForm, issuedDate: e.target.value })}
            />
            <InputField
              label="Expiry Date (Optional)"
              type="date"
              value={qualForm.expiryDate}
              onChange={(e) => setQualForm({ ...qualForm, expiryDate: e.target.value })}
            />
          </div>
          <SelectField
            label="Verification Status"
            value={qualForm.status}
            onChange={(e) =>
              setQualForm({
                ...qualForm,
                status: e.target.value as 'Verified' | 'Expiring Soon' | 'Pending',
              })
            }
            options={[
              { label: 'Verified', value: 'Verified' },
              { label: 'Expiring Soon', value: 'Expiring Soon' },
              { label: 'Pending', value: 'Pending' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setQualOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Qualification
            </Button>
          </div>
        </form>
      </Modal>

      {/* Leave Conflict Modal */}
      <Modal
        open={Boolean(conflictModal)}
        onClose={() => setConflictModal(null)}
        title="Leave Approval Blocked — Booking Conflicts"
        subtitle="Reassign or cancel overlapping lessons before approving this leave request."
      >
        {conflictModal && (
          <div className="space-y-3 text-xs">
            <div className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-[#8C2F2A]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{conflictModal.message}</span>
            </div>
            {conflictModal.conflicts.map((b) => {
              const l = learners.find((x) => x.id === b.learnerId);
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-[#EAE5DC] bg-white p-3"
                >
                  <div>
                    <div className="font-bold text-[#29242F]">{l?.name ?? 'Learner'}</div>
                    <div className="text-[#77717B] tabular-nums">
                      {formatShortDate(b.date)} · {formatTime12h(b.startTime)}–
                      {formatTime12h(b.endTime)} · {b.lessonType}
                    </div>
                  </div>
                  <StatusLabel label={b.status} tone="info" />
                </div>
              );
            })}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => setConflictModal(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  setConflictModal(null);
                  setTab('schedule');
                }}
              >
                View Schedule
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
