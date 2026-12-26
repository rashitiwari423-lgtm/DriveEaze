import React, { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CourseStatus, Learner, PaymentMethod, TransmissionType } from '../../types';
import {
  canEnrollInCourse,
  findDuplicatePhoneRecord,
  formatCourseFee,
  isValidPhone,
} from '../../utils/domain';
import { TODAY_ISO } from '../../services/mockData';
import {
  Button,
  InputField,
  Modal,
  SelectField,
  TextareaField,
} from '../../components/common/UI';

const COURSE_STATUS_OPTIONS: CourseStatus[] = [
  'Active',
  'Freeze Requested',
  'Frozen',
  'Completed',
];

const VEHICLE_PREF_OPTIONS: TransmissionType[] = ['Automatic', 'Manual', 'Dual-Control EV'];

const learnerSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required (min 2 characters).'),
  dateOfBirth: z.string().min(1, 'Date of birth is required.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number is required.')
    .refine((val) => isValidPhone(val), 'Enter a valid phone number (7–15 digits).'),
  email: z.string().trim().email('Enter a valid email address.'),
  address: z.string().trim().min(3, 'Address is required.'),
  emergencyName: z.string().trim().optional(),
  emergencyPhone: z
    .string()
    .trim()
    .refine((val) => !val || isValidPhone(val), 'Enter a valid emergency phone number.'),
  emergencyRelationship: z.string().trim().optional(),
  courseId: z.string().min(1, 'Please select a course.'),
  enrollmentDate: z.string().min(1, 'Enrollment date is required.'),
  instructorId: z.string().min(1, 'Assign a primary instructor.'),
  vehiclePreference: z.enum(['Automatic', 'Manual', 'Dual-Control EV']),
  vehicleId: z.string().min(1, 'Assign a training vehicle.'),
  pickupLocation: z.string().trim().min(2, 'Enter a pickup location.'),
  licenceNumber: z.string().trim().min(3, 'Enter learner licence number or temp ID.'),
  courseStatus: z.enum(['Active', 'Freeze Requested', 'Frozen', 'Completed']),
  notes: z.string().optional(),
  createInitialInvoice: z.boolean(),
  initialPaymentAmount: z
    .string()
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, 'Enter a valid amount.'),
  initialPaymentMethod: z.enum(['Card', 'UPI', 'Cash']),
  initialPaymentStatus: z.enum(['Pending', 'Paid']),
});

type LearnerFormValues = z.infer<typeof learnerSchema>;

interface LearnerFormModalProps {
  open: boolean;
  onClose: () => void;
  learner?: Learner | null;
  onSaved?: (saved: Learner) => void;
}

