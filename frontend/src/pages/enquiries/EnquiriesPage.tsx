import { useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarCheck, PhoneCall, Plus, UserCheck } from 'lucide-react';
import {
  Button,
  DataTable,
  Input,
  Modal,
  PageHeader,
  SearchBar,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { Enquiry, EnquiryStatus } from '@/types/domain';
import { formatDate } from '@/utils/formatters';

const enquirySchema = z.object({
  name: z.string().min(2, 'Prospect name is required'),
  phone: z.string().min(10, 'Valid phone is required'),
  email: z.string().email('Valid email is required'),
  source: z.enum(['Walk-in', 'Phone Call', 'Website', 'WhatsApp', 'Referral']),
  desiredCourseId: z.string().min(1),
  preferredTimeSlot: z.string().min(3),
  pickupArea: z.string().min(2, 'Area is required'),
  notes: z.string().optional(),
});

type EnquiryFormValues = z.infer<typeof enquirySchema>;

const PIPELINE_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Trial Scheduled',
  'Trial Completed',
  'Enrolled',
  'Lost',
];

export function EnquiriesPage() {
  const { enquiries, courses, instructors, addEnquiry, updateEnquiryStatus, convertEnquiryToLearner } =
    useAppData();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [followUpNote, setFollowUpNote] = useState('');
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>('Contacted');
  const [convertInstructorId, setConvertInstructorId] = useState(instructors[0]?.id ?? '');
  const [convertDeposit, setConvertDeposit] = useState('3500');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      source: 'Phone Call',
      desiredCourseId: courses[0]?.id ?? '',
      preferredTimeSlot: '08:00 – 10:00',
    },
  });

  const onCreate = (values: EnquiryFormValues) => {
    const course = courses.find((c) => c.id === values.desiredCourseId) ?? courses[0];
    addEnquiry({
      name: values.name,
      phone: values.phone,
      email: values.email,
      source: values.source,
      desiredCourseId: course.id,
      desiredCourseName: course.name,
      preferredTimeSlot: values.preferredTimeSlot,
      pickupArea: values.pickupArea,
      hasLearnersLicence: false,
      femaleInstructorPreferred: false,
      status: 'New',
      assignedStaff: 'Sneha Kulkarni',
      nextFollowUp: '2026-12-27',
      notes: values.notes ?? '',
    });
    pushToast({ tone: 'success', title: 'Enquiry logged', description: `${values.name} added to pipeline.` });
    reset();
    setAddOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enquiries.filter((e) => {
      const matchesQ =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q) ||
        e.pickupArea.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || e.status === statusFilter;
      return matchesQ && matchesStatus;
    });
  }, [enquiries, query, statusFilter]);

  const handleSaveFollowUp = () => {
    if (!selected) return;
    updateEnquiryStatus(selected.id, nextStatus, followUpNote.trim() || undefined);
    pushToast({ tone: 'success', title: 'Follow-up saved', description: `Status set to ${nextStatus}.` });
    setFollowUpNote('');
    setSelected(null);
  };

  const handleConvert = () => {
    if (!selected) return;
    const res = convertEnquiryToLearner(selected.id, convertInstructorId, Number(convertDeposit) || 0);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Conversion blocked', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Converted to Learner',
      description: `${res.data?.name} enrolled (${res.data?.enrollmentCode}).`,
    });
    setSelected(null);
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
      header: 'Course & Area',
      cell: ({ row }) => (
        <div>
          <p className="text-sm font-medium">{row.original.desiredCourseName}</p>
          <p className="text-xs text-ink-secondary">{row.original.pickupArea} • {row.original.preferredTimeSlot}</p>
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
      header: 'Next Follow-up',
      cell: ({ row }) => (
        <span className="text-xs text-ink-secondary tabular-nums">{formatDate(row.original.nextFollowUp)}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Pipeline Stage',
      cell: ({ row }) => <StatusBadge label={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.stopPropagation();
            setSelected(row.original);
            setNextStatus(row.original.status);
          }}
        >
          Manage
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Enquiry Management"
        subtitle="Track leads from initial call or trial lesson through seamless enrollment."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => setAddOpen(true)}>
            Add Enquiry
          </Button>
        }
      />

      {/* Pipeline Counters */}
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search prospects, phones, or Pune localities..."
          className="w-full sm:w-80"
        />
        <Select
          label="Pipeline filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          containerClassName="w-48"
          options={[
            { label: 'All Stages', value: 'ALL' },
            ...PIPELINE_STATUSES.map((s) => ({ label: s, value: s })),
          ]}
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        caption="Enquiries pipeline"
        onRowClick={(row) => {
          setSelected(row);
          setNextStatus(row.status);
        }}
      />

      {/* Add Enquiry Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Enquiry"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="enquiry-form">
              Save Enquiry
            </Button>
          </>
        }
      >
        <form id="enquiry-form" onSubmit={handleSubmit(onCreate)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <Input label="Prospect name" required error={errors.name?.message} {...register('name')} />
          <Input label="Phone number" required error={errors.phone?.message} {...register('phone')} />
          <Input label="Email" type="email" required error={errors.email?.message} {...register('email')} />
          <Select
            label="Lead source"
            options={[
              { label: 'Phone Call', value: 'Phone Call' },
              { label: 'Walk-in', value: 'Walk-in' },
              { label: 'Website', value: 'Website' },
              { label: 'WhatsApp', value: 'WhatsApp' },
              { label: 'Referral', value: 'Referral' },
            ]}
            {...register('source')}
          />
          <Select
            label="Desired course"
            options={courses.map((c) => ({ label: c.name, value: c.id }))}
            {...register('desiredCourseId')}
          />
          <Input label="Preferred slot" required error={errors.preferredTimeSlot?.message} {...register('preferredTimeSlot')} />
          <Input label="Pickup area" required containerClassName="sm:col-span-2" error={errors.pickupArea?.message} {...register('pickupArea')} />
          <Textarea label="Notes" containerClassName="sm:col-span-2" {...register('notes')} />
        </form>
      </Modal>

      {/* Manage & Convert Enquiry Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Enquiry: ${selected.name}` : ''}
        subtitle={selected ? `${selected.desiredCourseName} • ${selected.pickupArea} • ${selected.phone}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-panel border border-line bg-brand-cream-soft p-3">
                <span className="text-ink-secondary">Current Stage</span>
                <div className="mt-1">
                  <StatusBadge label={selected.status} />
                </div>
              </div>
              <div className="rounded-panel border border-line bg-brand-cream-soft p-3">
                <span className="text-ink-secondary">Preferred Slot & Trial</span>
                <p className="mt-1 font-semibold text-ink-primary">
                  {selected.trialBookingDate
                    ? `Trial: ${formatDate(selected.trialBookingDate)} (${selected.trialSlot})`
                    : selected.preferredTimeSlot}
                </p>
              </div>
            </div>

            <div className="rounded-panel border border-line p-4 space-y-3">
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <PhoneCall className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                Update Follow-Up / Book Trial
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Pipeline stage"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as EnquiryStatus)}
                  options={PIPELINE_STATUSES.map((s) => ({ label: s, value: s }))}
                />
                <div className="flex items-end">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setNextStatus('Trial Scheduled')}
                  >
                    Mark Trial Scheduled
                  </Button>
                </div>
              </div>
              <Textarea
                label="Follow-up note"
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                placeholder="Record call summary or trial feedback..."
              />
              <Button variant="secondary" size="sm" onClick={handleSaveFollowUp}>
                Save Follow-up
              </Button>
            </div>

            {selected.status !== 'Enrolled' && (
              <div className="rounded-panel border border-brand-gold/50 bg-brand-gold-soft/40 p-4 space-y-3">
                <h3 className="font-display text-sm font-bold flex items-center gap-2 text-ink-primary">
                  <UserCheck className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                  Convert Enquiry into Enrolled Learner
                </h3>
                <p className="text-xs text-ink-secondary">
                  Reuses contact details without duplicate entry and creates an enrollment credit ledger.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Assign instructor"
                    value={convertInstructorId}
                    onChange={(e) => setConvertInstructorId(e.target.value)}
                    options={instructors.map((i) => ({ label: i.name, value: i.id }))}
                  />
                  <Input
                    label="Initial deposit (₹)"
                    type="number"
                    value={convertDeposit}
                    onChange={(e) => setConvertDeposit(e.target.value)}
                  />
                </div>
                <Button variant="primary" onClick={handleConvert}>
                  Convert to Learner
                </Button>
              </div>
            )}

            {selected.followUps.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-ink-secondary uppercase tracking-wide mb-2">
                  Follow-up History
                </h4>
                <ul className="space-y-2 text-xs">
                  {selected.followUps.map((fu) => (
                    <li key={fu.id} className="rounded-control border border-line bg-brand-cream-soft/60 p-2.5">
                      <span className="font-semibold text-ink-primary">{fu.by}</span>{' '}
                      <span className="text-ink-muted">• {formatDate(fu.date)}</span>
                      <p className="mt-0.5 text-ink-secondary">{fu.note}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
