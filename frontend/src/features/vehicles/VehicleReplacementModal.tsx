import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bike,
  Calendar,
  Car,
  Check,
  CheckCircle2,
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
  type ReplacementEvaluation,
} from '../../utils/domain';
import { animateViewSwap } from '../../utils/motion';
import type { Booking, ReplacementReason, TransmissionType, Vehicle } from '../../types';
import { Button, InputField, Modal, SelectField, StatusLabel, TextareaField } from '../../components/common/UI';
import { REPLACEMENT_REASON_HINT, REPLACEMENT_REASONS } from './vehicleShared';

const VehicleCardThumb: React.FC<{ vehicle: Vehicle }> = ({ vehicle }) => {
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

export interface VehicleReplacementModalProps {
  open: boolean;
  booking: Booking | null;
  onClose: () => void;
  defaultReason?: ReplacementReason;
  onRescheduleRequest?: (booking: Booking) => void;
  onReplaced?: (bookingId: string, newVehicleId: string) => void;
}

type ModalStep = 'reason' | 'select' | 'confirm';

export const VehicleReplacementModal: React.FC<VehicleReplacementModalProps> = ({
  open,
  booking,
  onClose,
  defaultReason = 'Vehicle Breakdown',
  onRescheduleRequest,
  onReplaced,
}) => {
  const navigate = useNavigate();
  const {
    vehicles,
    bookings,
    learners,
    courses,
    instructors,
    settings,
    replaceBookingVehicle,
    requestReplacementEscalation,
  } = useApp();

  const [step, setStep] = useState<ModalStep>('reason');
  const [reason, setReason] = useState<ReplacementReason>(defaultReason);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [markOriginalAs, setMarkOriginalAs] = useState<'Breakdown' | 'Maintenance' | 'keep'>('Breakdown');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [transmissionFilter, setTransmissionFilter] = useState<'all' | TransmissionType>('all');
  const [showIneligible, setShowIneligible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [escalated, setEscalated] = useState(false);

  const stepBodyRef = useRef<HTMLDivElement | null>(null);
  const prevStepRef = useRef<ModalStep>('reason');

  useEffect(() => {
    if (!open || !booking) return;
    setStep('reason');
    prevStepRef.current = 'reason';
    setReason(defaultReason);
    setDescription('');
    setLocation(booking.pickupLocation || '');
    setMarkOriginalAs(
      defaultReason === 'Vehicle Breakdown'
        ? 'Breakdown'
        : defaultReason === 'Unexpected Maintenance'
          ? 'Maintenance'
          : 'keep',
    );
    setSelectedVehicleId(null);
    setSearch('');
    setTransmissionFilter('all');
    setShowIneligible(false);
    setError(null);
    setEscalated(false);
  }, [open, booking, defaultReason]);

  useEffect(() => {
    if (!open) return;
    if (prevStepRef.current === step) return;
    prevStepRef.current = step;
    const tw = animateViewSwap(stepBodyRef.current, { y: 8, duration: 0.24 });
    return () => {
      tw?.kill();
    };
  }, [step, open]);

  const learner = booking ? learners.find((l) => l.id === booking.learnerId) : undefined;
  const course = booking
    ? courses.find((c) => c.id === (booking.courseId ?? learner?.courseId))
    : undefined;
  const instructor = booking ? instructors.find((i) => i.id === booking.instructorId) : undefined;
  const originalVehicle = booking ? vehicles.find((v) => v.id === booking.vehicleId) : undefined;

  const evaluations = useMemo<ReplacementEvaluation[]>(() => {
    if (!booking) return [];
    return evaluateReplacementCandidates(vehicles, {
      booking,
      originalVehicle,
      course,
      instructor,
      bookings,
    });
  }, [booking, vehicles, originalVehicle, course, instructor, bookings]);

  const eligibleEvaluations = useMemo(
    () => evaluations.filter((e) => e.eligible),
    [evaluations],
  );

  const filteredEvaluations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluations.filter((ev) => {
      if (!showIneligible && !ev.eligible) return false;
      if (transmissionFilter !== 'all' && ev.vehicle.transmission !== transmissionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ev.vehicle.name.toLowerCase().includes(q) ||
        ev.vehicle.registrationNumber.toLowerCase().includes(q) ||
        ev.vehicle.transmission.toLowerCase().includes(q) ||
        (ev.vehicle.vehicleCategory ?? '').toLowerCase().includes(q)
      );
    });
  }, [evaluations, showIneligible, transmissionFilter, search]);

  const selectedEvaluation = evaluations.find((e) => e.vehicle.id === selectedVehicleId);

  if (!booking) return null;

  const handleReasonChange = (next: ReplacementReason) => {
    setReason(next);
    if (next === 'Vehicle Breakdown') setMarkOriginalAs('Breakdown');
    else if (next === 'Unexpected Maintenance') setMarkOriginalAs('Maintenance');
    else setMarkOriginalAs('keep');
  };

  const handleConfirm = () => {
    if (!selectedEvaluation?.eligible) {
      setError('Select an eligible replacement vehicle before confirming.');
      return;
    }
    const res = replaceBookingVehicle({
      bookingId: booking.id,
      replacementVehicleId: selectedEvaluation.vehicle.id,
      reason,
      description: description.trim() || undefined,
      location: location.trim() || booking.pickupLocation,
      markOriginalAs,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not complete replacement.');
      return;
    }
    onReplaced?.(booking.id, selectedEvaluation.vehicle.id);
    onClose();
  };

  const handleContactAdmin = () => {
    requestReplacementEscalation({
      bookingId: booking.id,
      vehicleId: booking.vehicleId,
      message: `No compatible replacement available for ${booking.bookingCode ?? booking.id} (${formatShortDate(booking.date)} ${formatTime12h(booking.startTime)}). Reason: ${reason}.`,
    });
    setEscalated(true);
  };

  const handleReschedule = () => {
    onClose();
    if (onRescheduleRequest) {
      onRescheduleRequest(booking);
    } else {
      navigate('/bookings');
    }
  };

  const steps: { id: ModalStep; label: string }[] = [
    { id: 'reason', label: '1. Reason' },
    { id: 'select', label: '2. Select Vehicle' },
    { id: 'confirm', label: '3. Confirm' },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Replace Assigned Vehicle"
      subtitle={`${booking.bookingCode ?? booking.id} · ${formatShortDate(booking.date)} · ${formatTime12h(booking.startTime)} – ${formatTime12h(booking.endTime)}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Progress Steps */}
        <div className="flex items-center gap-2 border-b border-[#F1ECE2] pb-3">
          {steps.map((s, idx) => {
            const active = s.id === step;
            const done =
              (s.id === 'reason' && (step === 'select' || step === 'confirm')) ||
              (s.id === 'select' && step === 'confirm');
            return (
              <React.Fragment key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (done) setStep(s.id);
                  }}
                  disabled={!done && !active}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#49365F] text-white'
                      : done
                        ? 'bg-[#DFF2EB] text-[#22664E] cursor-pointer hover:bg-[#CBE9DE]'
                        : 'bg-[#FAF7ED] text-[#8D8593]'
                  }`}
                >
                  {done && <Check className="h-3 w-3" />}
                  {s.label}
                </button>
                {idx < steps.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#CFC7B8]" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs font-medium text-[#8C2F2A]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div ref={stepBodyRef} className="space-y-4">
          {/* STEP 1: Replacement Reason */}
          {step === 'reason' && (
            <>
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#EAE5DC] bg-white p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-[#77717B]">Learner</div>
                  <div className="font-semibold text-[#29242F] truncate">{learner?.name ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[#77717B]">Instructor</div>
                  <div className="font-semibold text-[#29242F] truncate">{instructor?.name ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[#77717B]">Current Vehicle</div>
                  <div className="font-semibold text-[#29242F] truncate">{originalVehicle?.name ?? '—'}</div>
                  <div className="font-mono text-[10.5px] text-[#77717B]">{originalVehicle?.registrationNumber}</div>
                </div>
                <div>
                  <div className="text-[#77717B]">Course / Type</div>
                  <div className="font-semibold text-[#29242F] truncate">{course?.vehicleType ?? originalVehicle?.transmission}</div>
                  <div className="text-[10.5px] text-[#77717B] truncate">{booking.lessonType}</div>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[#EAE5DC] bg-white p-4">
                <SelectField
                  label="Replacement Reason"
                  value={reason}
                  onChange={(e) => handleReasonChange(e.target.value as ReplacementReason)}
                  options={REPLACEMENT_REASONS.map((r) => ({ label: r, value: r }))}
                />
                <p className="text-[11px] text-[#77717B]">{REPLACEMENT_REASON_HINT[reason]}</p>

                <TextareaField
                  label={reason === 'Other' ? 'Additional Description (Required)' : 'Additional Description'}
                  placeholder="Describe the issue, warning indicator, or reason for swapping vehicles..."
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setError(null);
                  }}
                  rows={2}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SelectField
                    label="Update Original Vehicle Status"
                    value={markOriginalAs}
                    onChange={(e) =>
                      setMarkOriginalAs(e.target.value as 'Breakdown' | 'Maintenance' | 'keep')
                    }
                    options={[
                      { label: 'Keep current status', value: 'keep' },
                      { label: 'Mark as Breakdown (block bookings)', value: 'Breakdown' },
                      { label: 'Mark as Maintenance (block bookings)', value: 'Maintenance' },
                    ]}
                  />
                  <InputField
                    label="Location (Optional)"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Pickup or breakdown location"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-medium text-[#77717B] tabular-nums">
                  {eligibleEvaluations.length} compatible vehicle{eligibleEvaluations.length === 1 ? '' : 's'} currently available
                </span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (reason === 'Other' && description.trim().length < 4) {
                        setError('Please provide a brief description for the "Other" reason.');
                        return;
                      }
                      setError(null);
                      setStep('select');
                    }}
                  >
                    Find Replacement Vehicles
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* STEP 2: Select Eligible Replacement Vehicle */}
          {step === 'select' && (
            <>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8D8593]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, plate, or category..."
                    className="h-9 w-full rounded-xl border border-[#EAE5DC] bg-white pl-8 pr-3 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter replacement transmission"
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
                <div className="rounded-2xl border border-[#E7A943]/45 bg-[#FCECD2]/45 p-5 text-center space-y-3">
                  <AlertTriangle className="mx-auto h-6 w-6 text-[#B87714]" />
                  <div className="space-y-1">
                    <h3 className="font-display text-sm font-bold text-[#6B4408]">
                      No compatible replacement vehicle is currently available.
                    </h3>
                    <p className="text-xs text-[#6B4408]/90 max-w-md mx-auto">
                      Every other vehicle in the fleet is occupied during{' '}
                      {formatTime12h(booking.startTime)}–{formatTime12h(booking.endTime)}, under maintenance, broken down, inactive, or incompatible with this lesson.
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
                    <Button variant="secondary" size="sm" onClick={handleReschedule}>
                      <Calendar className="h-3.5 w-3.5" />
                      Reschedule Lesson
                    </Button>
                  </div>
                  <div className="text-[11px] text-[#6B4408]/80">
                    Dispatch contact: {settings.phone} · {settings.email}
                  </div>
                </div>
              ) : filteredEvaluations.length === 0 ? (
                <div className="rounded-2xl border border-[#EAE5DC] bg-white p-6 text-center text-xs text-[#77717B]">
                  No vehicles match your search or transmission filter.
                </div>
              ) : (
                <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                  {filteredEvaluations.map((ev) => {
                    const isSelected = selectedVehicleId === ev.vehicle.id;
                    return (
                      <button
                        key={ev.vehicle.id}
                        type="button"
                        disabled={!ev.eligible}
                        onClick={() => {
                          if (!ev.eligible) return;
                          setSelectedVehicleId(ev.vehicle.id);
                          setError(null);
                        }}
                        className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-all ${
                          !ev.eligible
                            ? 'cursor-not-allowed border-[#EAE5DC] bg-[#F7F4ED] opacity-75'
                            : isSelected
                              ? 'cursor-pointer border-[#49365F] bg-[#F2EEF7] ring-1 ring-[#49365F]'
                              : 'cursor-pointer border-[#EAE5DC] bg-white hover:border-[#CFC7B8]'
                        }`}
                      >
                        <VehicleCardThumb vehicle={ev.vehicle} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-semibold text-sm text-[#29242F] truncate">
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

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button variant="secondary" size="sm" onClick={() => setStep('reason')}>
                  Back
                </Button>
                <div className="flex gap-2">
                  {eligibleEvaluations.length > 0 && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!selectedEvaluation?.eligible}
                      onClick={() => {
                        setError(null);
                        setStep('confirm');
                      }}
                    >
                      Review Replacement
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* STEP 3: Explicit Replacement Confirmation */}
          {step === 'confirm' && selectedEvaluation && (
            <>
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAE5DC] bg-white p-4">
                <div className="min-w-0">
                  <div className="text-[11px] text-[#77717B]">Original Vehicle</div>
                  <div className="truncate font-display text-sm font-bold text-[#9C3B36]">
                    {originalVehicle?.name ?? '—'}
                  </div>
                  <div className="font-mono text-[11px] text-[#77717B]">
                    {originalVehicle?.registrationNumber}
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-[#49365F]" />
                <div className="min-w-0 text-right">
                  <div className="text-[11px] text-[#77717B]">Replacement Vehicle</div>
                  <div className="truncate font-display text-sm font-bold text-[#22664E]">
                    {selectedEvaluation.vehicle.name}
                  </div>
                  <div className="font-mono text-[11px] text-[#77717B]">
                    {selectedEvaluation.vehicle.registrationNumber}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#EAE5DC] bg-[#FAF7ED] p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[#77717B]">Booking ID: </span>
                  <span className="font-mono font-semibold text-[#29242F]">
                    {booking.bookingCode ?? booking.id}
                  </span>
                </div>
                <div>
                  <span className="text-[#77717B]">Learner: </span>
                  <span className="font-semibold text-[#29242F]">{learner?.name ?? '—'}</span>
                </div>
                <div>
                  <span className="text-[#77717B]">Instructor: </span>
                  <span className="font-semibold text-[#29242F]">{instructor?.name ?? '—'}</span>
                </div>
                <div>
                  <span className="text-[#77717B]">Lesson Date: </span>
                  <span className="font-semibold tabular-nums text-[#29242F]">
                    {formatShortDate(booking.date)}
                  </span>
                </div>
                <div>
                  <span className="text-[#77717B]">Lesson Time: </span>
                  <span className="font-semibold tabular-nums text-[#29242F]">
                    {formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)}
                  </span>
                </div>
                <div>
                  <span className="text-[#77717B]">Reason: </span>
                  <span className="font-semibold text-[#29242F]">{reason}</span>
                </div>
                {description.trim() && (
                  <div className="sm:col-span-2">
                    <span className="text-[#77717B]">Notes: </span>
                    <span className="text-[#29242F]">{description.trim()}</span>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-[#B6E0D0] bg-[#DFF2EB]/45 p-3 text-[11.5px] text-[#1B4D3B]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Confirming will update the lesson vehicle on all calendar views while keeping the learner, instructor, and original vehicle record permanently preserved in Replacement History.
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Button variant="secondary" size="sm" onClick={() => setStep('select')}>
                  Change Vehicle
                </Button>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleConfirm}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Confirm Replacement
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
};
