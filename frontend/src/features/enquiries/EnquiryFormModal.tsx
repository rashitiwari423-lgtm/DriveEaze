import React, { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Enquiry, EnquiryStatus } from '../../types';
import { findDuplicatePhoneRecord, isValidPhone } from '../../utils/domain';
import {
  Button,
  InputField,
  Modal,
  SelectField,
  TextareaField,
} from '../../components/common/UI';

const PREFERRED_TIME_OPTIONS = [
  'Morning (7–10 AM)',
  'Midday (10 AM–2 PM)',
  'Afternoon (2–5 PM)',
  'Evening (5–8 PM)',
  'Weekend Only',
  'Flexible',
];

const SOURCE_OPTIONS: Enquiry['source'][] = [
  'Website',
  'Referral',
  'Walk-in',
  'Social Media',
  'Phone',
];

const STATUS_OPTIONS: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Trial Scheduled',
  'Trial Completed',
  'Enrolled',
  'Lost',
];

const ASSIGNEE_OPTIONS = ['Alex Morgan', 'Maya Patel', 'Sarah Johnson', 'Liam Anderson'];

const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Full name is required (min 2 characters).'),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number is required.')
    .refine((val) => isValidPhone(val), 'Enter a valid phone number (7–15 digits).'),
  email: z
    .string()
    .trim()
    .refine(
      (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      'Enter a valid email address.',
    ),
  address: z.string().trim().optional(),
  interestedCourseId: z.string().min(1, 'Please select an interested course.'),
  preferredVehicle: z.string().optional(),
  preferredTime: z.string().optional(),
  source: z.enum(['Website', 'Referral', 'Walk-in', 'Social Media', 'Phone']),
  followUpDate: z.string().optional(),
  assignedTo: z.string().min(1, 'Please assign a staff member.'),
  status: z.enum([
    'New',
    'Contacted',
    'Trial Scheduled',
    'Trial Completed',
    'Enrolled',
    'Lost',
  ]),
  notes: z.string().optional(),
});

type EnquiryFormValues = z.infer<typeof enquirySchema>;

interface EnquiryFormModalProps {
  open: boolean;
  onClose: () => void;
  enquiry?: Enquiry | null;
  onSaved?: (saved: Enquiry) => void;
}

