import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Pencil,
  PhoneCall,
  UserCheck,
} from 'lucide-react';
import {
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
  useToast,
} from '@/components';
import type {
  Course,
  Enquiry,
  EnquiryStatus,
  Instructor,
  Learner,
  Vehicle,
  VehicleCategory,
} from '@/types/domain';
import type { BookTrialInput, ConvertEnquiryInput } from '@/context/AppDataContext';
import { isLiveApiEnabled } from '@/services/api/httpClient';
import type { BackendConvertEnquiryPayload } from '@/services/api/phase2Adapters';
import { formatCurrency, formatDate, normalizePhone } from '@/utils/formatters';

const PIPELINE_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Trial Scheduled',
  'Trial Completed',
  'Enrolled',
  'Lost',
];

const TRIAL_SLOTS = [
  '07:30 – 08:00',
  '10:30 – 11:00',
  '12:00 – 12:30',
  '16:30 – 17:00',
  '17:30 – 18:00',
];

interface EnquiryDetailModalProps {
  enquiry: Enquiry | null;
  onClose: () => void;
  onEdit: (enquiry: Enquiry) => void;
  courses: Course[];
  instructors: Instructor[];
  vehicles: Vehicle[];
  existingLearners: Learner[];
  onSaveFollowUp: (id: string, status: EnquiryStatus, note?: string, nextFollowUp?: string) => void;
  onSaveStatusLive?: (id: string, status: EnquiryStatus) => Promise<{ ok: boolean; error?: string }>;
  onBookTrial: (id: string, input: BookTrialInput) => { ok: boolean; error?: string };
  onConvert: (id: string, input: ConvertEnquiryInput) => { ok: boolean; error?: string; data?: Learner };
  onConvertLive?: (
    id: string,
    payload: BackendConvertEnquiryPayload
  ) => Promise<{ ok: boolean; error?: string; data?: Learner }>;
}

