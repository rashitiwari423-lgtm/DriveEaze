import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  ShieldAlert,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { EnquiryStatus, PaymentMethod } from '../../types';
import {
  canConvertEnquiry,
  formatCourseFee,
  formatShortDate,
  formatTime12h,
  getFollowUpUrgency,
} from '../../utils/domain';
import { TODAY_ISO } from '../../services/mockData';
import {
  Button,
  Card,
  EmptyState,
  InputField,
  SelectField,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';
import { EnquiryFormModal } from './EnquiryFormModal';

const STATUS_OPTIONS: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Trial Scheduled',
  'Trial Completed',
  'Enrolled',
  'Lost',
];

const STATUS_TONE: Record<
  EnquiryStatus,
  'info' | 'warning' | 'purple' | 'success' | 'danger' | 'neutral'
> = {
  New: 'info',
  Contacted: 'warning',
  'Trial Scheduled': 'purple',
  'Trial Completed': 'success',
  Enrolled: 'success',
  Lost: 'danger',
};

const followUpSchema = z.object({
  channel: z.enum(['Phone', 'WhatsApp', 'Email', 'Walk-in']),
  note: z.string().trim().min(3, 'Enter a brief summary of this follow-up.'),
  followUpDate: z.string().optional(),
});

const trialSchema = z.object({
  trialDate: z.string().min(1, 'Select a trial lesson date.'),
  trialTime: z.string().min(1, 'Select a start time.'),
  instructorId: z.string().min(1, 'Assign an instructor.'),
  vehicleId: z.string().min(1, 'Assign a training vehicle.'),
  note: z.string().optional(),
});

const convertSchema = z.object({
  courseId: z.string().min(1, 'Select a course for enrollment.'),
  instructorId: z.string().min(1, 'Assign a primary instructor.'),
  vehicleId: z.string().min(1, 'Assign a training vehicle.'),
  pickupLocation: z.string().trim().min(2, 'Enter a pickup location.'),
  dateOfBirth: z.string().min(1, 'Date of birth is required.'),
  emergencyName: z.string().trim().optional(),
  emergencyPhone: z.string().trim().optional(),
  emergencyRelationship: z.string().trim().optional(),
  createInitialInvoice: z.boolean(),
  initialPaymentAmount: z
    .string()
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, 'Enter a valid non-negative amount.'),
  initialPaymentMethod: z.enum(['Card', 'UPI', 'Cash']),
  initialPaymentStatus: z.enum(['Pending', 'Paid']),
});

type FollowUpValues = z.infer<typeof followUpSchema>;
type TrialValues = z.infer<typeof trialSchema>;
type ConvertValues = z.infer<typeof convertSchema>;

