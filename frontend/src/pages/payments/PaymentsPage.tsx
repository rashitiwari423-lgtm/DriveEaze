import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { type ColumnDef } from '@tanstack/react-table';
import { CreditCard, FileText, Plus, Printer } from 'lucide-react';
import {
  BrandLogo,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import type { Payment, PaymentMethod } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';

export function PaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { payments, learners, recordPayment } = useAppData();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<'history' | 'outstanding'>('history');
  const [addOpen, setAddOpen] = useState(searchParams.get('action') === 'new');
  const [receipt, setReceipt] = useState<Payment | null>(null);

  const [learnerId, setLearnerId] = useState(learners[1]?.id ?? learners[0]?.id ?? '');
  const [amount, setAmount] = useState('4000');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [referenceId, setReferenceId] = useState('');

  const scopedPayments = useMemo(() => {
    if (user?.role === 'LEARNER' && user.learnerId) {
      return payments.filter((p) => p.learnerId === user.learnerId);
    }
    return payments;
  }, [payments, user]);

  const outstandingLearners = useMemo(() => {
    const base =
      user?.role === 'LEARNER' && user.learnerId
        ? learners.filter((l) => l.id === user.learnerId)
        : learners;
    return base.filter((l) => l.totalFee - l.amountPaid > 0);
  }, [learners, user]);

  const totals = useMemo(() => {
    const baseLearners =
      user?.role === 'LEARNER' && user.learnerId
        ? learners.filter((l) => l.id === user.learnerId)
        : learners;
    const totalFee = baseLearners.reduce((s, l) => s + l.totalFee, 0);
    const totalPaid = baseLearners.reduce((s, l) => s + l.amountPaid, 0);
    return {
      totalFee,
      totalPaid,
      outstanding: Math.max(0, totalFee - totalPaid),
    };
  }, [learners, user]);

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordPayment(
      learnerId,
      Number(amount) || 0,
      method,
      referenceId.trim(),
      user?.name ?? 'Office Desk'
    );
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Payment rejected', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Payment recorded',
      description: `Receipt ${res.data?.invoiceNumber} issued for ${formatCurrency(Number(amount))}.`,
    });
    setAddOpen(false);
    setReferenceId('');
    if (searchParams.get('action')) setSearchParams({});
  };

  const columns: ColumnDef<Payment, unknown>[] = [
    {
      accessorKey: 'invoiceNumber',
      header: 'Invoice / Date',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-ink-primary tabular-nums">{row.original.invoiceNumber}</p>
          <p className="text-xs text-ink-secondary tabular-nums">{formatDate(row.original.date)}</p>
        </div>
      ),
    },
    {
      accessorKey: 'learnerName',
      header: 'Learner & Course',
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.learnerName}</p>
          <p className="text-xs text-ink-secondary">{row.original.courseName}</p>
        </div>
      ),
    },
    {
      accessorKey: 'paymentAmount',
      header: 'Receipt Amount',
      cell: ({ row }) => (
        <span className="font-semibold text-status-success tabular-nums">
          {formatCurrency(row.original.paymentAmount)}
        </span>
      ),
    },
    {
      accessorKey: 'remainingBalance',
      header: 'Balance Left',
      cell: ({ row }) => (
        <span className="tabular-nums text-ink-primary">
          {formatCurrency(row.original.remainingBalance)}
        </span>
      ),
    },
    {
      accessorKey: 'method',
      header: 'Method',
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-semibold">{row.original.method}</p>
          <p className="text-ink-muted tabular-nums">{row.original.referenceId}</p>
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
      header: 'Invoice',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          size="sm"
          variant="outline"
          leftIcon={<FileText className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => setReceipt(row.original)}
        >
          Receipt
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Management"
        subtitle="Manage fee collections via Cash, Card, or UPI, partial installments, and itemized receipts."
        actions={
          user?.role !== 'LEARNER' ? (
            <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => setAddOpen(true)}>
              Add Payment
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <span className="text-xs font-medium text-ink-secondary">Total Course Fees</span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {formatCurrency(totals.totalFee)}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-medium text-ink-secondary">Amount Collected</span>
          <p className="mt-1 font-display text-2xl font-bold text-status-success tabular-nums">
            {formatCurrency(totals.totalPaid)}
          </p>
        </Card>
        <Card>
          <span className="text-xs font-medium text-ink-secondary">Remaining Balance</span>
          <p className="mt-1 font-display text-2xl font-bold text-status-danger tabular-nums">
            {formatCurrency(totals.outstanding)}
          </p>
        </Card>
      </div>

      <Tabs
        activeTab={tab}
        onChange={(id) => setTab(id as 'history' | 'outstanding')}
        tabs={[
          { id: 'history', label: 'Payment History', count: scopedPayments.length },
          { id: 'outstanding', label: 'Outstanding Balances', count: outstandingLearners.length },
        ]}
      />

      {tab === 'history' ? (
        <DataTable data={scopedPayments} columns={columns} caption="Payment transactions and invoices" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {outstandingLearners.map((l) => {
            const balance = l.totalFee - l.amountPaid;
            return (
              <Card key={l.id} className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-base font-bold text-ink-primary">{l.name}</h2>
                    <StatusBadge label={l.paymentStatus} />
                  </div>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {l.courseName} • Paid {formatCurrency(l.amountPaid)} of {formatCurrency(l.totalFee)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-bold text-status-danger tabular-nums">
                    {formatCurrency(balance)}
                  </p>
                  {user?.role !== 'LEARNER' && (
                    <Button
                      size="sm"
                      className="mt-2"
                      onClick={() => {
                        setLearnerId(l.id);
                        setAmount(String(balance));
                        setAddOpen(true);
                      }}
                    >
                      Collect Fee
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Record Payment Modal */}
      <Modal
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          if (searchParams.get('action')) setSearchParams({});
        }}
        title="Record Fee Payment"
        subtitle="Generates an immutable receipt and updates outstanding balance."
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="payment-form" leftIcon={<CreditCard className="h-4 w-4" aria-hidden="true" />}>
              Post Payment
            </Button>
          </>
        }
      >
        <form id="payment-form" onSubmit={handleRecord} className="space-y-4">
          <Select
            label="Learner"
            value={learnerId}
            onChange={(e) => setLearnerId(e.target.value)}
            options={learners.map((l) => ({
              label: `${l.name} (Balance: ${formatCurrency(Math.max(0, l.totalFee - l.amountPaid))})`,
              value: l.id,
            }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Amount (₹)"
              type="number"
              min={100}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Select
              label="Payment method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              options={[
                { label: 'UPI', value: 'UPI' },
                { label: 'Card', value: 'Card' },
                { label: 'Cash', value: 'Cash' },
              ]}
            />
          </div>
          <Input
            label="Transaction / Receipt reference"
            value={referenceId}
            onChange={(e) => setReferenceId(e.target.value)}
            placeholder="e.g., UPI-6360192834"
          />
        </form>
      </Modal>

      {/* Invoice & Receipt Modal */}
      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Payment Invoice & Receipt"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setReceipt(null)}>
              Close
            </Button>
            <Button leftIcon={<Printer className="h-4 w-4" aria-hidden="true" />} onClick={() => window.print()}>
              Print Receipt
            </Button>
          </>
        }
      >
        {receipt && (
          <div className="space-y-4 rounded-panel border border-line bg-brand-cream-soft/50 p-5">
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <BrandLogo surface="light" />
              <div className="text-right text-xs">
                <p className="font-bold text-ink-primary tabular-nums">{receipt.invoiceNumber}</p>
                <p className="text-ink-secondary tabular-nums">{formatDate(receipt.date)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-ink-secondary">Billed To</span>
                <p className="mt-0.5 font-semibold text-sm text-ink-primary">{receipt.learnerName}</p>
              </div>
              <div>
                <span className="text-ink-secondary">Course Package</span>
                <p className="mt-0.5 font-semibold text-sm text-ink-primary">{receipt.courseName}</p>
              </div>
            </div>

            <div className="rounded-control border border-line bg-brand-surface p-3.5 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Total Course Fee</span>
                <span className="font-medium tabular-nums">{formatCurrency(receipt.totalFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">This Payment ({receipt.method})</span>
                <span className="font-bold text-status-success tabular-nums">
                  {formatCurrency(receipt.paymentAmount)}
                </span>
              </div>
              <div className="flex justify-between border-t border-line pt-2">
                <span className="font-semibold">Remaining Balance</span>
                <span className="font-bold tabular-nums">{formatCurrency(receipt.remainingBalance)}</span>
              </div>
            </div>

            <p className="text-[11px] text-ink-secondary tabular-nums">
              Ref: {receipt.referenceId} • Collected by {receipt.collectedBy} • FirstGear Driving School, Pune
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
