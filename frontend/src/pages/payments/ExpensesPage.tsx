import { useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, Receipt } from 'lucide-react';
import {
  Button,
  Card,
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
import type { Expense, ExpenseCategory, PaymentMethod } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';

const CATEGORIES: ExpenseCategory[] = ['Fuel', 'Maintenance', 'Repairs', 'Instructor Payout', 'Other'];

export function ExpensesPage() {
  const { expenses, vehicles, addExpense } = useAppData();
  const { pushToast } = useToast();

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState('2026-12-01');
  const [toDate, setToDate] = useState('2026-12-31');
  const [addOpen, setAddOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Fuel');
  const [amount, setAmount] = useState('');
  const [vendor, setVendor] = useState('');
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [date, setDate] = useState('2026-12-26');

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      const catOk = categoryFilter === 'ALL' || e.category === categoryFilter;
      const dateOk = (!fromDate || e.date >= fromDate) && (!toDate || e.date <= toDate);
      return catOk && dateOk;
    });
  }, [categoryFilter, expenses, fromDate, toDate]);

  const totalSpend = useMemo(() => filtered.reduce((sum, e) => sum + e.amount, 0), [filtered]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || Number(amount) <= 0) return;
    const veh = vehicles.find((v) => v.id === vehicleId);
    addExpense({
      date,
      category,
      title: title.trim(),
      amount: Number(amount),
      vendor: vendor.trim() || 'Direct Vendor',
      paymentMethod: method,
      vehicleId: category === 'Fuel' || category === 'Maintenance' || category === 'Repairs' ? veh?.id : undefined,
      vehicleName: category === 'Fuel' || category === 'Maintenance' || category === 'Repairs' ? veh?.name : undefined,
    });
    pushToast({ tone: 'success', title: 'Expense recorded', description: `${title} added to ledger.` });
    setTitle('');
    setAmount('');
    setVendor('');
    setAddOpen(false);
  };

  const columns: ColumnDef<Expense, unknown>[] = [
    {
      accessorKey: 'date',
      header: 'Date',
      cell: ({ row }) => <span className="text-xs tabular-nums">{formatDate(row.original.date)}</span>,
    },
    {
      accessorKey: 'title',
      header: 'Description',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-ink-primary">{row.original.title}</p>
          <p className="text-xs text-ink-secondary">
            {row.original.vendor}
            {row.original.vehicleName ? ` • ${row.original.vehicleName}` : ''}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'category',
      header: 'Category',
      cell: ({ row }) => <StatusBadge label={row.original.category} tone="purple" dot={false} />,
    },
    {
      accessorKey: 'paymentMethod',
      header: 'Mode',
      cell: ({ row }) => <span className="text-xs font-medium">{row.original.paymentMethod}</span>,
    },
    {
      accessorKey: 'amount',
      header: 'Amount',
      cell: ({ row }) => (
        <span className="font-bold text-ink-primary tabular-nums">
          {formatCurrency(row.original.amount)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense Management"
        subtitle="Track fleet fuel, repairs, periodic maintenance, and instructor payouts."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => setAddOpen(true)}>
            Add Expense
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Card padding="sm" tone="purple">
          <span className="text-[11px] text-white/75">Filtered Total</span>
          <p className="mt-1 font-display text-lg font-bold text-brand-gold tabular-nums">
            {formatCurrency(totalSpend)}
          </p>
        </Card>
        {CATEGORIES.map((cat) => {
          const sum = expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter((c) => (c === cat ? 'ALL' : cat))}
              className={`rounded-card border p-4 text-left transition-colors ${
                categoryFilter === cat
                  ? 'border-brand-purple bg-brand-purple-tint'
                  : 'border-line bg-brand-surface hover:bg-brand-cream-soft'
              }`}
            >
              <span className="block text-[11px] font-medium text-ink-secondary truncate">{cat}</span>
              <span className="mt-1 block font-display text-base font-bold tabular-nums">
                {formatCurrency(sum)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Select
          label="Category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          containerClassName="w-48"
          options={[
            { label: 'All Categories', value: 'ALL' },
            ...CATEGORIES.map((c) => ({ label: c, value: c })),
          ]}
        />
        <DatePicker label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} containerClassName="w-44" />
        <DatePicker label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} containerClassName="w-44" />
      </div>

      <DataTable data={filtered} columns={columns} caption="Operating expense vouchers" />

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Record Operating Expense"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="expense-form" leftIcon={<Receipt className="h-4 w-4" aria-hidden="true" />}>
              Save Expense
            </Button>
          </>
        }
      >
        <form id="expense-form" onSubmit={handleAdd} className="space-y-4">
          <Input
            label="Expense title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., CNG refill or brake pad change"
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              options={CATEGORIES.map((c) => ({ label: c, value: c }))}
            />
            <Input
              label="Amount (₹)"
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <DatePicker label="Date" value={date} onChange={(e) => setDate(e.target.value)} />
            <Select
              label="Payment mode"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              options={[
                { label: 'UPI', value: 'UPI' },
                { label: 'Card', value: 'Card' },
                { label: 'Cash', value: 'Cash' },
              ]}
            />
            <Input label="Vendor / Payee" value={vendor} onChange={(e) => setVendor(e.target.value)} />
            <Select
              label="Related vehicle (if fleet)"
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              options={vehicles.map((v) => ({ label: `${v.code} — ${v.name}`, value: v.id }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
