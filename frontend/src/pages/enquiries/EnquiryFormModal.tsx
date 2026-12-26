import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle } from 'lucide-react';
import { Button, DatePicker, Input, Modal, Select, Textarea } from '@/components';
import type { Course, Enquiry, Learner, VehicleCategory } from '@/types/domain';
import { normalizePhone } from '@/utils/formatters';

const enquirySchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  phone: z
    .string()
    .min(10, 'Enter a valid 10-digit phone number')
    .refine((v) => normalizePhone(v).length >= 10, 'Enter at least 10 digits'),
  email: z.string().email('Valid email address is required'),
  address: z.string().min(4, 'Residential address is required'),
  pickupArea: z.string().min(2, 'Pickup locality is required'),
  desiredCourseId: z.string().min(1, 'Select an interested course'),
  preferredVehicle: z.enum(['Car (Manual)', 'Car (Automatic)', 'Scooter', 'Simulator']),
  preferredTimeSlot: z.string().min(3, 'Preferred time slot is required'),
  source: z.enum(['Walk-in', 'Phone Call', 'Website', 'WhatsApp', 'Referral']),
  nextFollowUp: z.string().min(4, 'Follow-up date is required'),
  hasLearnersLicence: z.boolean().optional(),
  femaleInstructorPreferred: z.boolean().optional(),
  notes: z.string().optional(),
});

export type EnquiryFormValues = z.infer<typeof enquirySchema>;

interface EnquiryFormModalProps {
  open: boolean;
  onClose: () => void;
  editingEnquiry: Enquiry | null;
  courses: Course[];
  existingEnquiries: Enquiry[];
  existingLearners: Learner[];
  onSave: (values: EnquiryFormValues) => void;
}