export function EnquiryDetailModal({
  enquiry,
  onClose,
  onEdit,
  courses,
  instructors,
  vehicles,
  existingLearners,
  onSaveFollowUp,
  onSaveStatusLive,
  onBookTrial,
  onConvert,
  onConvertLive,
}: EnquiryDetailModalProps) {
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = useState<'overview' | 'followup' | 'trial' | 'convert'>('overview');

  // Follow-up state
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>('Contacted');
  const [followUpDate, setFollowUpDate] = useState('2026-12-27');
  const [followUpNote, setFollowUpNote] = useState('');

  // Trial Booking state
  const [trialDate, setTrialDate] = useState('2026-12-27');
  const [trialSlot, setTrialSlot] = useState(TRIAL_SLOTS[1]);
  const [trialInstructorId, setTrialInstructorId] = useState(instructors[0]?.id ?? '');
  const [trialVehicleId, setTrialVehicleId] = useState(
    vehicles.find((v) => v.status === 'Available')?.id ?? vehicles[0]?.id ?? ''
  );
  const [trialNote, setTrialNote] = useState('');

  // Convert state
  const [convertCourseId, setConvertCourseId] = useState('');
  const [convertInstructorId, setConvertInstructorId] = useState(instructors[0]?.id ?? '');
  const [convertVehiclePref, setConvertVehiclePref] = useState<VehicleCategory>('Car (Manual)');
  const [convertDob, setConvertDob] = useState('2002-05-15');
  const [convertAddress, setConvertAddress] = useState('');
  const [convertPickup, setConvertPickup] = useState('');
  const [convertEmergency, setConvertEmergency] = useState('');
  const [convertDeposit, setConvertDeposit] = useState('3500');
  const [confirmDuplicatePhone, setConfirmDuplicatePhone] = useState(false);

  useEffect(() => {
    if (!enquiry) return;
    setActiveTab('overview');
    setNextStatus(enquiry.status);
    setFollowUpDate(enquiry.nextFollowUp);
    setFollowUpNote('');

    setTrialDate(enquiry.trialBookingDate ?? '2026-12-27');
    setTrialSlot(enquiry.trialSlot ?? TRIAL_SLOTS[1]);
    setTrialInstructorId(enquiry.trialInstructorId ?? instructors[0]?.id ?? '');
    setTrialVehicleId(
      enquiry.trialVehicleId ??
        vehicles.find((v) => v.status === 'Available')?.id ??
        vehicles[0]?.id ??
        ''
    );
    setTrialNote('');

    setConvertCourseId(enquiry.desiredCourseId);
    setConvertInstructorId(enquiry.trialInstructorId ?? instructors[0]?.id ?? '');
    setConvertVehiclePref(enquiry.preferredVehicle);
    setConvertAddress(enquiry.address);
    setConvertPickup(enquiry.pickupArea);
    setConvertEmergency(enquiry.phone);
    setConfirmDuplicatePhone(false);
  }, [enquiry, instructors, vehicles]);

  if (!enquiry) return null;

  const duplicateLearner = existingLearners.find(
    (l) => normalizePhone(l.phone) === normalizePhone(enquiry.phone)
  );
  const linkedLearner = enquiry.convertedLearnerId
    ? existingLearners.find((l) => l.id === enquiry.convertedLearnerId)
    : undefined;

  const selectedCourse = courses.find((c) => c.id === convertCourseId) ?? courses[0];

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLiveApiEnabled() && onSaveStatusLive) {
      const res = await onSaveStatusLive(enquiry.id, nextStatus);
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: 'Status update rejected',
          description: res.error,
        });
        return;
      }
      pushToast({
        tone: 'success',
        title: 'Enquiry status updated',
        description: `${enquiry.name} updated to ${nextStatus}.`,
      });
      setFollowUpNote('');
      return;
    }
    onSaveFollowUp(enquiry.id, nextStatus, followUpNote.trim() || undefined, followUpDate);
    pushToast({
      tone: 'success',
      title: 'Follow-up recorded',
      description: `${enquiry.name} updated to ${nextStatus}.`,
    });
    setFollowUpNote('');
  };

  const handleTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onBookTrial(enquiry.id, {
      date: trialDate,
      slot: trialSlot,
      instructorId: trialInstructorId,
      vehicleId: trialVehicleId,
      note: trialNote.trim() || undefined,
    });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Trial booking blocked', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Trial lesson scheduled',
      description: `${formatDate(trialDate)} (${trialSlot}) booked for ${enquiry.name}.`,
    });
    setActiveTab('overview');
  };

  const handleConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLiveApiEnabled() && onConvertLive) {
      const numericCourseId = Number(convertCourseId);
      if (!Number.isFinite(numericCourseId) || numericCourseId <= 0) {
        pushToast({
          tone: 'error',
          title: 'Invalid course',
          description: 'Select an active course before converting.',
        });
        return;
      }
      const res = await onConvertLive(enquiry.id, {
        courseId: numericCourseId,
        dateOfBirth: convertDob || undefined,
        address: convertAddress || undefined,
        emergencyContact: convertEmergency || undefined,
        pickupLocation: convertPickup || undefined,
        startDate: new Date().toISOString().slice(0, 10),
        agreedFee: selectedCourse?.fee,
      });
      if (!res.ok) {
        pushToast({ tone: 'error', title: 'Conversion blocked', description: res.error });
        return;
      }
      pushToast({
        tone: 'success',
        title: 'Enquiry converted to Learner',
        description: `${res.data?.name} enrolled (${res.data?.enrollmentCode}).`,
      });
      onClose();
      return;
    }
    const res = onConvert(enquiry.id, {
      courseId: convertCourseId,
      instructorId: convertInstructorId,
      vehiclePreference: convertVehiclePref,
      initialPayment: Number(convertDeposit) || 0,
      dateOfBirth: convertDob,
      address: convertAddress,
      pickupAddress: convertPickup,
      emergencyContact: convertEmergency,
      allowDuplicatePhone: confirmDuplicatePhone,
    });
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Conversion blocked', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Enquiry converted to Learner',
      description: `${res.data?.name} enrolled (${res.data?.enrollmentCode}).`,
    });
    onClose();
  };

  return (
    <Modal
      open={Boolean(enquiry)}
      onClose={onClose}
      title={enquiry.name}
      subtitle={`${enquiry.desiredCourseName} • ${enquiry.source} • Created ${formatDate(enquiry.createdAt)}`}
      size="lg"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={enquiry.status} />
            <span className="text-xs text-ink-secondary tabular-nums">{enquiry.phone}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => {
              onClose();
              onEdit(enquiry);
            }}
          >
            Edit Enquiry
          </Button>
        </div>

        <Tabs
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as typeof activeTab)}
          ariaLabel="Enquiry details sections"
          tabs={[
            { id: 'overview', label: 'Details' },
            { id: 'followup', label: 'Follow-ups', count: enquiry.followUps.length },
            { id: 'trial', label: 'Trial Booking' },
            { id: 'convert', label: 'Convert to Learner' },
          ]}
        />

        {activeTab === 'overview' && (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-control border border-line p-3">
                <dt className="text-ink-secondary">Phone & Email</dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums">{enquiry.phone}</dd>
                <dd className="text-ink-secondary">{enquiry.email}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-ink-secondary">Interested Course & Vehicle</dt>
                <dd className="mt-1 text-sm font-semibold">{enquiry.desiredCourseName}</dd>
                <dd className="text-ink-secondary">{enquiry.preferredVehicle}</dd>
              </div>
              <div className="rounded-control border border-line p-3 sm:col-span-2">
                <dt className="text-ink-secondary">Address & Pickup Locality</dt>
                <dd className="mt-1 text-sm font-medium">{enquiry.address}</dd>
                <dd className="text-ink-secondary">Pickup area: {enquiry.pickupArea} • Preferred time: {enquiry.preferredTimeSlot}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-ink-secondary">Next Follow-up</dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums">{formatDate(enquiry.nextFollowUp)}</dd>
                <dd className="text-ink-secondary">Assigned: {enquiry.assignedStaff}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-ink-secondary">Trial Status</dt>
                <dd className="mt-1 text-sm font-semibold">
                  {enquiry.trialBookingDate
                    ? `${formatDate(enquiry.trialBookingDate)} (${enquiry.trialSlot})`
                    : 'Not scheduled'}
                </dd>
                {enquiry.trialInstructorName && (
                  <dd className="text-ink-secondary">
                    {enquiry.trialInstructorName} • {enquiry.trialVehicleName}
                  </dd>
                )}
              </div>
            </dl>
            {enquiry.notes && (
              <div className="rounded-panel border border-line bg-brand-cream-soft/70 p-3.5 text-xs">
                <p className="font-semibold text-ink-secondary">Prospect Notes</p>
                <p className="mt-1 text-sm text-ink-primary">{enquiry.notes}</p>
              </div>
            )}
            {linkedLearner && (
              <div className="flex items-center justify-between rounded-panel border border-status-success/35 bg-status-success-bg/60 p-3.5 text-xs">
                <span className="font-semibold text-[#246850]">
                  Converted to Learner {linkedLearner.name} ({linkedLearner.enrollmentCode})
                </span>
                <Link
                  to={`/learners/${linkedLearner.id}`}
                  className="font-semibold text-brand-purple hover:underline"
                >
                  Open Learner Profile →
                </Link>
              </div>
            )}
          </div>
        )}

        {activeTab === 'followup' && (
          <div className="space-y-4">
            <form onSubmit={handleFollowUpSubmit} className="rounded-panel border border-line p-4 space-y-3">
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                Log Follow-up & Update Pipeline
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Pipeline status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as EnquiryStatus)}
                  options={PIPELINE_STATUSES.map((s) => ({ label: s, value: s }))}
                />
                <DatePicker
                  label="Next follow-up date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                />
              </div>
              <Textarea
                label="Follow-up note"
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                placeholder="Record call outcome, fee quote sent, or next step..."
              />
              <Button type="submit" variant="secondary" size="sm">
                Save Follow-up
              </Button>
            </form>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                Follow-up Timeline
              </h4>
              {enquiry.followUps.length === 0 ? (
                <p className="text-xs text-ink-secondary py-4 text-center">No follow-up notes yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {enquiry.followUps.map((fu) => (
                    <li key={fu.id} className="rounded-control border border-line bg-brand-cream-soft/60 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink-primary">{fu.by}</span>
                        <span className="text-ink-muted tabular-nums">{formatDate(fu.date)}</span>
                      </div>
                      <p className="mt-1 text-ink-secondary">{fu.note}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {activeTab === 'trial' && (
          <form onSubmit={handleTrialSubmit} className="rounded-panel border border-line p-4 space-y-4">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <CalendarCheck className="h-4 w-4 text-brand-purple" aria-hidden="true" />
              Schedule Trial Driving Session
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <DatePicker label="Trial date" value={trialDate} onChange={(e) => setTrialDate(e.target.value)} required />
              <Select
                label="30-min Trial slot"
                value={trialSlot}
                onChange={(e) => setTrialSlot(e.target.value)}
                options={TRIAL_SLOTS.map((s) => ({ label: s, value: s }))}
              />
              <Select
                label="Assign instructor"
                value={trialInstructorId}
                onChange={(e) => setTrialInstructorId(e.target.value)}
                options={instructors.map((i) => ({ label: `${i.name} (${i.status})`, value: i.id }))}
              />
              <Select
                label="Assign trial vehicle"
                value={trialVehicleId}
                onChange={(e) => setTrialVehicleId(e.target.value)}
                options={vehicles.map((v) => ({ label: `${v.name} — ${v.status}`, value: v.id }))}
              />
            </div>
            <Input
              label="Trial instructions (optional)"
              value={trialNote}
              onChange={(e) => setTrialNote(e.target.value)}
              placeholder="e.g., Check clutch comfort before suggesting Car Learner"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Book Trial Session</Button>
              {enquiry.status === 'Trial Scheduled' && (
                <Button
                  type="button"
                  variant="outline"
                  leftIcon={<CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />}
                  onClick={() => {
                    onSaveFollowUp(enquiry.id, 'Trial Completed', 'Trial driving session completed.');
                    pushToast({ tone: 'success', title: 'Trial marked completed' });
                  }}
                >
                  Mark Trial Completed
                </Button>
              )}
            </div>
          </form>
        )}

        {activeTab === 'convert' && (
          enquiry.status === 'Enrolled' || enquiry.convertedLearnerId ? (
            <div className="rounded-panel border border-status-success/40 bg-status-success-bg/60 p-5 text-sm space-y-2">
              <p className="font-semibold text-[#246850]">
                This enquiry has already been converted into a learner enrollment.
              </p>
              <p className="text-xs text-ink-secondary">
                Duplicate conversion is blocked to preserve a single learner record and credit ledger.
              </p>
              {linkedLearner && (
                <Link to={`/learners/${linkedLearner.id}`}>
                  <Button size="sm" variant="secondary" className="mt-2">
                    View {linkedLearner.name}’s Profile
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <form onSubmit={handleConvertSubmit} className="space-y-4 rounded-panel border border-brand-gold/60 bg-brand-gold-soft/30 p-4">
              <div>
                <h3 className="font-display text-sm font-bold flex items-center gap-2 text-ink-primary">
                  <UserCheck className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                  Convert Enquiry into Enrolled Learner
                </h3>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  Reuses existing contact details without duplicate entry and creates a course enrollment.
                </p>
              </div>

              {duplicateLearner && (
                <div className="rounded-control border border-status-warning/50 bg-status-warning-bg p-3 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-status-warning mt-0.5" aria-hidden="true" />
                    <span>
                      Phone <strong>{enquiry.phone}</strong> is already registered to{' '}
                      <strong>{duplicateLearner.name}</strong> ({duplicateLearner.enrollmentCode}).
                    </span>
                  </div>
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmDuplicatePhone}
                      onChange={(e) => setConfirmDuplicatePhone(e.target.checked)}
                      className="h-4 w-4 accent-brand-purple"
                    />
                    <span>Confirm shared family phone number to create separate learner profile</span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Select course"
                  value={convertCourseId}
                  onChange={(e) => setConvertCourseId(e.target.value)}
                  options={courses.map((c) => ({
                    label: `${c.name} (${formatCurrency(c.fee)} • ${c.totalLessons} lessons)`,
                    value: c.id,
                  }))}
                />
                <Select
                  label="Assign instructor"
                  value={convertInstructorId}
                  onChange={(e) => setConvertInstructorId(e.target.value)}
                  options={instructors.map((i) => ({ label: i.name, value: i.id }))}
                />
                <Select
                  label="Vehicle preference"
                  value={convertVehiclePref}
                  onChange={(e) => setConvertVehiclePref(e.target.value as VehicleCategory)}
                  options={[
                    { label: 'Car (Manual)', value: 'Car (Manual)' },
                    { label: 'Car (Automatic)', value: 'Car (Automatic)' },
                    { label: 'Scooter', value: 'Scooter' },
                    { label: 'Simulator', value: 'Simulator' },
                  ]}
                />
                <DatePicker
                  label="Date of birth"
                  value={convertDob}
                  onChange={(e) => setConvertDob(e.target.value)}
                  required
                />
                <Input
                  label="Address"
                  value={convertAddress}
                  onChange={(e) => setConvertAddress(e.target.value)}
                  required
                />
                <Input
                  label="Pickup location"
                  value={convertPickup}
                  onChange={(e) => setConvertPickup(e.target.value)}
                  required
                />
                <Input
                  label="Emergency contact"
                  value={convertEmergency}
                  onChange={(e) => setConvertEmergency(e.target.value)}
                  required
                />
                <Input
                  label="Initial payment deposit (₹)"
                  type="number"
                  min={0}
                  max={selectedCourse?.fee ?? 25000}
                  value={convertDeposit}
                  onChange={(e) => setConvertDeposit(e.target.value)}
                  helperText={`Course total: ${formatCurrency(selectedCourse?.fee ?? 0)}`}
                />
              </div>

              <Button type="submit" variant="primary" disabled={Boolean(duplicateLearner && !confirmDuplicatePhone)}>
                Complete Enrollment
              </Button>
            </form>
          )
        )}
      </div>
    </Modal>
  );
}
