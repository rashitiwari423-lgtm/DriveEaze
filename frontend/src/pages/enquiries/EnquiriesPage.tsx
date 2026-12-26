import { useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { Eye, Pencil, Plus, RefreshCw, RotateCcw } from 'lucide-react';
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
import {
  toBackendEnquirySource,
  toBackendVehicleType,
} from '@/services/api/phase2Adapters';
import type { Enquiry, EnquiryStatus } from '@/types/domain';
import { formatDate } from '@/utils/formatters';
import { EnquiryFormModal, type EnquiryFormValues } from './EnquiryFormModal';
import { EnquiryDetailModal } from './EnquiryDetailModal';

const PIPELINE_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Trial Scheduled',
  'Trial Completed',
  'Enrolled',
  'Lost',
];

export function EnquiriesPage() {
  const {
    enquiries,
    learners,
    courses,
    instructors,
    vehicles,
    addEnquiry,
    updateEnquiry,
    updateEnquiryStatus,
    bookEnquiryTrial,
    convertEnquiryToLearner,
    refreshPhase2Data,
    createEnquiryLive,
    updateEnquiryLive,
    updateEnquiryStatusLive,
    convertEnquiryLive,
    phase2Loading,
    phase2Error,
  } = useAppData();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEnquiry, setEditingEnquiry] = useState<Enquiry | null>(null);
  const [detailEnquiryId, setDetailEnquiryId] = useState<string | null>(null);

  const selectedEnquiry = useMemo(
    () => enquiries.find((e) => e.id === detailEnquiryId) ?? null,
    [detailEnquiryId, enquiries]
  );

  const handleSaveForm = async (values: EnquiryFormValues) => {
    const course = courses.find((c) => c.id === values.desiredCourseId) ?? courses[0];
    if (isLiveApiEnabled()) {
      const payload = {
        name: values.name,
        email: values.email || undefined,
        phone: values.phone,
        courseInterested: course.name,
        vehicleType: toBackendVehicleType(values.preferredVehicle),
        preferredTime: values.preferredTimeSlot,
        pickupRequired: Boolean(values.pickupArea?.trim()),
        source: toBackendEnquirySource(values.source),
        notes: values.notes ?? undefined,
        followUpDate: values.nextFollowUp || undefined,
      };
      const result = editingEnquiry
        ? await updateEnquiryLive(editingEnquiry.id, payload)
        : await createEnquiryLive(payload);
      if (!result.ok) {
        pushToast({
          tone: 'error',
          title: editingEnquiry ? 'Failed to update enquiry' : 'Failed to create enquiry',
          description: result.error,
        });
        return;
      }
      pushToast({
        tone: 'success',
        title: editingEnquiry ? 'Enquiry updated' : 'Enquiry added',
        description: `${values.name} saved to database.`,
      });
      setFormOpen(false);
      setEditingEnquiry(null);
      return;
    }
    if (editingEnquiry) {
      updateEnquiry(editingEnquiry.id, {
        name: values.name,
        phone: values.phone,
        email: values.email,
        address: values.address,
        pickupArea: values.pickupArea,
        desiredCourseId: course.id,
        desiredCourseName: course.name,
        preferredVehicle: values.preferredVehicle,
        preferredTimeSlot: values.preferredTimeSlot,
        source: values.source,
        nextFollowUp: values.nextFollowUp,
        hasLearnersLicence: Boolean(values.hasLearnersLicence),
        femaleInstructorPreferred: Boolean(values.femaleInstructorPreferred),
        notes: values.notes ?? '',
      });
      pushToast({
        tone: 'success',
        title: 'Enquiry updated',
        description: `${values.name}'s enquiry details saved.`,
      });
    } else {
      addEnquiry({
        name: values.name,
        phone: values.phone,
        email: values.email,
        address: values.address,
        pickupArea: values.pickupArea,
        desiredCourseId: course.id,
        desiredCourseName: course.name,
        preferredVehicle: values.preferredVehicle,
        preferredTimeSlot: values.preferredTimeSlot,
        source: values.source,
        hasLearnersLicence: Boolean(values.hasLearnersLicence),
        femaleInstructorPreferred: Boolean(values.femaleInstructorPreferred),
        status: 'New',
        assignedStaff: 'Sneha Kulkarni',
        nextFollowUp: values.nextFollowUp,
        notes: values.notes ?? '',
      });
      pushToast({
        tone: 'success',
        title: 'Enquiry added',
        description: `${values.name} added to pipeline.`,
      });
    }
    setFormOpen(false);
    setEditingEnquiry(null);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enquiries.filter((e) => {
      const matchesQ =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.address.toLowerCase().includes(q) ||
        e.pickupArea.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || e.status === statusFilter;
      const matchesSource = sourceFilter === 'ALL' || e.source === sourceFilter;
      const matchesCourse = courseFilter === 'ALL' || e.desiredCourseId === courseFilter;
      return matchesQ && matchesStatus && matchesSource && matchesCourse;
    });
  }, [courseFilter, enquiries, query, sourceFilter, statusFilter]);

  const hasFilters =
    Boolean(query) || statusFilter !== 'ALL' || sourceFilter !== 'ALL' || courseFilter !== 'ALL';

  const handleRefresh = async () => {
    setLoadError(null);
    if (isLiveApiEnabled()) {
      await refreshPhase2Data();
      pushToast({ tone: 'info', title: 'Enquiries refreshed from server' });
      return;
    }
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      pushToast({ tone: 'info', title: 'Enquiries refreshed' });
    }, 350);
  };

  const columns: ColumnDef<Enquiry, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Prospect',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-ink-primary">{row.original.name}</p>
          <p className="text-xs text-ink-secondary tabular-nums">{row.original.phone}</p>
        </div>
      ),
    },
    {
      accessorKey: 'desiredCourseName',
      header: 'Course & Vehicle',
      cell: ({ row }) => (
        <div>
          <p className="text-sm font-medium text-ink-primary">{row.original.desiredCourseName}</p>
          <p className="text-xs text-ink-secondary">
            {row.original.preferredVehicle} • {row.original.preferredTimeSlot}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'pickupArea',
      header: 'Locality',
      cell: ({ row }) => (
        <div>
          <p className="text-xs font-medium text-ink-primary">{row.original.pickupArea}</p>
          <p className="text-[11px] text-ink-secondary truncate max-w-[180px]">{row.original.address}</p>
        </div>
      ),
    },
    {
      accessorKey: 'source',
      header: 'Source',
      cell: ({ row }) => <span className="text-xs font-medium text-ink-secondary">{row.original.source}</span>,
    },
    {
      accessorKey: 'nextFollowUp',
      header: 'Follow-up Date',
      cell: ({ row }) => (
        <span className="text-xs text-ink-secondary tabular-nums">
          {formatDate(row.original.nextFollowUp)}
        </span>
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
            leftIcon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => setDetailEnquiryId(row.original.id)}
          >
            Details
          </Button>
          <button
            type="button"
            aria-label={`Edit ${row.original.name}`}
            onClick={() => {
              setEditingEnquiry(row.original);
              setFormOpen(true);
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
        title="Enquiry Management"
        subtitle="Capture leads, schedule follow-ups & trial lessons, and convert prospects without duplicate data entry."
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
                setEditingEnquiry(null);
                setFormOpen(true);
              }}
            >
              Add Enquiry
            </Button>
          </>
        }
      />

      {/* Interactive Pipeline Counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {PIPELINE_STATUSES.map((st) => {
          const count = enquiries.filter((e) => e.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter((curr) => (curr === st ? 'ALL' : st))}
              className={`rounded-panel border p-3 text-left transition-colors ${
                statusFilter === st
                  ? 'border-brand-purple bg-brand-purple-tint'
                  : 'border-line bg-brand-surface hover:bg-brand-cream-soft'
              }`}
            >
              <span className="block text-xs text-ink-secondary truncate">{st}</span>
              <span className="mt-1 block font-display text-xl font-bold tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Search & Multi-filter Bar */}
      <div className="flex flex-wrap items-end gap-3">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search name, phone, email, address..."
          className="w-full sm:w-72"
        />
        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          containerClassName="w-40"
          options={[
            { label: 'All Statuses', value: 'ALL' },
            ...PIPELINE_STATUSES.map((s) => ({ label: s, value: s })),
          ]}
        />
        <Select
          label="Source"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          containerClassName="w-40"
          options={[
            { label: 'All Sources', value: 'ALL' },
            { label: 'Phone Call', value: 'Phone Call' },
            { label: 'Walk-in', value: 'Walk-in' },
            { label: 'Website', value: 'Website' },
            { label: 'WhatsApp', value: 'WhatsApp' },
            { label: 'Referral', value: 'Referral' },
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
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => {
              setQuery('');
              setStatusFilter('ALL');
              setSourceFilter('ALL');
              setCourseFilter('ALL');
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {isLoading || (isLiveApiEnabled() && phase2Loading) ? (
        <LoadingSkeleton rows={5} />
      ) : loadError || (isLiveApiEnabled() && phase2Error) ? (
        <ErrorState
          message={loadError ?? phase2Error ?? 'Failed to load enquiries.'}
          onRetry={() => void handleRefresh()}
        />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          caption="Enquiries pipeline"
          pageSize={6}
          emptyTitle="No matching enquiries"
          emptyDescription="Try clearing active filters or add a new enquiry."
          onRowClick={(row) => setDetailEnquiryId(row.id)}
        />
      )}

      <EnquiryFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingEnquiry(null);
        }}
        editingEnquiry={editingEnquiry}
        courses={courses}
        existingEnquiries={enquiries}
        existingLearners={learners}
        onSave={handleSaveForm}
      />

      <EnquiryDetailModal
        enquiry={selectedEnquiry}
        onClose={() => setDetailEnquiryId(null)}
        onEdit={(enq) => {
          setEditingEnquiry(enq);
          setFormOpen(true);
        }}
        courses={courses}
        instructors={instructors}
        vehicles={vehicles}
        existingLearners={learners}
        onSaveFollowUp={updateEnquiryStatus}
        onSaveStatusLive={updateEnquiryStatusLive}
        onBookTrial={bookEnquiryTrial}
        onConvert={convertEnquiryToLearner}
        onConvertLive={convertEnquiryLive}
      />
    </div>
  );
}
