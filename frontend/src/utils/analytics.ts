import type {
  Booking,
  Course,
  DateRangeFilter,
  DateRangePreset,
  Expense,
  ExpenseCategory,
  FraudAlert,
  Instructor,
  Learner,
  Payment,
  PaymentMethod,
  UserRole,
  Vehicle,
} from '../types';
import {
  computeEffectivePaymentStatus,
  formatCurrency,
  getWeekDates,
  roundMoney,
} from './domain';

/* ============================================================================
 * A. EXPENSE CATEGORIES & AUDIT NORMALIZATION
 * ============================================================================ */

export const EXPENSE_CATEGORY_OPTIONS: Exclude<
  ExpenseCategory,
  'Maintenance' | 'Repairs' | 'Instructor Payments' | 'Other'
>[] = [
  'Office Rent',
  'Fuel',
  'Vehicle Maintenance',
  'Instructor Salary',
  'Staff Salary',
  'Electricity',
  'Internet',
  'Marketing',
  'Insurance',
  'Vehicle Documents',
  'Other Expenses',
];

export function normalizeExpenseCategory(category: ExpenseCategory): string {
  switch (category) {
    case 'Maintenance':
    case 'Repairs':
      return 'Vehicle Maintenance';
    case 'Instructor Payments':
      return 'Instructor Salary';
    case 'Other':
      return 'Other Expenses';
    default:
      return category;
  }
}

export function isActiveExpense(expense: Expense): boolean {
  return expense.status !== 'Voided';
}

/* ============================================================================
 * B. DATE RANGE RESOLUTION
 * ============================================================================ */

export const DATE_RANGE_PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function lastDayOfMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

export function resolveDateRange(
  preset: DateRangePreset,
  referenceDateIso: string,
  customStart?: string,
  customEnd?: string,
): DateRangeFilter {
  const ref = new Date(`${referenceDateIso}T00:00:00Z`);
  const year = ref.getUTCFullYear();
  const month = ref.getUTCMonth();

  if (preset === 'today') {
    return {
      preset,
      startDate: referenceDateIso,
      endDate: referenceDateIso,
      label: 'Today',
    };
  }
  if (preset === 'week') {
    const weekDates = getWeekDates(referenceDateIso);
    return {
      preset,
      startDate: weekDates[0],
      endDate: weekDates[6],
      label: 'This Week',
    };
  }
  if (preset === 'month') {
    return {
      preset,
      startDate: `${year}-${pad2(month + 1)}-01`,
      endDate: `${year}-${pad2(month + 1)}-${pad2(lastDayOfMonth(year, month))}`,
      label: 'This Month',
    };
  }
  if (preset === 'last_month') {
    const prevDate = new Date(Date.UTC(year, month - 1, 1));
    const py = prevDate.getUTCFullYear();
    const pm = prevDate.getUTCMonth();
    return {
      preset,
      startDate: `${py}-${pad2(pm + 1)}-01`,
      endDate: `${py}-${pad2(pm + 1)}-${pad2(lastDayOfMonth(py, pm))}`,
      label: 'Last Month',
    };
  }
  if (preset === 'year') {
    return {
      preset,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      label: `This Year (${year})`,
    };
  }

  const start = customStart && customStart.length === 10 ? customStart : `${year}-${pad2(month + 1)}-01`;
  const end = customEnd && customEnd.length === 10 ? customEnd : referenceDateIso;
  const [safeStart, safeEnd] = start <= end ? [start, end] : [end, start];
  return {
    preset: 'custom',
    startDate: safeStart,
    endDate: safeEnd,
    label: `${safeStart} to ${safeEnd}`,
  };
}

export function isDateInRange(dateIso: string, range: DateRangeFilter): boolean {
  if (!dateIso) return false;
  const day = dateIso.slice(0, 10);
  return day >= range.startDate && day <= range.endDate;
}