export const EnquiryFormModal: React.FC<EnquiryFormModalProps> = ({
  open,
  onClose,
  enquiry,
  onSaved,
}) => {
  const { courses, vehicles, enquiries, learners, addEnquiry, updateEnquiry } = useApp();
  const isEditing = Boolean(enquiry);

  const vehicleOptions = useMemo(
    () => [
      { label: 'Automatic (Preference)', value: 'Automatic' },
      { label: 'Manual (Preference)', value: 'Manual' },
      { label: 'Dual-Control EV (Preference)', value: 'Dual-Control EV' },
      ...vehicles.map((v) => ({
        label: `${v.name} — ${v.transmission}`,
        value: `${v.name} (${v.transmission})`,
      })),
    ],
    [vehicles],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      address: '',
      interestedCourseId: courses[0]?.id ?? '',
      preferredVehicle: 'Automatic',
      preferredTime: 'Morning (7–10 AM)',
      source: 'Website',
      followUpDate: '',
      assignedTo: 'Maya Patel',
      status: 'New',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (enquiry) {
      reset({
        name: enquiry.name,
        phone: enquiry.phone,
        email: enquiry.email ?? '',
        address: enquiry.address ?? '',
        interestedCourseId: enquiry.interestedCourseId || courses[0]?.id || '',
        preferredVehicle: enquiry.preferredVehicle ?? 'Automatic',
        preferredTime: enquiry.preferredTime ?? 'Flexible',
        source: enquiry.source,
        followUpDate: enquiry.followUpDate ?? '',
        assignedTo: enquiry.assignedTo || 'Maya Patel',
        status: enquiry.status,
        notes: enquiry.notes ?? '',
      });
    } else {
      reset({
        name: '',
        phone: '',
        email: '',
        address: '',
        interestedCourseId: courses[0]?.id ?? '',
        preferredVehicle: 'Automatic',
        preferredTime: 'Morning (7–10 AM)',
        source: 'Website',
        followUpDate: '',
        assignedTo: 'Maya Patel',
        status: 'New',
        notes: '',
      });
    }
  }, [open, enquiry, courses, reset]);

  const watchedPhone = watch('phone');

  const duplicateEnquiry = useMemo(
    () =>
      watchedPhone && isValidPhone(watchedPhone)
        ? findDuplicatePhoneRecord(watchedPhone, enquiries, enquiry?.id)
        : null,
    [watchedPhone, enquiries, enquiry?.id],
  );

  const duplicateLearner = useMemo(
    () =>
      watchedPhone && isValidPhone(watchedPhone)
        ? findDuplicatePhoneRecord(
            watchedPhone,
            learners,
            enquiry?.convertedLearnerId,
          )
        : null,
    [watchedPhone, learners, enquiry?.convertedLearnerId],
  );

  const onSubmit = (values: EnquiryFormValues) => {
    if (duplicateEnquiry) {
      setError('phone', {
        type: 'manual',
        message: `Phone already exists on enquiry for ${duplicateEnquiry.name} (${duplicateEnquiry.status}).`,
      });
      return;
    }

    if (duplicateLearner) {
      setError('phone', {
        type: 'manual',
        message: `Phone already belongs to enrolled learner ${duplicateLearner.name}${duplicateLearner.learnerCode ? ` (${duplicateLearner.learnerCode})` : ''}.`,
      });
      return;
    }

    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      address: values.address?.trim() || undefined,
      interestedCourseId: values.interestedCourseId,
      preferredVehicle: values.preferredVehicle || undefined,
      preferredTime: values.preferredTime || undefined,
      source: values.source,
      followUpDate: values.followUpDate || undefined,
      assignedTo: values.assignedTo,
      status: values.status,
      notes: values.notes?.trim() ?? '',
    };

    if (enquiry) {
      updateEnquiry(enquiry.id, payload);
      onSaved?.({ ...enquiry, ...payload });
    } else {
      const created = addEnquiry(payload);
      onSaved?.(created);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Enquiry' : 'Add New Enquiry'}
      subtitle={
        isEditing
          ? `Update contact details, preferences, and follow-up plan for ${enquiry?.name}.`
          : 'Capture a new prospective learner lead with duplicate phone protection.'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {(duplicateEnquiry || duplicateLearner) && !errors.phone && (
          <div className="flex items-start gap-2.5 rounded-xl bg-[#FCECD2] border border-[#E7A943]/40 p-3 text-xs text-[#8F5B0F]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">Duplicate phone detected: </strong>
              {duplicateLearner
                ? `Already registered to learner ${duplicateLearner.name}.`
                : `Already logged on an active enquiry for ${duplicateEnquiry?.name}.`}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <InputField
            label="Full Name *"
            placeholder="e.g. Lucas Meyer"
            error={errors.name?.message}
            {...register('name')}
          />
          <InputField
            label="Phone Number *"
            placeholder="+1 (555) 000-0000"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <InputField
            label="Email Address"
            type="email"
            placeholder="lead@mail.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <SelectField
            label="Interested Course *"
            error={errors.interestedCourseId?.message}
            options={courses.map((c) => ({
              label: `${c.name} (${c.code})`,
              value: c.id,
            }))}
            {...register('interestedCourseId')}
          />
          <SelectField
            label="Preferred Vehicle"
            options={vehicleOptions}
            {...register('preferredVehicle')}
          />
          <SelectField
            label="Preferred Time"
            options={PREFERRED_TIME_OPTIONS.map((t) => ({ label: t, value: t }))}
            {...register('preferredTime')}
          />
          <SelectField
            label="Enquiry Source *"
            error={errors.source?.message}
            options={SOURCE_OPTIONS.map((s) => ({ label: s, value: s }))}
            {...register('source')}
          />
          <InputField
            label="Follow-up Date"
            type="date"
            error={errors.followUpDate?.message}
            {...register('followUpDate')}
          />
          <SelectField
            label="Assigned Staff *"
            error={errors.assignedTo?.message}
            options={ASSIGNEE_OPTIONS.map((a) => ({ label: a, value: a }))}
            {...register('assignedTo')}
          />
          {isEditing && (
            <SelectField
              label="Status"
              options={STATUS_OPTIONS.map((s) => ({ label: s, value: s }))}
              {...register('status')}
            />
          )}
        </div>

        <InputField
          label="Address"
          placeholder="Street address, apartment, neighborhood"
          error={errors.address?.message}
          {...register('address')}
        />

        <TextareaField
          label="Notes"
          placeholder="Preferred pickup notes, schedule constraints, referral details..."
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EAE5DC] pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Save Enquiry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
