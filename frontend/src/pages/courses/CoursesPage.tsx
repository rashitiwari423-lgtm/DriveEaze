import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookOpen, Clock, Pencil, Plus, Users } from 'lucide-react';
import { Button, Card, Input, Modal, PageHeader, Select, StatusBadge, Textarea, useToast } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { isLiveApiEnabled } from '@/services/api/httpClient';
import { toBackendVehicleType } from '@/services/api/phase2Adapters';
import type { Course, VehicleCategory } from '@/types/domain';
import { formatCurrency } from '@/utils/formatters';

const courseSchema = z.object({
  name: z.string().min(2, 'Course name is required'),
  code: z.string().min(2, 'Course code is required'),
  vehicleType: z.enum(['Car (Manual)', 'Car (Automatic)', 'Scooter', 'Simulator']),
  durationLabel: z.string().min(2),
  totalLessons: z.coerce.number().min(1),
  lessonDurationMinutes: z.coerce.number().min(15),
  fee: z.coerce.number().min(500),
  extraLessonFee: z.coerce.number().min(100),
  status: z.enum(['Active', 'Inactive']),
  description: z.string().min(5),
});

type CourseFormValues = z.infer<typeof courseSchema>;

export function CoursesPage() {
  const { user } = useAuth();
  const { courses, addCourse, updateCourse, createCourseLive, updateCourseLive, updateCourseStatusLive } =
    useAppData();
  const canManageCourses = !isLiveApiEnabled() || user?.role === 'OWNER';
  const { pushToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [viewing, setViewing] = useState<Course | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CourseFormValues>({
    resolver: zodResolver(courseSchema),
  });

  const openAdd = () => {
    setEditing(null);
    reset({
      name: '',
      code: '',
      vehicleType: 'Car (Manual)',
      durationLabel: '4 weeks',
      totalLessons: 20,
      lessonDurationMinutes: 45,
      fee: 7500,
      extraLessonFee: 450,
      status: 'Active',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    reset({
      name: course.name,
      code: course.code,
      vehicleType: course.vehicleType,
      durationLabel: course.durationLabel,
      totalLessons: course.totalLessons,
      lessonDurationMinutes: course.lessonDurationMinutes,
      fee: course.fee,
      extraLessonFee: course.extraLessonFee,
      status: course.status,
      description: course.description,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: CourseFormValues) => {
    if (isLiveApiEnabled()) {
      const payload = {
        name: values.name,
        description: values.description,
        vehicleType: toBackendVehicleType(values.vehicleType),
        price: values.fee,
        totalLessons: values.totalLessons,
        lessonDurationMinutes: values.lessonDurationMinutes,
        theoryClasses: editing?.theorySessions ?? 4,
        simulatorSessions: values.vehicleType === 'Scooter' ? 0 : editing?.simulatorSessions ?? 2,
        licenceServiceIncluded: editing?.includesLicenceAssistance ?? values.name.toLowerCase().includes('licence'),
      };
      const res = editing
        ? await updateCourseLive(editing.id, payload)
        : await createCourseLive(payload);
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: editing ? 'Failed to update course' : 'Failed to create course',
          description: res.error,
        });
        return;
      }
      if (editing) {
        const nextActive = values.status === 'Active';
        if ((editing.status === 'Active') !== nextActive) {
          const statusRes = await updateCourseStatusLive(editing.id, nextActive);
          if (!statusRes.ok) {
            pushToast({
              tone: 'warning',
              title: 'Course saved, status unchanged',
              description: statusRes.error,
            });
            setModalOpen(false);
            return;
          }
        }
      }
      pushToast({
        tone: 'success',
        title: editing ? 'Course updated' : 'Course created',
        description: `${values.name} saved to database.`,
      });
      setModalOpen(false);
      return;
    }
    if (editing) {
      updateCourse(editing.id, values);
      pushToast({ tone: 'success', title: 'Course updated', description: `${values.name} catalog saved.` });
    } else {
      addCourse({
        ...values,
        vehicleType: values.vehicleType as VehicleCategory,
        theorySessions: 4,
        simulatorSessions: values.vehicleType === 'Scooter' ? 0 : 4,
        includesLicenceAssistance: values.name.toLowerCase().includes('licence'),
        includesHomePickup: values.vehicleType !== 'Scooter',
      });
      pushToast({ tone: 'success', title: 'Course created', description: `${values.name} added to catalog.` });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Course Catalog"
        subtitle="Configure training packages, lesson durations, fees, and vehicle types."
        actions={
          canManageCourses ? (
            <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={openAdd}>
              Add Course
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {courses.map((course) => (
          <Card key={course.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-brand-purple tabular-nums">{course.code}</span>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-ink-primary">{course.name}</h2>
                </div>
                <StatusBadge label={course.status} />
              </div>

              <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{course.description}</p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Fee</span>
                  <p className="mt-0.5 font-display text-sm font-bold text-ink-primary tabular-nums">
                    {formatCurrency(course.fee)}
                  </p>
                </div>
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Lessons</span>
                  <p className="mt-0.5 font-semibold text-ink-primary tabular-nums">
                    {course.totalLessons} × {course.lessonDurationMinutes}m
                  </p>
                </div>
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Duration</span>
                  <p className="mt-0.5 font-semibold text-ink-primary">{course.durationLabel}</p>
                </div>
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Vehicle</span>
                  <p className="mt-0.5 font-semibold text-ink-primary truncate">{course.vehicleType}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="flex items-center gap-4 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {course.enrolledCount} enrolled
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Extra: {formatCurrency(course.extraLessonFee)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setViewing(course)}>
                  Details
                </Button>
                {canManageCourses && (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => openEdit(course)}
                  >
                    Edit
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? viewing.name : ''}
        subtitle={viewing ? `${viewing.code} • ${viewing.vehicleType}` : undefined}
        footer={<Button onClick={() => setViewing(null)}>Close</Button>}
      >
        {viewing && (
          <div className="space-y-3 text-sm">
            <p className="text-ink-secondary">{viewing.description}</p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-control border border-line p-3">
                <span className="text-ink-secondary">Practical Lessons</span>
                <p className="mt-1 font-semibold tabular-nums">
                  {viewing.totalLessons} sessions ({viewing.lessonDurationMinutes} min each)
                </p>
              </div>
              <div className="rounded-control border border-line p-3">
                <span className="text-ink-secondary">Theory & Simulator</span>
                <p className="mt-1 font-semibold tabular-nums">
                  {viewing.theorySessions} theory • {viewing.simulatorSessions} simulator
                </p>
              </div>
              <div className="rounded-control border border-line p-3">
                <span className="text-ink-secondary">Home Pickup</span>
                <p className="mt-1 font-semibold">{viewing.includesHomePickup ? 'Included' : 'Not included'}</p>
              </div>
              <div className="rounded-control border border-line p-3">
                <span className="text-ink-secondary">Licence Assistance</span>
                <p className="mt-1 font-semibold">
                  {viewing.includesLicenceAssistance ? 'Included (School vehicle on test day)' : 'Optional add-on'}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Course'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="course-form" leftIcon={<BookOpen className="h-4 w-4" aria-hidden="true" />}>
              Save Course
            </Button>
          </>
        }
      >
        <form id="course-form" onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <Input label="Course name" required error={errors.name?.message} {...register('name')} />
          <Input label="Course code" required error={errors.code?.message} {...register('code')} />
          <Select
            label="Vehicle category"
            options={[
              { label: 'Car (Manual)', value: 'Car (Manual)' },
              { label: 'Car (Automatic)', value: 'Car (Automatic)' },
              { label: 'Scooter', value: 'Scooter' },
              { label: 'Simulator', value: 'Simulator' },
            ]}
            {...register('vehicleType')}
          />
          <Input label="Duration label" required error={errors.durationLabel?.message} {...register('durationLabel')} />
          <Input label="Total practical lessons" type="number" required error={errors.totalLessons?.message} {...register('totalLessons')} />
          <Input label="Minutes per lesson" type="number" required error={errors.lessonDurationMinutes?.message} {...register('lessonDurationMinutes')} />
          <Input label="Course fee (₹)" type="number" required error={errors.fee?.message} {...register('fee')} />
          <Input label="Extra lesson fee (₹)" type="number" required error={errors.extraLessonFee?.message} {...register('extraLessonFee')} />
          <Select
            label="Course status"
            options={[
              { label: 'Active', value: 'Active' },
              { label: 'Inactive', value: 'Inactive' },
            ]}
            {...register('status')}
          />
          <Textarea
            label="Curriculum summary"
            required
            containerClassName="sm:col-span-2"
            error={errors.description?.message}
            {...register('description')}
          />
        </form>
      </Modal>
    </div>
  );
}
