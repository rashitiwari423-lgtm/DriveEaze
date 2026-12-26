import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Ban,
  Download,
  Eye,
  FileText,
  History,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Expense, ExpenseCategory, PaymentMethod } from '../../types';
import {
  EXPENSE_CATEGORY_OPTIONS,
  computeAnalyticsSnapshot,
  exportAnalyticsCsv,
  isActiveExpense,
  normalizeExpenseCategory,
  resolveDateRange,
} from '../../utils/analytics';
import { formatCurrency, formatShortDate } from '../../utils/domain';
import { animateStaggerIn } from '../../utils/motion';
import { TODAY_ISO } from '../../services/mockData';
import { METHOD_OPTIONS } from '../payments/paymentShared';
import {
  Button,
  Card,
  EmptyState,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';

const CHART_COLORS = ['#49365F', '#D66B65', '#E8B94F', '#3D9877', '#5D91B7', '#705987'];

interface ExpenseFormState {
  title: string;
  category: ExpenseCategory;
  amount: string;
  date: string;
  paymentMethod: PaymentMethod;
  vendor: string;
  referenceNumber: string;
  vehicleId: string;
  instructorId: string;
  description: string;
  receiptName: string;
  receiptSize: string;
  editNote: string;
}

const EMPTY_FORM: ExpenseFormState = {
  title: '',
  category: 'Fuel',
  amount: '',
  date: TODAY_ISO,
  paymentMethod: 'Card',
  vendor: '',
  referenceNumber: '',
  vehicleId: '',
  instructorId: '',
  description: '',
  receiptName: '',
  receiptSize: '',
  editNote: '',
};

export const ExpensesHubPage: React.FC = () => {
  const {
    role,
    currentUser,
    expenses,
    vehicles,
    instructors,
    learners,
    courses,
    bookings,
    payments,
    fraudAlerts,
    addExpense,
    updateExpense,
    voidExpense,
    pushToast,
  } = useApp();

  const canAccess = role === 'owner' || role === 'staff';
  const isOwner = role === 'owner';

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showVoided, setShowVoided] = useState(true);
  const [sortBy, setSortBy] = useState<'date_desc' | 'amount_desc' | 'amount_asc'>('date_desc');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const [viewing, setViewing] = useState<Expense | null>(null);
  const [voidTarget, setVoidTarget] = useState<Expense | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const rootRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(rootRef.current, '[data-fg-reveal]', {
      y: 10,
      stagger: 0.045,
    });
    return () => {
      ctx?.revert();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (!showVoided && !isActiveExpense(e)) return false;
        const normCat = normalizeExpenseCategory(e.category);
        if (catFilter !== 'all' && normCat !== catFilter) return false;
        if (dateFrom && e.date < dateFrom) return false;
        if (dateTo && e.date > dateTo) return false;
        if (!q) return true;
        return (
          (e.title ?? '').toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.vendor.toLowerCase().includes(q) ||
          normCat.toLowerCase().includes(q) ||
          (e.referenceNumber ?? '').toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'amount_desc') return b.amount - a.amount;
        if (sortBy === 'amount_asc') return a.amount - b.amount;
        return b.date > a.date ? 1 : b.date < a.date ? -1 : 0;
      });
  }, [expenses, search, catFilter, dateFrom, dateTo, showVoided, sortBy]);

  const metrics = useMemo(() => {
    const monthRange = resolveDateRange('month', TODAY_ISO);
    const activeAll = expenses.filter(isActiveExpense);
    const voidedAll = expenses.filter((e) => !isActiveExpense(e));
    const totalActive = activeAll.reduce((s, e) => s + e.amount, 0);
    const monthTotal = activeAll
      .filter((e) => e.date >= monthRange.startDate && e.date <= monthRange.endDate)
      .reduce((s, e) => s + e.amount, 0);

    const catMap = new Map<string, number>();
    for (const e of activeAll) {
      const cat = normalizeExpenseCategory(e.category);
      catMap.set(cat, (catMap.get(cat) ?? 0) + e.amount);
    }
    const categoryData = [...catMap.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    return {
      totalActive,
      monthTotal,
      highestCategory: categoryData[0] ?? null,
      voidedCount: voidedAll.length,
      categoryData,
    };
  }, [expenses]);

  if (!canAccess) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Access Restricted"
        description="Expense management records are accessible only to school owners and authorized administrative staff."
      />
    );
  }

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setForm({
      title: e.title ?? e.description,
      category: normalizeExpenseCategory(e.category) as ExpenseCategory,
      amount: String(e.amount),
      date: e.date,
      paymentMethod: e.paymentMethod,
      vendor: e.vendor,
      referenceNumber: e.referenceNumber ?? '',
      vehicleId: e.vehicleId ?? '',
      instructorId: e.instructorId ?? '',
      description: e.description,
      receiptName: e.receiptName ?? '',
      receiptSize: e.receiptSize ?? '',
      editNote: '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleReceiptPick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const sizeKb = `${Math.max(1, Math.round(file.size / 1024))} KB`;
    setForm((prev) => ({ ...prev, receiptName: file.name, receiptSize: sizeKb }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const numericAmount = Number(form.amount);
    if (!form.title.trim()) {
      setFormError('Please enter an expense title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Amount must be greater than zero.');
      return;
    }
    if (!form.date) {
      setFormError('Please select an expense date.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      category: form.category,
      amount: numericAmount,
      date: form.date,
      paymentMethod: form.paymentMethod,
      vendor: form.vendor.trim() || 'Direct Vendor',
      referenceNumber: form.referenceNumber.trim() || undefined,
      vehicleId: form.vehicleId || undefined,
      instructorId: form.instructorId || undefined,
      description: form.description.trim() || form.title.trim(),
      receiptName: form.receiptName || undefined,
      receiptSize: form.receiptSize || undefined,
    };

    if (editing) {
      const res = updateExpense(editing.id, payload, form.editNote);
      if (!res.ok) {
        setFormError(res.error ?? 'Could not update expense.');
        return;
      }
    } else {
      addExpense(payload);
    }
    setFormOpen(false);
  };

  const handleExportCsv = () => {
    const range = resolveDateRange(
      dateFrom || dateTo ? 'custom' : 'year',
      TODAY_ISO,
      dateFrom || undefined,
      dateTo || undefined,
    );
    const data = { learners, courses, instructors, vehicles, bookings, payments, expenses, fraudAlerts };
    const snap = computeAnalyticsSnapshot(data, range, TODAY_ISO);
    const res = exportAnalyticsCsv('expenses', snap, data, role, currentUser.id);
    if (res.ok) {
      pushToast({
        title: 'Expense CSV exported',
        description: `${res.rowCount} row(s) downloaded.`,
        tone: 'success',
      });
    } else {
      pushToast({ title: 'Export restricted', description: res.error, tone: 'danger' });
    }
  };

  const activeTotalFiltered = filtered
    .filter(isActiveExpense)
    .reduce((s, e) => s + e.amount, 0);

  return (
    <div ref={rootRef} className="space-y-5">
      <div data-fg-reveal>
        <PageHeader
          title="Expense Management"
          subtitle="Record, categorize, edit, and audit operating expenses. Voided entries are retained permanently for financial integrity."
          actions={
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
              <Button size="sm" variant="primary" onClick={openAdd}>
                <Plus className="h-3.5 w-3.5" /> Add Expense
              </Button>
            </div>
          }
        />
      </div>

      {/* KPI Summary Row */}
      <div data-fg-reveal className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total Recorded"
          value={metrics.totalActive}
          format={(n) => formatCurrency(n)}
          icon={<Wallet className="h-4 w-4" />}
          accentBg="bg-[#FAE2E0]"
          accentColor="text-[#9C3B36]"
        />
        <StatCard
          label="This Month"
          value={metrics.monthTotal}
          format={(n) => formatCurrency(n)}
          icon={<TrendingDown className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <Card padding="sm" className="flex flex-col justify-between">
          <span className="text-[11.5px] font-medium text-[#77717B]">Highest Category</span>
          <div>
            <div className="font-display text-base font-bold text-[#29242F] truncate">
              {metrics.highestCategory?.category ?? '—'}
            </div>
            <div className="text-xs font-semibold tabular-nums text-[#49365F]">
              {metrics.highestCategory ? formatCurrency(metrics.highestCategory.amount) : 'No entries'}
            </div>
          </div>
        </Card>
        <StatCard
          label="Voided (Retained)"
          value={metrics.voidedCount}
          icon={<Receipt className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
      </div>

      {/* Category Chart */}
      {metrics.categoryData.length > 0 && (
        <Card data-fg-reveal>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-sm font-bold text-[#29242F]">
              Active Expenses by Category
            </h2>
            <span className="text-xs text-[#77717B] tabular-nums">
              {metrics.categoryData.length} active categories
            </span>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.categoryData.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                <XAxis dataKey="category" tick={{ fontSize: 10.5, fill: '#77717B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                <Tooltip
                  formatter={(v: unknown) => [formatCurrency(Number(v)), 'Recorded']}
                  contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }}
                />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={42}>
                  {metrics.categoryData.slice(0, 8).map((entry, idx) => (
                    <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card data-fg-reveal padding="sm" className="space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="flex items-center gap-2 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3 h-10 lg:mt-[22px]">
            <Search className="h-4 w-4 text-[#77717B] shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, vendor, ref..."
              aria-label="Search expenses"
              className="w-full bg-transparent text-xs text-[#29242F] focus:outline-none"
            />
          </div>
          <SelectField
            label="Category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            options={[
              { label: 'All Categories', value: 'all' },
              ...EXPENSE_CATEGORY_OPTIONS.map((c) => ({ label: c, value: c })),
            ]}
          />
          <InputField
            label="From Date"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <InputField
            label="To Date"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <SelectField
            label="Sort By"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            options={[
              { label: 'Newest Date', value: 'date_desc' },
              { label: 'Amount (High → Low)', value: 'amount_desc' },
              { label: 'Amount (Low → High)', value: 'amount_asc' },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1ECE2] pt-2.5 text-xs">
          <label className="inline-flex items-center gap-2 text-[#5B5560] cursor-pointer">
            <input
              type="checkbox"
              checked={showVoided}
              onChange={(e) => setShowVoided(e.target.checked)}
              className="h-4 w-4 rounded accent-[#49365F]"
            />
            Show voided records (audit trail)
          </label>
          <span className="font-semibold tabular-nums text-[#382747]">
            Filtered active total: {formatCurrency(activeTotalFiltered)}
          </span>
        </div>
      </Card>

      {/* Expense Ledger Table */}
      <Card data-fg-reveal padding="none">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Receipt className="h-5 w-5" />}
              title="No matching expenses"
              description="Adjust your category, search, or date filters, or add a new operating expense."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[#6E6774]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Expense ID</th>
                  <th className="px-4 py-3 font-semibold">Title</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold">Recorded By</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECE2]">
                {filtered.map((e) => {
                  const voided = !isActiveExpense(e);
                  return (
                    <tr
                      key={e.id}
                      className={`hover:bg-[#FAF7ED]/70 ${voided ? 'opacity-65 bg-[#FAF7ED]/40' : ''}`}
                    >
                      <td className="px-4 py-3 font-mono text-[11px] text-[#49365F]">{e.id}</td>
                      <td className="px-4 py-3">
                        <div className={`font-semibold text-[#29242F] ${voided ? 'line-through' : ''}`}>
                          {e.title ?? e.description}
                        </div>
                        <div className="text-[11px] text-[#77717B] truncate max-w-[220px]">
                          {e.vendor}
                          {e.referenceNumber ? ` · ${e.referenceNumber}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusLabel label={normalizeExpenseCategory(e.category)} tone="purple" />
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#5B5560]">
                        {formatShortDate(e.date)}
                      </td>
                      <td className="px-4 py-3 text-[#5B5560]">{e.paymentMethod}</td>
                      <td className="px-4 py-3 text-[#5B5560]">{e.recordedBy ?? 'Owner'}</td>
                      <td className="px-4 py-3">
                        <StatusLabel
                          label={voided ? 'Voided' : 'Active'}
                          tone={voided ? 'danger' : 'success'}
                        />
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums ${
                          voided ? 'text-[#77717B] line-through' : 'text-[#9C3B36]'
                        }`}
                      >
                        {formatCurrency(e.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`View expense ${e.id}`}
                            onClick={() => setViewing(e)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {!voided && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Edit expense ${e.id}`}
                              onClick={() => openEdit(e)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {!voided && isOwner && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Void expense ${e.id}`}
                              onClick={() => {
                                setVoidTarget(e);
                                setVoidReason('');
                              }}
                            >
                              <Ban className="h-3.5 w-3.5 text-[#9C3B36]" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Expense Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Expense — ${editing.id}` : 'Record Operating Expense'}
        subtitle="Changes are logged in the expense audit trail to preserve financial history."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {formError && (
            <div className="rounded-xl bg-[#FAE2E0] px-3 py-2 text-xs text-[#9C3B36] font-medium">
              {formError}
            </div>
          )}
          <InputField
            label="Expense Title *"
            required
            placeholder="e.g. December Office Rent"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Expense Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
              options={EXPENSE_CATEGORY_OPTIONS.map((c) => ({ label: c, value: c }))}
            />
            <InputField
              label="Amount (INR) *"
              type="number"
              min={1}
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <InputField
              label="Expense Date *"
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
            <SelectField
              label="Payment Method"
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}
              options={METHOD_OPTIONS}
            />
            <InputField
              label="Vendor / Payee"
              placeholder="e.g. CitySquare Properties"
              value={form.vendor}
              onChange={(e) => setForm({ ...form, vendor: e.target.value })}
            />
            <InputField
              label="Reference Number"
              placeholder="e.g. EXP-2026-120"
              value={form.referenceNumber}
              onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
            />
            <SelectField
              label="Linked Vehicle (optional)"
              value={form.vehicleId}
              onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
              options={[
                { label: 'None', value: '' },
                ...vehicles.map((v) => ({ label: `${v.name} (${v.registrationNumber})`, value: v.id })),
              ]}
            />
            <SelectField
              label="Linked Instructor (optional)"
              value={form.instructorId}
              onChange={(e) => setForm({ ...form, instructorId: e.target.value })}
              options={[
                { label: 'None', value: '' },
                ...instructors.map((i) => ({ label: i.name, value: i.id })),
              ]}
            />
          </div>
          <TextareaField
            label="Description"
            placeholder="Add context for audit review..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
          />
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#29242F]">
              Receipt Attachment (optional demo reference)
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleReceiptPick}
              className="block w-full text-xs text-[#5B5560] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EDE6F5] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#49365F]"
            />
            {form.receiptName && (
              <p className="text-[11px] text-[#22664E] flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" /> Attached: {form.receiptName} ({form.receiptSize})
              </p>
            )}
          </div>
          {editing && (
            <InputField
              label="Edit Reason (audit trail)"
              placeholder="e.g. Corrected invoice total"
              value={form.editNote}
              onChange={(e) => setForm({ ...form, editNote: e.target.value })}
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Expense & Audit History Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.title ?? viewing?.description ?? 'Expense Details'}
        subtitle={viewing ? `${viewing.id} · ${normalizeExpenseCategory(viewing.category)}` : undefined}
        maxWidth="max-w-lg"
      >
        {viewing && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <StatusLabel
                label={isActiveExpense(viewing) ? 'Active' : 'Voided'}
                tone={isActiveExpense(viewing) ? 'success' : 'danger'}
              />
              <span className="font-display text-xl font-bold tabular-nums text-[#29242F]">
                {formatCurrency(viewing.amount)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#FAF7ED] p-3 border border-[#EAE5DC]">
              <div>
                <div className="text-[#77717B]">Date</div>
                <div className="font-semibold tabular-nums text-[#29242F]">{viewing.date}</div>
              </div>
              <div>
                <div className="text-[#77717B]">Payment Method</div>
                <div className="font-semibold text-[#29242F]">{viewing.paymentMethod}</div>
              </div>
              <div>
                <div className="text-[#77717B]">Vendor</div>
                <div className="font-semibold text-[#29242F]">{viewing.vendor}</div>
              </div>
              <div>
                <div className="text-[#77717B]">Recorded By</div>
                <div className="font-semibold text-[#29242F]">{viewing.recordedBy ?? 'Owner'}</div>
              </div>
              {viewing.referenceNumber && (
                <div className="col-span-2">
                  <div className="text-[#77717B]">Reference Number</div>
                  <div className="font-mono text-[#49365F]">{viewing.referenceNumber}</div>
                </div>
              )}
              {viewing.receiptName && (
                <div className="col-span-2">
                  <div className="text-[#77717B]">Receipt Attachment</div>
                  <div className="font-medium text-[#22664E]">
                    {viewing.receiptName} ({viewing.receiptSize ?? 'attached'})
                  </div>
                </div>
              )}
              <div className="col-span-2">
                <div className="text-[#77717B]">Description</div>
                <div className="text-[#29242F]">{viewing.description}</div>
              </div>
            </div>

            {!isActiveExpense(viewing) && (
              <div className="rounded-xl bg-[#FAE2E0]/70 p-3 text-[#9C3B36] space-y-1">
                <div className="font-semibold">Voided Record Notice</div>
                <div>Reason: {viewing.voidReason ?? 'Not specified'}</div>
                <div>
                  By {viewing.voidedBy ?? 'Owner'} · {viewing.voidedAt ?? ''}
                </div>
              </div>
            )}

            <div className="space-y-2 border-t border-[#EAE5DC] pt-3">
              <div className="flex items-center gap-1.5 font-semibold text-[#29242F]">
                <History className="h-3.5 w-3.5 text-[#49365F]" />
                Audit History ({viewing.history?.length ?? 0})
              </div>
              {!viewing.history || viewing.history.length === 0 ? (
                <p className="text-[#77717B]">Initial seeded record. Future edits appear here.</p>
              ) : (
                <div className="space-y-1.5">
                  {[...viewing.history].reverse().map((h) => (
                    <div key={h.id} className="rounded-lg bg-white border border-[#EAE5DC] p-2.5">
                      <div className="flex justify-between font-semibold text-[#29242F]">
                        <span>{h.action}</span>
                        <span className="tabular-nums text-[#77717B]">{h.timestamp}</span>
                      </div>
                      <p className="text-[#5B5560]">{h.note}</p>
                      <p className="text-[#8D8593]">Actor: {h.actor}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Owner-Only Void Expense Confirmation Modal */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title="Void Expense Record?"
        subtitle="Financial records are never silently deleted. Voiding excludes this amount from P&L totals while retaining the audit entry."
        maxWidth="max-w-md"
      >
        {voidTarget && (
          <div className="space-y-3">
            <div className="rounded-xl bg-[#FAF7ED] p-3 text-xs">
              <div className="font-semibold text-[#29242F]">
                {voidTarget.title ?? voidTarget.description}
              </div>
              <div className="text-[#9C3B36] font-bold tabular-nums mt-0.5">
                {formatCurrency(voidTarget.amount)} · {voidTarget.date}
              </div>
            </div>
            <TextareaField
              label="Reason for Voiding *"
              required
              placeholder="e.g. Duplicate entry or invoice cancelled by vendor"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              rows={2}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setVoidTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={!voidReason.trim()}
                onClick={() => {
                  const res = voidExpense(voidTarget.id, voidReason);
                  if (res.ok) setVoidTarget(null);
                }}
              >
                Confirm Void
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