export function getPreviousPeriodRange(range: DateRangeFilter): DateRangeFilter {
  if (range.preset === 'month') {
    const d = new Date(`${range.startDate}T00:00:00Z`);
    const prev = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
    const py = prev.getUTCFullYear();
    const pm = prev.getUTCMonth();
    return {
      preset: 'last_month',
      startDate: `${py}-${pad2(pm + 1)}-01`,
      endDate: `${py}-${pad2(pm + 1)}-${pad2(lastDayOfMonth(py, pm))}`,
      label: 'Previous Month',
    };
  }
  const startMs = new Date(`${range.startDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${range.endDate}T00:00:00Z`).getTime();
  const dayMs = 86_400_000;
  const spanDays = Math.max(1, Math.round((endMs - startMs) / dayMs) + 1);
  const prevEnd = new Date(startMs - dayMs);
  const prevStart = new Date(startMs - spanDays * dayMs);
  return {
    preset: 'custom',
    startDate: prevStart.toISOString().slice(0, 10),
    endDate: prevEnd.toISOString().slice(0, 10),
    label: 'Previous Period',
  };
}

/* ============================================================================
 * C. CENTRALIZED PROFIT & LOSS ENGINE
 * ============================================================================ */

export interface ProfitAndLossSummary {
  grossPaid: number;
  refundedAmount: number;
  cashCollected: number;
  recognizedRevenue: number;
  outstandingPayments: number;
  overduePayments: number;
  recordedExpenses: number;
  voidedExpensesCount: number;
  voidedExpensesAmount: number;
  netProfit: number;
  profitMarginPct: number;
  previousRecognizedRevenue: number;
  revenueGrowthPct: number | null;
  paymentCountPaid: number;
  paymentCountPending: number;
}

/**
 * Computes P&L strictly from actual payment and non-voided expense records.
 * - Pending/Overdue payments are NEVER counted as collected or recognized revenue.
 * - Refunds are subtracted once to avoid double counting.
 * - Voided expenses are excluded from totals while tracked separately for audit visibility.
 */
export function computeProfitAndLoss(
  payments: Payment[],
  expenses: Expense[],
  range: DateRangeFilter,
  referenceDateIso: string,
): ProfitAndLossSummary {
  const periodPayments = payments.filter((p) => isDateInRange(p.date, range));
  const periodExpenses = expenses.filter((e) => isDateInRange(e.date, range));

  let grossPaid = 0;
  let refundedAmount = 0;
  let outstandingPayments = 0;
  let overduePayments = 0;
  let paymentCountPaid = 0;
  let paymentCountPending = 0;

  for (const p of periodPayments) {
    const effective = computeEffectivePaymentStatus(p, referenceDateIso);
    if (p.status === 'Paid' || p.status === 'Partially Paid') {
      grossPaid += p.amount;
      refundedAmount += Math.min(p.amount, p.refundedAmount ?? 0);
      paymentCountPaid += 1;
    } else if (p.status === 'Refunded') {
      // Account for refunded entry without adding it into collected revenue
      refundedAmount += Math.min(p.amount, p.refundedAmount ?? p.amount);
    } else if (effective === 'Pending' || effective === 'Overdue') {
      outstandingPayments += p.amount;
      paymentCountPending += 1;
      if (effective === 'Overdue') overduePayments += p.amount;
    }
  }

  // Cash Collected = net actual money received after subtracting partial refunds on paid entries
  const cashCollected = roundMoney(
    periodPayments
      .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
      .reduce((sum, p) => sum + Math.max(0, p.amount - (p.refundedAmount ?? 0)), 0),
  );
  const recognizedRevenue = cashCollected;

  const activePeriodExpenses = periodExpenses.filter(isActiveExpense);
  const voidedPeriodExpenses = periodExpenses.filter((e) => !isActiveExpense(e));
  const recordedExpenses = roundMoney(activePeriodExpenses.reduce((s, e) => s + e.amount, 0));
  const voidedExpensesAmount = roundMoney(voidedPeriodExpenses.reduce((s, e) => s + e.amount, 0));

  const netProfit = roundMoney(recognizedRevenue - recordedExpenses);
  const profitMarginPct =
    recognizedRevenue > 0 ? Math.round((netProfit / recognizedRevenue) * 1000) / 10 : 0;

  // Previous period comparison
  const prevRange = getPreviousPeriodRange(range);
  const previousRecognizedRevenue = roundMoney(
    payments
      .filter((p) => isDateInRange(p.date, prevRange) && (p.status === 'Paid' || p.status === 'Partially Paid'))
      .reduce((sum, p) => sum + Math.max(0, p.amount - (p.refundedAmount ?? 0)), 0),
  );
  const revenueGrowthPct =
    previousRecognizedRevenue > 0
      ? Math.round(((recognizedRevenue - previousRecognizedRevenue) / previousRecognizedRevenue) * 1000) / 10
      : null;

  return {
    grossPaid: roundMoney(grossPaid),
    refundedAmount: roundMoney(refundedAmount),
    cashCollected,
    recognizedRevenue,
    outstandingPayments: roundMoney(outstandingPayments),
    overduePayments: roundMoney(overduePayments),
    recordedExpenses,
    voidedExpensesCount: voidedPeriodExpenses.length,
    voidedExpensesAmount,
    netProfit,
    profitMarginPct,
    previousRecognizedRevenue,
    revenueGrowthPct,
    paymentCountPaid,
    paymentCountPending,
  };
}