export function EnquiryFormModal({
  open,
  onClose,
  editingEnquiry,
  courses,
  existingEnquiries,
  existingLearners,
  onSave,
}: EnquiryFormModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
  });

  useEffect(() => {
    if (!open) return;
    if (editingEnquiry) {
      reset({
        name: editingEnquiry.name,
        phone: editingEnquiry.phone,
        email: editingEnquiry.email,
        address: editingEnquiry.address,
        pickupArea: editingEnquiry.pickupArea,
        desiredCourseId: editingEnquiry.desiredCourseId,
        preferredVehicle: editingEnquiry.preferredVehicle,
        preferredTimeSlot: editingEnquiry.preferredTimeSlot,
        source: editingEnquiry.source,
        nextFollowUp: editingEnquiry.nextFollowUp,
        hasLearnersLicence: editingEnquiry.hasLearnersLicence,
        femaleInstructorPreferred: editingEnquiry.femaleInstructorPreferred,
        notes: editingEnquiry.notes,
      });
    } else {
      reset({
        name: '',
        phone: '',
        email: '',
        address: '',
        pickupArea: '',
        desiredCourseId: courses[0]?.id ?? '',
        preferredVehicle: (courses[0]?.vehicleType ?? 'Car (Manual)') as VehicleCategory,
        preferredTimeSlot: '08:00 – 10:00',
        source: 'Phone Call',
        nextFollowUp: '2026-12-27',
        hasLearnersLicence: false,
        femaleInstructorPreferred: false,
        notes: '',
      });
    }
  }, [courses, editingEnquiry, open, reset]);

  const phoneValue = watch('phone') || '';
  const duplicateMatches = useMemo(() => {
    const norm = normalizePhone(phoneValue);
    if (norm.length < 10) return { enquiries: [], learners: [] };
    return {
      enquiries: existingEnquiries.filter(
        (e) => e.id !== editingEnquiry?.id && normalizePhone(e.phone) === norm
      ),
      learners: existingLearners.filter((l) => normalizePhone(l.phone) === norm),
    };
  }, [editingEnquiry?.id, existingEnquiries, existingLearners, phoneValue]);

  const hasDuplicateWarning =
    duplicateMatches.enquiries.length > 0 || duplicateMatches.learners.length > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingEnquiry ? `Edit Enquiry — ${editingEnquiry.name}` : 'Add New Enquiry'}
      subtitle={
        editingEnquiry
          ? 'Update prospect preferences, follow-up schedule, and notes.'
          : 'Capture prospect details from calls, walk-ins, WhatsApp, or website.'
      }
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="enquiry-modal-form" isLoading={isSubmitting}>
            {editingEnquiry ? 'Save Changes' : 'Save Enquiry'}
          </Button>
        </>
      }
    >
      <form
        id="enquiry-modal-form"
        onSubmit={handleSubmit(onSave)}
        className="space-y-4"
        noValidate
      >
        {hasDuplicateWarning && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-panel border border-status-warning/50 bg-status-warning-bg p-3 text-xs text-ink-primary"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-status-warning mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Matching phone number detected</p>
              <p className="mt-0.5 text-ink-secondary">
                {duplicateMatches.learners.length > 0 &&
                  `Existing learner: ${duplicateMatches.learners.map((l) => `${l.name} (${l.enrollmentCode})`).join(', ')}. `}
                {duplicateMatches.enquiries.length > 0 &&
                  `Existing enquiry: ${duplicateMatches.enquiries.map((e) => e.name).join(', ')}. `}
                Verify whether this is a family member before saving.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Full Name" required error={errors.name?.message} {...register('name')} />
          <Input
            label="Phone"
            type="tel"
            required
            placeholder="+91 98220 00000"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <Input
            label="Email"
            type="email"
            required
            error={errors.email?.message}
            {...register('email')}
          />
          <Select
            label="Enquiry Source"
            required
            error={errors.source?.message}
            options={[
              { label: 'Phone Call', value: 'Phone Call' },
              { label: 'Walk-in', value: 'Walk-in' },
              { label: 'Website', value: 'Website' },
              { label: 'WhatsApp', value: 'WhatsApp' },
              { label: 'Referral', value: 'Referral' },
            ]}
            {...register('source')}
          />
          <Input
            label="Address"
            required
            containerClassName="sm:col-span-2"
            placeholder="Street, apartment, locality, city"
            error={errors.address?.message}
            {...register('address')}
          />
          <Select
            label="Interested Course"
            required
            error={errors.desiredCourseId?.message}
            options={courses.map((c) => ({ label: c.name, value: c.id }))}
            {...register('desiredCourseId')}
          />
          <Select
            label="Preferred Vehicle"
            required
            error={errors.preferredVehicle?.message}
            options={[
              { label: 'Car (Manual)', value: 'Car (Manual)' },
              { label: 'Car (Automatic)', value: 'Car (Automatic)' },
              { label: 'Scooter', value: 'Scooter' },
              { label: 'Simulator', value: 'Simulator' },
            ]}
            {...register('preferredVehicle')}
          />
          <Input
            label="Preferred Time"
            required
            placeholder="e.g., 07:00 – 09:00"
            error={errors.preferredTimeSlot?.message}
            {...register('preferredTimeSlot')}
          />
          <Input
            label="Pickup Area"
            required
            placeholder="e.g., Kothrud"
            error={errors.pickupArea?.message}
            {...register('pickupArea')}
          />
          <DatePicker
            label="Follow-up Date"
            required
            error={errors.nextFollowUp?.message}
            {...register('nextFollowUp')}
          />
          <div className="flex flex-col justify-end gap-2 rounded-control border border-line bg-brand-cream-soft/60 px-3 py-2.5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-purple"
                {...register('hasLearnersLicence')}
              />
              <span>Already holds Learner’s Licence (LL)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-purple"
                {...register('femaleInstructorPreferred')}
              />
              <span>Prefers woman instructor</span>
            </label>
          </div>
          <Textarea
            label="Notes"
            containerClassName="sm:col-span-2"
            placeholder="Preferences, questions, or quotation notes..."
            {...register('notes')}
          />
        </div>
      </form>
    </Modal>
  );
}
