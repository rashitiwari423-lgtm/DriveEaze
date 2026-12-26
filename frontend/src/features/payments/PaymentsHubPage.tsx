import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  CreditCard,
  FileText,
  IndianRupee,
  Info,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Settings2,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  EmptyState,
  InputField,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
  TextareaField,
} from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type {
  FreezePolicySettings,
  InvoiceTaxSettings,
  Payment,
  PaymentMethod,
  PaymentReminder,
  PaymentReminderStatus,
  PaymentStatus,
} from '../../types';
import { MONTHLY_REVENUE_SERIES, TODAY_ISO } from '../../services/mockData';
import {
  DEFAULT_FREEZE_POLICY,
  DEFAULT_INVOICE_TAX,
  canActorManagePayments,
  canActorRecordPayment,
  canActorRefundPayment,
  computeCourseWiseRevenue,
  computeEffectivePaymentStatus,
  computeMonthlyRevenueFromPayments,
  computePaymentDashboardMetrics,
  computePaymentMethodBreakdown,
  formatCurrency,
  formatShortDate,
  getAccessiblePaymentReminders,
  getAccessiblePayments,
} from '../../utils/domain';
import { animateStaggerIn } from '../../utils/motion';
import { RecordPaymentModal } from './RecordPaymentModal';
import { RefundPaymentModal } from './RefundPaymentModal';
import { InvoiceReceiptModal } from './InvoiceReceiptModal';
import { PaymentReminderModal } from './PaymentReminderModal';
import { CourseFreezeHub } from './CourseFreezeHub';
import {
  METHOD_OPTIONS,
  REMINDER_STATUS_OPTIONS,
  computeLearnerFinanceForEnrollment,
  getPaymentStatusTone,
  getReminderStatusTone,
} from './paymentShared';

const PIE_COLORS = ['#49365F', '#3D9877', '#E8B94F', '#5D91B7', '#D66B65'];

