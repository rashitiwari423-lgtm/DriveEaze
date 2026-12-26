import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarClock,
  Car,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  IndianRupee,
  Info,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { DateRangePreset } from '../../types';
import {
  DATE_RANGE_PRESETS,
  canRoleExportReport,
  computeAnalyticsSnapshot,
  exportAnalyticsCsv,
  resolveDateRange,
  type ExportReportType,
} from '../../utils/analytics';
import { formatCurrency } from '../../utils/domain';
import { animateStaggerIn, animateViewSwap } from '../../utils/motion';
import { TODAY_ISO } from '../../services/mockData';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';

const CHART_COLORS = ['#49365F', '#3D9877', '#E8B94F', '#5D91B7', '#D66B65', '#705987'];

const EXPORT_CATALOG: { id: ExportReportType; title: string; description: string }[] = [
  { id: 'revenue', title: 'Revenue Report', description: 'Paid, partially paid, pending, and refunded invoice records.' },
  { id: 'expenses', title: 'Expense Report', description: 'Active and voided operating expense entries by category.' },
  { id: 'pnl', title: 'Profit & Loss Statement', description: 'Net profit reconciliation strictly excluding pending dues.' },
  { id: 'learners', title: 'Learner Report', description: 'Enrollment progress summary without private contact details.' },
  { id: 'instructors', title: 'Instructor Report', description: 'Transparent assigned, completed, cancelled, and attendance counts.' },
  { id: 'bookings', title: 'Booking Report', description: 'Scheduled, completed, cancelled, and rescheduled sessions.' },
  { id: 'vehicles', title: 'Vehicle Report', description: 'Fleet status, utilization rate, and replacement event counts.' },
];

