import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  History,
  MapPin,
  Pencil,
  RefreshCw,
  User,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import {
  addMinutesToTime,
  canActorModifyLesson,
  formatShortDate,
  formatTime12h,
  getAttendanceTone,
  getBookingDurationMinutes,
  getBookingReplacementHistory,
  getBookingStatusTone,
  getSuggestedTimeSlots,
  validateComprehensiveBooking,
} from '../../utils/domain';
import { animateViewSwap } from '../../utils/motion';
import type { Booking } from '../../types';
import { Button, Modal, StatusLabel, TextareaField } from '../../components/common/UI';
import { VehicleReplacementModal } from '../vehicles/VehicleReplacementModal';
import { CompleteLessonModal } from '../lessons/CompleteLessonModal';
import { CANCELLATION_REASONS, DURATION_OPTIONS, getBookingCreatedLabel } from './bookingShared';

export const BookingDetailModal: React.FC<{
  booking: Booking | null;
  onClose: () => void;
  onEdit: (booking: Booking) => void;
}> = ({ booking, onClose, onEdit }) => {
  const navigate = useNavigate();
  const {
    role,
    currentUser,
    learners,
    courses,
    instructors,
    vehicles,
    bookings,
    leaveRequests,
    rescheduleBooking,
    confirmBooking,
    cancelBooking,
  } = useApp();

  const [mode, setMode] = useState<'view' | 'reschedule' | 'cancel'>('view');
  const [resDate, setResDate] = useState('');
  const [resStart, setResStart] = useState('');
  const [resDuration, setResDuration] = useState(60);
  const [resInstructorId, setResInstructorId] = useState('');
  const [resVehicleId, setResVehicleId] = useState('');
  const [resReason, setResReason] = useState('');
  const [cancelPreset, setCancelPreset] = useState(CANCELLATION_REASONS[0]);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelConfirmedStep, setCancelConfirmedStep] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);

  const panelBodyRef = useRef<HTMLDivElement | null>(null);
  const prevModeRef = useRef<'view' | 'reschedule' | 'cancel'>('view');

  useEffect(() => {
    if (!booking) return;
    setMode('view');
    prevModeRef.current = 'view';
    setResDate(booking.date < TODAY_ISO ? TODAY_ISO : booking.date);
    setResStart(booking.startTime);
    setResDuration(
      booking.durationMinutes ?? getBookingDurationMinutes(booking.startTime, booking.endTime) ?? 60,
    );
    setResInstructorId(booking.instructorId);
    setResVehicleId(booking.vehicleId);
    setResReason('');
    setCancelPreset(CANCELLATION_REASONS[0]);
    setCancelReason('');
    setCancelConfirmedStep(false);
    setActionError(null);
  }, [booking]);

  useEffect(() => {
    if (!booking) return;
    if (prevModeRef.current === mode) return;
    prevModeRef.current = mode;
    const tw = animateViewSwap(panelBodyRef.current, { y: 8, duration: 0.24 });
    return () => {
      tw?.kill();
    };
  }, [mode, booking]);

  const learner = booking ? learners.find((l) => l.id === booking.learnerId) : undefined;
  const course = booking
    ? courses.find((c) => c.id === (booking.courseId ?? learner?.courseId))
    : undefined;
  const instructor = booking ? instructors.find((i) => i.id === booking.instructorId) : undefined;
  const vehicle = booking ? vehicles.find((v) => v.id === booking.vehicleId) : undefined;

  const resEndTime = addMinutesToTime(resStart || '10:00', resDuration);
  const resValidation = useMemo(() => {
    if (!booking) return null;
    return validateComprehensiveBooking(
      {
        learnerId: booking.learnerId,
        courseId: booking.courseId ?? learner?.courseId ?? '',
        instructorId: resInstructorId || booking.instructorId,
        vehicleId: resVehicleId || booking.vehicleId,
        date: resDate,
        startTime: resStart,
        endTime: resEndTime,
        lessonType: booking.lessonType,
      },
      {
        learners,
        courses,
        instructors,
        vehicles,
        bookings,
        leaveRequests,
        excludeBookingId: booking.id,
        referenceDateIso: TODAY_ISO,
      },
    );
  }, [
    booking,
    learner,
    resDate,
    resStart,
    resEndTime,
    resInstructorId,
    resVehicleId,
    learners,
    courses,
    instructors,
    vehicles,
    bookings,
    leaveRequests,
  ]);

  const resSlots = useMemo(() => {
    if (!booking || !resDate) return [];
    const targetInst = instructors.find((i) => i.id === (resInstructorId || booking.instructorId));
    const targetVeh = vehicles.find((v) => v.id === (resVehicleId || booking.vehicleId));
    return getSuggestedTimeSlots(
      resDate,
      resDuration,
      targetInst,
      targetVeh,
      booking.learnerId,
      bookings,
      leaveRequests,
      booking.id,
    );
  }, [booking, resDate, resDuration, resInstructorId, resVehicleId, instructors, vehicles, bookings, leaveRequests]);

  if (!booking) return null;

  const isFinalized = booking.status === 'Completed' || booking.status === 'Cancelled';
  const canConfirm = booking.status === 'Pending' || booking.status === 'Scheduled';
  const modifyAccess = canActorModifyLesson(role, currentUser.id, booking);
  const replacementRecords = getBookingReplacementHistory(booking);
  const durationMin =
    booking.durationMinutes ?? getBookingDurationMinutes(booking.startTime, booking.endTime);

  const hasRescheduleChanges =
    resDate !== booking.date ||
    resStart !== booking.startTime ||
    resDuration !== durationMin ||
    resInstructorId !== booking.instructorId ||
    resVehicleId !== booking.vehicleId;

  const nextInstructor = instructors.find((i) => i.id === resInstructorId);
  const nextVehicle = vehicles.find((v) => v.id === resVehicleId);

  const handleConfirmReschedule = () => {
    setActionError(null);
    if (!resValidation?.valid) {
      setActionError(resValidation?.firstError ?? 'Please resolve conflicts before rescheduling.');
      return;
    }
    const res = rescheduleBooking(booking.id, {
      date: resDate,
      startTime: resStart,
      endTime: resEndTime,
      instructorId: resInstructorId,
      vehicleId: resVehicleId,
      reason: resReason.trim() || 'Rescheduled from booking details.',
    });
    if (!res.ok) {
      setActionError(res.error ?? 'Could not reschedule lesson.');
      return;
    }
    setMode('view');
    onClose();
  };

  const effectiveCancelReason =
    cancelPreset === 'Other'
      ? cancelReason.trim()
      : cancelReason.trim()
        ? `${cancelPreset} — ${cancelReason.trim()}`
        : cancelPreset;

  const handleReviewCancel = () => {
    setActionError(null);
    if (cancelPreset === 'Other' && cancelReason.trim().length < 4) {
      setActionError('Please enter a brief cancellation reason (at least 4 characters).');
      return;
    }
    setCancelConfirmedStep(true);
  };

  const handleConfirmCancel = () => {
    cancelBooking(booking.id, effectiveCancelReason);
    setCancelConfirmedStep(false);
    setMode('view');
    onClose();
  };

  const openEntity = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      title={`${booking.lessonType}${booking.bookingCode ? ` · ${booking.bookingCode}` : ''}`}
      subtitle={`${formatShortDate(booking.date)} · ${formatTime12h(booking.startTime)} – ${formatTime12h(booking.endTime)} (${durationMin} min)`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusLabel label={booking.status} tone={getBookingStatusTone(booking.status)} />
            {booking.attendance && booking.attendance !== 'Pending' && (
              <StatusLabel
                label={`Attendance: ${booking.attendance}`}
                tone={getAttendanceTone(booking.attendance)}
              />
            )}
            {booking.originalVehicleId && <StatusLabel label="Vehicle Replaced" tone="warning" />}
            {(booking.rescheduledCount ?? 0) > 0 && (
              <StatusLabel label={`Moved ${booking.rescheduledCount}×`} tone="purple" />
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px] tabular-nums text-[#77717B]">
            <span>Created {getBookingCreatedLabel(booking)}</span>
          </div>
        </div>

        {/* Entity Details Grid with Quick Navigation Links */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EAE5DC] bg-white p-4 sm:grid-cols-2">
          <div className="flex items-start justify-between gap-2 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-[#705987]" />
              <div className="min-w-0">
                <div className="text-[#77717B]">Learner</div>
                <div className="truncate font-semibold text-[#29242F]">{learner?.name ?? '—'}</div>
                {learner?.phone && (
                  <div className="text-[11px] text-[#77717B]">{learner.phone}</div>
                )}
              </div>
            </div>
            {learner && (
              <button
                type="button"
                onClick={() => openEntity(`/learners/${learner.id}`)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#49365F] hover:bg-[#F2EEF7] transition-colors cursor-pointer"
              >
                View
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-start justify-between gap-2 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#E7A943]" />
              <div className="min-w-0">
                <div className="text-[#77717B]">Course</div>
                <div className="truncate font-semibold text-[#29242F]">
                  {course?.name ?? 'Standard Course'}
                </div>
                <div className="text-[11px] text-[#77717B]">
                  {learner?.courseStatus ?? 'Active'}
                  {learner ? ` · ${learner.completedLessons}/${learner.totalLessons} done` : ''}
                </div>
              </div>
            </div>
            {course && (
              <button
                type="button"
                onClick={() => openEntity(`/courses/${course.id}`)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#49365F] hover:bg-[#F2EEF7] transition-colors cursor-pointer"
              >
                View
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-start justify-between gap-2 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <User className="mt-0.5 h-4 w-4 shrink-0 text-[#3D9877]" />
              <div className="min-w-0">
                <div className="text-[#77717B]">Instructor</div>
                <div className="truncate font-semibold text-[#29242F]">
                  {instructor?.name ?? '—'}
                </div>
                <div className="truncate text-[11px] text-[#77717B]">
                  {instructor?.vehicleSkills.join(' · ')}
                </div>
              </div>
            </div>
            {instructor && (
              <button
                type="button"
                onClick={() => openEntity(`/instructors/${instructor.id}`)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#49365F] hover:bg-[#F2EEF7] transition-colors cursor-pointer"
              >
                View
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-start justify-between gap-2 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <Car className="mt-0.5 h-4 w-4 shrink-0 text-[#5D91B7]" />
              <div className="min-w-0">
                <div className="text-[#77717B]">Vehicle</div>
                <div className="truncate font-semibold text-[#29242F]">{vehicle?.name ?? '—'}</div>
                <div className="truncate text-[11px] text-[#77717B]">
                  {vehicle?.registrationNumber} · {vehicle?.transmission}
                </div>
              </div>
            </div>
            {vehicle && (
              <button
                type="button"
                onClick={() => openEntity(`/vehicles/${vehicle.id}`)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#49365F] hover:bg-[#F2EEF7] transition-colors cursor-pointer"
              >
                View
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-start gap-2.5 text-xs sm:col-span-2 border-t border-[#F1ECE2] pt-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#49365F]" />
            <div>
              <div className="text-[#77717B]">Pickup Location</div>
              <div className="font-semibold text-[#29242F]">{booking.pickupLocation}</div>
            </div>
          </div>
        </div>

        {booking.notes && (
          <div className="rounded-xl border border-[#EAE5DC] bg-white p-3 text-xs text-[#4B4552]">
            <span className="font-semibold text-[#29242F]">Notes: </span>
            {booking.notes}
          </div>
        )}

        {booking.status === 'Cancelled' && booking.cancellationReason && (
          <div className="flex items-start gap-2 rounded-xl border border-[#EBBFBB] bg-[#FAE2E0]/70 p-3 text-xs text-[#8C2F2A]">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-bold">Cancellation Reason</div>
              <p className="mt-0.5">{booking.cancellationReason}</p>
              {booking.cancelledAt && (
                <p className="mt-0.5 text-[11px] opacity-80 tabular-nums">
                  Cancelled at {booking.cancelledAt}
                </p>
              )}
            </div>
          </div>
        )}

        {actionError && (
          <div
            className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs font-medium text-[#8C2F2A]"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Animated Action Mode Body */}
        <div ref={panelBodyRef}>
          {/* Reschedule Workflow Panel */}
          {mode === 'reschedule' && (
            <div className="space-y-3.5 rounded-2xl border border-[#D7CFC1] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#29242F]">
                  <Clock className="h-4 w-4 text-[#49365F]" />
                  Reschedule Lesson
                </div>
                {resValidation && (
                  <StatusLabel
                    label={resValidation.valid ? 'Slot Available' : 'Conflict Detected'}
                    tone={resValidation.valid ? 'success' : 'danger'}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-res-date" className="text-[11px] font-semibold text-[#5B5560]">
                    New Date
                  </label>
                  <input
                    id="bk-res-date"
                    type="date"
                    min={TODAY_ISO}
                    value={resDate}
                    onChange={(e) => {
                      setResDate(e.target.value);
                      setActionError(null);
                    }}
                    className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs tabular-nums focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-res-start" className="text-[11px] font-semibold text-[#5B5560]">
                    New Start Time
                  </label>
                  <input
                    id="bk-res-start"
                    type="time"
                    value={resStart}
                    onChange={(e) => {
                      setResStart(e.target.value);
                      setActionError(null);
                    }}
                    className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs tabular-nums focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-res-dur" className="text-[11px] font-semibold text-[#5B5560]">
                    Duration
                  </label>
                  <select
                    id="bk-res-dur"
                    value={resDuration}
                    onChange={(e) => {
                      setResDuration(Number(e.target.value));
                      setActionError(null);
                    }}
                    className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                  >
                    {DURATION_OPTIONS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label} (ends {formatTime12h(addMinutesToTime(resStart, d.value))})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-res-inst" className="text-[11px] font-semibold text-[#5B5560]">
                    Instructor
                  </label>
                  <select
                    id="bk-res-inst"
                    value={resInstructorId}
                    onChange={(e) => {
                      setResInstructorId(e.target.value);
                      setActionError(null);
                    }}
                    className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                  >
                    {instructors.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.status})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bk-res-veh" className="text-[11px] font-semibold text-[#5B5560]">
                    Vehicle
                  </label>
                  <select
                    id="bk-res-veh"
                    value={resVehicleId}
                    onChange={(e) => {
                      setResVehicleId(e.target.value);
                      setActionError(null);
                    }}
                    className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.transmission} · {v.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Suggested open time slots */}
              {resSlots.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-[#5B5560]">
                    Quick time slots ({resSlots.filter((s) => s.available).length} open)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {resSlots.slice(0, 12).map((slot) => {
                      const active = slot.startTime === resStart;
                      return (
                        <button
                          key={slot.startTime}
                          type="button"
                          onClick={() => {
                            setResStart(slot.startTime);
                            setActionError(null);
                          }}
                          title={slot.available ? 'Available' : slot.reason}
                          className={`rounded-lg border px-2 py-1 text-[10.5px] font-semibold tabular-nums cursor-pointer transition-colors ${
                            active
                              ? 'border-[#49365F] bg-[#49365F] text-white'
                              : slot.available
                                ? 'border-[#B6E0D0] bg-[#DDF2EA]/50 text-[#1E5944] hover:bg-[#DDF2EA]'
                                : 'border-[#EAE5DC] bg-[#F6F3EC] text-[#A29BA8] line-through'
                          }`}
                        >
                          {formatTime12h(slot.startTime)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Conflict Status Summary */}
              {resValidation && !resValidation.valid && (
                <div className="space-y-1 rounded-xl border border-[#EBBFBB] bg-[#FAE2E0]/55 p-3 text-[11.5px] text-[#8C2F2A]">
                  {resValidation.checks
                    .filter((c) => !c.passed)
                    .map((c) => (
                      <div key={c.rule} className="flex items-start gap-2">
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          <strong>{c.label}:</strong> {c.message}
                        </span>
                      </div>
                    ))}
                </div>
              )}

              {/* Review Changes Preview */}
              {hasRescheduleChanges && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/80 px-3 py-2.5 text-[11.5px]">
                  <div className="text-[#6E6774] tabular-nums">
                    {formatShortDate(booking.date)} · {formatTime12h(booking.startTime)}–{formatTime12h(booking.endTime)}
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#49365F]" />
                  <div className="font-bold text-[#29242F] tabular-nums">
                    {formatShortDate(resDate)} · {formatTime12h(resStart)}–{formatTime12h(resEndTime)}
                    {resInstructorId !== booking.instructorId && nextInstructor
                      ? ` · ${nextInstructor.name}`
                      : ''}
                    {resVehicleId !== booking.vehicleId && nextVehicle
                      ? ` · ${nextVehicle.name}`
                      : ''}
                  </div>
                </div>
              )}

              <TextareaField
                label="Reason for rescheduling (Optional)"
                placeholder="e.g. Learner requested afternoon slot..."
                value={resReason}
                onChange={(e) => setResReason(e.target.value)}
                rows={2}
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setMode('view')}>
                  Keep Original
                </Button>
                <Button
                  variant="purple"
                  size="sm"
                  disabled={!resValidation?.valid || !hasRescheduleChanges}
                  onClick={handleConfirmReschedule}
                >
                  Confirm Reschedule
                </Button>
              </div>
            </div>
          )}

          {/* Cancel Workflow Panel (with explicit confirmation step) */}
          {mode === 'cancel' && (
            <div className="space-y-3 rounded-2xl border border-[#EBBFBB] bg-white p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#8C2F2A]">
                <XCircle className="h-4 w-4" />
                {cancelConfirmedStep ? 'Confirm Booking Cancellation' : 'Cancel Booking'}
              </div>

              {!cancelConfirmedStep ? (
                <>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="bk-cancel-preset" className="text-[11px] font-semibold text-[#5B5560]">
                      Cancellation Reason
                    </label>
                    <select
                      id="bk-cancel-preset"
                      value={cancelPreset}
                      onChange={(e) => {
                        setCancelPreset(e.target.value);
                        setActionError(null);
                      }}
                      className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                    >
                      {CANCELLATION_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <TextareaField
                    label={cancelPreset === 'Other' ? 'Details (Required)' : 'Additional details (Optional)'}
                    placeholder="Provide context for the cancellation audit log..."
                    value={cancelReason}
                    onChange={(e) => {
                      setCancelReason(e.target.value);
                      setActionError(null);
                    }}
                    rows={2}
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setMode('view')}>
                      Back
                    </Button>
                    <Button variant="danger" size="sm" onClick={handleReviewCancel}>
                      Review Cancellation
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl border border-[#EBBFBB] bg-[#FAE2E0]/55 p-3 text-xs text-[#8C2F2A]">
                    <p className="font-semibold">
                      Are you sure you want to cancel {booking.bookingCode ?? 'this booking'}?
                    </p>
                    <p className="mt-1 opacity-90">
                      This record will stay in booking history with status <strong>Cancelled</strong> and timestamp logged. The instructor and vehicle slot will be released immediately.
                    </p>
                    <p className="mt-1.5 text-[11px]">
                      <strong>Reason:</strong> {effectiveCancelReason}
                    </p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setCancelConfirmedStep(false)}
                    >
                      Edit Reason
                    </Button>
                    <Button variant="danger" size="sm" onClick={handleConfirmCancel}>
                      Confirm Cancellation
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Vehicle Replacement History Section */}
        {replacementRecords.length > 0 && (
          <div className="rounded-2xl border border-[#E7A943]/40 bg-[#FCECD2]/25 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-[#B87714]" />
                <h3 className="font-display text-xs font-bold text-[#29242F]">
                  Replacement History
                </h3>
              </div>
              <span className="text-[11px] font-medium tabular-nums text-[#6B4408]">
                {replacementRecords.length} swap{replacementRecords.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="space-y-2.5">
              {replacementRecords.map((rep) => {
                const prevV = vehicles.find((v) => v.id === rep.previousVehicleId);
                const nextV = vehicles.find((v) => v.id === rep.replacementVehicleId);
                return (
                  <div
                    key={rep.id}
                    className="rounded-xl border border-[#EAE5DC] bg-white p-3 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#9C3B36]">
                          {prevV ? `${prevV.name} (${prevV.registrationNumber})` : rep.previousVehicleId}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#49365F]" />
                        <span className="font-semibold text-[#22664E]">
                          {nextV ? `${nextV.name} (${nextV.registrationNumber})` : rep.replacementVehicleId}
                        </span>
                      </div>
                      <StatusLabel label={rep.reason} tone="warning" />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#77717B] tabular-nums">
                      <span>
                        {formatShortDate(rep.replacedDate)} · {formatTime12h(rep.replacedTime)}
                      </span>
                      <span>·</span>
                      <span>Changed by {rep.changedBy}</span>
                    </div>
                    {rep.description && (
                      <p className="text-[11.5px] text-[#5B5560]">{rep.description}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Booking History Audit Trail */}
        <div className="rounded-2xl border border-[#EAE5DC] bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-[#49365F]" />
            <h3 className="font-display text-xs font-bold text-[#29242F]">Booking History</h3>
          </div>
          {!booking.history || booking.history.length === 0 ? (
            <p className="text-xs text-[#77717B]">
              Initial booking recorded for {formatShortDate(booking.date)} ({formatTime12h(booking.startTime)} –{' '}
              {formatTime12h(booking.endTime)}).
            </p>
          ) : (
            <ol className="space-y-2.5 border-l border-[#EAE5DC] pl-3.5">
              {[...booking.history].reverse().map((entry) => (
                <li key={entry.id} className="relative text-xs">
                  <span
                    className={`absolute -left-[19px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                      entry.action === 'Cancelled'
                        ? 'bg-[#D66B65]'
                        : entry.action === 'Rescheduled'
                          ? 'bg-[#E7A943]'
                          : entry.action === 'Completed'
                            ? 'bg-[#3D9877]'
                            : 'bg-[#49365F]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#29242F]">{entry.action}</span>
                    <span className="text-[11px] tabular-nums text-[#77717B]">
                      {entry.timestamp} · {entry.actor}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#5B5560]">{entry.summary}</p>
                  {entry.reason && (
                    <p className="mt-0.5 text-[11px] italic text-[#77717B]">Reason: {entry.reason}</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openEntity(`/lessons/${booking.id}`)}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {booking.lessonReport ? 'View Lesson Report' : 'View Lesson'}
            </Button>
            {!isFinalized && mode === 'view' && (
              <>
                {canConfirm && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      confirmBooking(booking.id);
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm Booking
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(booking);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Booking
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setMode('reschedule')}>
                  <Calendar className="h-3.5 w-3.5" />
                  Reschedule
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setReplaceModalOpen(true)}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replace Vehicle
                </Button>
                {modifyAccess.allowed && booking.attendance !== 'Absent' && (
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={() => setCompleteModalOpen(true)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#22664E]" />
                    Complete Lesson
                  </Button>
                )}
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setCancelConfirmedStep(false);
                    setActionError(null);
                    setMode('cancel');
                  }}
                >
                  Cancel Booking
                </Button>
              </>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      <VehicleReplacementModal
        open={replaceModalOpen}
        booking={booking}
        onClose={() => setReplaceModalOpen(false)}
        onRescheduleRequest={() => setMode('reschedule')}
      />
      <CompleteLessonModal
        open={completeModalOpen}
        booking={booking}
        onClose={() => setCompleteModalOpen(false)}
        onCompleted={() => {
          setCompleteModalOpen(false);
          onClose();
        }}
      />
    </Modal>
  );
};