export const PaymentsHubPage: React.FC<{ defaultTab?: string }> = ({ defaultTab = 'overview' }) => {
  const {
    role,
    currentUser,
    learners,
    courses,
    payments,
    paymentReminders,
    expenses,
    settings,
    markPaymentPaid,
    updatePaymentReminderStatus,
    updateFreezePolicy,
    updateInvoiceTaxSettings,
  } = useApp();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  const isOwner = role === 'owner';
  const isManager = canActorManagePayments(role);
  const canRecord = canActorRecordPayment(role);
  const canRefund = canActorRefundPayment(role);
  const isLearner = role === 'learner';

  const [tab, setTab] = useState(defaultTab);
  const [recordOpen, setRecordOpen] = useState(false);
  const [recordLearnerId, setRecordLearnerId] = useState<string | undefined>(undefined);
  const [refundTarget, setRefundTarget] = useState<Payment | null>(null);
  const [docState, setDocState] = useState<{ payment: Payment; mode: 'invoice' | 'receipt' } | null>(null);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderLearnerId, setReminderLearnerId] = useState<string | undefined>(undefined);

  // Filters for transactions tab
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Policies tab state (Owner only)
  const [policyDraft, setPolicyDraft] = useState<FreezePolicySettings>(
    settings.freezePolicy ?? DEFAULT_FREEZE_POLICY,
  );
  const [taxDraft, setTaxDraft] = useState<InvoiceTaxSettings>(
    settings.invoiceTax ?? DEFAULT_INVOICE_TAX,
  );

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    setPolicyDraft(settings.freezePolicy ?? DEFAULT_FREEZE_POLICY);
    setTaxDraft(settings.invoiceTax ?? DEFAULT_INVOICE_TAX);
  }, [settings.freezePolicy, settings.invoiceTax]);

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

  const scopedPayments = useMemo(
    () => getAccessiblePayments(role, currentUser.id, payments),
    [role, currentUser.id, payments],
  );
  const scopedReminders = useMemo(
    () => getAccessiblePaymentReminders(role, currentUser.id, paymentReminders),
    [role, currentUser.id, paymentReminders],
  );
  const scopedLearners = useMemo(
    () => (isLearner ? learners.filter((l) => l.id === currentUser.id) : learners),
    [isLearner, learners, currentUser.id],
  );

  const taxSettings = settings.invoiceTax ?? DEFAULT_INVOICE_TAX;

  const metrics = useMemo(
    () => computePaymentDashboardMetrics(scopedPayments, scopedLearners, courses, taxSettings, TODAY_ISO),
    [scopedPayments, scopedLearners, courses, taxSettings],
  );

  const methodBreakdown = useMemo(
    () => computePaymentMethodBreakdown(scopedPayments),
    [scopedPayments],
  );

  const courseRevenue = useMemo(
    () => computeCourseWiseRevenue(scopedPayments, courses, scopedLearners),
    [scopedPayments, courses, scopedLearners],
  );

  const monthlySeries = useMemo(
    () => computeMonthlyRevenueFromPayments(payments, expenses, MONTHLY_REVENUE_SERIES),
    [payments, expenses],
  );

  const learnerSummaries = useMemo(
    () =>
      scopedLearners.map((learner) => {
        const course = courses.find((c) => c.id === learner.courseId);
        const fin = computeLearnerFinanceForEnrollment(learner, scopedPayments, course, taxSettings, TODAY_ISO);
        return { id: learner.id, learner, course, fin };
      }),
    [scopedLearners, courses, scopedPayments, taxSettings],
  );

  const filteredTransactions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedPayments
      .filter((p) => {
        const eff = computeEffectivePaymentStatus(p, TODAY_ISO);
        if (statusFilter !== 'all' && eff !== statusFilter) return false;
        if (methodFilter !== 'all' && p.method !== methodFilter) return false;
        if (dateFrom && p.date < dateFrom) return false;
        if (dateTo && p.date > dateTo) return false;
        if (!q) return true;
        const lrn = learners.find((l) => l.id === p.learnerId);
        return (
          p.invoiceNumber.toLowerCase().includes(q) ||
          (p.receiptNumber ?? '').toLowerCase().includes(q) ||
          p.reference.toLowerCase().includes(q) ||
          (lrn?.name ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [scopedPayments, query, statusFilter, methodFilter, dateFrom, dateTo, learners]);

  const openBalanceRows = learnerSummaries.filter((r) => r.fin.balance > 0);
  const pendingFreezeCount = scopedLearners.reduce(
    (sum, l) => sum + l.freezeHistory.filter((f) => f.status === 'Pending' || f.status === 'Resume Requested').length,
    0,
  );

  const tabs = useMemo(() => {
    const items: { id: string; label: string; count?: number }[] = [
      { id: 'overview', label: 'Overview' },
      { id: 'transactions', label: 'Transactions', count: scopedPayments.length },
    ];
    if (!isLearner) {
      items.push({ id: 'balances', label: 'Learner Balances', count: learnerSummaries.length });
    }
    items.push({ id: 'reminders', label: 'Reminders', count: scopedReminders.length });
    items.push({ id: 'freeze', label: 'Course Freezes', count: pendingFreezeCount || undefined });
    if (isOwner) {
      items.push({ id: 'policies', label: 'Policies & Tax' });
    }
    return items;
  }, [scopedPayments.length, learnerSummaries.length, scopedReminders.length, pendingFreezeCount, isLearner, isOwner]);

  const pageTitle = defaultTab === 'freeze' ? 'Course Freeze Management' : isLearner ? 'My Payments & Freezes' : 'Payment Management';
  const pageSubtitle = isLearner
    ? 'View your personal invoices, receipts, fee reminders, and course freeze history (INR ₹).'
    : 'INR fee collection, invoices, receipts, reminders, and course freeze workflows (demo/mock records).';

  return (
    <div ref={rootRef} className="space-y-5">
      <PageHeader
        title={pageTitle}
        subtitle={pageSubtitle}
        actions={
          <>
            {isManager && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setReminderLearnerId(undefined);
                  setReminderOpen(true);
                }}
              >
                <Bell className="h-3.5 w-3.5" />
                Log Reminder
              </Button>
            )}
            {canRecord && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setRecordLearnerId(undefined);
                  setRecordOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Record Payment
              </Button>
            )}
          </>
        }
      />

      {/* Demo Transparency Strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DFECF6] bg-[#DFECF6]/45 px-3.5 py-2.5 text-xs text-[#2C5B7D]">
        <Info className="h-4 w-4 shrink-0" />
        <span>
          <strong className="font-semibold">Demo / Manual Ledger:</strong> Payment records, invoices, receipts, and reminders are frontend mock records in INR (₹). No real payment gateway charge or external SMS/WhatsApp/email message is sent.
        </span>
      </div>

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {/* ---------- OVERVIEW TAB ---------- */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* 6 KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
            <StatCard
              label="Total Revenue"
              value={metrics.totalRevenue}
              format={(n) => formatCurrency(n)}
              delta="Agreed enrollments"
              deltaTone="neutral"
              icon={<TrendingUp className="h-4 w-4" />}
              accentBg="bg-[#EDE6F5]"
              accentColor="text-[#49365F]"
            />
            <StatCard
              label="Collected"
              value={metrics.totalCollected}
              format={(n) => formatCurrency(n)}
              delta={`${metrics.paidCount} paid entries`}
              deltaTone="success"
              icon={<IndianRupee className="h-4 w-4" />}
              accentBg="bg-[#DFF2EB]"
              accentColor="text-[#22664E]"
            />
            <StatCard
              label="Pending"
              value={metrics.pendingPayments}
              format={(n) => formatCurrency(n)}
              delta={`${metrics.pendingCount} due upcoming`}
              deltaTone={metrics.pendingCount > 0 ? 'warning' : 'neutral'}
              icon={<CreditCard className="h-4 w-4" />}
              accentBg="bg-[#DFECF6]"
              accentColor="text-[#2C5B7D]"
            />
            <StatCard
              label="Overdue"
              value={metrics.overduePayments}
              format={(n) => formatCurrency(n)}
              delta={`${metrics.overdueCount} past due date`}
              deltaTone={metrics.overdueCount > 0 ? 'danger' : 'success'}
              icon={<AlertCircle className="h-4 w-4" />}
              accentBg="bg-[#FAE2E0]"
              accentColor="text-[#9C3B36]"
            />
            <StatCard
              label="Partial"
              value={metrics.partialPaymentsAmount}
              format={(n) => formatCurrency(n)}
              delta={`${metrics.partialPaymentsCount} installments`}
              deltaTone="warning"
              icon={<FileText className="h-4 w-4" />}
              accentBg="bg-[#FCECD2]"
              accentColor="text-[#8F5B0F]"
            />
            <StatCard
              label="Refunds"
              value={metrics.refundsTotal}
              format={(n) => formatCurrency(n)}
              delta={`${metrics.refundsCount} adjusted`}
              deltaTone="neutral"
              icon={<RotateCcw className="h-4 w-4" />}
              accentBg="bg-[#F3EFE6]"
              accentColor="text-[#5B5560]"
            />
          </div>

          {!isLearner && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Monthly Revenue vs Expenses */}
              <Card className="lg:col-span-2">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#29242F]">
                      Monthly Revenue vs Expenses (INR)
                    </h3>
                    <p className="text-[11px] text-[#77717B]">
                      Includes recorded INR collections and operating costs.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-[#5B5560]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#49365F]" /> Revenue
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#E8B94F]" /> Expenses
                    </span>
                  </div>
                </div>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlySeries} margin={{ top: 6, right: 8, left: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#77717B' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#77717B' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                      />
                      <Tooltip
                        formatter={(val: unknown) => formatCurrency(Number(val))}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #EAE5DC',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="revenue" name="Revenue" fill="#49365F" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#E8B94F" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Payment Method Breakdown */}
              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  Payment Method Breakdown
                </h3>
                <p className="text-[11px] text-[#77717B]">Collected payments by method</p>
                {methodBreakdown.length === 0 ? (
                  <p className="mt-8 text-center text-xs text-[#77717B]">No collected entries yet.</p>
                ) : (
                  <>
                    <div className="mt-2 h-[155px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={methodBreakdown}
                            dataKey="amount"
                            nameKey="method"
                            innerRadius={42}
                            outerRadius={66}
                            paddingAngle={3}
                          >
                            {methodBreakdown.map((_, idx) => (
                              <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(val: unknown) => formatCurrency(Number(val))} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 space-y-1.5 text-xs">
                      {methodBreakdown.map((m, idx) => (
                        <div key={m.method} className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[#5B5560]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                            />
                            {m.method} ({m.count})
                          </span>
                          <span className="font-semibold tabular-nums text-[#29242F]">
                            {formatCurrency(m.amount)} ({m.percentage}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Course-wise Revenue OR Learner Fee Summary */}
            {!isLearner ? (
              <Card>
                <h3 className="mb-3 font-display text-sm font-bold text-[#29242F]">
                  Course-wise Revenue
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#EAE5DC] text-[#6E6774]">
                      <tr>
                        <th className="py-2 font-semibold">Course</th>
                        <th className="py-2 font-semibold text-right">Learners</th>
                        <th className="py-2 font-semibold text-right">Collected</th>
                        <th className="py-2 font-semibold text-right">Pending</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECE2]">
                      {courseRevenue.map((row) => (
                        <tr key={row.courseId}>
                          <td className="py-2.5 font-medium text-[#29242F]">
                            {row.courseName}
                            <span className="ml-1.5 text-[11px] text-[#77717B]">({row.code})</span>
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-[#5B5560]">{row.learners}</td>
                          <td className="py-2.5 text-right tabular-nums font-semibold text-[#22664E]">
                            {formatCurrency(row.collected)}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-[#9C3B36]">
                            {formatCurrency(row.pending)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ) : (
              learnerSummaries[0] && (
                <Card>
                  <h3 className="mb-3 font-display text-sm font-bold text-[#29242F]">
                    My Fee Breakdown
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#5B5560]">Course</span>
                      <span className="font-semibold">{learnerSummaries[0].course?.name ?? learnerSummaries[0].learner.enrolledCourseName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5B5560]">Agreed Course Fee</span>
                      <span className="tabular-nums font-semibold">{formatCurrency(learnerSummaries[0].fin.agreedCourseFee)}</span>
                    </div>
                    {learnerSummaries[0].fin.discount > 0 && (
                      <div className="flex justify-between text-[#22664E]">
                        <span>Discount</span>
                        <span className="tabular-nums font-semibold">- {formatCurrency(learnerSummaries[0].fin.discount)}</span>
                      </div>
                    )}
                    {taxSettings.taxEnabled && (
                      <div className="flex justify-between">
                        <span className="text-[#5B5560]">{taxSettings.taxLabel} ({taxSettings.taxRatePercent}%)</span>
                        <span className="tabular-nums font-semibold">{formatCurrency(learnerSummaries[0].fin.taxAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-[#EAE5DC] pt-2">
                      <span className="font-semibold text-[#29242F]">Final Payable</span>
                      <span className="tabular-nums font-bold">{formatCurrency(learnerSummaries[0].fin.finalPayable)}</span>
                    </div>
                    <div className="flex justify-between text-[#22664E]">
                      <span>Paid</span>
                      <span className="tabular-nums font-bold">{formatCurrency(learnerSummaries[0].fin.paid)}</span>
                    </div>
                    <div className="flex justify-between text-[#9C3B36]">
                      <span>Remaining Balance</span>
                      <span className="tabular-nums font-bold">{formatCurrency(learnerSummaries[0].fin.balance)}</span>
                    </div>
                  </div>
                </Card>
              )
            )}

            {/* Pending Fee Reminders Queue */}
            <Card>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  {isLearner ? 'My Fee Reminders' : 'Pending Fee Reminders'}
                </h3>
                <button
                  type="button"
                  onClick={() => setTab('reminders')}
                  className="text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>
              {openBalanceRows.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#77717B]">
                  All accessible enrollments are paid in full.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {openBalanceRows.slice(0, 4).map(({ learner, fin }) => (
                    <div
                      key={learner.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#29242F]">{learner.name}</p>
                        <p className="text-[11px] text-[#77717B]">
                          Due: {learner.feeDueDate ? formatShortDate(learner.feeDueDate) : 'TBD'} · <span className="font-semibold text-[#9C3B36]">{fin.status}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-display text-xs font-bold tabular-nums text-[#9C3B36]">
                          {formatCurrency(fin.balance)}
                        </span>
                        {isManager && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setReminderLearnerId(learner.id);
                              setReminderOpen(true);
                            }}
                          >
                            Remind
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Recent Transactions */}
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#29242F]">Recent Transactions</h3>
              <button
                type="button"
                onClick={() => setTab('transactions')}
                className="text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
              >
                Open full ledger
              </button>
            </div>
            <div className="divide-y divide-[#F1ECE2]">
              {scopedPayments
                .slice()
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 5)
                .map((p) => {
                  const lrn = learners.find((l) => l.id === p.learnerId);
                  const eff = computeEffectivePaymentStatus(p, TODAY_ISO);
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#29242F]">
                          {p.invoiceNumber} · {lrn?.name ?? 'Learner'}
                        </p>
                        <p className="text-[11px] text-[#77717B]">
                          {formatShortDate(p.date)} · {p.method} · {p.reference}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <StatusLabel label={eff} tone={getPaymentStatusTone(eff)} />
                        <span className="font-display font-bold tabular-nums text-[#29242F]">
                          {formatCurrency(p.amount)}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDocState({ payment: p, mode: 'invoice' })}
                        >
                          Invoice
                        </Button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </Card>
        </div>
      )}

      {/* ---------- TRANSACTIONS TAB ---------- */}
      {tab === 'transactions' && (
        <div className="space-y-4">
          <Card padding="sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#A39CA8]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search invoice, receipt, learner, or reference..."
                  className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white pl-9 pr-3 text-sm focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | PaymentStatus)}
                aria-label="Filter by payment status"
                className="h-10 rounded-xl border border-[#EAE5DC] bg-white px-3 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
                <option value="Refunded">Refunded</option>
              </select>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
                aria-label="Filter by payment method"
                className="h-10 rounded-xl border border-[#EAE5DC] bg-white px-3 text-sm"
              >
                <option value="all">All Methods</option>
                {METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  aria-label="From date"
                  className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-2 text-xs"
                />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  aria-label="To date"
                  className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-2 text-xs"
                />
              </div>
            </div>
          </Card>

          <DataTable
            data={filteredTransactions}
            columns={[
              {
                header: 'Invoice / Receipt',
                accessorKey: 'invoiceNumber',
                cell: (p) => (
                  <div>
                    <p className="font-semibold text-[#29242F]">{p.invoiceNumber}</p>
                    <p className="text-[11px] text-[#77717B]">
                      {p.receiptNumber ?? 'Receipt pending'} · Demo
                    </p>
                  </div>
                ),
              },
              {
                header: 'Learner',
                cell: (p) => {
                  const lrn = learners.find((l) => l.id === p.learnerId);
                  return (
                    <div className="flex items-center gap-2">
                      <Avatar src={lrn?.avatarUrl} name={lrn?.name ?? 'L'} size="sm" />
                      <div>
                        <p className="font-medium text-[#29242F]">{lrn?.name ?? 'Unknown'}</p>
                        <p className="text-[11px] text-[#77717B]">{lrn?.enrolledCourseName ?? ''}</p>
                      </div>
                    </div>
                  );
                },
              },
              {
                header: 'Date / Due',
                accessorKey: 'date',
                cell: (p) => (
                  <div className="text-xs">
                    <p>{formatShortDate(p.date)}</p>
                    {p.dueDate && (p.status === 'Pending' || p.status === 'Overdue') && (
                      <p className="text-[11px] text-[#9C3B36]">Due {formatShortDate(p.dueDate)}</p>
                    )}
                  </div>
                ),
              },
              {
                header: 'Method',
                accessorKey: 'method',
                cell: (p) => (
                  <div>
                    <p className="text-xs font-medium">{p.method}</p>
                    <p className="text-[11px] text-[#77717B]">{p.reference}</p>
                  </div>
                ),
              },
              {
                header: 'Amount',
                accessorKey: 'amount',
                cell: (p) => (
                  <div>
                    <p className="font-display font-bold tabular-nums text-[#29242F]">
                      {formatCurrency(p.amount)}
                    </p>
                    {(p.refundedAmount ?? 0) > 0 && (
                      <p className="text-[11px] text-[#49365F]">
                        Refund: {formatCurrency(p.refundedAmount ?? 0)}
                      </p>
                    )}
                  </div>
                ),
              },
              {
                header: 'Status',
                accessorKey: 'status',
                cell: (p) => {
                  const eff = computeEffectivePaymentStatus(p, TODAY_ISO);
                  return <StatusLabel label={eff} tone={getPaymentStatusTone(eff)} />;
                },
              },
              {
                header: 'Actions',
                sortable: false,
                cell: (p) => {
                  const eff = computeEffectivePaymentStatus(p, TODAY_ISO);
                  const canMarkPaid = isManager && (eff === 'Pending' || eff === 'Overdue');
                  const refundable = canRefund && (eff === 'Paid' || eff === 'Partially Paid') && p.amount - (p.refundedAmount ?? 0) > 0;
                  return (
                    <div className="flex flex-wrap items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDocState({ payment: p, mode: 'invoice' })}
                        title="View Invoice"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDocState({ payment: p, mode: 'receipt' })}
                        title="View Receipt"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                      </Button>
                      {canMarkPaid && (
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() => markPaymentPaid(p.id)}
                        >
                          <CheckCircle2 className="h-3 w-3" /> Paid
                        </Button>
                      )}
                      {refundable && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setRefundTarget(p)}
                        >
                          Refund
                        </Button>
                      )}
                    </div>
                  );
                },
              },
            ]}
          />
        </div>
      )}

      {/* ---------- LEARNER BALANCES TAB ---------- */}
      {tab === 'balances' && !isLearner && (
        <DataTable
          data={learnerSummaries}
          columns={[
            {
              header: 'Learner',
              cell: ({ learner, course }) => (
                <div className="flex items-center gap-2">
                  <Avatar src={learner.avatarUrl} name={learner.name} size="sm" />
                  <div>
                    <p className="font-semibold text-[#29242F]">{learner.name}</p>
                    <p className="text-[11px] text-[#77717B]">
                      {learner.learnerCode ?? learner.id} · {course?.name ?? learner.enrolledCourseName}
                    </p>
                  </div>
                </div>
              ),
            },
            {
              header: 'Agreed Fee',
              cell: ({ fin }) => <span className="tabular-nums">{formatCurrency(fin.agreedCourseFee)}</span>,
            },
            {
              header: 'Discount',
              cell: ({ fin }) => (
                <span className="tabular-nums text-[#22664E]">
                  {fin.discount > 0 ? `- ${formatCurrency(fin.discount)}` : '—'}
                </span>
              ),
            },
            {
              header: 'Final Payable',
              cell: ({ fin }) => (
                <span className="font-semibold tabular-nums">{formatCurrency(fin.finalPayable)}</span>
              ),
            },
            {
              header: 'Paid',
              cell: ({ fin }) => (
                <span className="font-semibold tabular-nums text-[#22664E]">
                  {formatCurrency(fin.paid)}
                </span>
              ),
            },
            {
              header: 'Balance',
              cell: ({ fin }) => (
                <span className={`font-display font-bold tabular-nums ${fin.balance > 0 ? 'text-[#9C3B36]' : 'text-[#22664E]'}`}>
                  {formatCurrency(fin.balance)}
                </span>
              ),
            },
            {
              header: 'Status',
              cell: ({ fin }) => <StatusLabel label={fin.status} tone={getPaymentStatusTone(fin.status)} />,
            },
            {
              header: 'Actions',
              sortable: false,
              cell: ({ learner, fin }) => (
                <div className="flex items-center gap-1.5">
                  {canRecord && fin.balance > 0 && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setRecordLearnerId(learner.id);
                        setRecordOpen(true);
                      }}
                    >
                      Pay
                    </Button>
                  )}
                  {isManager && fin.balance > 0 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setReminderLearnerId(learner.id);
                        setReminderOpen(true);
                      }}
                    >
                      Remind
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {/* ---------- REMINDERS TAB ---------- */}
      {tab === 'reminders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FCECD2] bg-[#FCECD2]/45 px-4 py-2.5 text-xs text-[#8F5B0F]">
            <span>
              <strong>Mock Reminder Log:</strong> Reminders below are frontend previews only — no real SMS, WhatsApp, or email messages are dispatched.
            </span>
            {isManager && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setReminderLearnerId(undefined);
                  setReminderOpen(true);
                }}
              >
                <Bell className="h-3.5 w-3.5" /> New Reminder Preview
              </Button>
            )}
          </div>

          {scopedReminders.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title="No reminder previews yet"
              description="Create a mock payment reminder preview for any learner with an open or overdue fee balance."
            />
          ) : (
            <div className="space-y-3">
              {scopedReminders.map((rem: PaymentReminder) => {
                const lrn = learners.find((l) => l.id === rem.learnerId);
                return (
                  <Card key={rem.id} padding="sm">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#29242F]">{lrn?.name ?? 'Learner'}</span>
                          <StatusLabel label={rem.status} tone={getReminderStatusTone(rem.status)} />
                          <StatusLabel label={rem.channel} tone="neutral" />
                          <span className="text-xs font-bold tabular-nums text-[#9C3B36]">
                            {formatCurrency(rem.outstandingBalance)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#77717B]">
                          Created: {formatShortDate(rem.createdAt)}
                          {rem.lastReminderDate ? ` · Last Logged: ${formatShortDate(rem.lastReminderDate)}` : ''}
                          {rem.dueDate ? ` · Due: ${formatShortDate(rem.dueDate)}` : ''}
                        </p>
                        <p className="rounded-lg bg-[#FAF7ED] p-2.5 text-xs text-[#5B5560]">
                          {rem.messagePreview}
                        </p>
                        {rem.notes && (
                          <p className="text-[11px] text-[#49365F]">Note: {rem.notes}</p>
                        )}
                      </div>

                      {isManager && (
                        <div className="shrink-0 w-44">
                          <SelectField
                            label="Update Status"
                            value={rem.status}
                            onChange={(e) =>
                              updatePaymentReminderStatus(
                                rem.id,
                                e.target.value as PaymentReminderStatus,
                              )
                            }
                            options={REMINDER_STATUS_OPTIONS}
                          />
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------- COURSE FREEZE TAB ---------- */}
      {tab === 'freeze' && <CourseFreezeHub embedded />}

      {/* ---------- OWNER POLICIES & TAX TAB ---------- */}
      {tab === 'policies' && isOwner && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <div className="mb-4 flex items-center gap-2">
              <Snowflake className="h-4 w-4 text-[#49365F]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  Course Freeze Policy Settings
                </h3>
                <p className="text-[11px] text-[#77717B]">
                  Explicitly control school behavior before any freeze approval.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <InputField
                label="Maximum Freeze Duration (days)"
                type="number"
                min="1"
                max="365"
                value={policyDraft.maxFreezeDays}
                onChange={(e) =>
                  setPolicyDraft({ ...policyDraft, maxFreezeDays: Math.max(1, Number(e.target.value) || 60) })
                }
              />

              {[
                { key: 'autoRefundOnFreeze', label: 'Auto-refund fees on freeze approval (default off)' },
                { key: 'waivePendingFeesOnFreeze', label: 'Waive pending balance on freeze approval (default off)' },
                { key: 'autoExtendValidityOnFreeze', label: 'Auto-extend course validity period (default off)' },
                { key: 'allowLearnerFreezeRequest', label: 'Allow learners to submit freeze requests' },
                { key: 'allowLearnerResumeRequest', label: 'Allow learners to request course resume' },
                { key: 'requireSupportingDocumentForMedical', label: 'Require supporting doc metadata for Medical freeze' },
              ].map((item) => {
                const checked = Boolean(policyDraft[item.key as keyof FreezePolicySettings]);
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 px-3 py-2.5 cursor-pointer"
                  >
                    <span className="font-medium text-[#29242F]">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setPolicyDraft({ ...policyDraft, [item.key]: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#49365F]"
                    />
                  </label>
                );
              })}

              <TextareaField
                label="Policy Summary Shown to Staff & Learners"
                rows={3}
                value={policyDraft.policySummaryNote}
                onChange={(e) => setPolicyDraft({ ...policyDraft, policySummaryNote: e.target.value })}
              />

              <Button
                variant="purple"
                onClick={() => updateFreezePolicy(policyDraft)}
              >
                Save Freeze Policy
              </Button>
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-[#49365F]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  Optional Invoice Tax Settings
                </h3>
                <p className="text-[11px] text-[#77717B]">
                  No tax rate is applied unless explicitly enabled by the school owner.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 px-3 py-2.5 cursor-pointer">
                <span className="font-medium text-[#29242F]">Enable optional tax line on invoices</span>
                <input
                  type="checkbox"
                  checked={taxDraft.taxEnabled}
                  onChange={(e) => setTaxDraft({ ...taxDraft, taxEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#49365F]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Tax Label"
                  value={taxDraft.taxLabel}
                  onChange={(e) => setTaxDraft({ ...taxDraft, taxLabel: e.target.value })}
                  placeholder="e.g. GST"
                />
                <InputField
                  label="Tax Rate (%)"
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={taxDraft.taxRatePercent}
                  onChange={(e) =>
                    setTaxDraft({ ...taxDraft, taxRatePercent: Math.max(0, Number(e.target.value) || 0) })
                  }
                />
              </div>

              <InputField
                label="School Reg No / GSTIN (optional)"
                value={taxDraft.schoolGstinOrRegNo ?? ''}
                onChange={(e) => setTaxDraft({ ...taxDraft, schoolGstinOrRegNo: e.target.value })}
                placeholder="Optional identifier printed on invoices"
              />

              <TextareaField
                label="Invoice Footer Note"
                rows={3}
                value={taxDraft.invoiceFooterNote ?? ''}
                onChange={(e) => setTaxDraft({ ...taxDraft, invoiceFooterNote: e.target.value })}
              />

              <Button
                variant="primary"
                onClick={() => updateInvoiceTaxSettings(taxDraft)}
              >
                Save Invoice Tax Settings
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Modals */}
      <RecordPaymentModal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        defaultLearnerId={recordLearnerId}
      />

      <RefundPaymentModal
        payment={refundTarget}
        onClose={() => setRefundTarget(null)}
      />

      <InvoiceReceiptModal
        payment={docState?.payment ?? null}
        mode={docState?.mode ?? 'invoice'}
        onSwitchMode={(mode) => setDocState((prev) => (prev ? { ...prev, mode } : null))}
        onClose={() => setDocState(null)}
      />

      <PaymentReminderModal
        open={reminderOpen}
        onClose={() => setReminderOpen(false)}
        defaultLearnerId={reminderLearnerId}
      />
    </div>
  );
};