export const LearnerFormModal: React.FC<LearnerFormModalProps> = ({
  open,
  onClose,
  learner,
  onSaved,
}) => {
  const {
    courses,
    instructors,
    vehicles,
    learners,
    addLearner,
    updateLearner,
    addPayment,
  } = useApp();
  const isEditing = Boolean(learner);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LearnerFormValues>({
    resolver: zodResolver(learnerSchema),
    defaultValues: {
      name: '',
      dateOfBirth: '2003-05-15',
      phone: '',
      email: '',
      address: '',
      emergencyName: '',
      emergencyPhone: '',
      emergencyRelationship: 'Parent',
      courseId: courses[0]?.id ?? '',
      enrollmentDate: TODAY_ISO,
      instructorId: instructors[0]?.id ?? '',
      vehiclePreference:
        courses[0]?.vehicleType === 'Manual' ||
        courses[0]?.vehicleType === 'Automatic' ||
        courses[0]?.vehicleType === 'Dual-Control EV'
          ? courses[0].vehicleType
          : 'Automatic',
      vehicleId: vehicles[0]?.id ?? '',
      pickupLocation: 'Main Branch',
      licenceNumber: '',
      courseStatus: 'Active',
      notes: '',
      createInitialInvoice: true,
      initialPaymentAmount: String(courses[0]?.fee ?? 0),
      initialPaymentMethod: 'Card',
      initialPaymentStatus: 'Pending',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (learner) {
      reset({
        name: learner.name,
        dateOfBirth: learner.dateOfBirth,
        phone: learner.phone,
        email: learner.email,
        address: learner.address,
        emergencyName: learner.emergencyContact?.name ?? '',
        emergencyPhone: learner.emergencyContact?.phone ?? '',
        emergencyRelationship: learner.emergencyContact?.relationship ?? 'Parent',
        courseId: learner.courseId,
        enrollmentDate: learner.enrollmentDate,
        instructorId: learner.instructorId,
        vehiclePreference: learner.vehiclePreference ?? 'Automatic',
        vehicleId: learner.vehicleId,
        pickupLocation: learner.pickupLocation ?? learner.address,
        licenceNumber: learner.licence.licenceNumber,
        courseStatus: learner.courseStatus,
        notes: learner.notes ?? '',
        createInitialInvoice: false,
        initialPaymentAmount: '0',
        initialPaymentMethod: 'Card',
        initialPaymentStatus: 'Pending',
      });
    } else {
      const defaultCourse = courses[0];
      reset({
        name: '',
        dateOfBirth: '2003-05-15',
        phone: '',
        email: '',
        address: '',
        emergencyName: '',
        emergencyPhone: '',
        emergencyRelationship: 'Parent',
        courseId: defaultCourse?.id ?? '',
        enrollmentDate: TODAY_ISO,
        instructorId: instructors[0]?.id ?? '',
        vehiclePreference:
          defaultCourse?.vehicleType === 'Manual' ||
          defaultCourse?.vehicleType === 'Automatic' ||
          defaultCourse?.vehicleType === 'Dual-Control EV'
            ? defaultCourse.vehicleType
            : 'Automatic',
        vehicleId: vehicles[0]?.id ?? '',
        pickupLocation: 'Main Branch',
        licenceNumber: `LL-2026-${Math.floor(10000 + Math.random() * 89999)}`,
        courseStatus: 'Active',
        notes: '',
        createInitialInvoice: true,
        initialPaymentAmount: String(defaultCourse?.fee ?? 0),
        initialPaymentMethod: 'Card',
        initialPaymentStatus: 'Pending',
      });
    }
  }, [open, learner, courses, instructors, vehicles, reset]);

  const watchedPhone = watch('phone');
  const createInvoice = watch('createInitialInvoice');
  const selectedCourseId = watch('courseId');
  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  const duplicateLearner = useMemo(
    () =>
      watchedPhone && isValidPhone(watchedPhone)
        ? findDuplicatePhoneRecord(watchedPhone, learners, learner?.id)
        : null,
    [watchedPhone, learners, learner?.id],
  );

  const onSubmit = (values: LearnerFormValues) => {
    if (duplicateLearner) {
      setError('phone', {
        type: 'manual',
        message: `Phone already belongs to learner ${duplicateLearner.name}${duplicateLearner.learnerCode ? ` (${duplicateLearner.learnerCode})` : ''}.`,
      });
      return;
    }

    const course = courses.find((c) => c.id === values.courseId) ?? courses[0];
    if (!learner || course.id !== learner.courseId) {
      const courseCheck = canEnrollInCourse(course);
      if (!courseCheck.allowed) {
        setError('courseId', {
          type: 'manual',
          message: courseCheck.reason ?? 'Selected course is inactive.',
        });
        return;
      }
    }
    const emergencyContact =
      values.emergencyName?.trim() && values.emergencyPhone?.trim()
        ? {
            name: values.emergencyName.trim(),
            phone: values.emergencyPhone.trim(),
            relationship: values.emergencyRelationship?.trim() || 'Emergency Contact',
          }
        : undefined;

    if (learner) {
      const patch: Partial<Learner> = {
        name: values.name.trim(),
        dateOfBirth: values.dateOfBirth,
        phone: values.phone.trim(),
        email: values.email.trim(),
        address: values.address.trim(),
        emergencyContact,
        courseId: course.id,
        totalLessons: course.id !== learner.courseId ? course.totalLessons : learner.totalLessons,
        enrollmentDate: values.enrollmentDate,
        instructorId: values.instructorId,
        vehiclePreference: values.vehiclePreference,
        vehicleId: values.vehicleId,
        pickupLocation: values.pickupLocation.trim(),
        courseStatus: values.courseStatus,
        notes: values.notes?.trim() ?? '',
        licence: {
          ...learner.licence,
          licenceNumber: values.licenceNumber.trim(),
          category:
            course.vehicleType === 'Manual'
              ? 'LMV Manual'
              : course.vehicleType === 'Dual-Control EV'
                ? 'LMV Electric'
                : 'LMV Non-Transport',
        },
      };
      updateLearner(learner.id, patch);
      onSaved?.({ ...learner, ...patch });
    } else {
      const created = addLearner({
        name: values.name.trim(),
        dateOfBirth: values.dateOfBirth,
        phone: values.phone.trim(),
        email: values.email.trim(),
        address: values.address.trim(),
        emergencyContact,
        courseId: course.id,
        instructorId: values.instructorId,
        vehiclePreference: values.vehiclePreference,
        vehicleId: values.vehicleId,
        pickupLocation: values.pickupLocation.trim(),
        enrollmentDate: values.enrollmentDate,
        totalLessons: course.totalLessons,
        courseStatus: 'Active',
        licence: {
          licenceNumber: values.licenceNumber.trim(),
          category:
            course.vehicleType === 'Manual'
              ? 'LMV Manual'
              : course.vehicleType === 'Dual-Control EV'
                ? 'LMV Electric'
                : 'LMV Non-Transport',
          issueDate: TODAY_ISO,
          expiryDate: '2027-06-25',
          testEligible: false,
          rtoResult: 'Not Scheduled',
        },
        notes: values.notes?.trim() ?? '',
      });

      if (values.createInitialInvoice && Number(values.initialPaymentAmount) > 0) {
        addPayment({
          learnerId: created.id,
          courseId: course.id,
          amount: Number(values.initialPaymentAmount),
          date: values.enrollmentDate,
          method: values.initialPaymentMethod as PaymentMethod,
          status: values.initialPaymentStatus,
          reference: `ENR-${created.learnerCode ?? created.id.slice(-4)}`,
          notes: `Enrollment invoice for ${course.name}`,
        });
      }

      onSaved?.(created);
    }

    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Learner Profile' : 'Add New Learner'}
      subtitle={
        isEditing
          ? `Update details and enrollment assignment for ${learner?.name} (${learner?.learnerCode ?? ''}).`
          : 'Enroll a new learner with validated contact, emergency, and course details.'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {duplicateLearner && !errors.phone && (
          <div className="flex items-start gap-2.5 rounded-xl bg-[#FCECD2] border border-[#E7A943]/40 p-3 text-xs text-[#8F5B0F]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">Duplicate phone detected: </strong>
              Already assigned to {duplicateLearner.name} (
              {duplicateLearner.learnerCode || 'Existing Learner'}).
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#705987]">
            Personal Information
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <InputField
              label="Full Name *"
              placeholder="e.g. Rohan Mehta"
              error={errors.name?.message}
              {...register('name')}
            />
            <InputField
              label="Date of Birth *"
              type="date"
              error={errors.dateOfBirth?.message}
              {...register('dateOfBirth')}
            />
            <InputField
              label="Phone Number *"
              placeholder="+1 (555) 000-0000"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <InputField
              label="Email Address *"
              type="email"
              placeholder="rohan@mail.com"
              error={errors.email?.message}
              {...register('email')}
            />
          </div>
          <InputField
            label="Address *"
            placeholder="Street address, apartment, district"
            error={errors.address?.message}
            {...register('address')}
          />
        </div>

        <div className="space-y-3 border-t border-[#EAE5DC] pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#705987]">
            Emergency Contact
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <InputField
              label="Contact Name"
              placeholder="Full name"
              error={errors.emergencyName?.message}
              {...register('emergencyName')}
            />
            <InputField
              label="Contact Phone"
              placeholder="+1 (555) ..."
              error={errors.emergencyPhone?.message}
              {...register('emergencyPhone')}
            />
            <InputField
              label="Relationship"
              placeholder="e.g. Mother, Spouse"
              error={errors.emergencyRelationship?.message}
              {...register('emergencyRelationship')}
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-[#EAE5DC] pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#705987]">
            Course & Assignment
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <SelectField
              label="Course *"
              error={errors.courseId?.message}
              options={courses.map((c) => ({
                label: `${c.name} (${formatCourseFee(c.fee, { currency: c.currency ?? 'INR', pricingType: c.pricingType })})${c.status !== 'Active' ? ` — ${c.status}` : ''}`,
                value: c.id,
              }))}
              {...register('courseId', {
                onChange: (e) => {
                  const chosen = courses.find((c) => c.id === e.target.value);
                  if (chosen && !isEditing) {
                    setValue('initialPaymentAmount', String(chosen.fee));
                    if (
                      chosen.vehicleType === 'Manual' ||
                      chosen.vehicleType === 'Automatic' ||
                      chosen.vehicleType === 'Dual-Control EV'
                    ) {
                      setValue('vehiclePreference', chosen.vehicleType);
                    }
                  }
                },
              })}
            />
            <InputField
              label="Enrollment Date *"
              type="date"
              error={errors.enrollmentDate?.message}
              {...register('enrollmentDate')}
            />
            <SelectField
              label="Vehicle Preference *"
              options={VEHICLE_PREF_OPTIONS.map((v) => ({ label: v, value: v }))}
              {...register('vehiclePreference')}
            />
            <SelectField
              label="Assigned Vehicle *"
              error={errors.vehicleId?.message}
              options={vehicles.map((v) => ({
                label: `${v.name} (${v.transmission})`,
                value: v.id,
              }))}
              {...register('vehicleId')}
            />
            <SelectField
              label="Primary Instructor *"
              error={errors.instructorId?.message}
              options={instructors.map((i) => ({ label: i.name, value: i.id }))}
              {...register('instructorId')}
            />
            <InputField
              label="Pickup Location *"
              placeholder="e.g. Main Branch or Maple Ave"
              error={errors.pickupLocation?.message}
              {...register('pickupLocation')}
            />
            <InputField
              label="Learner Licence Number *"
              error={errors.licenceNumber?.message}
              {...register('licenceNumber')}
            />
            {isEditing && (
              <SelectField
                label="Account Status"
                options={COURSE_STATUS_OPTIONS.map((s) => ({ label: s, value: s }))}
                {...register('courseStatus')}
              />
            )}
          </div>
        </div>

        {!isEditing && (
          <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#29242F] cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#49365F]"
                {...register('createInitialInvoice')}
              />
              Generate initial course fee invoice
            </label>
            {createInvoice && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <InputField
                  label={`Amount (${formatCourseFee(selectedCourse?.fee ?? 0, { currency: selectedCourse?.currency ?? 'INR', pricingType: selectedCourse?.pricingType })} fee)`}
                  type="number"
                  error={errors.initialPaymentAmount?.message}
                  {...register('initialPaymentAmount')}
                />
                <SelectField
                  label="Method"
                  options={['Card', 'UPI', 'Cash'].map((m) => ({ label: m, value: m }))}
                  {...register('initialPaymentMethod')}
                />
                <SelectField
                  label="Status"
                  options={['Pending', 'Paid'].map((s) => ({ label: s, value: s }))}
                  {...register('initialPaymentStatus')}
                />
              </div>
            )}
          </div>
        )}

        <TextareaField
          label="Notes"
          placeholder="Learning goals, scheduling preferences, prior driving experience..."
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EAE5DC] pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Learner'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