export const EnquiryDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    enquiries,
    learners,
    courses,
    instructors,
    vehicles,
    updateEnquiryStatus,
    addEnquiryFollowUp,
    scheduleEnquiryTrial,
    convertEnquiryToLearner,
  } = useApp();

  const [editOpen, setEditOpen] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);
  const [convertError, setConvertError] = useState<{
    message: string;
    existingLearnerId?: string;
  } | null>(null);

  const enquiry = enquiries.find((e) => e.id === id);

  const course = useMemo(
    () => courses.find((c) => c.id === enquiry?.interestedCourseId) ?? courses[0],
    [courses, enquiry?.interestedCourseId],
  );

  const conversionCheck = useMemo(
    () => (enquiry ? canConvertEnquiry(enquiry, learners) : { allowed: false }),
    [enquiry, learners],
  );

  const followUpForm = useForm<FollowUpValues>({
    resolver: zodResolver(followUpSchema),
    defaultValues: {
      channel: 'Phone',
      note: '',
      followUpDate: enquiry?.followUpDate ?? '',
    },
  });

  const trialForm = useForm<TrialValues>({
    resolver: zodResolver(trialSchema),
    defaultValues: {
      trialDate: enquiry?.trialDate ?? '2026-12-27',
      trialTime: enquiry?.trialTime ?? '09:00',
      instructorId: enquiry?.trialInstructorId ?? instructors[0]?.id ?? '',
      vehicleId: enquiry?.trialVehicleId ?? vehicles[0]?.id ?? '',
      note: '',
    },
  });

  const convertForm = useForm<ConvertValues>({
    resolver: zodResolver(convertSchema),
    defaultValues: {
      courseId: enquiry?.interestedCourseId ?? courses[0]?.id ?? '',
      instructorId: enquiry?.trialInstructorId ?? instructors[0]?.id ?? '',
      vehicleId: enquiry?.trialVehicleId ?? vehicles[0]?.id ?? '',
      pickupLocation: enquiry?.address || 'Main Branch',
      dateOfBirth: '2003-06-15',
      emergencyName: '',
      emergencyPhone: '',
      emergencyRelationship: 'Parent',
      createInitialInvoice: true,
      initialPaymentAmount: String(course?.fee ?? 0),
      initialPaymentMethod: 'Card',
      initialPaymentStatus: 'Pending',
    },
  });

  const selectedCourseId = convertForm.watch('courseId');
  const createInvoice = convertForm.watch('createInitialInvoice');
  const selectedConvertCourse = courses.find((c) => c.id === selectedCourseId);

  if (!enquiry) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/enquiries')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Enquiries
        </button>
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Enquiry not found"
          description="This enquiry record may have been removed or the link is invalid."
          action={
            <Button variant="primary" onClick={() => navigate('/enquiries')}>
              Return to Enquiry List
            </Button>
          }
        />
      </div>
    );
  }

  const urgency = getFollowUpUrgency(enquiry.followUpDate, TODAY_ISO);
  const trialInstructor = instructors.find((i) => i.id === enquiry.trialInstructorId);
  const trialVehicle = vehicles.find((v) => v.id === enquiry.trialVehicleId);
  const linkedLearner = conversionCheck.existingLearnerId
    ? learners.find((l) => l.id === conversionCheck.existingLearnerId)
    : enquiry.convertedLearnerId
      ? learners.find((l) => l.id === enquiry.convertedLearnerId)
      : undefined;

  const onFollowUpSubmit = (values: FollowUpValues) => {
    addEnquiryFollowUp(enquiry.id, {
      channel: values.channel,
      note: values.note.trim(),
      followUpDate: values.followUpDate || undefined,
    });
    followUpForm.reset({
      channel: values.channel,
      note: '',
      followUpDate: values.followUpDate || enquiry.followUpDate || '',
    });
  };

  const onTrialSubmit = (values: TrialValues) => {
    setTrialError(null);
    const result = scheduleEnquiryTrial(enquiry.id, {
      trialDate: values.trialDate,
      trialTime: values.trialTime,
      instructorId: values.instructorId,
      vehicleId: values.vehicleId,
      note: values.note?.trim() || undefined,
    });
    if (!result.ok) {
      setTrialError(result.error ?? 'Could not schedule trial lesson.');
      return;
    }
    trialForm.setValue('note', '');
  };

  const onConvertSubmit = (values: ConvertValues) => {
    setConvertError(null);
    const result = convertEnquiryToLearner(enquiry.id, {
      courseId: values.courseId,
      instructorId: values.instructorId,
      vehicleId: values.vehicleId,
      pickupLocation: values.pickupLocation,
      dateOfBirth: values.dateOfBirth,
      emergencyContact:
        values.emergencyName?.trim() && values.emergencyPhone?.trim()
          ? {
              name: values.emergencyName.trim(),
              phone: values.emergencyPhone.trim(),
              relationship: values.emergencyRelationship?.trim() || 'Emergency Contact',
            }
          : undefined,
      createInitialInvoice: values.createInitialInvoice,
      initialPaymentAmount: Number(values.initialPaymentAmount),
      initialPaymentMethod: values.initialPaymentMethod as PaymentMethod,
      initialPaymentStatus: values.initialPaymentStatus,
    });

    if (!result.ok) {
      setConvertError({
        message: result.error ?? 'Conversion could not be completed.',
        existingLearnerId: result.existingLearnerId,
      });
      return;
    }

    if (result.learner) {
      navigate(`/learners/${result.learner.id}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/enquiries')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Enquiries
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" /> Edit Enquiry
          </Button>
          {linkedLearner && (
            <Button
              size="sm"
              variant="purple"
              onClick={() => navigate(`/learners/${linkedLearner.id}`)}
            >
              <UserCheck className="h-3.5 w-3.5" /> Open Learner Profile
            </Button>
          )}
        </div>
      </div>

      {/* Header Card */}
      <Card className="space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-[#29242F]">{enquiry.name}</h1>
              <StatusLabel label={enquiry.status} tone={STATUS_TONE[enquiry.status]} />
              {enquiry.followUpDate &&
                enquiry.status !== 'Enrolled' &&
                enquiry.status !== 'Lost' &&
                (urgency === 'overdue' || urgency === 'today') && (
                  <StatusLabel
                    label={urgency === 'overdue' ? 'Follow-up Overdue' : 'Follow-up Today'}
                    tone={urgency === 'overdue' ? 'danger' : 'warning'}
                  />
                )}
            </div>
            <p className="mt-1 text-xs text-[#77717B]">
              Source: <strong className="text-[#4B4552]">{enquiry.source}</strong> · Added{' '}
              <span className="tabular-nums">{formatShortDate(enquiry.createdAt)}</span> · Assigned
              to <strong className="text-[#4B4552]">{enquiry.assignedTo}</strong>
            </p>
          </div>

          <div className="w-full md:w-56">
            <SelectField
              label="Pipeline Status"
              value={enquiry.status}
              onChange={(e) => updateEnquiryStatus(enquiry.id, e.target.value as EnquiryStatus)}
              options={STATUS_OPTIONS.map((s) => ({ label: s, value: s }))}
            />
          </div>
        </div>

        {/* Status Pipeline Strip */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {STATUS_OPTIONS.map((stage) => {
            const active = enquiry.status === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => updateEnquiryStatus(enquiry.id, stage)}
                className={`rounded-xl px-2.5 py-2 text-[11px] font-semibold transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#49365F] text-white border-[#49365F] shadow-sm'
                    : 'bg-[#FAF7ED] text-[#5B5560] border-[#EAE5DC] hover:border-[#49365F]/40'
                }`}
              >
                {stage}
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Details + Follow-ups */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="space-y-4">
            <h2 className="font-display text-base font-bold text-[#29242F]">Lead Information</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-[#FAF7ED] p-3 flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[#77717B]">Phone</div>
                  <div className="font-semibold text-[#29242F] tabular-nums mt-0.5">
                    {enquiry.phone}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3 flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[#77717B]">Email</div>
                  <div className="font-semibold text-[#29242F] mt-0.5 truncate">
                    {enquiry.email || 'Not provided'}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3 flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[#77717B]">Address</div>
                  <div className="font-semibold text-[#29242F] mt-0.5">
                    {enquiry.address || 'Not provided'}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3 flex items-start gap-2.5">
                <Car className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[#77717B]">Interested Course & Vehicle</div>
                  <div className="font-semibold text-[#29242F] mt-0.5">
                    {course?.name ?? 'General Course'}
                  </div>
                  <div className="text-[11px] text-[#77717B]">
                    {enquiry.preferredVehicle || 'No preference'}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3 flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[#77717B]">Preferred Time</div>
                  <div className="font-semibold text-[#29242F] mt-0.5">
                    {enquiry.preferredTime || 'Flexible'}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3 flex items-start gap-2.5">
                <CalendarClock className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
                <div>
                  <div className="text-[#77717B]">Next Follow-up</div>
                  <div className="font-semibold text-[#29242F] tabular-nums mt-0.5">
                    {enquiry.followUpDate ? formatShortDate(enquiry.followUpDate) : 'Unscheduled'}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 text-xs text-[#5B5560]">
              <strong className="text-[#29242F]">Notes: </strong>
              {enquiry.notes || 'No notes recorded for this enquiry yet.'}
            </div>
          </Card>

          {/* Follow-up Management */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#49365F]" />
                <h2 className="font-display text-base font-bold text-[#29242F]">
                  Follow-up History
                </h2>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[#77717B]">
                {enquiry.followUps.length} logged
              </span>
            </div>

            <form
              onSubmit={followUpForm.handleSubmit(onFollowUpSubmit)}
              className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 p-3.5 space-y-3"
              noValidate
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SelectField
                  label="Channel"
                  options={['Phone', 'WhatsApp', 'Email', 'Walk-in'].map((c) => ({
                    label: c,
                    value: c,
                  }))}
                  {...followUpForm.register('channel')}
                />
                <InputField
                  label="Next Follow-up Date"
                  type="date"
                  {...followUpForm.register('followUpDate')}
                />
              </div>
              <TextareaField
                label="Follow-up Note *"
                placeholder="Summarize the call, message, or learner feedback..."
                error={followUpForm.formState.errors.note?.message}
                rows={2}
                {...followUpForm.register('note')}
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" variant="purple">
                  Log Follow-up
                </Button>
              </div>
            </form>

            {enquiry.followUps.length === 0 ? (
              <p className="text-xs text-[#77717B]">
                No follow-up notes logged yet. Logging one will move a New enquiry to Contacted.
              </p>
            ) : (
              <div className="space-y-2.5">
                {enquiry.followUps.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl border border-[#EAE5DC] bg-white p-3 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusLabel label={f.channel} tone="purple" />
                      <span className="text-[11px] tabular-nums text-[#77717B]">
                        {formatShortDate(f.date)} · {f.by}
                      </span>
                    </div>
                    <p className="text-[#4B4552] pt-0.5">{f.note}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Trial Booking & Convert to Learner */}
        <div className="space-y-5 lg:col-span-5">
          {/* Trial Booking Card */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#49365F]" />
              <h2 className="font-display text-base font-bold text-[#29242F]">Trial Booking</h2>
            </div>

            {enquiry.trialDate && (
              <div className="rounded-xl bg-[#EDE6F5]/70 border border-[#705987]/25 p-3 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[#382747]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#3D9877]" />
                  Current Trial Slot
                </div>
                <div className="text-[#49365F] tabular-nums">
                  {formatShortDate(enquiry.trialDate)}
                  {enquiry.trialTime ? ` at ${formatTime12h(enquiry.trialTime)}` : ''}
                </div>
                {(trialInstructor || trialVehicle) && (
                  <div className="text-[11px] text-[#5B5560]">
                    {trialInstructor?.name ?? 'Instructor TBD'} · {trialVehicle?.name ?? 'Vehicle TBD'}
                  </div>
                )}
              </div>
            )}

            {trialError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl bg-[#FAE2E0] p-3 text-xs text-[#9C3B36]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{trialError}</span>
              </div>
            )}

            <form
              onSubmit={trialForm.handleSubmit(onTrialSubmit)}
              className="space-y-3"
              noValidate
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InputField
                  label="Trial Date *"
                  type="date"
                  error={trialForm.formState.errors.trialDate?.message}
                  {...trialForm.register('trialDate')}
                />
                <InputField
                  label="Start Time *"
                  type="time"
                  error={trialForm.formState.errors.trialTime?.message}
                  {...trialForm.register('trialTime')}
                />
              </div>
              <SelectField
                label="Instructor *"
                error={trialForm.formState.errors.instructorId?.message}
                options={instructors.map((i) => ({ label: i.name, value: i.id }))}
                {...trialForm.register('instructorId')}
              />
              <SelectField
                label="Vehicle *"
                error={trialForm.formState.errors.vehicleId?.message}
                options={vehicles.map((v) => ({
                  label: `${v.name} (${v.transmission} · ${v.status})`,
                  value: v.id,
                }))}
                {...trialForm.register('vehicleId')}
              />
              <InputField
                label="Pickup / Trial Note"
                placeholder="Optional instructions for the trial session"
                {...trialForm.register('note')}
              />
              <Button type="submit" variant="secondary" className="w-full">
                {enquiry.trialDate ? 'Reschedule Trial Lesson' : 'Schedule Trial Lesson'}
              </Button>
            </form>
          </Card>

          {/* Convert to Learner Card */}
          <Card className="space-y-4 bg-[#FAF7ED]/50 border-[#E8B94F]/45">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#382747]" />
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Convert to Learner
              </h2>
            </div>

            {!conversionCheck.allowed ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5 rounded-xl bg-white border border-[#EAE5DC] p-3.5 text-xs text-[#5B5560]">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#8F5B0F] mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-[#29242F]">
                      Duplicate enrollment prevented
                    </div>
                    <p>{conversionCheck.reason}</p>
                  </div>
                </div>
                {linkedLearner && (
                  <Button
                    variant="purple"
                    className="w-full"
                    onClick={() => navigate(`/learners/${linkedLearner.id}`)}
                  >
                    <UserCheck className="h-4 w-4" /> Open {linkedLearner.name} (
                    {linkedLearner.learnerCode || 'Profile'})
                  </Button>
                )}
              </div>
            ) : (
              <form
                onSubmit={convertForm.handleSubmit(onConvertSubmit)}
                className="space-y-3"
                noValidate
              >
                <p className="text-xs text-[#6E6774]">
                  Reuses name, phone, email, address, vehicle preference, and notes from this
                  enquiry to create a linked learner enrollment.
                </p>

                {convertError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#FAE2E0] p-3 text-xs text-[#9C3B36] space-y-2"
                  >
                    <p>{convertError.message}</p>
                    {convertError.existingLearnerId && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/learners/${convertError.existingLearnerId}`)}
                      >
                        Open Existing Learner Profile
                      </Button>
                    )}
                  </div>
                )}

                <SelectField
                  label="Enrollment Course *"
                  error={convertForm.formState.errors.courseId?.message}
                  options={courses.map((c) => ({
                    label: `${c.name} (${formatCourseFee(c.fee, { currency: c.currency ?? 'INR', pricingType: c.pricingType })})${c.status !== 'Active' ? ` — ${c.status}` : ''}`,
                    value: c.id,
                  }))}
                  {...convertForm.register('courseId', {
                    onChange: (e) => {
                      const chosen = courses.find((c) => c.id === e.target.value);
                      if (chosen) {
                        convertForm.setValue('initialPaymentAmount', String(chosen.fee));
                      }
                    },
                  })}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SelectField
                    label="Primary Instructor *"
                    options={instructors.map((i) => ({ label: i.name, value: i.id }))}
                    {...convertForm.register('instructorId')}
                  />
                  <SelectField
                    label="Training Vehicle *"
                    options={vehicles.map((v) => ({
                      label: `${v.name} (${v.transmission})`,
                      value: v.id,
                    }))}
                    {...convertForm.register('vehicleId')}
                  />
                  <InputField
                    label="Date of Birth *"
                    type="date"
                    error={convertForm.formState.errors.dateOfBirth?.message}
                    {...convertForm.register('dateOfBirth')}
                  />
                  <InputField
                    label="Pickup Location *"
                    error={convertForm.formState.errors.pickupLocation?.message}
                    {...convertForm.register('pickupLocation')}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1 border-t border-[#EAE5DC]">
                  <InputField
                    label="Emergency Contact"
                    placeholder="Full name (optional)"
                    {...convertForm.register('emergencyName')}
                  />
                  <InputField
                    label="Emergency Phone"
                    placeholder="+1 (555) ..."
                    {...convertForm.register('emergencyPhone')}
                  />
                </div>

                <div className="rounded-xl bg-white border border-[#EAE5DC] p-3 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#29242F] cursor-pointer">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#49365F]"
                      {...convertForm.register('createInitialInvoice')}
                    />
                    Create initial fee invoice
                  </label>
                  {createInvoice && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <InputField
                        label={`Amount (${formatCourseFee(selectedConvertCourse?.fee ?? 0, { currency: selectedConvertCourse?.currency ?? 'INR', pricingType: selectedConvertCourse?.pricingType })} fee)`}
                        type="number"
                        error={convertForm.formState.errors.initialPaymentAmount?.message}
                        {...convertForm.register('initialPaymentAmount')}
                      />
                      <SelectField
                        label="Method"
                        options={['Card', 'UPI', 'Cash'].map((m) => ({ label: m, value: m }))}
                        {...convertForm.register('initialPaymentMethod')}
                      />
                      <SelectField
                        label="Status"
                        options={['Pending', 'Paid'].map((s) => ({ label: s, value: s }))}
                        {...convertForm.register('initialPaymentStatus')}
                      />
                    </div>
                  )}
                </div>

                <Button type="submit" variant="primary" className="w-full">
                  <UserPlus className="h-4 w-4" /> Convert & Enroll Learner
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>

      <EnquiryFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        enquiry={enquiry}
      />
    </div>
  );
};