/* ============================================================================
 * D. COMPLETE BUSINESS ANALYTICS SNAPSHOT
 * ============================================================================ */

export interface AnalyticsInputData {
  learners: Learner[];
  courses: Course[];
  instructors: Instructor[];
  vehicles: Vehicle[];
  bookings: Booking[];
  payments: Payment[];
  expenses: Expense[];
  fraudAlerts: FraudAlert[];
}

export interface InstructorPerformanceRow {
  instructorId: string;
  name: string;
  status: Instructor['status'];
  assignedLearners: number;
  totalAssignedLessons: number;
  completedLessons: number;
  cancelledLessons: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  completionRatePct: number;
}

export interface VehicleAnalyticsRow {
  vehicleId: string;
  name: string;
  registrationNumber: string;
  status: Vehicle['status'];
  bookingsInRange: number;
  completedInRange: number;
  replacementEvents: number;
  maintenanceCost: number;
  utilizationPct: number;
}

export interface FullAnalyticsSnapshot {
  range: DateRangeFilter;
  pnl: ProfitAndLossSummary;
  overview: {
    totalLearners: number;
    activeLearners: number;
    newEnrollments: number;
    frozenLearners: number;
    completedCourses: number;
    courseCompletionRatePct: number;
    totalInstructors: number;
    activeInstructors: number;
    totalVehicles: number;
    activeVehicles: number;
    maintenanceVehicles: number;
    breakdownVehicles: number;
    totalBookings: number;
    confirmedBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    rescheduledBookings: number;
    upcomingBookings: number;
    totalReplacementEvents: number;
    averageVehicleUtilizationPct: number;
  };
  dailyRevenueTrend: { date: string; label: string; revenue: number; expenses: number; net: number }[];
  monthlySeries: { monthKey: string; month: string; revenue: number; expenses: number; net: number }[];
  courseRevenue: { courseId: string; code: string; name: string; revenue: number; enrolled: number }[];
  paymentMethodBreakdown: { method: PaymentMethod; amount: number; count: number }[];
  expenseCategoryBreakdown: { category: string; amount: number; count: number; sharePct: number }[];
  highestExpenseCategory: { category: string; amount: number } | null;
  learnerGrowthTrend: { month: string; enrollments: number }[];
  instructorRows: InstructorPerformanceRow[];
  vehicleRows: VehicleAnalyticsRow[];
  bookingStatusBreakdown: { status: string; count: number }[];
  periodBookings: Booking[];
  periodPayments: Payment[];
  periodExpenses: Expense[];
}

