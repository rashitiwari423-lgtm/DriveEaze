import React, { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Course, CoursePricingType, CourseVehicleType } from '../../types';
import { formatCourseFee, getCourseEnrollmentBreakdown } from '../../utils/domain';
import {
  Button,
  InputField,
  Modal,
  SelectField,
  TextareaField,
} from '../../components/common/UI';

const VEHICLE_TYPES: CourseVehicleType[] = [
  'Two-Wheeler',
  'Automatic',
  'Manual',
  'Dual-Control EV',
];

const courseSchema = z.object({
  name: z.string().trim().min(2, 'Course name is required (min 2 characters).'),
  code: z.string().trim().min(2, 'Course code is required (e.g. CAR-20).'),
  description: z.string().trim().min(10, 'Provide a clear course description (min 10 characters).'),
  pricingType: z.enum(['Package', 'Per Lesson']),
  fee: z
    .string()
    .trim()
    .min(1, 'Course fee is required.')
    .refine(
      (v) => !Number.isNaN(Number(v)) && Number(v) >= 0,
      'Course fee must be non-negative (0 or greater).',
    ),
  totalLessons: z
    .string()
    .trim()
    .min(1, 'Total lessons is required.')
    .refine(
      (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 100,
      'Enter a valid whole number of lessons (1–100).',
    ),
  lessonMinutes: z
    .string()
    .trim()
    .min(1, 'Lesson duration is required.')
    .refine(
      (v) => Number.isInteger(Number(v)) && Number(v) >= 15 && Number(v) <= 240,
      'Duration must be between 15 and 240 minutes.',
    ),
  durationWeeks: z
    .string()
    .trim()
    .min(1, 'Course duration is required.')
    .refine(
      (v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 52,
      'Duration must be 1–52 weeks.',
    ),
  vehicleType: z.enum(['Two-Wheeler', 'Automatic', 'Manual', 'Dual-Control EV']),
  theoryClasses: z
    .string()
    .refine(
      (v) => Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 30,
      'Enter 0–30 theory classes.',
    ),
  simulatorSessions: z
    .string()
    .refine(
      (v) => Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 20,
      'Enter 0–20 simulator sessions.',
    ),
  licenceAssistance: z.boolean(),
  pickupAvailable: z.boolean(),
  status: z.enum(['Active', 'Inactive']),
  feeChangeNote: z.string().optional(),
});

type CourseFormValues = z.infer<typeof courseSchema>;

interface CourseFormModalProps {
  open: boolean;
  onClose: () => void;
  course?: Course | null;
  onSaved?: (saved: Course) => void;
}

export const CourseFormModal: React.FC<CourseFormModalProps> = ({
  open,
  onClose,
  course,
  onSaved,
}) => {
  const { learners, addCourse, updateCourse } = useApp();
  const isEditing = Boolean(course);

  const enrollmentStats = useMemo(
    () => (course ? getCourseEnrollmentBreakdown(course.id, learners) : null),
    [course, learners],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CourseFormValues>({
    resolver: zodResolver(courseSchema),
    defaultValues: {
      name: '',
      code: '',
      description: '',
      pricingType: 'Package',
      fee: '7500',
      totalLessons: '20',
      lessonMinutes: '60',
      durationWeeks: '4',
      vehicleType: 'Automatic',
      theoryClasses: '2',
      simulatorSessions: '1',
      licenceAssistance: false,
      pickupAvailable: true,
      status: 'Active',
      feeChangeNote: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (course) {
      reset({
        name: course.name,
        code: course.code,
        description: course.description,
        pricingType: (course.pricingType ?? 'Package') as CoursePricingType,
        fee: String(course.fee),
        totalLessons: String(course.totalLessons),
        lessonMinutes: String(course.lessonMinutes),
        durationWeeks: String(course.durationWeeks),
        vehicleType: course.vehicleType,
        theoryClasses: String(course.theoryClasses ?? 0),
        simulatorSessions: String(course.simulatorSessions ?? 0),
        licenceAssistance: Boolean(course.licenceAssistance),
        pickupAvailable: Boolean(course.pickupAvailable),
        status: course.status === 'Active' ? 'Active' : 'Inactive',
        feeChangeNote: '',
      });
    } else {
      reset({
        name: '',
        code: '',
        description: '',
        pricingType: 'Package',
        fee: '7500',
        totalLessons: '20',
        lessonMinutes: '60',
        durationWeeks: '4',
        vehicleType: 'Automatic',
        theoryClasses: '2',
        simulatorSessions: '1',
        licenceAssistance: false,
        pickupAvailable: true,
        status: 'Active',
        feeChangeNote: '',
      });
    }
  }, [open, course, reset]);

  const watchedFee = watch('fee');
  const watchedPricingType = watch('pricingType');
  const priceChanged = isEditing && course && Number(watchedFee) !== course.fee && !Number.isNaN(Number(watchedFee));

  const onSubmit = (values: CourseFormValues) => {
    const payload = {
      name: values.name.trim(),
      code: values.code.trim().toUpperCase(),
      description: values.description.trim(),
      pricingType: values.pricingType as CoursePricingType,
      currency: 'INR' as const,
      fee: Number(values.fee),
      totalLessons: Number(values.totalLessons),
      lessonMinutes: Number(values.lessonMinutes),
      durationWeeks: Number(values.durationWeeks),
      vehicleType: values.vehicleType as CourseVehicleType,
      theoryClasses: Number(values.theoryClasses),
      simulatorSessions: Number(values.simulatorSessions),
      licenceAssistance: values.licenceAssistance,
      pickupAvailable: values.pickupAvailable,
      status: values.status,
    };

    if (course) {
      updateCourse(course.id, payload, values.feeChangeNote);
      onSaved?.({ ...course, ...payload });
    } else {
      const created = addCourse(payload);
      onSaved?.(created);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Course' : 'Add New Course'}
      subtitle={
        isEditing
          ? `Update curriculum, pricing, and inclusions for ${course?.name}.`
          : 'Configure a new training package or per-lesson refresher course.'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <InputField
              label="Course Name *"
              placeholder="e.g. Car Learner, Two-Wheeler, Refresher"
              error={errors.name?.message}
              {...register('name')}
            />
          </div>
          <InputField
            label="Course Code *"
            placeholder="e.g. CAR-20"
            error={errors.code?.message}
            {...register('code')}
          />
        </div>

        <TextareaField
          label="Course Description *"
          rows={2}
          placeholder="Outline skills covered, road conditions, and ideal learner profile..."
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="space-y-3 border-t border-[#EAE5DC] pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#705987]">
            Pricing & Format
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <SelectField
              label="Pricing Model *"
              options={[
                { label: 'Package Fee', value: 'Package' },
                { label: 'Per Lesson (Refresher)', value: 'Per Lesson' },
              ]}
              {...register('pricingType', {
                onChange: (e) => {
                  if (e.target.value === 'Per Lesson' && !isEditing) {
                    setValue('totalLessons', '1');
                    setValue('durationWeeks', '1');
                  }
                },
              })}
            />
            <InputField
              label={
                watchedPricingType === 'Per Lesson'
                  ? 'Fee per Lesson (₹) *'
                  : 'Course Fee (₹) *'
              }
              type="number"
              min={0}
              error={errors.fee?.message}
              {...register('fee')}
            />
            <SelectField
              label="Course Status *"
              options={[
                { label: 'Active (Accepting Enrollments)', value: 'Active' },
                { label: 'Inactive (Paused for New)', value: 'Inactive' },
              ]}
              {...register('status')}
            />
          </div>

          {priceChanged && (
            <div className="rounded-xl border border-[#3D9877]/35 bg-[#DFF2EB]/60 p-3 text-xs space-y-2">
              <div className="flex items-start gap-2 text-[#22664E]">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <strong>Enrollment fee snapshot protection:</strong> Changing the fee from{' '}
                  <strong className="tabular-nums">
                    {formatCourseFee(course.fee, {
                      currency: course.currency ?? 'INR',
                      pricingType: course.pricingType,
                    })}
                  </strong>{' '}
                  to{' '}
                  <strong className="tabular-nums">
                    {formatCourseFee(Number(watchedFee), {
                      currency: 'INR',
                      pricingType: watchedPricingType,
                    })}
                  </strong>{' '}
                  will apply only to new enrollments.
                  {enrollmentStats && enrollmentStats.total > 0
                    ? ` All ${enrollmentStats.total} existing learner enrollment(s) keep their agreed fee.`
                    : ''}
                </div>
              </div>
              <InputField
                label="Price Revision Note (Optional)"
                placeholder="e.g. Q1 fuel & RTO fee adjustment"
                {...register('feeChangeNote')}
              />
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-[#EAE5DC] pt-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#705987]">
            Structure & Vehicle
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
            <InputField
              label="Total Lessons *"
              type="number"
              min={1}
              error={errors.totalLessons?.message}
              {...register('totalLessons')}
            />
            <InputField
              label="Lesson Duration (min) *"
              type="number"
              min={15}
              error={errors.lessonMinutes?.message}
              {...register('lessonMinutes')}
            />
            <InputField
              label="Duration (weeks) *"
              type="number"
              min={1}
              error={errors.durationWeeks?.message}
              {...register('durationWeeks')}
            />
            <SelectField
              label="Vehicle Type *"
              options={VEHICLE_TYPES.map((v) => ({ label: v, value: v }))}
              {...register('vehicleType')}
            />
            <InputField
              label="Theory Classes"
              type="number"
              min={0}
              error={errors.theoryClasses?.message}
              {...register('theoryClasses')}
            />
            <InputField
              label="Simulator Sessions"
              type="number"
              min={0}
              error={errors.simulatorSessions?.message}
              {...register('simulatorSessions')}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[#EAE5DC] pt-3">
          <label className="flex items-center gap-2.5 rounded-xl border border-[#EAE5DC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#29242F] cursor-pointer hover:bg-[#FAF7ED]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#49365F]"
              {...register('licenceAssistance')}
            />
            <div>
              <div>Licence Assistance Included</div>
              <div className="font-normal text-[11px] text-[#77717B]">
                RTO paperwork, slot booking & mock test support
              </div>
            </div>
          </label>
          <label className="flex items-center gap-2.5 rounded-xl border border-[#EAE5DC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#29242F] cursor-pointer hover:bg-[#FAF7ED]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#49365F]"
              {...register('pickupAvailable')}
            />
            <div>
              <div>Pickup & Drop Available</div>
              <div className="font-normal text-[11px] text-[#77717B]">
                Doorstep pickup inside school service radius
              </div>
            </div>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EAE5DC] pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Course'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