export const AdvancedReportsDashboard: React.FC<{ defaultTab?: string }> = ({ defaultTab }) => {
  const {
    role,
    currentUser,
    learners,
    courses,
    instructors,
    vehicles,
    bookings,
    payments,
    expenses,
    fraudAlerts,
    pushToast,
  } = useApp();

  const allowedTabs = useMemo(() => {
    if (role === 'owner') {
      return [
        { id: 'overview', label: 'Overview' },
        { id: 'revenue', label: 'Revenue' },
        { id: 'expenses', label: 'Expenses' },
        { id: 'pnl', label: 'Profit & Loss' },
        { id: 'learners', label: 'Learners' },
        { id: 'instructors', label: 'Instructors' },
        { id: 'vehicles', label: 'Vehicles' },
        { id: 'bookings', label: 'Bookings' },
        { id: 'export', label: 'Export' },
      ];
    }
    if (role === 'staff') {
      return [
        { id: 'bookings', label: 'Bookings' },
        { id: 'learners', label: 'Learners' },
        { id: 'vehicles', label: 'Vehicles' },
        { id: 'export', label: 'Export' },
      ];
    }
    if (role === 'instructor') {
      return [
        { id: 'instructors', label: 'My Performance' },
        { id: 'export', label: 'Export' },
      ];
    }
    return [];
  }, [role]);

  const initialTab =
    defaultTab && allowedTabs.some((t) => t.id === defaultTab)
      ? defaultTab
      : (allowedTabs[0]?.id ?? 'overview');

  const [tab, setTab] = useState(initialTab);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [customStart, setCustomStart] = useState('2026-12-01');
  const [customEnd, setCustomEnd] = useState(TODAY_ISO);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tabRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (defaultTab && allowedTabs.some((t) => t.id === defaultTab)) {
      setTab(defaultTab);
    } else if (allowedTabs.length > 0 && !allowedTabs.some((t) => t.id === tab)) {
      setTab(allowedTabs[0].id);
    }
  }, [defaultTab, allowedTabs, tab]);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(rootRef.current, '[data-fg-reveal]', {
      y: 10,
      stagger: 0.04,
    });
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) return;
    const tw = animateViewSwap(tabRef.current, { y: 6, duration: 0.22 });
    return () => {
      tw?.kill();
    };
  }, [tab]);

  const range = useMemo(
    () => resolveDateRange(preset, TODAY_ISO, customStart, customEnd),
    [preset, customStart, customEnd],
  );

  const dataInput = useMemo(
    () => ({ learners, courses, instructors, vehicles, bookings, payments, expenses, fraudAlerts }),
    [learners, courses, instructors, vehicles, bookings, payments, expenses, fraudAlerts],
  );

  const snap = useMemo(
    () => computeAnalyticsSnapshot(dataInput, range, TODAY_ISO),
    [dataInput, range],
  );

  if (role === 'learner') {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Business Analytics Restricted"
        description="Owner financial and school-wide operational reports are restricted. You can view your personal training progress in your Digital Logbook."
        action={
          <Link
            to="/logbook"
            className="inline-flex h-9 items-center rounded-xl bg-[#E8B94F] px-4 text-xs font-semibold text-[#29242F]"
          >
            Open My Logbook
          </Link>
        }
      />
    );
  }

  const handleExport = (reportType: ExportReportType) => {
    const res = exportAnalyticsCsv(reportType, snap, dataInput, role, currentUser.id);
    if (res.ok) {
      pushToast({
        title: `${reportType.toUpperCase()} CSV downloaded`,
        description: `${res.filename} (${res.rowCount} rows)`,
        tone: 'success',
      });
    } else {
      pushToast({ title: 'Export denied', description: res.error, tone: 'danger' });
    }
  };

  const visibleInstructors =
    role === 'instructor'
      ? snap.instructorRows.filter((r) => r.instructorId === currentUser.id)
      : snap.instructorRows;

  return (
    <div ref={rootRef} className="space-y-5">
      <div data-fg-reveal>
        <PageHeader
          title={role === 'owner' ? 'Advanced Reports & Analytics' : role === 'instructor' ? 'My Lesson Performance' : 'Operational Reports'}
          subtitle={
            role === 'owner'
              ? 'Real recorded revenue, expenses, profit & loss, learner growth, instructor activity, fleet utilization, and CSV exports.'
              : role === 'instructor'
                ? 'Transparent lesson completion and attendance summary for your assigned learners.'
                : 'Role-scoped operational metrics across bookings, learners, and fleet status.'
          }
          actions={
            role === 'owner' ? (
              <Link
                to="/expenses"
                className="inline-flex h-8 items-center rounded-lg border border-[#EAE5DC] bg-white px-3 text-xs font-semibold text-[#29242F] hover:bg-[#FAF7ED]"
              >
                Manage Expenses
              </Link>
            ) : undefined
          }
        />
      </div>

      {/* Global Date Range Filter Bar */}
      <Card data-fg-reveal padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {DATE_RANGE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  preset === p.id
                    ? 'bg-[#49365F] text-white'
                    : 'bg-[#FAF7ED] text-[#5B5560] hover:bg-[#EFEAE0]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="text-[11.5px] font-medium tabular-nums text-[#77717B]">
            Window: {range.startDate} → {range.endDate}
          </span>
        </div>
        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 border-t border-[#F1ECE2] pt-2.5 text-xs">
            <label className="flex items-center gap-2 text-[#5B5560]">
              From
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-8 rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2 text-xs text-[#29242F]"
              />
            </label>
            <label className="flex items-center gap-2 text-[#5B5560]">
              To
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-8 rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2 text-xs text-[#29242F]"
              />
            </label>
          </div>
        )}
      </Card>

      {/* Tabs */}
      <div data-fg-reveal>
        <Tabs tabs={allowedTabs} active={tab} onChange={setTab} />
      </div>

      <div ref={tabRef} className="space-y-4">
        {/* A. BUSINESS OVERVIEW (Owner only) */}
        {tab === 'overview' && role === 'owner' && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              <StatCard label="Total Revenue" value={snap.pnl.recognizedRevenue} format={(n) => formatCurrency(n)} icon={<IndianRupee className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Total Expenses" value={snap.pnl.recordedExpenses} format={(n) => formatCurrency(n)} icon={<TrendingDown className="h-4 w-4" />} accentBg="bg-[#FAE2E0]" accentColor="text-[#9C3B36]" />
              <StatCard label="Net Profit" value={snap.pnl.netProfit} format={(n) => formatCurrency(n)} icon={<Wallet className="h-4 w-4" />} accentBg={snap.pnl.netProfit >= 0 ? 'bg-[#DFF2EB]' : 'bg-[#FAE2E0]'} accentColor={snap.pnl.netProfit >= 0 ? 'text-[#22664E]' : 'text-[#9C3B36]'} />
              <StatCard label="Pending Payments" value={snap.pnl.outstandingPayments} format={(n) => formatCurrency(n)} icon={<CalendarClock className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
              <StatCard label="Total Learners" value={snap.overview.totalLearners} icon={<Users className="h-4 w-4" />} accentBg="bg-[#EDE6F5]" accentColor="text-[#49365F]" />
              <StatCard label="Active Learners" value={snap.overview.activeLearners} icon={<GraduationCap className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
              <StatCard label="Total Instructors" value={snap.overview.totalInstructors} icon={<UserCheck className="h-4 w-4" />} accentBg="bg-[#EDE6F5]" accentColor="text-[#49365F]" />
              <StatCard label="Active Vehicles" value={snap.overview.activeVehicles} icon={<Car className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Total Bookings" value={snap.overview.totalBookings} icon={<CalendarClock className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
              <StatCard label="Completed Lessons" value={snap.overview.completedBookings} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Monthly Revenue vs Expenses (Actual Records)
                </h3>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={snap.monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#77717B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                      <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                      <Legend />
                      <Bar dataKey="revenue" name="Recognized Revenue" fill="#3D9877" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="expenses" name="Recorded Expenses" fill="#D66B65" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Bookings by Status ({range.label})
                </h3>
                {snap.bookingStatusBreakdown.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#77717B]">No bookings inside selected range.</p>
                ) : (
                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={snap.bookingStatusBreakdown} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#77717B' }} />
                        <YAxis dataKey="status" type="category" width={95} tick={{ fontSize: 11, fill: '#29242F' }} />
                        <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                        <Bar dataKey="count" name="Bookings" radius={[0, 6, 6, 0]} barSize={20}>
                          {snap.bookingStatusBreakdown.map((entry, idx) => (
                            <Cell key={entry.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            </div>
          </>
        )}

        {/* B. REVENUE ANALYTICS (Owner only) */}
        {tab === 'revenue' && role === 'owner' && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Cash Collected" value={snap.pnl.cashCollected} format={(n) => formatCurrency(n)} icon={<IndianRupee className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Outstanding Dues" value={snap.pnl.outstandingPayments} format={(n) => formatCurrency(n)} icon={<CalendarClock className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
              <StatCard label="Refunds Deducted" value={snap.pnl.refundedAmount} format={(n) => formatCurrency(n)} icon={<TrendingDown className="h-4 w-4" />} accentBg="bg-[#FAE2E0]" accentColor="text-[#9C3B36]" />
              <Card padding="sm" className="flex flex-col justify-between">
                <span className="text-[11.5px] font-medium text-[#77717B]">Period Growth</span>
                <div className="font-display text-2xl font-bold tabular-nums text-[#29242F]">
                  {snap.pnl.revenueGrowthPct !== null
                    ? `${snap.pnl.revenueGrowthPct >= 0 ? '+' : ''}${snap.pnl.revenueGrowthPct}%`
                    : 'N/A'}
                </div>
                <span className="text-[11px] text-[#77717B]">vs prior period</span>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Daily Revenue Trend ({range.label})
                </h3>
                {snap.dailyRevenueTrend.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#77717B]">No recorded revenue in this period.</p>
                ) : (
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={snap.dailyRevenueTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#77717B' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                        <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                        <Line type="monotone" dataKey="revenue" name="Collected" stroke="#3D9877" strokeWidth={2.5} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Monthly Revenue Bar Chart
                </h3>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={snap.monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#77717B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                      <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                      <Bar dataKey="revenue" name="Revenue" fill="#49365F" radius={[8, 8, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Payment Method Breakdown
                </h3>
                {snap.paymentMethodBreakdown.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#77717B]">No collected payments in this range.</p>
                ) : (
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={snap.paymentMethodBreakdown}
                          dataKey="amount"
                          nameKey="method"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={84}
                          paddingAngle={2}
                        >
                          {snap.paymentMethodBreakdown.map((entry, idx) => (
                            <Cell key={entry.method} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Course-wise Revenue ({range.label})
                </h3>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={snap.courseRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                      <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#77717B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                      <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                      <Bar dataKey="revenue" name="Collected" radius={[8, 8, 0, 0]} maxBarSize={42}>
                        {snap.courseRevenue.map((entry, idx) => (
                          <Cell key={entry.courseId} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </>
        )}

        {/* C. EXPENSE ANALYTICS (Owner only) */}
        {tab === 'expenses' && role === 'owner' && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Recorded Expenses" value={snap.pnl.recordedExpenses} format={(n) => formatCurrency(n)} icon={<TrendingDown className="h-4 w-4" />} accentBg="bg-[#FAE2E0]" accentColor="text-[#9C3B36]" />
              <StatCard label="Voided Excluded" value={snap.pnl.voidedExpensesAmount} format={(n) => formatCurrency(n)} icon={<Info className="h-4 w-4" />} accentBg="bg-[#EDE6F5]" accentColor="text-[#49365F]" />
              <Card padding="sm" className="flex flex-col justify-between">
                <span className="text-[11.5px] font-medium text-[#77717B]">Highest Category</span>
                <div className="font-display text-base font-bold text-[#29242F] truncate">
                  {snap.highestExpenseCategory?.category ?? '—'}
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#9C3B36]">
                  {snap.highestExpenseCategory ? formatCurrency(snap.highestExpenseCategory.amount) : 'None'}
                </span>
              </Card>
              <StatCard label="Active Categories" value={snap.expenseCategoryBreakdown.length} icon={<FileSpreadsheet className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Category-wise Expenses ({range.label})
                </h3>
                {snap.expenseCategoryBreakdown.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#77717B]">No recorded expenses inside this range.</p>
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={snap.expenseCategoryBreakdown} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#77717B' }} />
                        <YAxis dataKey="category" type="category" width={125} tick={{ fontSize: 11, fill: '#29242F' }} />
                        <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                        <Bar dataKey="amount" name="Expenses" fill="#D66B65" radius={[0, 6, 6, 0]} barSize={20} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              <Card>
                <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                  Monthly Expense Trend
                </h3>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={snap.monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#77717B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                      <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                      <Area type="monotone" dataKey="expenses" name="Recorded Expenses" stroke="#D66B65" fill="#FAE2E0" strokeWidth={2.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </>
        )}

        {/* D. PROFIT & LOSS (Owner only) */}
        {tab === 'pnl' && role === 'owner' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DFECF6] bg-[#DFECF6]/45 px-4 py-2.5 text-xs text-[#2C5B7D] flex items-start gap-2">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Accounting Basis:</strong> Net Profit = Recognized Revenue (net of refunds) − Recorded Active Expenses. Pending and overdue invoices are strictly excluded from collected revenue.
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-5">
              <StatCard label="Cash Collected" value={snap.pnl.cashCollected} format={(n) => formatCurrency(n)} icon={<IndianRupee className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Recognized Rev." value={snap.pnl.recognizedRevenue} format={(n) => formatCurrency(n)} icon={<TrendingUp className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Outstanding" value={snap.pnl.outstandingPayments} format={(n) => formatCurrency(n)} icon={<CalendarClock className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
              <StatCard label="Recorded Exp." value={snap.pnl.recordedExpenses} format={(n) => formatCurrency(n)} icon={<TrendingDown className="h-4 w-4" />} accentBg="bg-[#FAE2E0]" accentColor="text-[#9C3B36]" />
              <StatCard label="Net Profit" value={snap.pnl.netProfit} format={(n) => formatCurrency(n)} icon={<Wallet className="h-4 w-4" />} accentBg={snap.pnl.netProfit >= 0 ? 'bg-[#DFF2EB]' : 'bg-[#FAE2E0]'} accentColor={snap.pnl.netProfit >= 0 ? 'text-[#22664E]' : 'text-[#9C3B36]'} />
            </div>

            <Card padding="none">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DC] bg-[#FAF7ED] px-5 py-3">
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  Profit & Loss Reconciliation ({range.label})
                </h3>
                <Button size="sm" variant="secondary" onClick={() => handleExport('pnl')}>
                  <Download className="h-3.5 w-3.5" /> Export P&L CSV
                </Button>
              </div>
              <div className="divide-y divide-[#F1ECE2] text-xs">
                {[
                  { label: 'Gross Paid & Partially Paid Entries', val: snap.pnl.grossPaid, tone: 'text-[#29242F]' },
                  { label: 'Less: Refunds Recorded (avoiding double-count)', val: -snap.pnl.refundedAmount, tone: 'text-[#9C3B36]' },
                  { label: 'Cash Collected / Recognized Revenue', val: snap.pnl.recognizedRevenue, tone: 'text-[#22664E] font-bold', bold: true },
                  { label: 'Less: Recorded Active Operating Expenses', val: -snap.pnl.recordedExpenses, tone: 'text-[#9C3B36]' },
                  { label: 'Net Profit (Margin: ' + snap.pnl.profitMarginPct + '%)', val: snap.pnl.netProfit, tone: snap.pnl.netProfit >= 0 ? 'text-[#22664E] font-bold text-sm' : 'text-[#9C3B36] font-bold text-sm', bold: true },
                  { label: 'Memo: Outstanding Pending Invoices (Excluded from Revenue)', val: snap.pnl.outstandingPayments, tone: 'text-[#8F5B0F]' },
                  { label: 'Memo: Voided Expenses (Excluded from P&L)', val: snap.pnl.voidedExpensesAmount, tone: 'text-[#77717B]' },
                ].map((row) => (
                  <div key={row.label} className={`flex items-center justify-between px-5 py-3 ${row.bold ? 'bg-[#FAF7ED]/60' : ''}`}>
                    <span className={row.bold ? 'font-bold text-[#29242F]' : 'text-[#5B5560]'}>{row.label}</span>
                    <span className={`tabular-nums ${row.tone}`}>{formatCurrency(row.val)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* E. LEARNER ANALYTICS */}
        {tab === 'learners' && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              <StatCard label="Total Learners" value={snap.overview.totalLearners} icon={<Users className="h-4 w-4" />} accentBg="bg-[#EDE6F5]" accentColor="text-[#49365F]" />
              <StatCard label="New Enrollments" value={snap.overview.newEnrollments} icon={<TrendingUp className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
              <StatCard label="Active Learners" value={snap.overview.activeLearners} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Frozen" value={snap.overview.frozenLearners} icon={<Info className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
              <StatCard label="Completed" value={snap.overview.completedCourses} icon={<GraduationCap className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
              <StatCard label="Completion Rate" value={snap.overview.courseCompletionRatePct} format={(n) => `${Math.round(n)}%`} icon={<TrendingUp className="h-4 w-4" />} accentBg="bg-[#F8EBC7]" accentColor="text-[#8F5B0F]" />
            </div>

            <Card>
              <h3 className="font-display text-sm font-bold text-[#29242F] mb-3">
                Learner Enrollment Growth Trend
              </h3>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={snap.learnerGrowthTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#77717B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#77717B' }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                    <Bar dataKey="enrollments" name="Enrollments" fill="#49365F" radius={[8, 8, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </>
        )}

        {/* F. INSTRUCTOR PERFORMANCE (transparent non-ranking metrics) */}
        {tab === 'instructors' && (
          <Card padding="none">
            <div className="border-b border-[#EAE5DC] bg-[#FAF7ED] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  Transparent Instructor Performance ({range.label})
                </h3>
                <p className="text-[11px] text-[#77717B]">
                  Factual attendance and lesson completion metrics — no arbitrary rankings are applied.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="border-b border-[#EAE5DC] bg-white text-[#6E6774]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Instructor</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Learners</th>
                    <th className="px-4 py-3 font-semibold text-right">Assigned</th>
                    <th className="px-4 py-3 font-semibold text-right">Completed</th>
                    <th className="px-4 py-3 font-semibold text-right">Cancelled</th>
                    <th className="px-4 py-3 font-semibold text-center">Present / Late / Absent</th>
                    <th className="px-4 py-3 font-semibold text-right">Completion Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1ECE2]">
                  {visibleInstructors.map((r) => (
                    <tr key={r.instructorId} className="hover:bg-[#FAF7ED]/70">
                      <td className="px-4 py-3 font-semibold text-[#29242F]">{r.name}</td>
                      <td className="px-4 py-3">
                        <StatusLabel label={r.status} tone={r.status === 'Active' ? 'success' : 'warning'} />
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.assignedLearners}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.totalAssignedLessons}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#22664E]">{r.completedLessons}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#9C3B36]">{r.cancelledLessons}</td>
                      <td className="px-4 py-3 text-center tabular-nums text-[#5B5560]">
                        {r.presentCount} / {r.lateCount} / {r.absentCount}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-[#49365F]">
                        {r.completionRatePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* G. VEHICLE ANALYTICS */}
        {tab === 'vehicles' && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              <StatCard label="Total Vehicles" value={snap.overview.totalVehicles} icon={<Car className="h-4 w-4" />} accentBg="bg-[#EDE6F5]" accentColor="text-[#49365F]" />
              <StatCard label="Available / Active" value={snap.overview.activeVehicles} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Maintenance" value={snap.overview.maintenanceVehicles} icon={<Info className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
              <StatCard label="Broken Down" value={snap.overview.breakdownVehicles} icon={<ShieldAlert className="h-4 w-4" />} accentBg="bg-[#FAE2E0]" accentColor="text-[#9C3B36]" />
              <StatCard label="Avg. Utilization" value={snap.overview.averageVehicleUtilizationPct} format={(n) => `${Math.round(n)}%`} icon={<TrendingUp className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
              <StatCard label="Replacements" value={snap.overview.totalReplacementEvents} icon={<Car className="h-4 w-4" />} accentBg="bg-[#F8EBC7]" accentColor="text-[#8F5B0F]" />
            </div>

            <Card padding="none">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[#6E6774]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Vehicle</th>
                      <th className="px-4 py-3 font-semibold">Registration</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Bookings</th>
                      <th className="px-4 py-3 font-semibold text-right">Completed</th>
                      <th className="px-4 py-3 font-semibold text-right">Swaps</th>
                      <th className="px-4 py-3 font-semibold text-right">Utilization</th>
                      {role === 'owner' && <th className="px-4 py-3 font-semibold text-right">Upkeep Cost</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1ECE2]">
                    {snap.vehicleRows.map((v) => (
                      <tr key={v.vehicleId} className="hover:bg-[#FAF7ED]/70">
                        <td className="px-4 py-3 font-semibold text-[#29242F]">{v.name}</td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#49365F]">{v.registrationNumber}</td>
                        <td className="px-4 py-3">
                          <StatusLabel
                            label={v.status}
                            tone={v.status === 'Available' ? 'success' : v.status === 'Breakdown' ? 'danger' : v.status === 'Maintenance' ? 'warning' : 'info'}
                          />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{v.bookingsInRange}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{v.completedInRange}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{v.replacementEvents}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-[#49365F]">{v.utilizationPct}%</td>
                        {role === 'owner' && (
                          <td className="px-4 py-3 text-right tabular-nums text-[#9C3B36] font-semibold">
                            {formatCurrency(v.maintenanceCost)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {/* H. BOOKING ANALYTICS */}
        {tab === 'bookings' && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              <StatCard label="Total Bookings" value={snap.overview.totalBookings} icon={<CalendarClock className="h-4 w-4" />} accentBg="bg-[#EDE6F5]" accentColor="text-[#49365F]" />
              <StatCard label="Confirmed" value={snap.overview.confirmedBookings} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
              <StatCard label="Completed" value={snap.overview.completedBookings} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
              <StatCard label="Cancelled" value={snap.overview.cancelledBookings} icon={<ShieldAlert className="h-4 w-4" />} accentBg="bg-[#FAE2E0]" accentColor="text-[#9C3B36]" />
              <StatCard label="Rescheduled" value={snap.overview.rescheduledBookings} icon={<Info className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
              <StatCard label="Upcoming" value={snap.overview.upcomingBookings} icon={<CalendarClock className="h-4 w-4" />} accentBg="bg-[#F8EBC7]" accentColor="text-[#8F5B0F]" />
            </div>

            <Card padding="none">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[#6E6774]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Code</th>
                      <th className="px-4 py-3 font-semibold">Date & Time</th>
                      <th className="px-4 py-3 font-semibold">Lesson Type</th>
                      <th className="px-4 py-3 font-semibold">Learner</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1ECE2]">
                    {snap.periodBookings.slice(0, 12).map((b) => (
                      <tr key={b.id} className="hover:bg-[#FAF7ED]/70">
                        <td className="px-4 py-3 font-mono text-[11px] text-[#49365F]">{b.bookingCode ?? b.id}</td>
                        <td className="px-4 py-3 tabular-nums text-[#29242F]">{b.date} · {b.startTime}–{b.endTime}</td>
                        <td className="px-4 py-3 text-[#5B5560]">{b.lessonType}</td>
                        <td className="px-4 py-3 font-medium text-[#29242F]">
                          {learners.find((l) => l.id === b.learnerId)?.name ?? 'Learner'}
                        </td>
                        <td className="px-4 py-3"><StatusLabel label={b.status} tone={b.status === 'Completed' ? 'success' : b.status === 'Cancelled' ? 'danger' : 'info'} /></td>
                        <td className="px-4 py-3 text-[#5B5560]">{b.attendance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {/* I. EXPORT CENTER */}
        {tab === 'export' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#EAE5DC] bg-white px-4 py-2.5 text-xs text-[#5B5560] flex items-start gap-2">
              <Info className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
              <span>
                Exports download safe <strong>CSV files</strong> scoped to the selected date range ({range.startDate} to {range.endDate}) and your role permissions. PDF export requires backend rendering or an additional PDF library not currently installed.
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {EXPORT_CATALOG.map((item) => {
                const permitted = canRoleExportReport(role, item.id);
                return (
                  <Card key={item.id} className={`flex flex-col justify-between gap-3 ${!permitted ? 'opacity-65' : ''}`}>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-bold text-[#29242F]">{item.title}</h4>
                        <StatusLabel label={permitted ? 'CSV Ready' : 'Restricted'} tone={permitted ? 'success' : 'neutral'} />
                      </div>
                      <p className="mt-1 text-xs text-[#77717B]">{item.description}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={permitted ? 'primary' : 'secondary'}
                      disabled={!permitted}
                      onClick={() => handleExport(item.id)}
                    >
                      <Download className="h-3.5 w-3.5" /> Download CSV
                    </Button>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