function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const d = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  if (Number.isNaN(d.getTime())) return monthKey;
  return d.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

function shortDayLabel(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateIso;
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function computeAnalyticsSnapshot(
  data: AnalyticsInputData,
  range: DateRangeFilter,
  referenceDateIso: string,
): FullAnalyticsSnapshot {
  const pnl = computeProfitAndLoss(data.payments, data.expenses, range, referenceDateIso);
  const periodPayments = data.payments.filter((p) => isDateInRange(p.date, range));
  const periodExpenses = data.expenses.filter((e) => isDateInRange(e.date, range));
  const activePeriodExpenses = periodExpenses.filter(isActiveExpense);
  const periodBookings = data.bookings.filter((b) => isDateInRange(b.date, range));

  // Learners
  const totalLearners = data.learners.length;
  const activeLearners = data.learners.filter((l) => l.courseStatus === 'Active').length;
  const frozenLearners = data.learners.filter(
    (l) => l.courseStatus === 'Frozen' || l.courseStatus === 'Freeze Requested',
  ).length;
  const completedCourses = data.learners.filter((l) => l.courseStatus === 'Completed').length;
  const newEnrollments = data.learners.filter((l) => isDateInRange(l.enrollmentDate, range)).length;
  const courseCompletionRatePct =
    totalLearners > 0 ? Math.round((completedCourses / totalLearners) * 100) : 0;

  // Bookings
  const totalBookings = periodBookings.length;
  const confirmedBookings = periodBookings.filter((b) => b.status === 'Confirmed').length;
  const completedBookings = periodBookings.filter((b) => b.status === 'Completed').length;
  const cancelledBookings = periodBookings.filter((b) => b.status === 'Cancelled').length;
  const rescheduledBookings = periodBookings.filter(
    (b) => b.status === 'Rescheduled' || (b.rescheduledCount ?? 0) > 0,
  ).length;
  const upcomingBookings = data.bookings.filter(
    (b) =>
      b.date >= referenceDateIso &&
      b.status !== 'Completed' &&
      b.status !== 'Cancelled' &&
      b.status !== 'No Show',
  ).length;

  // Vehicles
  const activeVehicles = data.vehicles.filter(
    (v) => v.status === 'Available' || v.status === 'Booked',
  ).length;
  const maintenanceVehicles = data.vehicles.filter((v) => v.status === 'Maintenance').length;
  const breakdownVehicles = data.vehicles.filter((v) => v.status === 'Breakdown').length;
  const totalReplacementEvents = data.bookings.reduce(
    (sum, b) => sum + (b.replacementHistory?.length ?? 0),
    0,
  );

  // Daily Revenue / Expense Trend inside selected range
  const dailyMap = new Map<string, { revenue: number; expenses: number }>();
  for (const p of periodPayments) {
    if (p.status === 'Paid' || p.status === 'Partially Paid') {
      const cur = dailyMap.get(p.date) ?? { revenue: 0, expenses: 0 };
      cur.revenue += Math.max(0, p.amount - (p.refundedAmount ?? 0));
      dailyMap.set(p.date, cur);
    }
  }
  for (const e of activePeriodExpenses) {
    const cur = dailyMap.get(e.date) ?? { revenue: 0, expenses: 0 };
    cur.expenses += e.amount;
    dailyMap.set(e.date, cur);
  }
  const dailyRevenueTrend = [...dailyMap.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, val]) => ({
      date,
      label: shortDayLabel(date),
      revenue: roundMoney(val.revenue),
      expenses: roundMoney(val.expenses),
      net: roundMoney(val.revenue - val.expenses),
    }));

  // Monthly Series across all recorded transactions (chronological)
  const monthMap = new Map<string, { revenue: number; expenses: number }>();
  for (const p of data.payments) {
    if (p.status !== 'Paid' && p.status !== 'Partially Paid') continue;
    const mk = p.date.slice(0, 7);
    const cur = monthMap.get(mk) ?? { revenue: 0, expenses: 0 };
    cur.revenue += Math.max(0, p.amount - (p.refundedAmount ?? 0));
    monthMap.set(mk, cur);
  }
  for (const e of data.expenses.filter(isActiveExpense)) {
    const mk = e.date.slice(0, 7);
    const cur = monthMap.get(mk) ?? { revenue: 0, expenses: 0 };
    cur.expenses += e.amount;
    monthMap.set(mk, cur);
  }
  const monthlySeries = [...monthMap.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([monthKey, val]) => ({
      monthKey,
      month: monthLabel(monthKey),
      revenue: roundMoney(val.revenue),
      expenses: roundMoney(val.expenses),
      net: roundMoney(val.revenue - val.expenses),
    }));

  // Course-wise Revenue (using actual paid payments inside range)
  const courseRevenue = data.courses
    .map((c) => {
      const revenue = roundMoney(
        periodPayments
          .filter(
            (p) =>
              p.courseId === c.id && (p.status === 'Paid' || p.status === 'Partially Paid'),
          )
          .reduce((s, p) => s + Math.max(0, p.amount - (p.refundedAmount ?? 0)), 0),
      );
      const enrolled = data.learners.filter((l) => l.courseId === c.id).length;
      return { courseId: c.id, code: c.code, name: c.name, revenue, enrolled };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Payment Method Breakdown (actual collected payments inside range)
  const methodMap = new Map<PaymentMethod, { amount: number; count: number }>();
  for (const p of periodPayments) {
    if (p.status !== 'Paid' && p.status !== 'Partially Paid') continue;
    const netAmt = Math.max(0, p.amount - (p.refundedAmount ?? 0));
    const cur = methodMap.get(p.method) ?? { amount: 0, count: 0 };
    cur.amount += netAmt;
    cur.count += 1;
    methodMap.set(p.method, cur);
  }
  const paymentMethodBreakdown = [...methodMap.entries()]
    .map(([method, val]) => ({ method, amount: roundMoney(val.amount), count: val.count }))
    .sort((a, b) => b.amount - a.amount);

  // Expense Category Breakdown
  const expCatMap = new Map<string, { amount: number; count: number }>();
  for (const e of activePeriodExpenses) {
    const cat = normalizeExpenseCategory(e.category);
    const cur = expCatMap.get(cat) ?? { amount: 0, count: 0 };
    cur.amount += e.amount;
    cur.count += 1;
    expCatMap.set(cat, cur);
  }
  const expenseCategoryBreakdown = [...expCatMap.entries()]
    .map(([category, val]) => ({
      category,
      amount: roundMoney(val.amount),
      count: val.count,
      sharePct:
        pnl.recordedExpenses > 0 ? Math.round((val.amount / pnl.recordedExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  const highestExpenseCategory =
    expenseCategoryBreakdown.length > 0
      ? {
          category: expenseCategoryBreakdown[0].category,
          amount: expenseCategoryBreakdown[0].amount,
        }
      : null;

  // Learner Growth Trend by enrollment month
  const enrollMonthMap = new Map<string, number>();
  for (const l of data.learners) {
    const mk = l.enrollmentDate.slice(0, 7);
    enrollMonthMap.set(mk, (enrollMonthMap.get(mk) ?? 0) + 1);
  }
  const learnerGrowthTrend = [...enrollMonthMap.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([mk, enrollments]) => ({ month: monthLabel(mk), enrollments }));

  // Instructor Performance (transparent factual counts — no arbitrary ranking score)
  const instructorRows: InstructorPerformanceRow[] = data.instructors.map((inst) => {
    const assignedLearners = data.learners.filter((l) => l.instructorId === inst.id).length;
    const assignedBookings = periodBookings.filter((b) => b.instructorId === inst.id);
    const completedLessons = assignedBookings.filter((b) => b.status === 'Completed').length;
    const cancelledLessons = assignedBookings.filter((b) => b.status === 'Cancelled').length;
    const validDenominator = assignedBookings.filter((b) => b.status !== 'Cancelled').length;
    const presentCount = assignedBookings.filter((b) => b.attendance === 'Present').length;
    const lateCount = assignedBookings.filter((b) => b.attendance === 'Late').length;
    const absentCount = assignedBookings.filter((b) => b.attendance === 'Absent').length;
    return {
      instructorId: inst.id,
      name: inst.name,
      status: inst.status,
      assignedLearners,
      totalAssignedLessons: assignedBookings.length,
      completedLessons,
      cancelledLessons,
      presentCount,
      lateCount,
      absentCount,
      completionRatePct:
        validDenominator > 0 ? Math.round((completedLessons / validDenominator) * 100) : 0,
    };
  });

  // Vehicle Analytics (utilization computed from valid non-cancelled bookings)
  const validRangeBookings = periodBookings.filter((b) => b.status !== 'Cancelled').length;
  const targetSlotsPerVehicle = Math.max(4, Math.ceil(validRangeBookings / Math.max(1, data.vehicles.length)) + 2);
  const vehicleRows: VehicleAnalyticsRow[] = data.vehicles.map((v) => {
    const vBookings = periodBookings.filter(
      (b) => b.vehicleId === v.id && b.status !== 'Cancelled',
    );
    const completedInRange = vBookings.filter((b) => b.status === 'Completed').length;
    const replacementEvents = data.bookings.reduce(
      (sum, b) =>
        sum +
        (b.replacementHistory?.filter((r) => r.previousVehicleId === v.id).length ?? 0),
      0,
    );
    const maintenanceCost = roundMoney(
      activePeriodExpenses
        .filter((e) => e.vehicleId === v.id)
        .reduce((s, e) => s + e.amount, 0) +
        v.maintenanceHistory
          .filter((m) => isDateInRange(m.date, range))
          .reduce((s, m) => s + m.cost, 0),
    );
    const utilizationPct = Math.min(
      100,
      Math.round((vBookings.length / targetSlotsPerVehicle) * 100),
    );
    return {
      vehicleId: v.id,
      name: v.name,
      registrationNumber: v.registrationNumber,
      status: v.status,
      bookingsInRange: vBookings.length,
      completedInRange,
      replacementEvents,
      maintenanceCost,
      utilizationPct,
    };
  });
  const averageVehicleUtilizationPct =
    vehicleRows.length > 0
      ? Math.round(vehicleRows.reduce((s, v) => s + v.utilizationPct, 0) / vehicleRows.length)
      : 0;

  // Booking Status Breakdown
  const statusMap = new Map<string, number>();
  for (const b of periodBookings) {
    statusMap.set(b.status, (statusMap.get(b.status) ?? 0) + 1);
  }
  const bookingStatusBreakdown = [...statusMap.entries()].map(([status, count]) => ({
    status,
    count,
  }));

  return {
    range,
    pnl,
    overview: {
      totalLearners,
      activeLearners,
      newEnrollments,
      frozenLearners,
      completedCourses,
      courseCompletionRatePct,
      totalInstructors: data.instructors.length,
      activeInstructors: data.instructors.filter((i) => i.status === 'Active').length,
      totalVehicles: data.vehicles.length,
      activeVehicles,
      maintenanceVehicles,
      breakdownVehicles,
      totalBookings,
      confirmedBookings,
      completedBookings,
      cancelledBookings,
      rescheduledBookings,
      upcomingBookings,
      totalReplacementEvents,
      averageVehicleUtilizationPct,
    },
    dailyRevenueTrend,
    monthlySeries,
    courseRevenue,
    paymentMethodBreakdown,
    expenseCategoryBreakdown,
    highestExpenseCategory,
    learnerGrowthTrend,
    instructorRows,
    vehicleRows,
    bookingStatusBreakdown,
    periodBookings,
    periodPayments,
    periodExpenses,
  };
}

/* ============================================================================
 * E. SAFE CSV EXPORT (WITH FORMULA-INJECTION PROTECTION & RBAC)
 * ============================================================================ */

export type ExportReportType =
  | 'revenue'
  | 'expenses'
  | 'pnl'
  | 'learners'
  | 'instructors'
  | 'bookings'
  | 'vehicles';

export function canRoleExportReport(role: UserRole, reportType: ExportReportType): boolean {
  if (role === 'owner') return true;
  if (role === 'staff') {
    return ['learners', 'bookings', 'vehicles', 'expenses'].includes(reportType);
  }
  if (role === 'instructor') {
    return reportType === 'instructors';
  }
  return false;
}

/** Neutralizes spreadsheet formula injection before quoting a CSV cell. */
export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const csv = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAnalyticsCsv(
  reportType: ExportReportType,
  snapshot: FullAnalyticsSnapshot,
  data: AnalyticsInputData,
  role: UserRole,
  currentUserId: string,
): { ok: boolean; error?: string; filename?: string; rowCount?: number } {
  if (!canRoleExportReport(role, reportType)) {
    return {
      ok: false,
      error: 'Your current role does not have permission to export this report.',
    };
  }
  const stamp = `${snapshot.range.startDate}_${snapshot.range.endDate}`;

  if (reportType === 'revenue') {
    const rows = snapshot.periodPayments.map((p) => {
      const course = data.courses.find((c) => c.id === p.courseId)?.name ?? p.courseId;
      const learnerName = data.learners.find((l) => l.id === p.learnerId)?.name ?? 'Learner';
      return [
        p.invoiceNumber,
        p.date,
        learnerName,
        course,
        p.method,
        p.status,
        p.amount,
        p.refundedAmount ?? 0,
        Math.max(0, p.status === 'Paid' || p.status === 'Partially Paid' ? p.amount - (p.refundedAmount ?? 0) : 0),
      ];
    });
    const filename = `driveeaze-revenue-${stamp}.csv`;
    downloadCsvFile(
      filename,
      ['Invoice', 'Date', 'Learner', 'Course', 'Method', 'Status', 'Gross Amount', 'Refunded', 'Net Collected'],
      rows,
    );
    return { ok: true, filename, rowCount: rows.length };
  }

  if (reportType === 'expenses') {
    const rows = snapshot.periodExpenses.map((e) => [
      e.id,
      e.title ?? e.description,
      normalizeExpenseCategory(e.category),
      e.date,
      e.vendor,
      e.paymentMethod,
      e.status ?? 'Active',
      e.recordedBy ?? 'Owner',
      e.amount,
    ]);
    const filename = `driveeaze-expenses-${stamp}.csv`;
    downloadCsvFile(
      filename,
      ['Expense ID', 'Title', 'Category', 'Date', 'Vendor', 'Payment Method', 'Status', 'Recorded By', 'Amount'],
      rows,
    );
    return { ok: true, filename, rowCount: rows.length };
  }

  if (reportType === 'pnl') {
    const { pnl } = snapshot;
    const rows: (string | number)[][] = [
      ['Date Range', `${snapshot.range.startDate} to ${snapshot.range.endDate}`, ''],
      ['Cash Collected (Net of Refunds)', pnl.cashCollected, formatCurrency(pnl.cashCollected)],
      ['Recognized Revenue', pnl.recognizedRevenue, formatCurrency(pnl.recognizedRevenue)],
      ['Gross Paid Entries', pnl.grossPaid, formatCurrency(pnl.grossPaid)],
      ['Refunded Amount', pnl.refundedAmount, formatCurrency(pnl.refundedAmount)],
      ['Outstanding Pending Payments (Excluded from Revenue)', pnl.outstandingPayments, formatCurrency(pnl.outstandingPayments)],
      ['Recorded Active Expenses', pnl.recordedExpenses, formatCurrency(pnl.recordedExpenses)],
      ['Voided Expenses (Excluded from P&L)', pnl.voidedExpensesAmount, formatCurrency(pnl.voidedExpensesAmount)],
      ['Net Profit (Recognized Revenue - Recorded Expenses)', pnl.netProfit, formatCurrency(pnl.netProfit)],
      ['Profit Margin (%)', `${pnl.profitMarginPct}%`, ''],
    ];
    const filename = `driveeaze-pnl-${stamp}.csv`;
    downloadCsvFile(filename, ['Metric', 'Numeric Value', 'Formatted'], rows);
    return { ok: true, filename, rowCount: rows.length };
  }

  if (reportType === 'learners') {
    // Excludes sensitive contact details (phone, email, address, DOB, licence scans) in CSV export
    const rows = data.learners.map((l) => {
      const course = data.courses.find((c) => c.id === l.courseId)?.name ?? 'Course';
      return [
        l.learnerCode ?? l.id,
        l.name,
        course,
        l.enrollmentDate,
        l.courseStatus,
        l.completedLessons,
        l.totalLessons,
      ];
    });
    const filename = `driveeaze-learners-${stamp}.csv`;
    downloadCsvFile(
      filename,
      ['Learner Code', 'Learner Name', 'Course', 'Enrollment Date', 'Status', 'Completed Lessons', 'Total Lessons'],
      rows,
    );
    return { ok: true, filename, rowCount: rows.length };
  }

  if (reportType === 'instructors') {
    const scopedRows =
      role === 'instructor'
        ? snapshot.instructorRows.filter((r) => r.instructorId === currentUserId)
        : snapshot.instructorRows;
    const rows = scopedRows.map((r) => [
      r.name,
      r.status,
      r.assignedLearners,
      r.totalAssignedLessons,
      r.completedLessons,
      r.cancelledLessons,
      r.presentCount,
      r.lateCount,
      r.absentCount,
      `${r.completionRatePct}%`,
    ]);
    const filename = `driveeaze-instructors-${stamp}.csv`;
    downloadCsvFile(
      filename,
      ['Instructor', 'Status', 'Assigned Learners', 'Total Lessons', 'Completed', 'Cancelled', 'Present', 'Late', 'Absent', 'Completion Rate'],
      rows,
    );
    return { ok: true, filename, rowCount: rows.length };
  }

  if (reportType === 'bookings') {
    const rows = snapshot.periodBookings.map((b) => {
      const learnerName = data.learners.find((l) => l.id === b.learnerId)?.name ?? 'Learner';
      const instName = data.instructors.find((i) => i.id === b.instructorId)?.name ?? 'Instructor';
      const vehName = data.vehicles.find((v) => v.id === b.vehicleId)?.name ?? 'Vehicle';
      return [
        b.bookingCode ?? b.id,
        b.date,
        `${b.startTime}-${b.endTime}`,
        b.lessonType,
        learnerName,
        instName,
        vehName,
        b.status,
        b.attendance,
      ];
    });
    const filename = `driveeaze-bookings-${stamp}.csv`;
    downloadCsvFile(
      filename,
      ['Booking Code', 'Date', 'Time Window', 'Lesson Type', 'Learner', 'Instructor', 'Vehicle', 'Status', 'Attendance'],
      rows,
    );
    return { ok: true, filename, rowCount: rows.length };
  }

  const rows = snapshot.vehicleRows.map((v) => [
    v.name,
    v.registrationNumber,
    v.status,
    v.bookingsInRange,
    v.completedInRange,
    v.replacementEvents,
    `${v.utilizationPct}%`,
    role === 'owner' ? v.maintenanceCost : 'Restricted',
  ]);
  const filename = `driveeaze-vehicles-${stamp}.csv`;
  downloadCsvFile(
    filename,
    ['Vehicle', 'Registration', 'Status', 'Bookings', 'Completed', 'Replacements', 'Utilization', 'Maintenance Cost'],
    rows,
  );
  return { ok: true, filename, rowCount: rows.length };
}
