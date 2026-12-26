import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle } from 'lucide-react';
import { Button, DatePicker, Input, Modal, Select } from '@/components';
import type { Course, Instructor, Learner, LearnerStatus, VehicleCategory } from '@/types/domain';
import { formatCurrency, normalizePhone } from '@/utils/formatters';

const learnerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  dateOfBirth: z.string().min(4, 'Date of birth is required'),
  phone: z
    .string()
    .min(10, 'Valid phone number is required')
    .refine((v) => normalizePhone(v).length >= 10, 'Enter at least 10 digits'),
  email: z.string().email('Valid email address is required'),
  address: z.string().min(4, 'Residential address is required'),
  pickupAddress: z.string().min(3, 'Pickup location is required'),
  emergencyContact: z.string().min(6, 'Emergency contact is required'),
  courseId: z.string().min(1, 'Select a course'),
  enrollmentDate: z.string().min(4, 'Enrollment date is required'),
  preferredVehicleType: z.enum(['Car (Manual)', 'Car (Automatic)', 'Scooter', 'Simulator']),
  assignedInstructorId: z.string().min(1, 'Assign an instructor'),
  amountPaid: z.coerce.number().min(0, 'Amount cannot be negative'),
  status: z.enum(['Active', 'Frozen', 'Completed', 'Awaiting Activation']),
});

export type LearnerFormValues = z.infer<typeof learnerSchema>;

interface LearnerFormModalProps {
  open: boolean;
  onClose: () => void;
  editingLearner: Learner | null;
  courses: Course[];
  instructors: Instructor[];
  existingLearners: Learner[];
  onSave: (values: LearnerFormValues, initialDocs: { idProof: boolean; addressProof: boolean; photo: boolean }) => void;
}

