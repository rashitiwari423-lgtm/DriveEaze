import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bike,
  Calendar,
  Car,
  CheckCircle2,
  History,
  Phone,
  RefreshCw,
  Search,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  evaluateReplacementCandidates,
  formatShortDate,
  formatTime12h,
  getBookingReplacementHistory,
  type ReplacementEvaluation,
} from '../../utils/domain';
import { animateStaggerIn } from '../../utils/motion';
import type { ReplacementReason, TransmissionType, Vehicle } from '../../types';
import {
  Button,
  Card,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';
import { REPLACEMENT_REASON_HINT, REPLACEMENT_REASONS } from './vehicleShared';

const FleetCardThumb: React.FC<{ vehicle: Vehicle }> = ({ vehicle }) => {
  const [errored, setErrored] = useState(false);
  if (!vehicle.imageUrl || errored) {
    return (
      <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] text-[#49365F]">
        {vehicle.vehicleCategory === 'Two-Wheeler' ? (
          <Bike className="h-5 w-5" />
        ) : (
          <Car className="h-5 w-5" />
        )}
      </div>
    );
  }
  return (
    <img
      src={vehicle.imageUrl}
      alt={vehicle.name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className="h-14 w-20 shrink-0 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] object-cover"
    />
  );
};

export const VehicleReplacementPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    vehicles,
    bookings,
    learners,
    courses,
    instructors,
    settings,
    reportBreakdownAndReplace,
    replaceBookingVehicle,
    requestReplacementEscalation,
  } = useApp();

  const paramVehicleId = searchParams.get('vehicleId') ?? '';
  const paramBookingId = searchParams.get('bookingId') ?? '';

  const [originalVehicleId, setOriginalVehicleId] = useState(() => {
    if (paramVehicleId && vehicles.some((v) => v.id === paramVehicleId)) return paramVehicleId;
    const broken = vehicles.find((v) => v.status === 'Breakdown' || v.status === 'Maintenance');
    return broken?.id ?? vehicles.find((v) => v.status === 'Booked' || v.status === 'Available')?.id ?? vehicles[0]?.id ?? '';
  });

  const [reason, setReason] = useState<ReplacementReason>('Vehicle Breakdown');
  const [issue, setIssue] = useState('');
  const [location, setLocation] = useState('Main Branch');
  const [affectedLessonId, setAffectedLessonId] = useState(paramBookingId);
  const [selectedReplacementId, setSelectedReplacementId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [transmissionFilter, setTransmissionFilter] = useState<'all' | TransmissionType>('all');
  const [showIneligible, setShowIneligible] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [escalated, setEscalated] = useState(false);
  const [completedSwap, setCompletedSwap] = useState<{
    from: string;
    to: string;
    lessonLabel: string;
    reason: ReplacementReason;
  } | null>(null);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(pageRef.current, '[data-fg-reveal]', { y: 12, stagger: 0.06, duration: 0.4 });
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    if (paramVehicleId && vehicles.some((v) => v.id === paramVehicleId)) {
      setOriginalVehicleId(paramVehicleId);
    }
    if (paramBookingId) {
      setAffectedLessonId(paramBookingId);
    }
  }, [paramVehicleId, paramBookingId, vehicles]);

  const originalVehicle = vehicles.find((v) => v.id === originalVehicleId);

  const affectedBookings = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            b.vehicleId === originalVehicleId &&
            b.status !== 'Completed' &&
            b.status !== 'Cancelled' &&
            b.status !== 'No Show',
        )
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [bookings, originalVehicleId],
  );

  const activeLesson =
    affectedBookings.find((b) => b.id === affectedLessonId) ?? affectedBookings[0] ?? null;

  const learner = activeLesson ? learners.find((l) => l.id === activeLesson.learnerId) : undefined;
  const course = activeLesson
    ? courses.find((c) => c.id === (activeLesson.courseId ?? learner?.courseId))
    : undefined;
  const instructor = activeLesson
    ? instructors.find((i) => i.id === activeLesson.instructorId)
    : undefined;

  const evaluations = useMemo<ReplacementEvaluation[]>(() => {
    if (!originalVehicle) return [];
    return evaluateReplacementCandidates(vehicles, {
      booking: activeLesson,
      originalVehicle,
      course,
      instructor,
      bookings,
    });
  }, [vehicles, activeLesson, originalVehicle, course, instructor, bookings]);

  const eligibleEvaluations = useMemo(() => evaluations.filter((e) => e.eligible), [evaluations]);

  const filteredEvaluations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluations.filter((ev) => {
      if (!showIneligible && !ev.eligible) return false;
      if (transmissionFilter !== 'all' && ev.vehicle.transmission !== transmissionFilter) return false;
      if (!q) return true;
      return (
        ev.vehicle.name.toLowerCase().includes(q) ||
        ev.vehicle.registrationNumber.toLowerCase().includes(q) ||
        ev.vehicle.transmission.toLowerCase().includes(q) ||
        (ev.vehicle.vehicleCategory ?? '').toLowerCase().includes(q)
      );
    });
  }, [evaluations, showIneligible, transmissionFilter, search]);

  const selectedEvaluation = evaluations.find((e) => e.vehicle.id === selectedReplacementId);

  const allReplacementRecords = useMemo(() => {
    return bookings
      .flatMap((b) => {
        const entries = getBookingReplacementHistory(b);
        return entries.map((entry) => ({ booking: b, entry }));
      })
      .sort((a, b) =>
        `${b.entry.replacedDate} ${b.entry.replacedTime}`.localeCompare(
          `${a.entry.replacedDate} ${a.entry.replacedTime}`,
        ),
      )
      .slice(0, 12);
  }, [bookings]);

  const handleConfirmSwap = () => {
    if (!originalVehicle || !selectedEvaluation?.eligible) {
      setActionError('Please select an eligible replacement vehicle.');
      return;
    }
    setActionError(null);

    const res = activeLesson
      ? reason === 'Vehicle Breakdown'
        ? reportBreakdownAndReplace({
            originalVehicleId: originalVehicle.id,
            issue: issue.trim() || 'Vehicle breakdown reported during replacement workflow.',
            location: location.trim() || activeLesson.pickupLocation,
            affectedLessonId: activeLesson.id,
            replacementVehicleId: selectedEvaluation.vehicle.id,
            reason,
          })
        : replaceBookingVehicle({
            bookingId: activeLesson.id,
            replacementVehicleId: selectedEvaluation.vehicle.id,
            reason,
            description: issue.trim() || undefined,
            location: location.trim() || activeLesson.pickupLocation,
            markOriginalAs: reason === 'Unexpected Maintenance' ? 'Maintenance' : 'keep',
          })
      : reportBreakdownAndReplace({
          originalVehicleId: originalVehicle.id,
          issue: issue.trim() || reason,
          location: location.trim() || 'Main Branch',
          replacementVehicleId: selectedEvaluation.vehicle.id,
          reason,
        });

    if (!res.ok) {
      setActionError(res.error ?? 'Could not complete replacement.');
      setConfirmOpen(false);
      return;
    }

    setCompletedSwap({
      from: `${originalVehicle.name} (${originalVehicle.registrationNumber})`,
      to: `${selectedEvaluation.vehicle.name} (${selectedEvaluation.vehicle.registrationNumber})`,
      lessonLabel: activeLesson
        ? `${activeLesson.bookingCode ?? activeLesson.lessonType} for ${learner?.name ?? 'Learner'} on ${formatShortDate(activeLesson.date)}`
        : 'Fleet status updated only',
      reason,
    });
    setConfirmOpen(false);
    setSelectedReplacementId(null);
    setIssue('');
    setEscalated(false);
  };

  const handleContactAdmin = () => {
    if (!originalVehicle) return;
    requestReplacementEscalation({
      bookingId: activeLesson?.id,
      vehicleId: originalVehicle.id,
      message: `No compatible replacement available for ${originalVehicle.name}${activeLesson ? ` (${activeLesson.bookingCode ?? activeLesson.id} on ${formatShortDate(activeLesson.date)})` : ''}. Reason: ${reason}.`,
    });
    setEscalated(true);
  };

  return (
    <div ref={pageRef} className="space-y-5 max-w-6xl">
      <PageHeader
        title="Vehicle Replacement Workflow"
        subtitle="Validate compatibility, prevent overlaps, reassign affected lessons, and keep full replacement audit history."
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate('/bookings')}>
            <Calendar className="h-3.5 w-3.5" /> Open Calendar
          </Button>
        }
      />

      {/* Status / Confirmation Banner */}
      {completedSwap ? (
        <Card data-fg-reveal className="border-[#3D9877]/40 bg-[#DFF2EB]/55">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-[#22664E] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-[#1B4D3B]">
                  Replacement Confirmed
                </h2>
                <p className="text-xs text-[#22664E]">
                  Moved from <strong>{completedSwap.from}</strong> to{' '}
                  <strong>{completedSwap.to}</strong> ({completedSwap.reason}). Lesson updated:{' '}
                  {completedSwap.lessonLabel}. Original assignment preserved in history.
                </p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setCompletedSwap(null)}>
              Start Another Replacement
            </Button>
          </div>
        </Card>
      ) : (
        <div
          data-fg-reveal
          className="flex items-start gap-3 rounded-2xl border border-[#E7A943]/45 bg-[#FCECD2]/55 p-4 text-xs text-[#6B4408]"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#B87714]" />
          <div>
            <div className="font-bold text-sm">Verified Replacement Protocol</div>
            <p className="mt-0.5">
              Only active, non-maintenance, non-breakdown vehicles that match the lesson category/transmission and have zero overlaps across the entire duration can be selected.
            </p>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs font-medium text-[#8C2F2A]"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main 2-Column Workflow */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start" data-fg-reveal>
        {/* Left: Original Vehicle, Affected Lesson & Reason */}
        <Card className="space-y-4 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#29242F]">
            1. Original Vehicle & Reason
          </h2>

          <SelectField
            label="Original Vehicle"
            value={originalVehicleId}
            onChange={(e) => {
              setOriginalVehicleId(e.target.value);
              setAffectedLessonId('');
              setSelectedReplacementId(null);
              setEscalated(false);
            }}
            options={vehicles.map((v) => ({
              label: `${v.name} · ${v.registrationNumber} (${v.transmission} · ${v.status})`,
              value: v.id,
            }))}
          />

          <SelectField
            label="Affected Scheduled Lesson"
            value={activeLesson?.id ?? ''}
            onChange={(e) => {
              setAffectedLessonId(e.target.value);
              setSelectedReplacementId(null);
              setEscalated(false);
            }}
            options={
              affectedBookings.length > 0
                ? affectedBookings.map((b) => {
                    const l = learners.find((x) => x.id === b.learnerId);
                    const i = instructors.find((x) => x.id === b.instructorId);
                    return {
                      label: `${b.bookingCode ?? b.id} · ${formatShortDate(b.date)} ${formatTime12h(b.startTime)} — ${l?.name ?? 'Learner'} w/ ${i?.name.split(' ')[0] ?? 'Instructor'}`,
                      value: b.id,
                    };
                  })
                : [{ label: 'No active upcoming lesson tied to this vehicle', value: '' }]
            }
          />

          {activeLesson && (
            <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-[#49365F]">
                  {activeLesson.bookingCode ?? activeLesson.id}
                </span>
                <span className="tabular-nums font-semibold text-[#29242F]">
                  {formatTime12h(activeLesson.startTime)} – {formatTime12h(activeLesson.endTime)}
                </span>
              </div>
              <div className="text-[#5B5560]">
                {learner?.name ?? 'Learner'} · {instructor?.name ?? 'Instructor'}
              </div>
              <div className="text-[11px] text-[#77717B]">
                {course?.name ?? activeLesson.lessonType} · Requires{' '}
                {course?.vehicleType ?? originalVehicle?.transmission}
              </div>
            </div>
          )}

          <SelectField
            label="Replacement Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value as ReplacementReason)}
            options={REPLACEMENT_REASONS.map((r) => ({ label: r, value: r }))}
          />
          <p className="text-[11px] text-[#77717B] -mt-2">{REPLACEMENT_REASON_HINT[reason]}</p>

          <InputField
            label="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Pickup or incident location"
          />

          <TextareaField
            label={reason === 'Other' ? 'Additional Description (Required)' : 'Additional Description'}
            placeholder="Enter mechanical notes, fault codes, or instructions..."
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
            rows={3}
          />
        </Card>

        {/* Right: Eligible Replacement Selection */}
        <Card className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                2. Select Compatible Replacement
              </h2>
              <p className="text-[11.5px] text-[#77717B]">
                Checked for active status, maintenance holds, compatibility, and full slot availability.
              </p>
            </div>
            <span className="text-xs font-semibold tabular-nums text-[#22664E]">
              {eligibleEvaluations.length} eligible
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8D8593]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, plate, category..."
                className="h-9 w-full rounded-xl border border-[#EAE5DC] bg-white pl-8 pr-3 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by transmission"
                value={transmissionFilter}
                onChange={(e) => setTransmissionFilter(e.target.value as 'all' | TransmissionType)}
                className="h-9 rounded-xl border border-[#EAE5DC] bg-white px-2.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
              >
                <option value="all">All transmissions</option>
                <option value="Automatic">Automatic</option>
                <option value="Manual">Manual</option>
                <option value="Dual-Control EV">Dual-Control EV</option>
              </select>
              <label className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#5B5560] cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={showIneligible}
                  onChange={(e) => setShowIneligible(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#49365F]"
                />
                Show ineligible
              </label>
            </div>
          </div>

          {eligibleEvaluations.length === 0 && !showIneligible ? (
            <div className="rounded-2xl border border-[#E7A943]/45 bg-[#FCECD2]/45 p-6 text-center space-y-3">
              <AlertTriangle className="mx-auto h-6 w-6 text-[#B87714]" />
              <div className="space-y-1">
                <h3 className="font-display text-sm font-bold text-[#6B4408]">
                  No compatible replacement vehicle is currently available.
                </h3>
                <p className="text-xs text-[#6B4408]/90 max-w-md mx-auto">
                  Contact the owner/admin to arrange a backup vehicle or reschedule this lesson to an open slot.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={escalated}
                  onClick={handleContactAdmin}
                >
                  <Phone className="h-3.5 w-3.5" />
                  {escalated ? 'Owner / Admin Notified' : 'Contact Owner / Admin'}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => navigate('/bookings')}>
                  <Calendar className="h-3.5 w-3.5" />
                  Reschedule Lesson
                </Button>
              </div>
              <div className="text-[11px] text-[#6B4408]/80">
                Dispatch desk: {settings.phone} · {settings.email}
              </div>
            </div>
          ) : filteredEvaluations.length === 0 ? (
            <div className="rounded-2xl border border-[#EAE5DC] bg-[#FAF7ED]/60 p-6 text-center text-xs text-[#77717B]">
              No vehicles match your search or filter.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredEvaluations.map((ev) => {
                const isSelected = selectedReplacementId === ev.vehicle.id;
                return (
                  <button
                    key={ev.vehicle.id}
                    type="button"
                    disabled={!ev.eligible}
                    onClick={() => {
                      if (!ev.eligible) return;
                      setSelectedReplacementId(ev.vehicle.id);
                    }}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                      !ev.eligible
                        ? 'cursor-not-allowed border-[#EAE5DC] bg-[#F7F4ED] opacity-75'
                        : isSelected
                          ? 'cursor-pointer border-[#49365F] bg-[#F2EEF7] ring-1 ring-[#49365F]'
                          : 'cursor-pointer border-[#EAE5DC] bg-white hover:border-[#CFC7B8]'
                    }`}
                  >
                    <FleetCardThumb vehicle={ev.vehicle} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-semibold text-sm text-[#29242F]">
                            {ev.vehicle.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#77717B]">
                            {ev.vehicle.registrationNumber}
                          </span>
                        </div>
                        <StatusLabel
                          label={ev.compatibility}
                          tone={
                            ev.compatibility === 'Exact Match'
                              ? 'success'
                              : ev.compatibility === 'Compatible'
                                ? 'warning'
                                : 'danger'
                          }
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#5B5560]">
                        <span>{ev.vehicle.vehicleCategory ?? 'Car'}</span>
                        <span>·</span>
                        <span>{ev.vehicle.transmission}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Wrench className="h-3 w-3 text-[#77717B]" />
                          {ev.maintenanceLabel}
                        </span>
                        <span>·</span>
                        <span
                          className={
                            ev.availabilityTone === 'success'
                              ? 'font-semibold text-[#22664E]'
                              : ev.availabilityTone === 'danger'
                                ? 'font-semibold text-[#9C3B36]'
                                : 'font-semibold text-[#8F5B0F]'
                          }
                        >
                          {ev.availabilityLabel}
                        </span>
                      </div>
                      {ev.warningNote && (
                        <p className="text-[11px] text-[#8F5B0F]">{ev.warningNote}</p>
                      )}
                      {!ev.eligible && ev.reasons.length > 0 && (
                        <div className="flex items-start gap-1.5 pt-0.5 text-[11px] text-[#9C3B36]">
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{ev.reasons[0]}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-[#F1ECE2] flex justify-end">
            <Button
              variant="primary"
              disabled={
                !originalVehicle ||
                !selectedEvaluation?.eligible ||
                (reason === 'Other' && issue.trim().length < 4)
              }
              onClick={() => setConfirmOpen(true)}
            >
              <RefreshCw className="h-4 w-4" /> Review & Confirm Replacement
            </Button>
          </div>
        </Card>
      </div>

      {/* Replacement History Log */}
      <Card data-fg-reveal className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#49365F]" />
            <h2 className="font-display text-base font-bold text-[#29242F]">
              Replacement History Log
            </h2>
          </div>
          <span className="text-xs tabular-nums text-[#77717B]">
            {allReplacementRecords.length} record{allReplacementRecords.length === 1 ? '' : 's'}
          </span>
        </div>

        {allReplacementRecords.length === 0 ? (
          <p className="py-4 text-xs text-[#77717B]">
            No vehicle replacements have been recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[#6E6774]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Date & Time</th>
                  <th className="px-3 py-2.5 font-semibold">Booking</th>
                  <th className="px-3 py-2.5 font-semibold">Previous → Replacement</th>
                  <th className="px-3 py-2.5 font-semibold">Reason</th>
                  <th className="px-3 py-2.5 font-semibold">Changed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECE2]">
                {allReplacementRecords.map(({ booking, entry }) => {
                  const prevV = vehicles.find((v) => v.id === entry.previousVehicleId);
                  const nextV = vehicles.find((v) => v.id === entry.replacementVehicleId);
                  const l = learners.find((x) => x.id === booking.learnerId);
                  return (
                    <tr key={entry.id} className="hover:bg-[#FAF7ED]/65">
                      <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-[#29242F]">
                          {formatShortDate(entry.replacedDate)}
                        </div>
                        <div className="text-[11px] text-[#77717B]">
                          {formatTime12h(entry.replacedTime)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-semibold text-[#49365F]">
                          {booking.bookingCode ?? booking.id}
                        </div>
                        <div className="text-[11px] text-[#77717B]">{l?.name ?? 'Learner'}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[#9C3B36] font-medium">
                            {prevV?.name ?? entry.previousVehicleId}
                          </span>
                          <ArrowRight className="h-3 w-3 text-[#8D8593]" />
                          <span className="text-[#22664E] font-semibold">
                            {nextV?.name ?? entry.replacementVehicleId}
                          </span>
                        </div>
                        {entry.description && (
                          <div className="mt-0.5 text-[11px] text-[#77717B] line-clamp-1">
                            {entry.description}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <StatusLabel label={entry.reason} tone="warning" />
                      </td>
                      <td className="px-3 py-2.5 text-[#5B5560] whitespace-nowrap">
                        {entry.changedBy}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Explicit Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm Vehicle Replacement"
        subtitle="Verify all details carefully before applying the vehicle change."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#EAE5DC] p-4">
            <div className="min-w-0">
              <div className="text-[#77717B]">Original Vehicle</div>
              <div className="truncate font-bold text-sm text-[#9C3B36]">
                {originalVehicle?.name}
              </div>
              <div className="font-mono text-[#77717B]">
                {originalVehicle?.registrationNumber}
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-[#49365F]" />
            <div className="min-w-0 text-right">
              <div className="text-[#77717B]">Replacement Vehicle</div>
              <div className="truncate font-bold text-sm text-[#22664E]">
                {selectedEvaluation?.vehicle.name}
              </div>
              <div className="font-mono text-[#77717B]">
                {selectedEvaluation?.vehicle.registrationNumber}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-xl bg-[#FAF7ED] p-3.5 text-[#4B4552] sm:grid-cols-2">
            <div>
              <strong>Booking ID:</strong>{' '}
              <span className="font-mono">{activeLesson?.bookingCode ?? 'Fleet status only'}</span>
            </div>
            <div>
              <strong>Learner:</strong> {learner?.name ?? '—'}
            </div>
            <div>
              <strong>Instructor:</strong> {instructor?.name ?? '—'}
            </div>
            <div>
              <strong>Reason:</strong> {reason}
            </div>
            {activeLesson && (
              <>
                <div>
                  <strong>Lesson Date:</strong> {formatShortDate(activeLesson.date)}
                </div>
                <div>
                  <strong>Lesson Time:</strong> {formatTime12h(activeLesson.startTime)} –{' '}
                  {formatTime12h(activeLesson.endTime)}
                </div>
              </>
            )}
            <div className="sm:col-span-2">
              <strong>Location:</strong> {location || '—'}
            </div>
            {issue.trim() && (
              <div className="sm:col-span-2">
                <strong>Notes:</strong> {issue.trim()}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleConfirmSwap}>
              Confirm Replacement
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
