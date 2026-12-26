import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, Pencil, Plus } from 'lucide-react';
import {
  Button,
  DataTable,
  Input,
  Modal,
  PageHeader,
  SearchBar,
  Select,
  StatusBadge,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { Learner, LearnerStatus } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';

const learnerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  phone: z.string().min(10, 'Valid phone number is required'),
  email: z.string().email('Valid email is required'),
  pickupAddress: z.string().min(4, 'Pickup address is required'),
  emergencyContact: z.string().min(6, 'Emergency contact is required'),
  courseId: z.string().min(1, 'Select a course'),
  assignedInstructorId: z.string().min(1, 'Assign an instructor'),
  amountPaid: z.coerce.number().min(0, 'Amount cannot be negative'),
});

type LearnerFormValues = z.infer<typeof learnerSchema>;

export function LearnersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { learners, courses, instructors, addLearner, updateLearner } = useAppData();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [editingLearner, setEditingLearner] = useState<Learner | null>(null);
  const [modalOpen, setModalOpen] = useState(searchParams.get('action') === 'new');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LearnerFormValues>({
    resolver: zodResolver(learnerSchema),
    defaultValues: {
      courseId: courses[0]?.id ?? '',
      assignedInstructorId: instructors[0]?.id ?? '',
      amountPaid: 3000,
    },
  });

  const openAddModal = () => {
    setEditingLearner(null);
    reset({
      name: '',
      phone: '',
      email: '',
      pickupAddress: '',
      emergencyContact: '',
      courseId: courses[0]?.id ?? '',
      assignedInstructorId: instructors[0]?.id ?? '',
      amountPaid: 3000,
    });
    setModalOpen(true);
  };

  const openEditModal = (learner: Learner) => {
    setEditingLearner(learner);
    reset({
      name: learner.name,
      phone: learner.phone,
      email: learner.email,
      pickupAddress: learner.pickupAddress,
      emergencyContact: learner.emergencyContact,
      courseId: learner.courseId,
      assignedInstructorId: learner.assignedInstructorId,
      amountPaid: learner.amountPaid,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingLearner(null);
    if (searchParams.get('action')) {
      setSearchParams({});
    }
  };

  const onSubmit = (values: LearnerFormValues) => {
    const course = courses.find((c) => c.id === values.courseId) ?? courses[0];
    const instructor = instructors.find((i) => i.id === values.assignedInstructorId) ?? instructors[0];
    const paid = Math.min(course.fee, values.amountPaid);
    const paymentStatus = paid >= course.fee ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid';

    if (editingLearner) {
      updateLearner(editingLearner.id, {
        name: values.name,
        phone: values.phone,
        email: values.email,
        pickupAddress: values.pickupAddress,
        emergencyContact: values.emergencyContact,
        courseId: course.id,
        courseName: course.name,
        assignedInstructorId: instructor.id,
        assignedInstructorName: instructor.name,
        amountPaid: paid,
        totalFee: course.fee,
        paymentStatus,
      });
      pushToast({ tone: 'success', title: 'Learner updated', description: `${values.name} saved.` });
    } else {
      addLearner({
        name: values.name,
        phone: values.phone,
        email: values.email,
        pickupAddress: values.pickupAddress,
        emergencyContact: values.emergencyContact,
        courseId: course.id,
        courseName: course.name,
        enrollmentDate: '2026-12-26',
        purchasedCredits: course.totalLessons,
        reservedCredits: 0,
        completedLessons: 0,
        forfeitedCredits: 0,
        totalLessons: course.totalLessons,
        progressPercent: 0,
        totalFee: course.fee,
        amountPaid: paid,
        paymentStatus,
        status: paid > 0 ? 'Active' : 'Awaiting Activation',
        assignedInstructorId: instructor.id,
        assignedInstructorName: instructor.name,
        preferredVehicleType: course.vehicleType,
        licenceStatus: 'Documents Pending',
      });
      pushToast({ tone: 'success', title: 'Learner enrolled', description: `${values.name} added to ${course.name}.` });
    }
    closeModal();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return learners.filter((l) => {
      const matchesQuery =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.enrollmentCode.toLowerCase().includes(q) ||
        l.courseName.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || l.status === (statusFilter as LearnerStatus);
      return matchesQuery && matchesStatus;
    });
  }, [learners, query, statusFilter]);

  const columns: ColumnDef<Learner, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Learner',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-ink-primary">{row.original.name}</p>
          <p className="text-xs text-ink-secondary tabular-nums">{row.original.enrollmentCode}</p>
        </div>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Contact',
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="text-ink-primary tabular-nums">{row.original.phone}</p>
          <p className="text-ink-secondary truncate max-w-[170px]">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'courseName',
      header: 'Course',
      cell: ({ row }) => (
        <div>
          <p className="text-sm font-medium text-ink-primary">{row.original.courseName}</p>
          <p className="text-xs text-ink-secondary">{row.original.assignedInstructorName}</p>
        </div>
      ),
    },
    {
      accessorKey: 'enrollmentDate',
      header: 'Enrolled',
      cell: ({ row }) => (
        <span className="text-xs text-ink-secondary tabular-nums">
          {formatDate(row.original.enrollmentDate)}
        </span>
      ),
    },
    {
      accessorKey: 'progressPercent',
      header: 'Progress',
      cell: ({ row }) => (
        <div className="w-32">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="tabular-nums font-medium">
              {row.original.completedLessons}/{row.original.totalLessons}
            </span>
            <span className="tabular-nums text-ink-secondary">{row.original.progressPercent}%</span>
          </div>
          <div className="h-1.5 w-full rounded-pill bg-brand-cream overflow-hidden">
            <div
              className="h-full rounded-pill bg-brand-purple"
              style={{ width: `${row.original.progressPercent}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'paymentStatus',
      header: 'Payment',
      cell: ({ row }) => (
        <div>
          <StatusBadge label={row.original.paymentStatus} />
          <p className="mt-1 text-[11px] text-ink-secondary tabular-nums">
            {formatCurrency(row.original.amountPaid)} / {formatCurrency(row.original.totalFee)}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge label={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`/learners/${row.original.id}`)}
            leftIcon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Profile
          </Button>
          <button
            type="button"
            aria-label={`Edit ${row.original.name}`}
            onClick={() => openEditModal(row.original)}
            className="flex h-8 w-8 items-center justify-center rounded-control border border-line-strong text-ink-secondary hover:bg-brand-cream hover:text-ink-primary"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Learners Directory"
        subtitle="Manage enrollments, practical lesson credits, documents, and profiles."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={openAddModal}>
            Add Learner
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search by name, phone, code, or course..."
          className="w-full sm:w-80"
        />
        <div className="flex items-center gap-2">
          <Select
            label="Filter status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            containerClassName="w-48"
            options={[
              { label: 'All Statuses', value: 'ALL' },
              { label: 'Active', value: 'Active' },
              { label: 'Frozen', value: 'Frozen' },
              { label: 'Awaiting Activation', value: 'Awaiting Activation' },
              { label: 'Completed', value: 'Completed' },
            ]}
          />
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        caption="Enrolled learners directory"
        onRowClick={(row) => navigate(`/learners/${row.id}`)}
      />

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingLearner ? `Edit ${editingLearner.name}` : 'Enroll New Learner'}
        subtitle="Course entitlements and fee snapshot will be recorded automatically."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" form="learner-form">
              {editingLearner ? 'Save Changes' : 'Create Enrollment'}
            </Button>
          </>
        }
      >
        <form id="learner-form" onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <Input label="Full name" required error={errors.name?.message} {...register('name')} />
          <Input label="Mobile number" required error={errors.phone?.message} {...register('phone')} />
          <Input label="Email address" type="email" required error={errors.email?.message} {...register('email')} />
          <Input
            label="Emergency contact"
            required
            error={errors.emergencyContact?.message}
            {...register('emergencyContact')}
          />
          <Input
            label="Pickup address"
            required
            containerClassName="sm:col-span-2"
            error={errors.pickupAddress?.message}
            {...register('pickupAddress')}
          />
          <Select
            label="Course package"
            required
            error={errors.courseId?.message}
            options={courses.map((c) => ({
              label: `${c.name} (${formatCurrency(c.fee)} • ${c.totalLessons} lessons)`,
              value: c.id,
            }))}
            {...register('courseId')}
          />
          <Select
            label="Assigned instructor"
            required
            error={errors.assignedInstructorId?.message}
            options={instructors.map((i) => ({ label: i.name, value: i.id }))}
            {...register('assignedInstructorId')}
          />
          <Input
            label="Initial / Paid amount (₹)"
            type="number"
            min={0}
            error={errors.amountPaid?.message}
            helperText="Partial payment activates enrollment immediately."
            {...register('amountPaid')}
          />
        </form>
      </Modal>
    </div>
  );
}