export function LearnerFormModal({
  open,
  onClose,
  editingLearner,
  courses,
  instructors,
  existingLearners,
  onSave,
}: LearnerFormModalProps) {
  const [confirmSharedPhone, setConfirmSharedPhone] = useState(false);
  const [docIdProof, setDocIdProof] = useState(true);
  const [docAddressProof, setDocAddressProof] = useState(true);
  const [docPhoto, setDocPhoto] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<LearnerFormValues>({
    resolver: zodResolver(learnerSchema),
  });

  useEffect(() => {
    if (!open) return;
    setConfirmSharedPhone(false);
    if (editingLearner) {
      reset({
        name: editingLearner.name,
        dateOfBirth: editingLearner.dateOfBirth,
        phone: editingLearner.phone,
        email: editingLearner.email,
        address: editingLearner.address,
        pickupAddress: editingLearner.pickupAddress,
        emergencyContact: editingLearner.emergencyContact,
        courseId: editingLearner.courseId,
        enrollmentDate: editingLearner.enrollmentDate,
        preferredVehicleType: editingLearner.preferredVehicleType,
        assignedInstructorId: editingLearner.assignedInstructorId,
        amountPaid: editingLearner.amountPaid,
        status: editingLearner.status,
      });
    } else {
      setDocIdProof(true);
      setDocAddressProof(true);
      setDocPhoto(true);
      reset({
        name: '',
        dateOfBirth: '2002-01-15',
        phone: '',
        email: '',
        address: '',
        pickupAddress: '',
        emergencyContact: '',
        courseId: courses[0]?.id ?? '',
        enrollmentDate: '2026-12-26',
        preferredVehicleType: (courses[0]?.vehicleType ?? 'Car (Manual)') as VehicleCategory,
        assignedInstructorId: instructors[0]?.id ?? '',
        amountPaid: 3500,
        status: 'Active',
      });
    }
  }, [courses, editingLearner, instructors, open, reset]);

  const phoneVal = watch('phone') || '';
  const duplicateLearners = useMemo(() => {
    const norm = normalizePhone(phoneVal);
    if (norm.length < 10) return [];
    return existingLearners.filter(
      (l) => l.id !== editingLearner?.id && normalizePhone(l.phone) === norm
    );
  }, [editingLearner?.id, existingLearners, phoneVal]);

  const needsPhoneConfirmation = duplicateLearners.length > 0 && !confirmSharedPhone;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingLearner ? `Edit Learner — ${editingLearner.name}` : 'Enroll New Learner'}
      subtitle="Course entitlements, fee snapshot, and credit ledger are linked to this enrollment."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="learner-modal-form" disabled={needsPhoneConfirmation}>
            {editingLearner ? 'Save Changes' : 'Create Learner Enrollment'}
          </Button>
        </>
      }
    >
      <form
        id="learner-modal-form"
        onSubmit={handleSubmit((values) =>
          onSave(values, { idProof: docIdProof, addressProof: docAddressProof, photo: docPhoto })
        )}
        className="space-y-4"
        noValidate
      >
        {duplicateLearners.length > 0 && (
          <div
            role="alert"
            className="rounded-panel border border-status-warning/50 bg-status-warning-bg p-3 text-xs space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-status-warning mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-ink-primary">Duplicate phone number detected</p>
                <p className="mt-0.5 text-ink-secondary">
                  Already used by:{' '}
                  {duplicateLearners.map((l) => `${l.name} (${l.enrollmentCode})`).join(', ')}. Family
                  members may share a phone if confirmed below.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2 font-medium text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={confirmSharedPhone}
                onChange={(e) => setConfirmSharedPhone(e.target.checked)}
                className="h-4 w-4 accent-brand-purple"
              />
              <span>Confirm shared / family phone number</span>
            </label>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Full Name" required error={errors.name?.message} {...register('name')} />
          <DatePicker
            label="Date of Birth"
            required
            error={errors.dateOfBirth?.message}
            {...register('dateOfBirth')}
          />
          <Input
            label="Phone"
            type="tel"
            required
            placeholder="+91 98220 00000"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <Input label="Email" type="email" required error={errors.email?.message} {...register('email')} />
          <Input
            label="Address"
            required
            containerClassName="sm:col-span-2"
            error={errors.address?.message}
            {...register('address')}
          />
          <Input
            label="Pickup Location"
            required
            error={errors.pickupAddress?.message}
            {...register('pickupAddress')}
          />
          <Input
            label="Emergency Contact"
            required
            placeholder="Name & phone"
            error={errors.emergencyContact?.message}
            {...register('emergencyContact')}
          />
          <Select
            label="Course"
            required
            error={errors.courseId?.message}
            options={courses.map((c) => ({
              label: `${c.name} (${formatCurrency(c.fee)} • ${c.totalLessons} lessons)`,
              value: c.id,
            }))}
            {...register('courseId')}
          />
          <DatePicker
            label="Enrollment Date"
            required
            error={errors.enrollmentDate?.message}
            {...register('enrollmentDate')}
          />
          <Select
            label="Vehicle Preference"
            required
            error={errors.preferredVehicleType?.message}
            options={[
              { label: 'Car (Manual)', value: 'Car (Manual)' },
              { label: 'Car (Automatic)', value: 'Car (Automatic)' },
              { label: 'Scooter', value: 'Scooter' },
              { label: 'Simulator', value: 'Simulator' },
            ]}
            {...register('preferredVehicleType')}
          />
          <Select
            label="Assigned Instructor"
            required
            error={errors.assignedInstructorId?.message}
            options={instructors.map((i) => ({ label: i.name, value: i.id }))}
            {...register('assignedInstructorId')}
          />
          <Input
            label="Initial / Paid Amount (₹)"
            type="number"
            min={0}
            error={errors.amountPaid?.message}
            helperText="Partial deposit activates enrollment immediately."
            {...register('amountPaid')}
          />
          {editingLearner && (
            <Select
              label="Account Status"
              value={watch('status')}
              options={(
                ['Active', 'Frozen', 'Completed', 'Awaiting Activation'] as LearnerStatus[]
              ).map((s) => ({ label: s, value: s }))}
              {...register('status')}
            />
          )}
        </div>

        {!editingLearner && (
          <fieldset className="rounded-panel border border-line bg-brand-cream-soft/65 p-3.5 text-xs">
            <legend className="px-1 font-semibold text-ink-primary">Documents Collected at Onboarding</legend>
            <div className="mt-1 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={docIdProof}
                  onChange={(e) => setDocIdProof(e.target.checked)}
                  className="h-4 w-4 accent-brand-purple"
                />
                <span>ID Proof (Aadhaar / Passport)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={docAddressProof}
                  onChange={(e) => setDocAddressProof(e.target.checked)}
                  className="h-4 w-4 accent-brand-purple"
                />
                <span>Address Proof</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={docPhoto}
                  onChange={(e) => setDocPhoto(e.target.checked)}
                  className="h-4 w-4 accent-brand-purple"
                />
                <span>Passport Photograph</span>
              </label>
            </div>
          </fieldset>
        )}
      </form>
    </Modal>
  );
}
