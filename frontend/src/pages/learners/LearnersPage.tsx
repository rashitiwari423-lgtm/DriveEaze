import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import { Eye, Info, Pencil, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import {
  Button,
  DataTable,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  SearchBar,
  Select,
  StatusBadge,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { isLiveApiEnabled } from '@/services/api/httpClient';
import { toBackendVehicleType } from '@/services/api/phase2Adapters';
import type { Learner, LearnerDocument, LearnerStatus, PaymentStatus } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { LearnerFormModal, type LearnerFormValues } from './LearnerFormModal';
import { LearnerDetailsModal } from './LearnerDetailsModal';

export function LearnersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    learners,
    courses,
    instructors,
    addLearner,
    updateLearner,
    refreshPhase2Data,
    createLearnerLive,
    updateLearnerLive,
    createEnrollmentLive,
    phase2Loading,
    phase2Error,
  } = useAppData();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingLearner, setEditingLearner] = useState<Learner | null>(null);
  const [detailsLearner, setDetailsLearner] = useState<Learner | null>(null);
  const [modalOpen, setModalOpen] = useState(searchParams.get('action') === 'new');

  const closeModal = () => {
    setModalOpen(false);
    setEditingLearner(null);
    if (searchParams.get('action')) setSearchParams({});
  };

  const handleSave = async (
    values: LearnerFormValues,
    initialDocs: { idProof: boolean; addressProof: boolean; photo: boolean }
  ) => {
    const course = courses.find((c) => c.id === values.courseId) ?? courses[0];
    const instructor = instructors.find((i) => i.id === values.assignedInstructorId) ?? instructors[0];
    const paid = Math.min(course.fee, values.amountPaid);
    const paymentStatus: PaymentStatus =
      paid >= course.fee ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid';

    if (isLiveApiEnabled()) {
      const payload = {
        fullName: values.name,
        email: values.email || undefined,
        phone: values.phone,
        dateOfBirth: values.dateOfBirth || undefined,
        address: values.address || undefined,
        emergencyContact: values.emergencyContact || undefined,
        vehiclePreference: toBackendVehicleType(values.preferredVehicleType),
        pickupLocation: values.pickupAddress || undefined,
      };
      if (editingLearner) {
        const res = await updateLearnerLive(editingLearner.id, payload);
        if (!res.ok) {
          pushToast({
            tone: 'error',
            title: 'Failed to update learner',
            description: res.error,
          });
          return;
        }
        pushToast({
          tone: 'success',
          title: 'Learner updated',
          description: `${values.name}'s profile saved to database.`,
        });
      } else {
        const learnerRes = await createLearnerLive(payload);
        if (!learnerRes.ok || !learnerRes.data) {
          pushToast({
            tone: 'error',
            title: 'Failed to create learner',
            description: learnerRes.error,
          });
          return;
        }
        const numericCourseId = Number(course?.id);
        if (Number.isFinite(numericCourseId) && numericCourseId > 0) {
          const enrRes = await createEnrollmentLive({
            learnerId: Number(learnerRes.data.id),
            courseId: numericCourseId,
            enrollmentDate: values.enrollmentDate,
            startDate: values.enrollmentDate,
            agreedFee: course.fee,
          });
          if (!enrRes.ok) {
            pushToast({
              tone: 'warning',
              title: 'Learner created, enrollment failed',
              description: enrRes.error,
            });
            closeModal();
            return;
          }
        }
        pushToast({
          tone: 'success',
          title: 'Learner enrolled',
          description: `${learnerRes.data.name} saved and enrolled in ${course.name}.`,
        });
      }
      closeModal();
      return;
    }

    if (editingLearner) {
      updateLearner(editingLearner.id, {
        name: values.name,
        dateOfBirth: values.dateOfBirth,
        phone: values.phone,
        email: values.email,
        address: values.address,
        pickupAddress: values.pickupAddress,
        emergencyContact: values.emergencyContact,
        courseId: course.id,
        courseName: course.name,
        enrollmentDate: values.enrollmentDate,
        preferredVehicleType: values.preferredVehicleType,
        assignedInstructorId: instructor.id,
        assignedInstructorName: instructor.name,
        amountPaid: paid,
        totalFee: course.fee,
        paymentStatus,
        status: values.status,
      });
      pushToast({
        tone: 'success',
        title: 'Learner updated',
        description: `${values.name}'s profile and enrollment saved.`,
      });
    } else {
      const docs: LearnerDocument[] = [];
      const firstName = values.name.split(' ')[0];
      if (initialDocs.idProof) {
        docs.push({
          id: `doc-id-${Date.now()}`,
          name: `ID_Proof_${firstName}.pdf`,
          type: 'ID Proof',
          status: 'Pending Review',
          uploadedAt: values.enrollmentDate,
        });
      }
      if (initialDocs.addressProof) {
        docs.push({
          id: `doc-addr-${Date.now() + 1}`,
          name: `Address_Proof_${firstName}.pdf`,
          type: 'Address Proof',
          status: 'Pending Review',
          uploadedAt: values.enrollmentDate,
        });
      }
      if (initialDocs.photo) {
        docs.push({
          id: `doc-ph-${Date.now() + 2}`,
          name: `Photo_${firstName}.jpg`,
          type: 'Photo',
          status: 'Verified',
          uploadedAt: values.enrollmentDate,
        });
      }

      const created = addLearner({
        name: values.name,
        dateOfBirth: values.dateOfBirth,
        phone: values.phone,
        email: values.email,
        address: values.address,
        pickupAddress: values.pickupAddress,
        emergencyContact: values.emergencyContact,
        courseId: course.id,
        courseName: course.name,
        enrollmentDate: values.enrollmentDate,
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
        preferredVehicleType: values.preferredVehicleType,
        licenceStatus: 'Documents Pending',
        documents: docs,
      });
      pushToast({
        tone: 'success',
        title: 'Learner enrolled',
        description: `${created.name} (${created.enrollmentCode}) enrolled in ${course.name}.`,
      });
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
        l.email.toLowerCase().includes(q) ||
        l.enrollmentCode.toLowerCase().includes(q) ||
        l.courseName.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || l.status === (statusFilter as LearnerStatus);
      const matchesCourse = courseFilter === 'ALL' || l.courseId === courseFilter;
      const matchesPayment = paymentFilter === 'ALL' || l.paymentStatus === paymentFilter;
      return matchesQuery && matchesStatus && matchesCourse && matchesPayment;
    });
  }, [courseFilter, learners, paymentFilter, query, statusFilter]);

  const hasFilters =
    Boolean(query) || statusFilter !== 'ALL' || courseFilter !== 'ALL' || paymentFilter !== 'ALL';

  const handleRefresh = async () => {
    setLoadError(null);
    if (isLiveApiEnabled()) {
      await refreshPhase2Data();
      pushToast({ tone: 'info', title: 'Learners synced from server' });
      return;
    }
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      pushToast({ tone: 'info', title: 'Learners directory synced' });
    }, 350);
  };

  const columns: ColumnDef<Learner, unknown>[] = [
    {
      accessorKey: 'enrollmentCode',
      header: 'Learner ID',
      cell: ({ row }) => (
        <span className="font-mono text-xs font-bold text-brand-purple tabular-nums">
          {row.original.enrollmentCode}
        </span>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-ink-primary">{row.original.name}</p>
          <p className="text-xs text-ink-secondary truncate max-w-[180px]">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Phone',
      cell: ({ row }) => (
        <span className="text-xs text-ink-primary tabular-nums whitespace-nowrap">
          {row.original.phone}
        </span>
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
      header: 'Enrollment Date',
      cell: ({ row }) => (
        <span className="text-xs text-ink-secondary tabular-nums whitespace-nowrap">
          {formatDate(row.original.enrollmentDate)}
        </span>
      ),
    },
    {
      accessorKey: 'progressPercent',
      header: 'Progress',
      cell: ({ row }) => (
        <div className="w-28">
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
      header: 'Payment Status',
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
      header: 'Account Status',
      cell: ({ row }) => <StatusBadge label={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            aria-label={`Quick details for ${row.original.name}`}
            title="Quick Details"
            onClick={() => setDetailsLearner(row.original)}
            className="flex h-8 w-8 items-center justify-center rounded-control border border-line-strong text-ink-secondary hover:bg-brand-cream hover:text-ink-primary"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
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
            title="Edit Learner"
            onClick={() => {
              setEditingLearner(row.original);
              setModalOpen(true);
            }}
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
        title="Learners Management"
        subtitle="Manage learner enrollments, lesson credits, documents, and complete student profiles."
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={handleRefresh}
            >
              Refresh
            </Button>
            <Button
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                setEditingLearner(null);
                setModalOpen(true);
              }}
            >
              Add Learner
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search Learner ID, name, phone, email..."
          className="w-full sm:w-72"
        />
        <Select
          label="Account Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          containerClassName="w-44"
          options={[
            { label: 'All Statuses', value: 'ALL' },
            { label: 'Active', value: 'Active' },
            { label: 'Frozen', value: 'Frozen' },
            { label: 'Awaiting Activation', value: 'Awaiting Activation' },
            { label: 'Completed', value: 'Completed' },
          ]}
        />
        <Select
          label="Course"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          containerClassName="w-44"
          options={[
            { label: 'All Courses', value: 'ALL' },
            ...courses.map((c) => ({ label: c.name, value: c.id })),
          ]}
        />
        <Select
          label="Payment"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          containerClassName="w-40"
          options={[
            { label: 'All Payments', value: 'ALL' },
            { label: 'Paid', value: 'Paid' },
            { label: 'Partially Paid', value: 'Partially Paid' },
            { label: 'Unpaid', value: 'Unpaid' },
          ]}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => {
              setQuery('');
              setStatusFilter('ALL');
              setCourseFilter('ALL');
              setPaymentFilter('ALL');
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {isLoading || (isLiveApiEnabled() && phase2Loading) ? (
        <LoadingSkeleton rows={6} />
      ) : loadError || (isLiveApiEnabled() && phase2Error) ? (
        <ErrorState
          message={loadError ?? phase2Error ?? 'Failed to load learners.'}
          onRetry={() => void handleRefresh()}
        />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          caption="Enrolled learners directory"
          pageSize={6}
          onRowClick={(row) => navigate(`/learners/${row.id}`)}
        />
      )}

      <LearnerFormModal
        open={modalOpen}
        onClose={closeModal}
        editingLearner={editingLearner}
        courses={courses}
        instructors={instructors}
        existingLearners={learners}
        onSave={handleSave}
      />

      <LearnerDetailsModal
        learner={detailsLearner}
        onClose={() => setDetailsLearner(null)}
        onEdit={(l) => {
          setEditingLearner(l);
          setModalOpen(true);
        }}
      />
    </div>
  );
}
