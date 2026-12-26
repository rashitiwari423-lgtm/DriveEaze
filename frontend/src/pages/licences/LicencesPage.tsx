import { useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { BadgeCheck, Calendar } from 'lucide-react';
import {
  Button,
  DataTable,
  DatePicker,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import type { LicenceCase, LicenceStage } from '@/types/domain';
import { daysUntil, formatDate } from '@/utils/formatters';

function getExpiryBadge(expiryDate?: string) {
  if (!expiryDate) return <StatusBadge label="No Expiry Set" tone="neutral" />;
  const days = daysUntil(expiryDate);
  if (days < 0) return <StatusBadge label="Expired" tone="danger" />;
  if (days <= 7) return <StatusBadge label={`${days} days remaining`} tone="danger" />;
  if (days <= 30) return <StatusBadge label={`${days} days remaining`} tone="warning" />;
  return <StatusBadge label={`${days} days remaining`} tone="success" />;
}

export function LicencesPage() {
  const { user } = useAuth();
  const { licences, updateLicenceCase } = useAppData();
  const { pushToast } = useToast();

  const [filter, setFilter] = useState<'ALL' | 'EXPIRING' | 'EXPIRED'>('ALL');
  const [editing, setEditing] = useState<LicenceCase | null>(null);
  const [stage, setStage] = useState<LicenceStage>('LL Issued');
  const [rtoTestDate, setRtoTestDate] = useState('');
  const [testResult, setTestResult] = useState<LicenceCase['testResult']>('Pending');
  const [notes, setNotes] = useState('');

  const scoped = useMemo(() => {
    const base =
      user?.role === 'LEARNER' && user.learnerId
        ? licences.filter((lc) => lc.learnerId === user.learnerId)
        : licences;
    if (filter === 'EXPIRING') {
      return base.filter((lc) => lc.expiryDate && daysUntil(lc.expiryDate) <= 30 && daysUntil(lc.expiryDate) >= 0);
    }
    if (filter === 'EXPIRED') {
      return base.filter((lc) => lc.expiryDate && daysUntil(lc.expiryDate) < 0);
    }
    return base;
  }, [filter, licences, user]);

  const openEditor = (lc: LicenceCase) => {
    setEditing(lc);
    setStage(lc.stage);
    setRtoTestDate(lc.rtoTestDate ?? '');
    setTestResult(lc.testResult);
    setNotes(lc.notes);
  };

  const handleSave = () => {
    if (!editing) return;
    if (
      rtoTestDate &&
      editing.testEligibilityDate &&
      new Date(rtoTestDate) < new Date(editing.testEligibilityDate)
    ) {
      pushToast({
        tone: 'error',
        title: 'Eligibility date violation',
        description: `RTO test cannot be booked before ${formatDate(editing.testEligibilityDate)} (30-day LL waiting rule).`,
      });
      return;
    }
    updateLicenceCase(editing.id, {
      stage,
      rtoTestDate: rtoTestDate || undefined,
      testResult,
      notes,
    });
    pushToast({ tone: 'success', title: 'Licence case updated', description: `${editing.learnerName} updated.` });
    setEditing(null);
  };

  const columns: ColumnDef<LicenceCase, unknown>[] = [
    {
      accessorKey: 'learnerName',
      header: 'Learner & Licence No.',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-ink-primary">{row.original.learnerName}</p>
          <p className="text-xs text-ink-secondary tabular-nums">{row.original.licenceNumber}</p>
        </div>
      ),
    },
    {
      accessorKey: 'issueDate',
      header: 'Issue & Expiry',
      cell: ({ row }) => (
        <div className="text-xs tabular-nums">
          <p>Issued: {formatDate(row.original.issueDate ?? '')}</p>
          <p className="text-ink-secondary">Expires: {formatDate(row.original.expiryDate ?? '')}</p>
        </div>
      ),
    },
    {
      id: 'expiryAlert',
      header: 'Expiry Indicator',
      cell: ({ row }) => getExpiryBadge(row.original.expiryDate),
    },
    {
      accessorKey: 'testEligibilityDate',
      header: 'Test Eligibility',
      cell: ({ row }) => (
        <span className="text-xs text-ink-secondary tabular-nums">
          {formatDate(row.original.testEligibilityDate ?? '')}
        </span>
      ),
    },
    {
      accessorKey: 'rtoTestDate',
      header: 'RTO Test Date',
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-medium tabular-nums">
            {row.original.rtoTestDate ? formatDate(row.original.rtoTestDate) : 'Not Booked'}
          </p>
          <p className="text-ink-secondary">{row.original.rtoCenter}</p>
        </div>
      ),
    },
    {
      accessorKey: 'testResult',
      header: 'Test Result',
      cell: ({ row }) => <StatusBadge label={row.original.testResult} />,
    },
    ...(user?.role !== 'LEARNER'
      ? [
          {
            id: 'actions',
            header: 'Actions',
            enableSorting: false,
            cell: ({ row }: { row: { original: LicenceCase } }) => (
              <Button size="sm" variant="outline" onClick={() => openEditor(row.original)}>
                Update RTO
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Licence & RTO Management"
        subtitle="Track Learner's Licence 30-day eligibility windows, expiry alerts, and RTO driving test results."
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant={filter === 'ALL' ? 'secondary' : 'outline'} onClick={() => setFilter('ALL')}>
              All Cases
            </Button>
            <Button size="sm" variant={filter === 'EXPIRING' ? 'secondary' : 'outline'} onClick={() => setFilter('EXPIRING')}>
              Expiring ≤ 30d
            </Button>
            <Button size="sm" variant={filter === 'EXPIRED' ? 'secondary' : 'outline'} onClick={() => setFilter('EXPIRED')}>
              Expired
            </Button>
          </div>
        }
      />

      <DataTable data={scoped} columns={columns} caption="Licence and RTO tracking cases" />

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Update RTO Case — ${editing.learnerName}` : ''}
        subtitle={editing ? `${editing.licenceNumber} • ${editing.rtoCenter}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button leftIcon={<BadgeCheck className="h-4 w-4" aria-hidden="true" />} onClick={handleSave}>
              Save RTO Update
            </Button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <div className="rounded-panel border border-line bg-brand-cream-soft p-3 text-xs flex items-center gap-2">
              <Calendar className="h-4 w-4 text-brand-purple" aria-hidden="true" />
              <span>
                Earliest test eligibility:{' '}
                <strong className="tabular-nums">{formatDate(editing.testEligibilityDate ?? '')}</strong>
              </span>
            </div>
            <Select
              label="Licence stage"
              value={stage}
              onChange={(e) => setStage(e.target.value as LicenceStage)}
              options={[
                { label: 'Documents Pending', value: 'Documents Pending' },
                { label: 'Documents Collected', value: 'Documents Collected' },
                { label: 'LL Applied', value: 'LL Applied' },
                { label: 'LL Issued', value: 'LL Issued' },
                { label: 'Eligible for DL Test', value: 'Eligible for DL Test' },
                { label: 'RTO Test Booked', value: 'RTO Test Booked' },
                { label: 'Passed', value: 'Passed' },
                { label: 'Failed', value: 'Failed' },
              ]}
            />
            <DatePicker label="RTO test date" value={rtoTestDate} onChange={(e) => setRtoTestDate(e.target.value)} />
            <Select
              label="Test result"
              value={testResult}
              onChange={(e) => setTestResult(e.target.value as LicenceCase['testResult'])}
              options={[
                { label: 'Not Scheduled', value: 'Not Scheduled' },
                { label: 'Pending', value: 'Pending' },
                { label: 'Passed', value: 'Passed' },
                { label: 'Failed', value: 'Failed' },
              ]}
            />
            <Input label="Desk notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        )}
      </Modal>
    </div>
  );
}
