import type {
  AvailabilitySlot,
  Booking,
  BookingStatus,
  Course,
  Expense,
  ExpiryAlertThresholds,
  FraudAlert,
  FreezeHistoryEntry,
  FreezePolicySettings,
  Instructor,
  InvoiceTaxSettings,
  Learner,
  LearnerDocument,
  LearnerDocumentCategory,
  LeaveRequest,
  LessonAttendance,
  LessonType,
  LicenceApplication,
  LicenceApplicationStatus,
  Payment,
  PaymentMethod,
  PaymentReminder,
  PaymentStatus,
  RenewalStatus,
  RtoAppointment,
  RtoOffice,
  RtoTestStatus,
  SkillAssessmentRecord,
  SkillName,
  SkillScore,
  SkillStatus,
  UserRole,
  Vehicle,
  VehicleClassCode,
  VehicleReplacementRecord,
  WeeklyWorkingHours,
} from '../types';

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? Math.round(amount) : 0);
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  reason?: string;
  conflictingBookingId?: string;
}

export function hasBookingConflict(
  bookings: Booking[],
  candidate: Pick<Booking, 'date' | 'startTime' | 'endTime' | 'instructorId' | 'vehicleId'> & {
    learnerId?: string;
  },
  excludeId?: string,
): ConflictCheckResult {
  const candStart = timeToMinutes(candidate.startTime);
  const candEnd = timeToMinutes(candidate.endTime);

  if (candEnd <= candStart) {
    return {
      hasConflict: true,
      reason: 'End time must be after start time.',
    };
  }

  for (const booking of bookings) {
    if (booking.id === excludeId) continue;
    if (booking.status === 'Cancelled' || booking.status === 'No Show') continue;
    if (booking.date !== candidate.date) continue;

    const existingStart = timeToMinutes(booking.startTime);
    const existingEnd = timeToMinutes(booking.endTime);
    const overlaps = candStart < existingEnd && candEnd > existingStart;

    if (!overlaps) continue;

    if (booking.instructorId === candidate.instructorId) {
      return {
        hasConflict: true,
        reason: `Instructor is already booked from ${formatTime12h(booking.startTime)} to ${formatTime12h(booking.endTime)}.`,
        conflictingBookingId: booking.id,
      };
    }

    if (booking.vehicleId === candidate.vehicleId) {
      return {
        hasConflict: true,
        reason: `Vehicle is already reserved from ${formatTime12h(booking.startTime)} to ${formatTime12h(booking.endTime)}.`,
        conflictingBookingId: booking.id,
      };
    }

    if (candidate.learnerId && booking.learnerId === candidate.learnerId) {
      return {
        hasConflict: true,
        reason: `Learner already has a lesson scheduled from ${formatTime12h(booking.startTime)} to ${formatTime12h(booking.endTime)}.`,
        conflictingBookingId: booking.id,
      };
    }
  }

  return { hasConflict: false };
}

export interface LicenceExpiryState {
  daysRemaining: number;
  status: 'expired' | 'critical' | 'warning' | 'valid';
  label: string;
}

export function computeLicenceExpiryState(
  expiryDate: string,
  referenceDateIso = '2026-12-25',
): LicenceExpiryState {
  const expiry = new Date(`${expiryDate}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceDateIso}T00:00:00Z`).getTime();
  const diffDays = Math.ceil((expiry - ref) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      daysRemaining: diffDays,
      status: 'expired',
      label: `Expired ${Math.abs(diffDays)}d ago`,
    };
  }
  if (diffDays <= 7) {
    return {
      daysRemaining: diffDays,
      status: 'critical',
      label: diffDays === 0 ? 'Expires today' : `${diffDays} days remaining`,
    };
  }
  if (diffDays <= 30) {
    return {
      daysRemaining: diffDays,
      status: 'warning',
      label: `${diffDays} days remaining`,
    };
  }
  return {
    daysRemaining: diffDays,
    status: 'valid',
    label: `${diffDays} days valid`,
  };
}

export interface LearnerFinanceSummary {
  totalFee: number;
  agreedCourseFee: number;
  discount: number;
  taxAmount: number;
  finalPayable: number;
  paid: number;
  refunded: number;
  pending: number;
  overdue: number;
  balance: number;
  status: PaymentStatus;
  lastPaymentDate?: string;
}

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function computeEffectivePaymentStatus(
  payment: Pick<Payment, 'status' | 'dueDate' | 'date'>,
  referenceDateIso = '2026-12-25',
): PaymentStatus {
  if (payment.status === 'Paid' || payment.status === 'Refunded' || payment.status === 'Partially Paid') {
    return payment.status;
  }
  const effectiveDue = payment.dueDate ?? payment.date;
  if (payment.status === 'Overdue' || (effectiveDue && effectiveDue < referenceDateIso)) {
    return 'Overdue';
  }
  return 'Pending';
}

export function computeLearnerFinance(
  payments: Payment[],
  learnerId: string,
  totalFee: number,
  options?: {
    discount?: number;
    taxRatePercent?: number;
    taxEnabled?: boolean;
    dueDate?: string;
    referenceDateIso?: string;
  },
): LearnerFinanceSummary {
  const refDate = options?.referenceDateIso ?? '2026-12-25';
  const learnerPayments = payments.filter((p) => p.learnerId === learnerId);
  const agreedCourseFee = roundMoney(Math.max(0, totalFee));
  const recordDiscountSum = learnerPayments.reduce((s, p) => s + (p.discount ?? 0), 0);
  const discount = roundMoney(
    Math.min(agreedCourseFee, Math.max(0, options?.discount ?? recordDiscountSum)),
  );
  const taxableBase = Math.max(0, agreedCourseFee - discount);
  const taxAmount =
    options?.taxEnabled && (options.taxRatePercent ?? 0) > 0
      ? roundMoney((taxableBase * (options.taxRatePercent ?? 0)) / 100)
      : 0;
  const finalPayable = roundMoney(taxableBase + taxAmount);

  const grossPaid = learnerPayments
    .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
    .reduce((sum, p) => sum + p.amount, 0);
  const refunded = learnerPayments.reduce((sum, p) => {
    if (p.status === 'Refunded') return sum + (p.refundedAmount ?? p.amount);
    return sum + (p.refundedAmount ?? 0);
  }, 0);
  const netPaid = roundMoney(Math.max(0, grossPaid - learnerPayments.reduce((s, p) => s + (p.status === 'Refunded' ? 0 : (p.refundedAmount ?? 0)), 0)));

  const openPayments = learnerPayments.filter(
    (p) => p.status === 'Pending' || p.status === 'Overdue',
  );
  const overdue = roundMoney(
    openPayments
      .filter((p) => computeEffectivePaymentStatus(p, refDate) === 'Overdue')
      .reduce((sum, p) => sum + p.amount, 0),
  );
  const pending = roundMoney(
    openPayments
      .filter((p) => computeEffectivePaymentStatus(p, refDate) === 'Pending')
      .reduce((sum, p) => sum + p.amount, 0),
  );

  const balance = roundMoney(Math.max(0, finalPayable - netPaid));
  const lastPaymentDate = learnerPayments
    .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
    .sort((a, b) => b.date.localeCompare(a.date))[0]?.date;

  const hasOverdueRecord = overdue > 0 || Boolean(options?.dueDate && options.dueDate < refDate && balance > 0);
  const onlyRefunded =
    learnerPayments.length > 0 &&
    learnerPayments.every((p) => p.status === 'Refunded') &&
    netPaid === 0;

  let status: PaymentStatus;
  if (onlyRefunded) {
    status = 'Refunded';
  } else if (balance === 0 && (finalPayable === 0 || netPaid > 0)) {
    status = 'Paid';
  } else if (hasOverdueRecord && netPaid === 0) {
    status = 'Overdue';
  } else if (netPaid > 0 && balance > 0) {
    status = hasOverdueRecord ? 'Overdue' : 'Partially Paid';
  } else {
    status = 'Pending';
  }

  return {
    totalFee: finalPayable,
    agreedCourseFee,
    discount,
    taxAmount,
    finalPayable,
    paid: netPaid,
    refunded,
    pending,
    overdue,
    balance,
    status,
    lastPaymentDate,
  };
}

export function computeOverallSkillProgress(skills: SkillScore[]): number {
  if (skills.length === 0) return 0;
  const sum = skills.reduce((acc, s) => acc + s.score, 0);
  return Math.round(sum / skills.length);
}

export interface ReplacementCandidate {
  vehicle: Vehicle;
  compatibility: 'Exact Match' | 'Compatible';
  note: string;
}

export function getCompatibleReplacements(
  vehicles: Vehicle[],
  originalVehicle: Vehicle,
): ReplacementCandidate[] {
  return vehicles
    .filter(
      (v) =>
        v.id !== originalVehicle.id &&
        v.status === 'Available' &&
        v.dualControls,
    )
    .map((v): ReplacementCandidate => {
      const exact = v.transmission === originalVehicle.transmission;
      return {
        vehicle: v,
        compatibility: exact ? 'Exact Match' : 'Compatible',
        note: exact
          ? `${v.transmission} transmission · Dual controls ready`
          : `${v.transmission} alternative (original is ${originalVehicle.transmission}) · Requires learner confirmation`,
      };
    })
    .sort((a, b) => (a.compatibility === 'Exact Match' ? -1 : b.compatibility === 'Exact Match' ? 1 : 0));
}

export function computeRevenueSummary(
  payments: Payment[],
  expenses: Expense[],
  referenceDateIso = '2026-12-25',
) {
  const totalRevenue = roundMoney(
    payments
      .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
      .reduce((sum, p) => sum + Math.max(0, p.amount - (p.refundedAmount ?? 0)), 0),
  );
  const pendingPayments = roundMoney(
    payments
      .filter((p) => {
        const eff = computeEffectivePaymentStatus(p, referenceDateIso);
        return eff === 'Pending' || eff === 'Overdue';
      })
      .reduce((sum, p) => sum + p.amount, 0),
  );
  const overduePayments = roundMoney(
    payments
      .filter((p) => computeEffectivePaymentStatus(p, referenceDateIso) === 'Overdue')
      .reduce((sum, p) => sum + p.amount, 0),
  );
  const refundedPayments = roundMoney(
    payments.reduce((sum, p) => {
      if (p.status === 'Refunded') return sum + (p.refundedAmount ?? p.amount);
      return sum + (p.refundedAmount ?? 0);
    }, 0),
  );
  const totalExpenses = roundMoney(expenses.reduce((sum, e) => sum + e.amount, 0));
  const netProfit = roundMoney(totalRevenue - totalExpenses);
  return {
    totalRevenue,
    pendingPayments,
    overduePayments,
    refundedPayments,
    totalExpenses,
    netProfit,
  };
}

export function getWeekDates(anchorIso: string): string[] {
  const anchor = new Date(`${anchorIso}T00:00:00Z`);
  const day = anchor.getUTCDay(); // 0 = Sun, 1 = Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setUTCDate(anchor.getUTCDate() + diffToMonday);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface ChatbotDataSnapshot {
  learners: Learner[];
  courses: Course[];
  instructors: Instructor[];
  vehicles: Vehicle[];
  payments: Payment[];
  expenses: Expense[];
  fraudAlerts: FraudAlert[];
}

export function generateChatbotReply(
  query: string,
  data: ChatbotDataSnapshot,
): {
  text: string;
  card: {
    title: string;
    metrics: { label: string; value: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }[];
    listItems?: string[];
  };
} {
  const q = query.toLowerCase();
  const rev = computeRevenueSummary(data.payments, data.expenses);

  if (q.includes('earn') || q.includes('revenue') || q.includes('income')) {
    const courseTotals = data.courses
      .map((c) => ({
        name: c.name,
        total: data.payments
          .filter((p) => p.courseId === c.id && p.status === 'Paid')
          .reduce((s, p) => s + p.amount, 0),
      }))
      .sort((a, b) => b.total - a.total);
    return {
      text: `You have collected ${formatCurrency(rev.totalRevenue)} in paid course fees, with ${formatCurrency(rev.pendingPayments)} currently pending collection. Net operating profit after expenses stands at ${formatCurrency(rev.netProfit)}.`,
      card: {
        title: 'Revenue Summary',
        metrics: [
          { label: 'Collected Revenue', value: formatCurrency(rev.totalRevenue), tone: 'success' },
          { label: 'Pending Payments', value: formatCurrency(rev.pendingPayments), tone: 'warning' },
          { label: 'Net Profit', value: formatCurrency(rev.netProfit), tone: rev.netProfit >= 0 ? 'success' : 'danger' },
        ],
        listItems: courseTotals.slice(0, 3).map((c) => `${c.name}: ${formatCurrency(c.total)}`),
      },
    };
  }

  if (q.includes('expense') || q.includes('cost') || q.includes('spend')) {
    const byCategory = new Map<string, number>();
    for (const e of data.expenses) {
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
    }
    const sorted = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
    return {
      text: `Total recorded expenses are ${formatCurrency(rev.totalExpenses)} across ${data.expenses.length} entries. Your largest spend category is ${sorted[0]?.[0] ?? 'N/A'} (${formatCurrency(sorted[0]?.[1] ?? 0)}).`,
      card: {
        title: 'Expense Breakdown',
        metrics: [
          { label: 'Total Expenses', value: formatCurrency(rev.totalExpenses), tone: 'danger' },
          { label: 'Entries Logged', value: String(data.expenses.length), tone: 'neutral' },
          { label: 'Top Category', value: sorted[0]?.[0] ?? '—', tone: 'warning' },
        ],
        listItems: sorted.slice(0, 4).map(([cat, amt]) => `${cat}: ${formatCurrency(amt)}`),
      },
    };
  }

  if (q.includes('course') && (q.includes('highest') || q.includes('top') || q.includes('best'))) {
    const ranked = data.courses
      .map((c) => ({
        course: c,
        revenue: data.payments
          .filter((p) => p.courseId === c.id && p.status === 'Paid')
          .reduce((s, p) => s + p.amount, 0),
      }))
      .sort((a, b) => b.revenue - a.revenue);
    const top = ranked[0];
    return {
      text: `${top?.course.name ?? 'N/A'} leads all courses with ${formatCurrency(top?.revenue ?? 0)} in paid fees across ${top?.course.enrolledCount ?? 0} enrolled learners.`,
      card: {
        title: 'Top Courses by Revenue',
        metrics: [
          { label: 'Leading Course', value: top?.course.code ?? '—', tone: 'success' },
          { label: 'Top Revenue', value: formatCurrency(top?.revenue ?? 0), tone: 'success' },
          { label: 'Active Courses', value: String(data.courses.filter((c) => c.status === 'Active').length) },
        ],
        listItems: ranked.map((r) => `${r.course.name} — ${formatCurrency(r.revenue)}`),
      },
    };
  }

  if (q.includes('pending') || q.includes('owe') || q.includes('due')) {
    const owing = data.learners
      .map((l) => {
        const course = data.courses.find((c) => c.id === l.courseId);
        const fin = computeLearnerFinance(data.payments, l.id, course?.fee ?? 0);
        return { learner: l, fin };
      })
      .filter((x) => x.fin.balance > 0)
      .sort((a, b) => b.fin.balance - a.fin.balance);
    const totalBalance = owing.reduce((s, x) => s + x.fin.balance, 0);
    return {
      text: `${owing.length} learners have outstanding balances totaling ${formatCurrency(totalBalance)}. Follow up with the highest-balance accounts first to keep cash flow steady.`,
      card: {
        title: 'Outstanding Balances',
        metrics: [
          { label: 'Learners Owing', value: String(owing.length), tone: 'warning' },
          { label: 'Total Balance', value: formatCurrency(totalBalance), tone: 'danger' },
        ],
        listItems: owing.slice(0, 5).map((x) => `${x.learner.name} — ${formatCurrency(x.fin.balance)} remaining`),
      },
    };
  }

  if (q.includes('licence') || q.includes('license') || q.includes('expir')) {
    const expiring = data.learners
      .map((l) => ({ learner: l, state: computeLicenceExpiryState(l.licence.expiryDate) }))
      .filter((x) => x.state.status !== 'valid')
      .sort((a, b) => a.state.daysRemaining - b.state.daysRemaining);
    return {
      text: `${expiring.length} learner licences are expired or expiring within 30 days. Prioritizing test scheduling for critical cases will prevent lesson delays.`,
      card: {
        title: 'Licence Expiry Watchlist',
        metrics: [
          { label: 'Attention Needed', value: String(expiring.length), tone: expiring.length > 0 ? 'warning' : 'success' },
          {
            label: 'Expired / ≤7 Days',
            value: String(expiring.filter((e) => e.state.status === 'expired' || e.state.status === 'critical').length),
            tone: 'danger',
          },
        ],
        listItems: expiring.slice(0, 5).map((x) => `${x.learner.name} (${x.learner.licence.licenceNumber}) — ${x.state.label}`),
      },
    };
  }

  if (q.includes('vehicle') || q.includes('maintenance') || q.includes('breakdown') || q.includes('car')) {
    const ranked = data.vehicles
      .map((v) => ({
        vehicle: v,
        cost:
          v.maintenanceHistory.reduce((s, m) => s + m.cost, 0) +
          data.expenses.filter((e) => e.vehicleId === v.id).reduce((s, e) => s + e.amount, 0),
      }))
      .sort((a, b) => b.cost - a.cost);
    const unavailable = data.vehicles.filter((v) => v.status === 'Maintenance' || v.status === 'Breakdown').length;
    return {
      text: `${ranked[0]?.vehicle.name ?? 'N/A'} has the highest total upkeep cost at ${formatCurrency(ranked[0]?.cost ?? 0)}. Currently ${unavailable} vehicle(s) are offline for maintenance or breakdown.`,
      card: {
        title: 'Fleet Cost & Health',
        metrics: [
          { label: 'Total Fleet', value: String(data.vehicles.length) },
          { label: 'Unavailable', value: String(unavailable), tone: unavailable > 0 ? 'warning' : 'success' },
          { label: 'Top Cost', value: formatCurrency(ranked[0]?.cost ?? 0), tone: 'danger' },
        ],
        listItems: ranked.slice(0, 4).map((r) => `${r.vehicle.name} (${r.vehicle.registrationNumber}) — ${formatCurrency(r.cost)}`),
      },
    };
  }

  if (q.includes('fraud') || q.includes('alert') || q.includes('flag')) {
    const open = data.fraudAlerts.filter((a) => a.reviewStatus === 'Pending Review' || a.reviewStatus === 'Flagged');
    return {
      text: `There are ${open.length} open fraud review alerts awaiting decision. Remember that alerts highlight anomalies for manual review rather than confirmed violations.`,
      card: {
        title: 'Fraud Review Queue',
        metrics: [
          { label: 'Open Alerts', value: String(open.length), tone: open.length > 0 ? 'warning' : 'success' },
          { label: 'High Severity', value: String(open.filter((a) => a.severity === 'High').length), tone: 'danger' },
        ],
        listItems: open.slice(0, 3).map((a) => `${a.alertType} (${a.severity}) — ${a.reviewStatus}`),
      },
    };
  }

  return {
    text: `Here is a live snapshot of DriveEaze: ${data.learners.length} learners enrolled, ${data.instructors.filter((i) => i.status === 'Active').length} active instructors, ${formatCurrency(rev.totalRevenue)} collected revenue, and ${data.vehicles.filter((v) => v.status === 'Available').length} vehicles ready for dispatch. Ask about revenue, expenses, pending payments, licences, courses, or fleet upkeep for deeper breakdowns.`,
      card: {
        title: 'Operations Snapshot',
        metrics: [
          { label: 'Learners', value: String(data.learners.length) },
          { label: 'Collected Revenue', value: formatCurrency(rev.totalRevenue), tone: 'success' },
          { label: 'Pending Fees', value: formatCurrency(rev.pendingPayments), tone: 'warning' },
        ],
      },
    };
}

/* ---------- Enquiry & Learner Business Rules ---------- */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function isValidPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return digits.length >= 7 && digits.length <= 15;
}

export function findDuplicatePhoneRecord<T extends { id: string; phone: string; name: string }>(
  phone: string,
  records: T[],
  excludeId?: string,
): T | null {
  const normalized = normalizePhone(phone);
  if (!normalized || normalized.length < 7) return null;
  return (
    records.find((r) => r.id !== excludeId && normalizePhone(r.phone) === normalized) ?? null
  );
}

export interface ConversionCheckResult {
  allowed: boolean;
  reason?: string;
  existingLearnerId?: string;
  existingLearnerName?: string;
}

export function canConvertEnquiry(
  enquiry: { id: string; phone: string; status: string; convertedLearnerId?: string },
  learners: Pick<Learner, 'id' | 'phone' | 'name' | 'sourceEnquiryId'>[],
): ConversionCheckResult {
  if (enquiry.convertedLearnerId) {
    const linked = learners.find((l) => l.id === enquiry.convertedLearnerId);
    if (linked) {
      return {
        allowed: false,
        reason: `This enquiry was already converted to learner ${linked.name}.`,
        existingLearnerId: linked.id,
        existingLearnerName: linked.name,
      };
    }
  }

  const bySource = learners.find((l) => l.sourceEnquiryId === enquiry.id);
  if (bySource) {
    return {
      allowed: false,
      reason: `A learner record (${bySource.name}) is already linked to this enquiry.`,
      existingLearnerId: bySource.id,
      existingLearnerName: bySource.name,
    };
  }

  if (enquiry.status === 'Enrolled') {
    const byPhone = findDuplicatePhoneRecord(enquiry.phone, learners);
    return {
      allowed: false,
      reason: byPhone
        ? `This enquiry is already marked Enrolled and matches learner ${byPhone.name}.`
        : 'This enquiry is already marked Enrolled.',
      existingLearnerId: byPhone?.id,
      existingLearnerName: byPhone?.name,
    };
  }

  const dupPhone = findDuplicatePhoneRecord(enquiry.phone, learners);
  if (dupPhone) {
    return {
      allowed: false,
      reason: `A learner with phone ${dupPhone.phone} already exists (${dupPhone.name}). Prevented duplicate enrollment.`,
      existingLearnerId: dupPhone.id,
      existingLearnerName: dupPhone.name,
    };
  }

  return { allowed: true };
}

export function generateLearnerCode(learners: Pick<Learner, 'learnerCode'>[]): string {
  let maxNum = 1000;
  for (const l of learners) {
    const match = l.learnerCode?.match(/LRN-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `LRN-${maxNum + 1}`;
}

export function getFollowUpUrgency(
  followUpDate: string | undefined,
  referenceDateIso = '2026-12-25',
): 'overdue' | 'today' | 'upcoming' | 'none' {
  if (!followUpDate) return 'none';
  if (followUpDate < referenceDateIso) return 'overdue';
  if (followUpDate === referenceDateIso) return 'today';
  return 'upcoming';
}

/* ---------- Course Management Business Rules ---------- */
export function formatCourseFee(
  amount: number,
  options?: { currency?: 'INR' | 'USD'; pricingType?: Course['pricingType'] },
): string {
  const currency = options?.currency ?? 'INR';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
  return options?.pricingType === 'Per Lesson' ? `${formatted} / lesson` : formatted;
}

export function isCourseActive(course: Pick<Course, 'status'>): boolean {
  return course.status === 'Active';
}

export function canEnrollInCourse(
  course: Pick<Course, 'name' | 'status'> | undefined,
): { allowed: boolean; reason?: string } {
  if (!course) {
    return { allowed: false, reason: 'Selected course does not exist.' };
  }
  if (course.status !== 'Active') {
    return {
      allowed: false,
      reason: `Cannot enroll in "${course.name}" because it is currently ${course.status}. Activate the course before creating new enrollments.`,
    };
  }
  return { allowed: true };
}

export function getCourseEnrollmentBreakdown(
  courseId: string,
  learners: Pick<Learner, 'courseId' | 'courseStatus'>[],
): { total: number; active: number; completed: number; frozen: number } {
  const enrolled = learners.filter((l) => l.courseId === courseId);
  return {
    total: enrolled.length,
    active: enrolled.filter((l) => l.courseStatus === 'Active' || l.courseStatus === 'Freeze Requested').length,
    completed: enrolled.filter((l) => l.courseStatus === 'Completed').length,
    frozen: enrolled.filter((l) => l.courseStatus === 'Frozen').length,
  };
}

export function canDeleteCourse(
  courseId: string,
  learners: Pick<Learner, 'courseId' | 'courseStatus'>[],
): { allowed: boolean; activeCount: number; totalCount: number; reason?: string } {
  const stats = getCourseEnrollmentBreakdown(courseId, learners);
  if (stats.active > 0 || stats.frozen > 0) {
    const ongoing = stats.active + stats.frozen;
    return {
      allowed: false,
      activeCount: ongoing,
      totalCount: stats.total,
      reason: `Cannot delete this course because ${ongoing} active or frozen learner enrollment(s) depend on it. Deactivate the course instead to stop new enrollments while preserving records.`,
    };
  }
  return { allowed: true, activeCount: 0, totalCount: stats.total };
}

export function computeCourseEffectiveFee(
  course: Pick<Course, 'fee'> | undefined,
  learner: Pick<Learner, 'agreedCourseFee'> | undefined,
): number {
  if (typeof learner?.agreedCourseFee === 'number') {
    return learner.agreedCourseFee;
  }
  return course?.fee ?? 0;
}

/* ---------- Instructor Management Business Rules ---------- */
const WEEKDAY_NAMES: WeeklyWorkingHours['day'][] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function generateInstructorCode(instructors: Pick<Instructor, 'instructorCode'>[]): string {
  let maxNum = 1000;
  for (const inst of instructors) {
    const match = inst.instructorCode?.match(/INS-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `INS-${maxNum + 1}`;
}

export function isInstructorActive(instructor: Pick<Instructor, 'status'>): boolean {
  return instructor.status === 'Active';
}

export function getInstructorVehicleCategories(
  instructor: Pick<Instructor, 'vehicleSkills'>,
): ('Car' | 'Two-Wheeler')[] {
  const categories: ('Car' | 'Two-Wheeler')[] = [];
  if (
    instructor.vehicleSkills.some(
      (s) => s === 'Manual' || s === 'Automatic' || s === 'Dual-Control EV',
    )
  ) {
    categories.push('Car');
  }
  if (instructor.vehicleSkills.includes('Two-Wheeler')) {
    categories.push('Two-Wheeler');
  }
  return categories;
}

export function getDayAvailabilitySlots(dayConfig: WeeklyWorkingHours): AvailabilitySlot[] {
  if (dayConfig.slots && dayConfig.slots.length > 0) {
    return dayConfig.slots;
  }
  return [{ id: `default-${dayConfig.day}`, start: dayConfig.start, end: dayConfig.end }];
}

export function hasAvailabilitySlotOverlap(
  slots: AvailabilitySlot[],
  candidate: Pick<AvailabilitySlot, 'start' | 'end'>,
  excludeId?: string,
): { hasOverlap: boolean; reason?: string } {
  const candStart = timeToMinutes(candidate.start);
  const candEnd = timeToMinutes(candidate.end);
  if (candEnd <= candStart) {
    return { hasOverlap: true, reason: 'End time must be after start time.' };
  }
  for (const slot of slots) {
    if (slot.id === excludeId) continue;
    const s = timeToMinutes(slot.start);
    const e = timeToMinutes(slot.end);
    if (candStart < e && candEnd > s) {
      return {
        hasOverlap: true,
        reason: `Overlaps with existing slot ${slot.start} – ${slot.end}.`,
      };
    }
  }
  return { hasOverlap: false };
}

export function validateWeeklyAvailability(
  workingHours: WeeklyWorkingHours[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  for (const day of workingHours) {
    if (!day.enabled) continue;
    const slots = getDayAvailabilitySlots(day);
    if (slots.length === 0) {
      errors.push(`${day.day} is enabled but has no shift slots.`);
      continue;
    }
    const sorted = [...slots].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    for (let i = 0; i < sorted.length; i++) {
      const cur = sorted[i];
      if (timeToMinutes(cur.end) <= timeToMinutes(cur.start)) {
        errors.push(`${day.day}: slot ${cur.start} – ${cur.end} has an invalid time range.`);
      }
      if (i > 0) {
        const prev = sorted[i - 1];
        if (timeToMinutes(cur.start) < timeToMinutes(prev.end)) {
          errors.push(
            `${day.day}: overlapping slots ${prev.start}–${prev.end} and ${cur.start}–${cur.end}.`,
          );
        }
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function summarizeWorkingShift(workingHours: WeeklyWorkingHours[]): string {
  const active = workingHours.filter((d) => d.enabled);
  if (active.length === 0) return 'No shifts set';
  const short = (d: string) => d.slice(0, 3);
  const first = active[0];
  const slots = getDayAvailabilitySlots(first);
  const primary = slots.length > 1 ? `${slots.length} slots/day` : `${slots[0].start}–${slots[0].end}`;
  const daysLabel =
    active.length === 1
      ? short(active[0].day)
      : `${short(active[0].day)}–${short(active[active.length - 1].day)}`;
  return `${daysLabel} · ${primary}`;
}

export function getWeekdayName(isoDate: string): WeeklyWorkingHours['day'] {
  const d = new Date(`${isoDate}T00:00:00Z`);
  return WEEKDAY_NAMES[d.getUTCDay()] ?? 'Monday';
}

export function isInstructorOnApprovedLeave(
  instructorId: string,
  isoDate: string,
  leaveRequests: LeaveRequest[],
): LeaveRequest | null {
  return (
    leaveRequests.find(
      (lv) =>
        lv.instructorId === instructorId &&
        lv.status === 'Approved' &&
        isoDate >= lv.startDate &&
        isoDate <= lv.endDate,
    ) ?? null
  );
}

export function isInstructorAvailableForSlot(
  instructor: Instructor,
  isoDate: string,
  startTime: string,
  endTime: string,
  leaveRequests: LeaveRequest[] = [],
): { available: boolean; reason?: string } {
  if (!isInstructorActive(instructor)) {
    return {
      available: false,
      reason: `${instructor.name} is currently ${instructor.status} and cannot receive new bookings.`,
    };
  }

  const leave = isInstructorOnApprovedLeave(instructor.id, isoDate, leaveRequests);
  if (leave) {
    return {
      available: false,
      reason: `${instructor.name} is on approved leave (${leave.startDate} to ${leave.endDate}).`,
    };
  }

  const weekday = getWeekdayName(isoDate);
  const dayConfig = instructor.workingHours.find((d) => d.day === weekday);
  if (!dayConfig || !dayConfig.enabled) {
    return {
      available: false,
      reason: `${instructor.name} is marked unavailable on ${weekday}s.`,
    };
  }

  const candStart = timeToMinutes(startTime);
  const candEnd = timeToMinutes(endTime);
  if (candEnd <= candStart) {
    return { available: false, reason: 'End time must be after start time.' };
  }

  const slots = getDayAvailabilitySlots(dayConfig);
  const fitsShift = slots.some(
    (s) => candStart >= timeToMinutes(s.start) && candEnd <= timeToMinutes(s.end),
  );
  if (!fitsShift) {
    const label = slots.map((s) => `${s.start}–${s.end}`).join(', ');
    return {
      available: false,
      reason: `${startTime}–${endTime} is outside ${instructor.name}'s ${weekday} shift (${label}).`,
    };
  }

  for (const blk of instructor.blockedSlots) {
    const rangeEnd = blk.endDate || blk.date;
    if (isoDate < blk.date || isoDate > rangeEnd) continue;
    if (blk.allDay) {
      return {
        available: false,
        reason: `${instructor.name} is unavailable on ${isoDate} (${blk.reason}).`,
      };
    }
    const bStart = timeToMinutes(blk.startTime);
    const bEnd = timeToMinutes(blk.endTime);
    if (candStart < bEnd && candEnd > bStart) {
      return {
        available: false,
        reason: `${instructor.name} has a blocked slot (${blk.startTime}–${blk.endTime}: ${blk.reason}).`,
      };
    }
  }

  return { available: true };
}

export function checkInstructorVehicleQualification(
  instructor: Pick<Instructor, 'name' | 'vehicleSkills'>,
  vehicle: Pick<Vehicle, 'name' | 'transmission'> | undefined,
): { qualified: boolean; reason?: string } {
  if (!vehicle) return { qualified: true };
  if (!instructor.vehicleSkills.includes(vehicle.transmission)) {
    return {
      qualified: false,
      reason: `${instructor.name} is not qualified for ${vehicle.transmission} vehicles (${vehicle.name}). Qualified for: ${instructor.vehicleSkills.join(', ')}.`,
    };
  }
  return { qualified: true };
}

export function findConflictingBookingsForLeave(
  bookings: Booking[],
  instructorId: string,
  startDate: string,
  endDate: string,
): Booking[] {
  return bookings.filter(
    (b) =>
      b.instructorId === instructorId &&
      b.status !== 'Cancelled' &&
      b.status !== 'Completed' &&
      b.status !== 'No Show' &&
      b.date >= startDate &&
      b.date <= endDate,
  );
}

export function validateInstructorBookingAssignment(
  instructor: Instructor | undefined,
  vehicle: Vehicle | undefined,
  candidate: Pick<Booking, 'date' | 'startTime' | 'endTime' | 'instructorId' | 'vehicleId'>,
  bookings: Booking[],
  leaveRequests: LeaveRequest[],
  excludeBookingId?: string,
): ConflictCheckResult {
  if (!instructor) {
    return { hasConflict: true, reason: 'Selected instructor was not found.' };
  }

  const availability = isInstructorAvailableForSlot(
    instructor,
    candidate.date,
    candidate.startTime,
    candidate.endTime,
    leaveRequests,
  );
  if (!availability.available) {
    return { hasConflict: true, reason: availability.reason };
  }

  const qual = checkInstructorVehicleQualification(instructor, vehicle);
  if (!qual.qualified) {
    return { hasConflict: true, reason: qual.reason };
  }

  return hasBookingConflict(bookings, candidate, excludeBookingId);
}

/* ---------- Vehicle Management Business Rules ---------- */
export function generateVehicleCode(vehicles: Pick<Vehicle, 'vehicleCode'>[]): string {
  let maxNum = 1000;
  for (const v of vehicles) {
    const match = v.vehicleCode?.match(/VEH-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `VEH-${maxNum + 1}`;
}

export function isVehicleBookable(
  vehicle: Pick<Vehicle, 'name' | 'status'> | undefined,
): { bookable: boolean; reason?: string } {
  if (!vehicle) {
    return { bookable: false, reason: 'Selected vehicle was not found.' };
  }
  if (vehicle.status === 'Maintenance') {
    return {
      bookable: false,
      reason: `${vehicle.name} is currently under Maintenance and cannot be booked.`,
    };
  }
  if (vehicle.status === 'Breakdown') {
    return {
      bookable: false,
      reason: `${vehicle.name} is flagged for Breakdown and is unavailable for lessons.`,
    };
  }
  if (vehicle.status === 'Inactive') {
    return {
      bookable: false,
      reason: `${vehicle.name} is Inactive and cannot receive new bookings.`,
    };
  }
  return { bookable: true };
}

export interface VehicleDocumentAlertItem {
  id: string;
  label: string;
  type: string;
  expiryDate: string;
  status: 'expired' | 'critical' | 'warning';
  daysRemaining: number;
  message: string;
}

export function getVehicleDocumentAlerts(
  vehicle: Pick<Vehicle, 'documents' | 'insuranceExpiry' | 'fitnessCertificateExpiry'>,
  referenceDateIso = '2026-12-25',
): {
  expired: number;
  expiringSoon: number;
  total: number;
  items: VehicleDocumentAlertItem[];
} {
  const items: VehicleDocumentAlertItem[] = [];
  const seenKeys = new Set<string>();

  const checkDate = (id: string, label: string, type: string, expiryDate?: string) => {
    if (!expiryDate) return;
    const key = `${type.toLowerCase()}:${expiryDate}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const state = computeLicenceExpiryState(expiryDate, referenceDateIso);
    if (state.status !== 'valid') {
      items.push({
        id,
        label,
        type,
        expiryDate,
        status: state.status,
        daysRemaining: state.daysRemaining,
        message: state.label,
      });
    }
  };

  for (const doc of vehicle.documents) {
    checkDate(doc.id, doc.name, doc.type, doc.expiryDate);
  }
  checkDate('ins-core', 'Insurance Policy', 'Insurance', vehicle.insuranceExpiry);
  checkDate('fit-core', 'Fitness Certificate', 'Fitness Certificate', vehicle.fitnessCertificateExpiry);

  items.sort((a, b) => a.daysRemaining - b.daysRemaining);
  const expired = items.filter((i) => i.status === 'expired').length;
  const expiringSoon = items.length - expired;
  return { expired, expiringSoon, total: items.length, items };
}

export function canDeleteVehicle(
  vehicle: Pick<Vehicle, 'id' | 'maintenanceHistory' | 'breakdownHistory'>,
  bookings: Pick<Booking, 'vehicleId' | 'originalVehicleId'>[],
  expenses: Pick<Expense, 'vehicleId'>[],
): { allowed: boolean; recordCount: number; reason?: string } {
  const bookingCount = bookings.filter(
    (b) => b.vehicleId === vehicle.id || b.originalVehicleId === vehicle.id,
  ).length;
  const expenseCount = expenses.filter((e) => e.vehicleId === vehicle.id).length;
  const maintCount = vehicle.maintenanceHistory.length;
  const breakdownCount = vehicle.breakdownHistory.length;
  const recordCount = bookingCount + expenseCount + maintCount + breakdownCount;

  if (recordCount > 0) {
    const parts: string[] = [];
    if (bookingCount > 0) parts.push(`${bookingCount} booking(s)`);
    if (maintCount > 0) parts.push(`${maintCount} maintenance log(s)`);
    if (breakdownCount > 0) parts.push(`${breakdownCount} breakdown(s)`);
    if (expenseCount > 0) parts.push(`${expenseCount} expense(s)`);
    return {
      allowed: false,
      recordCount,
      reason: `Cannot delete this vehicle because historical records exist (${parts.join(', ')}). Mark it Inactive instead to preserve audit history.`,
    };
  }
  return { allowed: true, recordCount: 0 };
}

export function computeVehicleExpensesSummary(
  vehicle: Pick<Vehicle, 'id' | 'breakdownHistory'>,
  expenses: Expense[],
): {
  total: number;
  byCategory: Record<'Fuel' | 'Maintenance' | 'Repairs' | 'Insurance' | 'Other', number>;
  entries: Expense[];
} {
  const entries = expenses.filter((e) => e.vehicleId === vehicle.id);
  const byCategory = {
    Fuel: 0,
    Maintenance: 0,
    Repairs: 0,
    Insurance: 0,
    Other: 0,
  };
  for (const e of entries) {
    if (e.category === 'Fuel') byCategory.Fuel += e.amount;
    else if (e.category === 'Maintenance') byCategory.Maintenance += e.amount;
    else if (e.category === 'Repairs') byCategory.Repairs += e.amount;
    else if (e.category === 'Insurance') byCategory.Insurance += e.amount;
    else byCategory.Other += e.amount;
  }
  const total =
    byCategory.Fuel +
    byCategory.Maintenance +
    byCategory.Repairs +
    byCategory.Insurance +
    byCategory.Other;
  return { total, byCategory, entries };
}

export function isVehicleAvailableForSlot(
  vehicle: Vehicle | undefined,
  isoDate: string,
  startTime: string,
  endTime: string,
  bookings: Booking[],
  excludeBookingId?: string,
): { available: boolean; reason?: string } {
  const bookability = isVehicleBookable(vehicle);
  if (!bookability.bookable || !vehicle) {
    return { available: false, reason: bookability.reason };
  }

  const candStart = timeToMinutes(startTime);
  const candEnd = timeToMinutes(endTime);
  if (candEnd <= candStart) {
    return { available: false, reason: 'End time must be after start time.' };
  }

  for (const blk of vehicle.blockedSlots ?? []) {
    const rangeEnd = blk.endDate || blk.date;
    if (isoDate < blk.date || isoDate > rangeEnd) continue;
    if (blk.allDay) {
      return {
        available: false,
        reason: `${vehicle.name} is blocked on ${isoDate} (${blk.reason}).`,
      };
    }
    const bStart = timeToMinutes(blk.startTime);
    const bEnd = timeToMinutes(blk.endTime);
    if (candStart < bEnd && candEnd > bStart) {
      return {
        available: false,
        reason: `${vehicle.name} is blocked from ${blk.startTime} to ${blk.endTime} (${blk.reason}).`,
      };
    }
  }

  for (const b of bookings) {
    if (b.id === excludeBookingId) continue;
    if (b.status === 'Cancelled') continue;
    if (b.vehicleId !== vehicle.id) continue;
    if (b.date !== isoDate) continue;
    const bStart = timeToMinutes(b.startTime);
    const bEnd = timeToMinutes(b.endTime);
    if (candStart < bEnd && candEnd > bStart) {
      return {
        available: false,
        reason: `${vehicle.name} is already booked from ${formatTime12h(b.startTime)} to ${formatTime12h(b.endTime)}.`,
      };
    }
  }

  return { available: true };
}

export function validateVehicleBookingAssignment(
  instructor: Instructor | undefined,
  vehicle: Vehicle | undefined,
  candidate: Pick<Booking, 'date' | 'startTime' | 'endTime' | 'instructorId' | 'vehicleId'>,
  bookings: Booking[],
  leaveRequests: LeaveRequest[],
  excludeBookingId?: string,
): ConflictCheckResult {
  const vehicleCheck = isVehicleAvailableForSlot(
    vehicle,
    candidate.date,
    candidate.startTime,
    candidate.endTime,
    bookings,
    excludeBookingId,
  );
  if (!vehicleCheck.available) {
    return { hasConflict: true, reason: vehicleCheck.reason };
  }
  return validateInstructorBookingAssignment(
    instructor,
    vehicle,
    candidate,
    bookings,
    leaveRequests,
    excludeBookingId,
  );
}

/* ---------- Comprehensive Booking & Scheduling Rules ---------- */
export function generateBookingCode(bookings: Pick<Booking, 'bookingCode'>[]): string {
  let maxNum = 1000;
  for (const b of bookings) {
    const match = b.bookingCode?.match(/BKG-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `BKG-${maxNum + 1}`;
}

export function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  const total = Math.max(0, timeToMinutes(hhmm) + minutesToAdd);
  const clamped = Math.min(total, 23 * 60 + 59);
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getBookingDurationMinutes(startTime: string, endTime: string): number {
  return Math.max(0, timeToMinutes(endTime) - timeToMinutes(startTime));
}

export function getBookingStatusTone(
  status: BookingStatus,
): 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral' {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Confirmed':
      return 'info';
    case 'Scheduled':
      return 'purple';
    case 'Pending':
      return 'warning';
    case 'In Progress':
      return 'warning';
    case 'Rescheduled':
      return 'warning';
    case 'Cancelled':
      return 'danger';
    case 'No Show':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function checkCourseVehicleCompatibility(
  course: Pick<Course, 'name' | 'vehicleType'> | undefined,
  vehicle: Pick<Vehicle, 'name' | 'vehicleCategory' | 'transmission'> | undefined,
  lessonType: LessonType = 'Driving Lesson',
): { compatible: boolean; reason?: string } {
  if (!course || !vehicle) return { compatible: true };
  if (lessonType === 'Theory Class') {
    return { compatible: true };
  }

  const isTwoWheelerVehicle = vehicle.vehicleCategory === 'Two-Wheeler';
  if (course.vehicleType === 'Two-Wheeler') {
    if (!isTwoWheelerVehicle) {
      return {
        compatible: false,
        reason: `${course.name} requires a Two-Wheeler vehicle, but ${vehicle.name} is a car.`,
      };
    }
    return { compatible: true };
  }

  if (isTwoWheelerVehicle) {
    return {
      compatible: false,
      reason: `${course.name} (${course.vehicleType}) requires a four-wheeler vehicle, not ${vehicle.name} (Two-Wheeler).`,
    };
  }

  if (course.vehicleType !== vehicle.transmission) {
    return {
      compatible: false,
      reason: `${vehicle.name} (${vehicle.transmission}) does not match the ${course.name} transmission requirement (${course.vehicleType}).`,
    };
  }

  return { compatible: true };
}

export function checkInstructorCourseVehicleSkill(
  instructor: Pick<Instructor, 'name' | 'vehicleSkills'> | undefined,
  vehicle: Pick<Vehicle, 'name' | 'vehicleCategory' | 'transmission'> | undefined,
  lessonType: LessonType = 'Driving Lesson',
): { qualified: boolean; reason?: string } {
  if (!instructor || !vehicle) return { qualified: true };
  if (lessonType === 'Theory Class') return { qualified: true };

  if (vehicle.vehicleCategory === 'Two-Wheeler') {
    if (!instructor.vehicleSkills.includes('Two-Wheeler')) {
      return {
        qualified: false,
        reason: `${instructor.name} is not certified for Two-Wheeler lessons (${vehicle.name}). Qualified for: ${instructor.vehicleSkills.join(', ')}.`,
      };
    }
    return { qualified: true };
  }

  return checkInstructorVehicleQualification(instructor, vehicle);
}

export interface BookingValidationIssue {
  rule:
    | 'learner'
    | 'enrollment'
    | 'remaining_lessons'
    | 'past_date'
    | 'duration'
    | 'instructor'
    | 'availability'
    | 'vehicle'
    | 'compatibility'
    | 'overlap_instructor'
    | 'overlap_vehicle'
    | 'overlap_learner';
  label: string;
  passed: boolean;
  message: string;
}

export interface ComprehensiveBookingValidationResult {
  valid: boolean;
  firstError?: string;
  checks: BookingValidationIssue[];
}

export function validateComprehensiveBooking(
  candidate: {
    learnerId: string;
    courseId: string;
    instructorId: string;
    vehicleId: string;
    date: string;
    startTime: string;
    endTime: string;
    lessonType: LessonType;
  },
  ctx: {
    learners: Learner[];
    courses: Course[];
    instructors: Instructor[];
    vehicles: Vehicle[];
    bookings: Booking[];
    leaveRequests: LeaveRequest[];
    excludeBookingId?: string;
    referenceDateIso?: string;
    allowPastDate?: boolean;
  },
): ComprehensiveBookingValidationResult {
  const checks: BookingValidationIssue[] = [];
  const learner = ctx.learners.find((l) => l.id === candidate.learnerId);
  const course = ctx.courses.find((c) => c.id === candidate.courseId);
  const instructor = ctx.instructors.find((i) => i.id === candidate.instructorId);
  const vehicle = ctx.vehicles.find((v) => v.id === candidate.vehicleId);

  checks.push({
    rule: 'learner',
    label: 'Learner selected',
    passed: Boolean(learner),
    message: learner ? `${learner.name} selected.` : 'Please select a valid learner.',
  });

  let enrollmentPassed = false;
  let enrollmentMsg = 'Select an active enrolled course for this learner.';
  if (learner && course) {
    if (learner.courseId !== course.id) {
      enrollmentMsg = `${learner.name} is not enrolled in ${course.name}. Select their active course instead.`;
    } else if (learner.courseStatus !== 'Active' && learner.courseStatus !== 'Freeze Requested') {
      enrollmentMsg = `${learner.name}'s enrollment in ${course.name} is currently ${learner.courseStatus} and cannot be booked.`;
    } else {
      enrollmentPassed = true;
      enrollmentMsg = `Active enrollment verified in ${course.name}.`;
    }
  }
  checks.push({
    rule: 'enrollment',
    label: 'Active course enrollment',
    passed: enrollmentPassed,
    message: enrollmentMsg,
  });

  // Fixed lesson allowance check (enforced for new bookings when course is a fixed package)
  const isFixedAllowance = Boolean(
    course && course.pricingType !== 'Per Lesson' && learner && learner.totalLessons > 0,
  );
  const remainingCount = learner ? Math.max(0, learner.totalLessons - learner.completedLessons) : 0;
  let remainingPassed = true;
  let remainingMsg = 'No fixed lesson limit applies.';
  if (learner && isFixedAllowance) {
    if (!ctx.excludeBookingId && remainingCount <= 0) {
      remainingPassed = false;
      remainingMsg = `${learner.name} has completed all ${learner.totalLessons} included lessons in ${course?.name ?? 'this course'}.`;
    } else {
      remainingMsg = `${remainingCount} of ${learner.totalLessons} lessons remaining in ${course?.name ?? 'course'}.`;
    }
  }
  checks.push({
    rule: 'remaining_lessons',
    label: 'Remaining lesson allowance',
    passed: remainingPassed,
    message: remainingMsg,
  });

  // Past-date prevention (disallowed for new bookings & reschedules unless explicitly exempted)
  const refDate = ctx.referenceDateIso ?? '2026-12-25';
  let pastDatePassed = true;
  let pastDateMsg = candidate.date
    ? `Date ${formatShortDate(candidate.date)} is eligible for scheduling.`
    : 'Choose a lesson date.';
  if (!candidate.date) {
    pastDatePassed = false;
    pastDateMsg = 'Please choose a lesson date.';
  } else if (!ctx.allowPastDate && candidate.date < refDate) {
    pastDatePassed = false;
    pastDateMsg = `Past date (${formatShortDate(candidate.date)}) cannot be used. Pick ${formatShortDate(refDate)} or later.`;
  }
  checks.push({
    rule: 'past_date',
    label: 'Valid future / current date',
    passed: pastDatePassed,
    message: pastDateMsg,
  });

  const startMin = timeToMinutes(candidate.startTime || '00:00');
  const endMin = timeToMinutes(candidate.endTime || '00:00');
  const durationMin = endMin - startMin;
  let durationPassed = false;
  let durationMsg = 'Pick a valid date and time range.';
  if (!candidate.date) {
    durationMsg = 'Please choose a lesson date.';
  } else if (durationMin <= 0) {
    durationMsg = 'End time must be later than start time.';
  } else if (durationMin < 30 || durationMin > 240) {
    durationMsg = `Lesson duration (${durationMin} min) must be between 30 and 240 minutes.`;
  } else {
    durationPassed = true;
    durationMsg = `${durationMin}-minute slot (${formatTime12h(candidate.startTime)} – ${formatTime12h(candidate.endTime)}).`;
  }
  checks.push({
    rule: 'duration',
    label: 'Lesson duration & time window',
    passed: durationPassed,
    message: durationMsg,
  });

  let instructorPassed = false;
  let instructorMsg = 'Select an active instructor.';
  if (instructor) {
    if (!isInstructorActive(instructor)) {
      instructorMsg = `${instructor.name} is currently ${instructor.status} and cannot be assigned.`;
    } else {
      instructorPassed = true;
      instructorMsg = `${instructor.name} is active and eligible to teach.`;
    }
  }
  checks.push({
    rule: 'instructor',
    label: 'Instructor active status',
    passed: instructorPassed,
    message: instructorMsg,
  });

  let availPassed = false;
  let availMsg = 'Choose date, time, and instructor to check shift availability.';
  if (instructor && candidate.date && durationPassed) {
    const avail = isInstructorAvailableForSlot(
      instructor,
      candidate.date,
      candidate.startTime,
      candidate.endTime,
      ctx.leaveRequests,
    );
    availPassed = avail.available;
    availMsg = avail.available
      ? `Fits within ${instructor.name}'s ${getWeekdayName(candidate.date)} working hours with no leave or blocked slots.`
      : avail.reason ?? 'Instructor is unavailable for this slot.';
  }
  checks.push({
    rule: 'availability',
    label: 'Working hours & approved leave',
    passed: availPassed,
    message: availMsg,
  });

  let vehiclePassed = false;
  let vehicleMsg = 'Select an available vehicle.';
  if (vehicle) {
    const vAvail = isVehicleAvailableForSlot(
      vehicle,
      candidate.date,
      candidate.startTime,
      candidate.endTime,
      [],
      ctx.excludeBookingId,
    );
    if (!vAvail.available) {
      vehicleMsg = vAvail.reason ?? `${vehicle.name} is unavailable.`;
    } else {
      vehiclePassed = true;
      vehicleMsg = `${vehicle.name} (${vehicle.registrationNumber}) is ready for dispatch.`;
    }
  }
  checks.push({
    rule: 'vehicle',
    label: 'Vehicle status & availability',
    passed: vehiclePassed,
    message: vehicleMsg,
  });

  let compatPassed = false;
  let compatMsg = 'Verify vehicle matches the selected course and instructor skill.';
  if (vehicle && course && instructor) {
    const courseCompat = checkCourseVehicleCompatibility(course, vehicle, candidate.lessonType);
    const instSkill = checkInstructorCourseVehicleSkill(instructor, vehicle, candidate.lessonType);
    if (!courseCompat.compatible) {
      compatMsg = courseCompat.reason ?? 'Vehicle is incompatible with this course.';
    } else if (!instSkill.qualified) {
      compatMsg = instSkill.reason ?? 'Instructor is not certified for this vehicle.';
    } else {
      compatPassed = true;
      compatMsg =
        candidate.lessonType === 'Theory Class'
          ? 'Theory class session verified.'
          : `${vehicle.name} matches ${course.name} and ${instructor.name}'s qualifications.`;
    }
  }
  checks.push({
    rule: 'compatibility',
    label: 'Vehicle & instructor compatibility',
    passed: compatPassed,
    message: compatMsg,
  });

  let instOverlap = { passed: true, msg: 'No instructor lesson overlap.' };
  let vehOverlap = { passed: true, msg: 'No vehicle booking overlap.' };
  let lrnOverlap = { passed: true, msg: 'No learner lesson overlap.' };

  if (candidate.date && durationPassed) {
    for (const b of ctx.bookings) {
      if (b.id === ctx.excludeBookingId) continue;
      if (b.status === 'Cancelled' || b.status === 'No Show') continue;
      if (b.date !== candidate.date) continue;
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);
      const overlaps = startMin < bEnd && endMin > bStart;
      if (!overlaps) continue;

      const range = `${formatTime12h(b.startTime)}–${formatTime12h(b.endTime)}`;
      if (instructor && b.instructorId === instructor.id && instOverlap.passed) {
        instOverlap = {
          passed: false,
          msg: `${instructor.name} already has a ${b.lessonType} from ${range}.`,
        };
      }
      if (vehicle && b.vehicleId === vehicle.id && vehOverlap.passed) {
        vehOverlap = {
          passed: false,
          msg: `${vehicle.name} is already booked from ${range}.`,
        };
      }
      if (learner && b.learnerId === learner.id && lrnOverlap.passed) {
        lrnOverlap = {
          passed: false,
          msg: `${learner.name} already has a ${b.lessonType} from ${range}.`,
        };
      }
    }
  }

  checks.push({
    rule: 'overlap_instructor',
    label: 'No instructor conflict',
    passed: instOverlap.passed,
    message: instOverlap.msg,
  });
  checks.push({
    rule: 'overlap_vehicle',
    label: 'No vehicle conflict',
    passed: vehOverlap.passed,
    message: vehOverlap.msg,
  });
  checks.push({
    rule: 'overlap_learner',
    label: 'No learner conflict',
    passed: lrnOverlap.passed,
    message: lrnOverlap.msg,
  });

  const failed = checks.find((c) => !c.passed);
  return {
    valid: !failed,
    firstError: failed?.message,
    checks,
  };
}

export function getSuggestedTimeSlots(
  date: string,
  durationMinutes: number,
  instructor: Instructor | undefined,
  vehicle: Vehicle | undefined,
  learnerId: string,
  bookings: Booking[],
  leaveRequests: LeaveRequest[],
  excludeBookingId?: string,
): { startTime: string; endTime: string; available: boolean; reason?: string }[] {
  const candidateStarts = [
    '07:00',
    '08:00',
    '08:30',
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '12:00',
    '13:00',
    '13:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
    '17:00',
    '18:00',
  ];

  return candidateStarts
    .map((startTime) => {
      const endTime = addMinutesToTime(startTime, durationMinutes);
      if (timeToMinutes(endTime) > 21 * 60) return null;

      if (instructor) {
        const instCheck = isInstructorAvailableForSlot(
          instructor,
          date,
          startTime,
          endTime,
          leaveRequests,
        );
        if (!instCheck.available) {
          return { startTime, endTime, available: false, reason: instCheck.reason };
        }
      }

      if (vehicle) {
        const vehCheck = isVehicleAvailableForSlot(
          vehicle,
          date,
          startTime,
          endTime,
          bookings,
          excludeBookingId,
        );
        if (!vehCheck.available) {
          return { startTime, endTime, available: false, reason: vehCheck.reason };
        }
      }

      const overlap = hasBookingConflict(
        bookings,
        {
          date,
          startTime,
          endTime,
          instructorId: instructor?.id ?? '',
          vehicleId: vehicle?.id ?? '',
          learnerId,
        },
        excludeBookingId,
      );
      if (overlap.hasConflict) {
        return { startTime, endTime, available: false, reason: overlap.reason };
      }

      return { startTime, endTime, available: true };
    })
    .filter((item): item is { startTime: string; endTime: string; available: boolean; reason?: string } => Boolean(item));
}

/* ---------- Phase 7: Vehicle Replacement Management Rules ---------- */

export function hasPendingMaintenance(vehicle: Pick<Vehicle, 'maintenanceHistory'>): {
  hasPending: boolean;
  count: number;
  hasInProgress: boolean;
} {
  const pending = vehicle.maintenanceHistory.filter(
    (m) => m.status === 'In Progress' || m.status === 'Scheduled',
  );
  return {
    hasPending: pending.length > 0,
    count: pending.length,
    hasInProgress: pending.some((m) => m.status === 'In Progress'),
  };
}

export function getMaintenanceSummaryLabel(vehicle: Pick<Vehicle, 'status' | 'maintenanceHistory'>): {
  label: string;
  tone: 'success' | 'warning' | 'danger';
} {
  const pending = hasPendingMaintenance(vehicle);
  if (vehicle.status === 'Breakdown') {
    return { label: 'Broken Down', tone: 'danger' };
  }
  if (vehicle.status === 'Maintenance' || pending.hasInProgress) {
    return { label: 'Under Maintenance', tone: 'warning' };
  }
  if (pending.hasPending) {
    return { label: `${pending.count} Scheduled Service`, tone: 'warning' };
  }
  return { label: 'Clear', tone: 'success' };
}

export function getAffectedUpcomingBookings(
  bookings: Booking[],
  vehicleId: string,
  referenceDateIso = '2026-12-25',
): Booking[] {
  return bookings
    .filter(
      (b) =>
        b.vehicleId === vehicleId &&
        b.status !== 'Completed' &&
        b.status !== 'Cancelled' &&
        b.status !== 'No Show' &&
        b.date >= referenceDateIso,
    )
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
}

export interface ReplacementEvaluation {
  vehicle: Vehicle;
  eligible: boolean;
  compatibility: 'Exact Match' | 'Compatible' | 'Incompatible';
  availabilityLabel: string;
  availabilityTone: 'success' | 'warning' | 'danger' | 'neutral';
  maintenanceLabel: string;
  maintenanceTone: 'success' | 'warning' | 'danger';
  reasons: string[];
  warningNote?: string;
}

export interface ReplacementValidationContext {
  booking?: Pick<Booking, 'id' | 'date' | 'startTime' | 'endTime' | 'lessonType' | 'vehicleId' | 'courseId' | 'instructorId'> | null;
  originalVehicle?: Vehicle;
  course?: Pick<Course, 'name' | 'vehicleType'>;
  instructor?: Pick<Instructor, 'name' | 'vehicleSkills'>;
  bookings: Booking[];
}

export function evaluateVehicleForReplacement(
  candidate: Vehicle,
  ctx: ReplacementValidationContext,
): ReplacementEvaluation {
  const reasons: string[] = [];
  const orig = ctx.originalVehicle;
  const booking = ctx.booking ?? null;
  const lessonType: LessonType = booking?.lessonType ?? 'Driving Lesson';
  const maintInfo = getMaintenanceSummaryLabel(candidate);
  const pendingMaint = hasPendingMaintenance(candidate);

  // 1. Cannot replace with itself
  if (orig && candidate.id === orig.id) {
    reasons.push('Same vehicle currently assigned to this booking.');
  }

  // 2. Status / operational eligibility
  if (candidate.status === 'Inactive') {
    reasons.push('Vehicle is Inactive and cannot be used as a replacement.');
  } else if (candidate.status === 'Breakdown') {
    reasons.push('Vehicle is currently Broken Down.');
  } else if (candidate.status === 'Maintenance') {
    reasons.push('Vehicle is currently Under Maintenance.');
  } else if (pendingMaint.hasInProgress) {
    reasons.push('Vehicle has in-progress maintenance that must be completed first.');
  }

  // 3. Compatibility check
  let compatibility: ReplacementEvaluation['compatibility'] = 'Exact Match';
  if (ctx.course) {
    const courseCompat = checkCourseVehicleCompatibility(ctx.course, candidate, lessonType);
    if (!courseCompat.compatible) {
      compatibility = 'Incompatible';
      reasons.push(courseCompat.reason ?? 'Vehicle is incompatible with the learner\'s course.');
    } else if (orig && candidate.transmission !== orig.transmission) {
      compatibility = 'Compatible';
    }
  } else if (orig && lessonType !== 'Theory Class') {
    const origTwoWheeler = orig.vehicleCategory === 'Two-Wheeler';
    const candTwoWheeler = candidate.vehicleCategory === 'Two-Wheeler';
    if (origTwoWheeler !== candTwoWheeler) {
      compatibility = 'Incompatible';
      reasons.push(
        `Category mismatch: lesson requires a ${origTwoWheeler ? 'Two-Wheeler' : 'four-wheeler'} vehicle.`,
      );
    } else if (candidate.transmission !== orig.transmission) {
      compatibility = 'Incompatible';
      reasons.push(
        `${candidate.name} (${candidate.transmission}) does not match the original ${orig.transmission} transmission.`,
      );
    }
  }

  // Dual-control requirement for car practical training lessons
  if (
    lessonType !== 'Theory Class' &&
    candidate.vehicleCategory !== 'Two-Wheeler' &&
    !candidate.dualControls
  ) {
    compatibility = 'Incompatible';
    reasons.push('Dual controls are required for practical car lessons.');
  }

  // 4. Duration-wide availability & overlapping bookings check
  let availabilityLabel = 'Available';
  let availabilityTone: ReplacementEvaluation['availabilityTone'] = 'success';

  if (candidate.status === 'Inactive') {
    availabilityLabel = 'Inactive';
    availabilityTone = 'neutral';
  } else if (candidate.status === 'Breakdown') {
    availabilityLabel = 'Broken Down';
    availabilityTone = 'danger';
  } else if (candidate.status === 'Maintenance' || pendingMaint.hasInProgress) {
    availabilityLabel = 'Maintenance';
    availabilityTone = 'warning';
  } else if (booking) {
    const slotCheck = isVehicleAvailableForSlot(
      candidate,
      booking.date,
      booking.startTime,
      booking.endTime,
      ctx.bookings,
      booking.id,
    );
    if (!slotCheck.available) {
      availabilityLabel = 'Occupied / Blocked';
      availabilityTone = 'danger';
      reasons.push(slotCheck.reason ?? 'Vehicle is not available for the complete lesson duration.');
    } else {
      availabilityLabel = `Free ${formatTime12h(booking.startTime)}–${formatTime12h(booking.endTime)}`;
      availabilityTone = 'success';
    }
  }

  // Soft warning if instructor isn't certified on the replacement vehicle (still enforce strictly when course != Theory)
  let warningNote: string | undefined;
  if (ctx.instructor && lessonType !== 'Theory Class') {
    const instQual = checkInstructorCourseVehicleSkill(ctx.instructor, candidate, lessonType);
    if (!instQual.qualified) {
      reasons.push(instQual.reason ?? `${ctx.instructor.name} is not certified for this vehicle.`);
      if (compatibility === 'Exact Match') compatibility = 'Incompatible';
    }
  }

  if (reasons.length === 0 && pendingMaint.hasPending) {
    warningNote = 'Has a future scheduled service; verify odometer before dispatch.';
  }

  const eligible = reasons.length === 0;
  return {
    vehicle: candidate,
    eligible,
    compatibility: eligible ? compatibility : 'Incompatible',
    availabilityLabel,
    availabilityTone,
    maintenanceLabel: maintInfo.label,
    maintenanceTone: maintInfo.tone,
    reasons,
    warningNote,
  };
}

export function evaluateReplacementCandidates(
  vehicles: Vehicle[],
  ctx: ReplacementValidationContext,
): ReplacementEvaluation[] {
  return vehicles
    .filter((v) => !ctx.originalVehicle || v.id !== ctx.originalVehicle.id)
    .map((v) => evaluateVehicleForReplacement(v, ctx))
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (a.eligible && b.eligible) {
        if (a.compatibility === 'Exact Match' && b.compatibility !== 'Exact Match') return -1;
        if (b.compatibility === 'Exact Match' && a.compatibility !== 'Exact Match') return 1;
      }
      return a.vehicle.name.localeCompare(b.vehicle.name);
    });
}

export function validateVehicleReplacement(
  replacementVehicle: Vehicle | undefined,
  ctx: ReplacementValidationContext,
): { valid: boolean; reason?: string; reasons: string[] } {
  if (!replacementVehicle) {
    return { valid: false, reason: 'Please select a replacement vehicle.', reasons: ['Please select a replacement vehicle.'] };
  }
  const evaluation = evaluateVehicleForReplacement(replacementVehicle, ctx);
  if (!evaluation.eligible) {
    return {
      valid: false,
      reason: evaluation.reasons[0],
      reasons: evaluation.reasons,
    };
  }
  return { valid: true, reasons: [] };
}

export function getBookingReplacementHistory(
  booking: Pick<Booking, 'id' | 'vehicleId' | 'originalVehicleId' | 'date' | 'startTime' | 'replacementHistory'>,
): VehicleReplacementRecord[] {
  if (booking.replacementHistory && booking.replacementHistory.length > 0) {
    return [...booking.replacementHistory].sort((a, b) =>
      `${b.replacedDate} ${b.replacedTime}`.localeCompare(`${a.replacedDate} ${a.replacedTime}`),
    );
  }
  // Graceful fallback for legacy records that only recorded originalVehicleId
  if (booking.originalVehicleId && booking.originalVehicleId !== booking.vehicleId) {
    return [
      {
        id: `legacy-rep-${booking.id}`,
        previousVehicleId: booking.originalVehicleId,
        replacementVehicleId: booking.vehicleId,
        reason: 'Vehicle Breakdown',
        description: 'Recorded prior to detailed replacement log.',
        replacedDate: booking.date,
        replacedTime: booking.startTime,
        changedBy: 'Dispatch',
      },
    ];
  }
  return [];
}

/* ---------- Phase 8: Lesson Progress & Digital Learner Logbook Rules ---------- */

export interface SkillCatalogItem {
  key: SkillName;
  label: string;
  category: 'Vehicle Control' | 'Maneuvers' | 'Road Sense';
}

export const SKILL_CATALOG: SkillCatalogItem[] = [
  { key: 'Steering', label: 'Steering Control', category: 'Vehicle Control' },
  { key: 'Clutch', label: 'Clutch Control', category: 'Vehicle Control' },
  { key: 'Gear shifting', label: 'Gear Shifting', category: 'Vehicle Control' },
  { key: 'Braking', label: 'Braking', category: 'Vehicle Control' },
  { key: 'Turning', label: 'Turning', category: 'Maneuvers' },
  { key: 'Reverse parking', label: 'Reverse Parking', category: 'Maneuvers' },
  { key: 'Parallel parking', label: 'Parallel Parking', category: 'Maneuvers' },
  { key: 'Hill start', label: 'Hill Start', category: 'Maneuvers' },
  { key: 'Road awareness', label: 'Road Awareness', category: 'Road Sense' },
  { key: 'Traffic awareness', label: 'Traffic Rules', category: 'Road Sense' },
  { key: 'Road signs', label: 'Road Signs', category: 'Road Sense' },
  { key: 'Lane discipline', label: 'Lane Discipline', category: 'Road Sense' },
];

export const ALL_SKILL_KEYS: SkillName[] = SKILL_CATALOG.map((item) => item.key);

export function getSkillLabel(skill: SkillName): string {
  return SKILL_CATALOG.find((item) => item.key === skill)?.label ?? skill;
}

export function deriveSkillStatusFromScore(score: number): SkillStatus {
  if (score <= 15) return 'Not Started';
  if (score < 45) return 'Learning';
  if (score < 70) return 'Improving';
  if (score < 90) return 'Proficient';
  return 'Completed';
}

export function defaultScoreForSkillStatus(status: SkillStatus): number {
  switch (status) {
    case 'Not Started':
      return 10;
    case 'Learning':
      return 35;
    case 'Improving':
      return 60;
    case 'Proficient':
      return 80;
    case 'Completed':
      return 95;
  }
}

export function getSkillStatusTone(
  status: SkillStatus,
): 'neutral' | 'info' | 'warning' | 'purple' | 'success' {
  switch (status) {
    case 'Not Started':
      return 'neutral';
    case 'Learning':
      return 'info';
    case 'Improving':
      return 'warning';
    case 'Proficient':
      return 'purple';
    case 'Completed':
      return 'success';
  }
}

export function getSkillStatusColor(status: SkillStatus): string {
  switch (status) {
    case 'Not Started':
      return '#B7B0C0';
    case 'Learning':
      return '#5D91B7';
    case 'Improving':
      return '#E7A943';
    case 'Proficient':
      return '#49365F';
    case 'Completed':
      return '#3D9877';
  }
}

export function getAttendanceTone(
  attendance: LessonAttendance,
): 'success' | 'warning' | 'danger' | 'neutral' {
  switch (attendance) {
    case 'Present':
      return 'success';
    case 'Late':
      return 'warning';
    case 'Absent':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function normalizeLearnerSkills(
  existing: SkillScore[] = [],
  referenceDateIso = '2026-12-25',
): SkillScore[] {
  const byKey = new Map<SkillName, SkillScore>();
  for (const s of existing) {
    byKey.set(s.skill, s);
  }
  return SKILL_CATALOG.map((meta) => {
    const found = byKey.get(meta.key);
    if (found) {
      const status = found.status ?? deriveSkillStatusFromScore(found.score);
      return {
        ...found,
        status,
        history: found.history ?? [],
      };
    }
    return {
      skill: meta.key,
      score: 10,
      status: 'Not Started',
      notes: 'Not yet evaluated in a practical lesson.',
      updatedAt: referenceDateIso,
      history: [],
    };
  });
}

export function computeSkillProficiencySummary(skills: SkillScore[]): {
  total: number;
  completed: number;
  proficient: number;
  improving: number;
  learning: number;
  notStarted: number;
  averageScore: number;
  label: string;
} {
  const normalized = normalizeLearnerSkills(skills);
  const completed = normalized.filter((s) => s.status === 'Completed').length;
  const proficient = normalized.filter((s) => s.status === 'Proficient').length;
  const improving = normalized.filter((s) => s.status === 'Improving').length;
  const learning = normalized.filter((s) => s.status === 'Learning').length;
  const notStarted = normalized.filter((s) => s.status === 'Not Started').length;
  const averageScore = computeOverallSkillProgress(normalized);

  let label = 'Foundational';
  if (completed + proficient >= 9) label = 'Test Ready';
  else if (completed + proficient >= 5) label = 'Progressing Strongly';
  else if (improving + proficient + completed >= 4) label = 'Building Consistency';

  return {
    total: normalized.length,
    completed,
    proficient,
    improving,
    learning,
    notStarted,
    averageScore,
    label,
  };
}

export function canActorModifyLesson(
  role: UserRole,
  actorId: string,
  booking: Pick<Booking, 'instructorId'>,
): { allowed: boolean; reason?: string } {
  if (role === 'owner') return { allowed: true };
  if (role === 'instructor') {
    if (booking.instructorId === actorId) return { allowed: true };
    return {
      allowed: false,
      reason: 'Only the assigned instructor can update attendance, complete this lesson, or submit its report.',
    };
  }
  if (role === 'staff') {
    return {
      allowed: false,
      reason: 'Front desk staff have read-only access to lesson evaluations. Assigned instructors submit lesson reports.',
    };
  }
  return {
    allowed: false,
    reason: 'Learners have read-only access to their own lesson records and feedback.',
  };
}

export function canActorCorrectLessonReport(
  role: UserRole,
  actorId: string,
  booking: Pick<Booking, 'instructorId' | 'status' | 'lessonReport'>,
): { allowed: boolean; reason?: string } {
  if (booking.status !== 'Completed' || !booking.lessonReport) {
    return { allowed: false, reason: 'Submit a lesson report before issuing a correction.' };
  }
  return canActorModifyLesson(role, actorId, booking);
}

export function canCompleteLesson(
  booking: Pick<Booking, 'status' | 'attendance' | 'lessonReport'>,
  nextAttendance?: LessonAttendance,
): { allowed: boolean; reason?: string } {
  if (booking.status === 'Cancelled') {
    return { allowed: false, reason: 'Cancelled lessons cannot be marked completed.' };
  }
  if (booking.status === 'Completed') {
    return {
      allowed: false,
      reason: 'This lesson is already completed. Duplicate lesson completion is prevented; use the report correction workflow to amend feedback.',
    };
  }
  const effectiveAttendance = nextAttendance ?? booking.attendance;
  if (effectiveAttendance === 'Absent') {
    return {
      allowed: false,
      reason: 'Absent lessons cannot be counted as completed. Record attendance as Absent instead.',
    };
  }
  if (effectiveAttendance === 'Pending') {
    return {
      allowed: false,
      reason: 'Please record learner attendance (Present or Late) before completing this lesson.',
    };
  }
  return { allowed: true };
}

export function getAccessibleLearners(
  role: UserRole,
  actorId: string,
  learners: Learner[],
  bookings: Booking[],
): Learner[] {
  if (role === 'owner' || role === 'staff') return learners;
  if (role === 'learner') {
    return learners.filter((l) => l.id === actorId);
  }
  // instructor: assigned learners directly or via scheduled/past bookings
  const assignedIds = new Set(
    bookings.filter((b) => b.instructorId === actorId).map((b) => b.learnerId),
  );
  return learners.filter((l) => l.instructorId === actorId || assignedIds.has(l.id));
}

export function getAccessibleBookings(
  role: UserRole,
  actorId: string,
  bookings: Booking[],
): Booking[] {
  if (role === 'owner' || role === 'staff') return bookings;
  if (role === 'learner') return bookings.filter((b) => b.learnerId === actorId);
  return bookings.filter((b) => b.instructorId === actorId);
}

export function canViewLearnerLogbook(
  role: UserRole,
  actorId: string,
  learner: Pick<Learner, 'id' | 'instructorId'>,
  bookings: Booking[],
): boolean {
  if (role === 'owner' || role === 'staff') return true;
  if (role === 'learner') return learner.id === actorId;
  if (learner.instructorId === actorId) return true;
  return bookings.some((b) => b.learnerId === learner.id && b.instructorId === actorId);
}

export function isPendingLessonReport(
  booking: Pick<Booking, 'date' | 'status' | 'attendance' | 'lessonReport'>,
  referenceDateIso = '2026-12-25',
): boolean {
  if (booking.status === 'Cancelled' || booking.status === 'No Show') return false;
  if (booking.attendance === 'Absent') return false;
  if (booking.status === 'Completed' && booking.lessonReport) return false;
  if (booking.status === 'Completed' && !booking.lessonReport) return true;
  return booking.date <= referenceDateIso;
}

export interface LearnerLogbookStats {
  totalCourseLessons: number;
  totalScheduled: number;
  completedLessons: number;
  remainingLessons: number;
  cancelledLessons: number;
  upcomingLessons: number;
  pendingReportCount: number;
  courseProgressPct: number;
  attendanceSummary: {
    present: number;
    late: number;
    absent: number;
    pending: number;
  };
  trainingStatus: Learner['courseStatus'];
}

export function computeLearnerLogbookStats(
  learner: Pick<Learner, 'id' | 'completedLessons' | 'totalLessons' | 'courseStatus'>,
  bookings: Booking[],
  course?: Pick<Course, 'totalLessons'>,
  referenceDateIso = '2026-12-25',
): LearnerLogbookStats {
  const mine = bookings.filter((b) => b.learnerId === learner.id);
  const cancelledLessons = mine.filter((b) => b.status === 'Cancelled').length;
  const completedBookingRecords = mine.filter(
    (b) => b.status === 'Completed' && b.attendance !== 'Absent',
  ).length;
  const totalScheduled = mine.filter((b) => b.status !== 'Cancelled').length;
  const upcomingLessons = mine.filter(
    (b) =>
      b.status !== 'Cancelled' &&
      b.status !== 'Completed' &&
      b.status !== 'No Show' &&
      b.date >= referenceDateIso,
  ).length;
  const pendingReportCount = mine.filter((b) => isPendingLessonReport(b, referenceDateIso)).length;

  const totalCourseLessons =
    learner.totalLessons > 0 ? learner.totalLessons : course?.totalLessons ?? 0;

  // Never count cancelled or absent lessons as completed; use enrollment count if prior lessons predate bookings
  const completedLessons = Math.min(
    totalCourseLessons || Math.max(learner.completedLessons, completedBookingRecords),
    Math.max(learner.completedLessons, completedBookingRecords),
  );
  const remainingLessons = Math.max(0, totalCourseLessons - completedLessons);
  const courseProgressPct =
    totalCourseLessons > 0
      ? Math.min(100, Math.round((completedLessons / totalCourseLessons) * 100))
      : 0;

  const attendanceSummary = {
    present: mine.filter((b) => b.status !== 'Cancelled' && b.attendance === 'Present').length,
    late: mine.filter((b) => b.status !== 'Cancelled' && b.attendance === 'Late').length,
    absent: mine.filter((b) => b.status !== 'Cancelled' && b.attendance === 'Absent').length,
    pending: mine.filter(
      (b) => b.status !== 'Cancelled' && b.status !== 'No Show' && b.attendance === 'Pending',
    ).length,
  };

  return {
    totalCourseLessons,
    totalScheduled,
    completedLessons,
    remainingLessons,
    cancelledLessons,
    upcomingLessons,
    pendingReportCount,
    courseProgressPct,
    attendanceSummary,
    trainingStatus: learner.courseStatus,
  };
}

export interface LogbookTimelineEntry {
  lessonNumber: number;
  booking: Booking;
}

export function getLearnerLessonTimeline(
  learnerId: string,
  bookings: Booking[],
): LogbookTimelineEntry[] {
  const mine = bookings
    .filter((b) => b.learnerId === learnerId)
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  return mine.map((booking, idx) => ({
    lessonNumber: idx + 1,
    booking,
  }));
}

export function getLearnerSkillHistoryList(
  skills: SkillScore[],
  skillKey?: SkillName,
): SkillAssessmentRecord[] {
  const records: SkillAssessmentRecord[] = [];
  for (const s of skills) {
    if (skillKey && s.skill !== skillKey) continue;
    if (s.history && s.history.length > 0) {
      records.push(...s.history);
    }
  }
  return records.sort((a, b) => b.assessedAt.localeCompare(a.assessedAt));
}

/* ---------- Phase 9: Driving Licence & RTO Management Rules ---------- */

export const LICENCE_WORKFLOW_STAGES: LicenceApplicationStatus[] = [
  'Not Started',
  'Documents Pending',
  'Application Submitted',
  'Application Under Review',
  'Test Scheduled',
  'Test Completed',
  'Approved',
  'Rejected',
  'Licence Issued',
];

export const VALID_LICENCE_TRANSITIONS: Record<LicenceApplicationStatus, LicenceApplicationStatus[]> = {
  'Not Started': ['Documents Pending', 'Application Submitted'],
  'Documents Pending': ['Application Submitted', 'Rejected'],
  'Application Submitted': ['Application Under Review', 'Documents Pending', 'Rejected'],
  'Application Under Review': ['Test Scheduled', 'Documents Pending', 'Rejected'],
  'Test Scheduled': ['Test Completed', 'Application Under Review', 'Rejected'],
  'Test Completed': ['Approved', 'Rejected', 'Test Scheduled'],
  Approved: ['Licence Issued', 'Rejected'],
  Rejected: ['Documents Pending', 'Application Submitted', 'Test Scheduled'],
  'Licence Issued': [],
};

export interface VehicleClassOption {
  code: VehicleClassCode;
  label: string;
  description: string;
}

export const VEHICLE_CLASS_OPTIONS: VehicleClassOption[] = [
  { code: 'MCWOG', label: 'MCWOG', description: 'Motorcycle Without Gear (Scooter / Moped)' },
  { code: 'MCWG', label: 'MCWG', description: 'Motorcycle With Gear' },
  { code: 'LMV', label: 'LMV', description: 'Light Motor Vehicle (General)' },
  { code: 'LMV-NT', label: 'LMV-NT', description: 'Light Motor Vehicle (Non-Transport / Private Car)' },
  { code: 'LMV-TR', label: 'LMV-TR', description: 'Light Motor Vehicle (Transport / Commercial)' },
  { code: 'HMV', label: 'HMV', description: 'Heavy Motor Vehicle' },
  { code: 'TRANS', label: 'TRANS', description: 'Transport Vehicle Endorsement' },
];

export const DEFAULT_EXPIRY_THRESHOLDS: ExpiryAlertThresholds = {
  firstReminderDays: 90,
  secondReminderDays: 30,
  criticalReminderDays: 7,
};

export const DOCUMENT_CATEGORIES: LearnerDocumentCategory[] = [
  'ID Proof',
  'Identity Proof',
  'Medical Certificate',
  'Learner Licence',
  'Permanent Driving Licence',
  'Address Proof',
  'Application Receipt',
  'Agreement',
  'Other Supporting Document',
];

export function getLicenceStageTone(
  status: LicenceApplicationStatus,
): 'neutral' | 'info' | 'warning' | 'purple' | 'success' | 'danger' {
  switch (status) {
    case 'Not Started':
      return 'neutral';
    case 'Documents Pending':
      return 'warning';
    case 'Application Submitted':
    case 'Application Under Review':
      return 'info';
    case 'Test Scheduled':
    case 'Test Completed':
      return 'purple';
    case 'Approved':
    case 'Licence Issued':
      return 'success';
    case 'Rejected':
      return 'danger';
  }
}

export function getRtoTestStatusTone(
  status: RtoTestStatus,
): 'neutral' | 'info' | 'warning' | 'purple' | 'success' | 'danger' {
  switch (status) {
    case 'Scheduled':
      return 'purple';
    case 'Confirmed':
      return 'info';
    case 'Completed':
      return 'neutral';
    case 'Passed':
      return 'success';
    case 'Failed':
    case 'Cancelled':
      return 'danger';
    case 'Rescheduled':
      return 'warning';
  }
}

export function getDocumentStatusTone(
  status: LearnerDocument['status'],
): 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'Verified':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Expired':
    case 'Rejected':
      return 'danger';
  }
}

export function getRenewalStatusTone(
  status: RenewalStatus,
): 'neutral' | 'warning' | 'info' | 'success' {
  switch (status) {
    case 'Not Required':
      return 'neutral';
    case 'Due Soon':
    case 'Renewal Pending':
      return 'warning';
    case 'Submitted':
      return 'info';
    case 'Renewed':
      return 'success';
  }
}

export function canActorManageLicences(role: UserRole): boolean {
  return role === 'owner' || role === 'staff';
}

export function getAccessibleLicenceApplications(
  role: UserRole,
  actorId: string,
  applications: LicenceApplication[],
  learners: Learner[],
  bookings: Booking[],
): LicenceApplication[] {
  if (role === 'owner' || role === 'staff') return applications;
  const accessibleLearnerIds = new Set(
    getAccessibleLearners(role, actorId, learners, bookings).map((l) => l.id),
  );
  return applications.filter((a) => accessibleLearnerIds.has(a.learnerId));
}

export function getAccessibleRtoAppointments(
  role: UserRole,
  actorId: string,
  appointments: RtoAppointment[],
  learners: Learner[],
  bookings: Booking[],
): RtoAppointment[] {
  if (role === 'owner' || role === 'staff') return appointments;
  const accessibleLearnerIds = new Set(
    getAccessibleLearners(role, actorId, learners, bookings).map((l) => l.id),
  );
  return appointments.filter((a) => accessibleLearnerIds.has(a.learnerId));
}

export function maskSensitiveIdentifier(value: string | undefined, reveal = false): string {
  if (!value) return '—';
  const trimmed = value.trim();
  if (reveal || trimmed.length <= 4) return trimmed;
  const visible = trimmed.slice(-4);
  const maskedLen = Math.max(4, trimmed.length - 4);
  return `${'•'.repeat(Math.min(8, maskedLen))}${visible}`;
}

export function isDuplicateApplicationNumber(
  appNumber: string,
  applications: Pick<LicenceApplication, 'id' | 'applicationNumber'>[],
  excludeId?: string,
): boolean {
  const normalized = appNumber.trim().toUpperCase();
  if (!normalized) return false;
  return applications.some(
    (a) => a.id !== excludeId && a.applicationNumber.trim().toUpperCase() === normalized,
  );
}

export function validateLicenceDates(
  issueDate: string,
  expiryDate: string,
): { valid: boolean; reason?: string } {
  if (!issueDate || !expiryDate) {
    return { valid: false, reason: 'Both issue date and expiry date are required.' };
  }
  const issueTs = new Date(`${issueDate}T00:00:00Z`).getTime();
  const expiryTs = new Date(`${expiryDate}T00:00:00Z`).getTime();
  if (Number.isNaN(issueTs) || Number.isNaN(expiryTs)) {
    return { valid: false, reason: 'Please enter valid calendar dates.' };
  }
  if (expiryTs <= issueTs) {
    return { valid: false, reason: 'Expiry date must be later than the issue date.' };
  }
  return { valid: true };
}

export function doesRtoSupportClasses(
  rto: Pick<RtoOffice, 'supportedClasses'> | undefined,
  classes: VehicleClassCode[],
): { supported: boolean; unsupportedClasses: VehicleClassCode[] } {
  if (!rto) return { supported: false, unsupportedClasses: classes };
  const unsupportedClasses = classes.filter((c) => !rto.supportedClasses.includes(c));
  return { supported: unsupportedClasses.length === 0, unsupportedClasses };
}

export function canTransitionApplicationStatus(
  current: LicenceApplicationStatus,
  next: LicenceApplicationStatus,
  options?: {
    hasPassedTest?: boolean;
    hasLicenceNumber?: boolean;
    testResult?: 'Pending' | 'Passed' | 'Failed' | 'Not Scheduled';
  },
): { allowed: boolean; reason?: string } {
  if (current === next) {
    return { allowed: false, reason: `Application is already in "${current}" status.` };
  }
  const allowedNext = VALID_LICENCE_TRANSITIONS[current] ?? [];
  if (!allowedNext.includes(next)) {
    return {
      allowed: false,
      reason: `Cannot move directly from "${current}" to "${next}". Follow the required workflow stages.`,
    };
  }
  if (next === 'Approved' && options?.testResult === 'Failed') {
    return {
      allowed: false,
      reason: 'Cannot approve an application after a failed RTO test. Schedule a retest first.',
    };
  }
  if (next === 'Licence Issued') {
    if (options?.testResult === 'Failed' || options?.hasPassedTest === false) {
      return {
        allowed: false,
        reason: 'Cannot issue a licence without a passed RTO test result.',
      };
    }
    if (options && options.hasLicenceNumber === false) {
      return {
        allowed: false,
        reason: 'An official licence number is required before marking the licence as issued.',
      };
    }
  }
  return { allowed: true };
}

export interface ConfigurableExpiryState {
  status: 'Expired' | 'Expiring Soon' | 'Valid' | 'Renewal Pending';
  severity: 'danger' | 'warning' | 'info' | 'success';
  tier: 'expired' | 'critical' | 'second' | 'first' | 'valid' | 'renewal_pending';
  daysRemaining: number;
  label: string;
}

export function computeConfigurableExpiryState(
  expiryDate: string | undefined,
  thresholds: ExpiryAlertThresholds = DEFAULT_EXPIRY_THRESHOLDS,
  referenceDateIso = '2026-12-25',
  renewalStatus?: RenewalStatus,
): ConfigurableExpiryState {
  if (!expiryDate) {
    return {
      status: 'Valid',
      severity: 'info',
      tier: 'valid',
      daysRemaining: 0,
      label: 'No expiry date',
    };
  }
  const refTs = new Date(`${referenceDateIso}T00:00:00Z`).getTime();
  const expTs = new Date(`${expiryDate}T00:00:00Z`).getTime();
  const daysRemaining = Math.round((expTs - refTs) / (1000 * 60 * 60 * 24));

  if (renewalStatus === 'Renewal Pending' || renewalStatus === 'Submitted') {
    return {
      status: 'Renewal Pending',
      severity: 'info',
      tier: 'renewal_pending',
      daysRemaining,
      label:
        daysRemaining < 0
          ? `Renewal Pending (expired ${Math.abs(daysRemaining)}d ago)`
          : `Renewal Pending (${daysRemaining}d left)`,
    };
  }

  if (daysRemaining < 0) {
    return {
      status: 'Expired',
      severity: 'danger',
      tier: 'expired',
      daysRemaining,
      label: `Expired ${Math.abs(daysRemaining)}d ago`,
    };
  }
  if (daysRemaining <= thresholds.criticalReminderDays) {
    return {
      status: 'Expiring Soon',
      severity: 'danger',
      tier: 'critical',
      daysRemaining,
      label: daysRemaining === 0 ? 'Expires today' : `Critical: ${daysRemaining}d left`,
    };
  }
  if (daysRemaining <= thresholds.secondReminderDays) {
    return {
      status: 'Expiring Soon',
      severity: 'warning',
      tier: 'second',
      daysRemaining,
      label: `Expires in ${daysRemaining}d`,
    };
  }
  if (daysRemaining <= thresholds.firstReminderDays) {
    return {
      status: 'Expiring Soon',
      severity: 'info',
      tier: 'first',
      daysRemaining,
      label: `Reminder: ${daysRemaining}d left`,
    };
  }
  return {
    status: 'Valid',
    severity: 'success',
    tier: 'valid',
    daysRemaining,
    label: `Valid (${daysRemaining}d left)`,
  };
}

export interface LicenceDashboardMetrics {
  totalLearnersWithLicences: number;
  llApplications: number;
  dlApplications: number;
  pendingApplications: number;
  upcomingRtoTests: number;
  expiringSoon: number;
  expiredLicences: number;
  pendingDocVerifications: number;
}

export function computeLicenceDashboardMetrics(
  learners: Learner[],
  applications: LicenceApplication[],
  appointments: RtoAppointment[],
  thresholds: ExpiryAlertThresholds = DEFAULT_EXPIRY_THRESHOLDS,
  referenceDateIso = '2026-12-25',
): LicenceDashboardMetrics {
  const learnersWithRecords = new Set<string>();
  let expiringSoon = 0;
  let expiredLicences = 0;
  let pendingDocVerifications = 0;

  for (const l of learners) {
    if (l.licence?.licenceNumber || l.licence?.dlNumber || l.licence?.llApplicationNumber) {
      learnersWithRecords.add(l.id);
    }
    if (l.licence?.expiryDate) {
      const llState = computeConfigurableExpiryState(
        l.licence.expiryDate,
        thresholds,
        referenceDateIso,
        l.licence.dlNumber ? undefined : l.licence.renewalStatus,
      );
      if (llState.status === 'Expired') expiredLicences += 1;
      else if (llState.status === 'Expiring Soon') expiringSoon += 1;
    }
    if (l.licence?.dlExpiryDate) {
      const dlState = computeConfigurableExpiryState(
        l.licence.dlExpiryDate,
        thresholds,
        referenceDateIso,
        l.licence.renewalStatus,
      );
      if (dlState.status === 'Expired') expiredLicences += 1;
      else if (dlState.status === 'Expiring Soon') expiringSoon += 1;
    }
    pendingDocVerifications += l.documents.filter((d) => d.status === 'Pending').length;
  }

  for (const a of applications) {
    learnersWithRecords.add(a.learnerId);
  }

  const llApplications = applications.filter((a) => a.licenceType === 'LL').length;
  const dlApplications = applications.filter((a) => a.licenceType === 'DL').length;
  const pendingApplications = applications.filter(
    (a) => a.status !== 'Licence Issued' && a.status !== 'Rejected',
  ).length;
  const upcomingRtoTests = appointments.filter(
    (a) =>
      (a.status === 'Scheduled' || a.status === 'Confirmed' || a.status === 'Rescheduled') &&
      a.testDate >= referenceDateIso,
  ).length;

  return {
    totalLearnersWithLicences: learnersWithRecords.size,
    llApplications,
    dlApplications,
    pendingApplications,
    upcomingRtoTests,
    expiringSoon,
    expiredLicences,
    pendingDocVerifications,
  };
}

/* ---------- Phase 10: Payment Management & Course Freeze System ---------- */

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Card',
  'Bank Transfer',
  'Cash',
  'Other',
];

export const FREEZE_REASON_CATEGORIES = [
  'Medical',
  'Personal',
  'Travel',
  'Emergency',
  'Other',
] as const;

export const DEFAULT_FREEZE_POLICY: FreezePolicySettings = {
  autoRefundOnFreeze: false,
  waivePendingFeesOnFreeze: false,
  autoExtendValidityOnFreeze: false,
  maxFreezeDays: 60,
  allowLearnerFreezeRequest: true,
  allowLearnerResumeRequest: true,
  requireSupportingDocumentForMedical: false,
  policySummaryNote:
    'Freezing pauses new lesson bookings while keeping completed lessons, agreed fee snapshots, and payment history unchanged. Refunds, fee waivers, or course validity extensions require separate owner approval.',
};

export const DEFAULT_INVOICE_TAX: InvoiceTaxSettings = {
  taxEnabled: false,
  taxLabel: 'GST',
  taxRatePercent: 0,
  schoolGstinOrRegNo: '',
  invoiceFooterNote:
    'Demo/school-recorded invoice for DriveEaze Driving School. Verify against official accounting records before statutory filing.',
};

export function generateInvoiceNumber(existing: Payment[], year = '2026'): string {
  const nums = existing
    .map((p) => {
      const m = p.invoiceNumber.match(/(\d+)$/);
      return m ? Number(m[1]) : 0;
    })
    .filter((n) => Number.isFinite(n));
  const next = nums.length ? Math.max(...nums) + 1 : 1001;
  return `FG-${year}-${next}`;
}

export function generateReceiptNumber(existing: Payment[], year = '2026'): string {
  const nums = existing
    .map((p) => {
      const m = p.receiptNumber?.match(/(\d+)$/);
      return m ? Number(m[1]) : 0;
    })
    .filter((n) => Number.isFinite(n));
  const next = nums.length ? Math.max(...nums) + 1 : 5001;
  return `RCP-${year}-${next}`;
}

export interface PaymentDashboardMetrics {
  totalRevenue: number;
  totalCollected: number;
  pendingPayments: number;
  overduePayments: number;
  partialPaymentsAmount: number;
  partialPaymentsCount: number;
  refundsTotal: number;
  refundsCount: number;
  invoiceCount: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

export function computePaymentDashboardMetrics(
  payments: Payment[],
  learners: Learner[],
  courses: Course[],
  taxSettings: InvoiceTaxSettings = DEFAULT_INVOICE_TAX,
  referenceDateIso = '2026-12-25',
): PaymentDashboardMetrics {
  // Total revenue derived from agreed enrollment snapshots minus discounts (+ optional tax)
  const totalRevenue = roundMoney(
    learners.reduce((sum, l) => {
      const course = courses.find((c) => c.id === l.courseId);
      const baseFee = l.agreedCourseFee ?? course?.fee ?? 0;
      const discount = Math.min(baseFee, Math.max(0, l.courseDiscount ?? 0));
      const taxable = Math.max(0, baseFee - discount);
      const tax =
        taxSettings.taxEnabled && taxSettings.taxRatePercent > 0
          ? (taxable * taxSettings.taxRatePercent) / 100
          : 0;
      return sum + taxable + tax;
    }, 0),
  );

  let totalCollected = 0;
  let pendingPayments = 0;
  let overduePayments = 0;
  let partialPaymentsAmount = 0;
  let partialPaymentsCount = 0;
  let refundsTotal = 0;
  let refundsCount = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const p of payments) {
    const eff = computeEffectivePaymentStatus(p, referenceDateIso);
    if (eff === 'Paid') {
      const net = Math.max(0, p.amount - (p.refundedAmount ?? 0));
      totalCollected += net;
      paidCount += 1;
      if ((p.refundedAmount ?? 0) > 0) {
        refundsTotal += p.refundedAmount ?? 0;
        refundsCount += 1;
      }
    } else if (eff === 'Partially Paid') {
      const net = Math.max(0, p.amount - (p.refundedAmount ?? 0));
      totalCollected += net;
      partialPaymentsAmount += net;
      partialPaymentsCount += 1;
      if ((p.refundedAmount ?? 0) > 0) {
        refundsTotal += p.refundedAmount ?? 0;
        refundsCount += 1;
      }
    } else if (eff === 'Overdue') {
      overduePayments += p.amount;
      overdueCount += 1;
    } else if (eff === 'Pending') {
      pendingPayments += p.amount;
      pendingCount += 1;
    } else if (eff === 'Refunded') {
      refundsTotal += p.refundedAmount ?? p.amount;
      refundsCount += 1;
    }
  }

  return {
    totalRevenue: roundMoney(totalRevenue),
    totalCollected: roundMoney(totalCollected),
    pendingPayments: roundMoney(pendingPayments),
    overduePayments: roundMoney(overduePayments),
    partialPaymentsAmount: roundMoney(partialPaymentsAmount),
    partialPaymentsCount,
    refundsTotal: roundMoney(refundsTotal),
    refundsCount,
    invoiceCount: payments.length,
    paidCount,
    pendingCount,
    overdueCount,
  };
}

export function computePaymentMethodBreakdown(
  payments: Payment[],
): { method: PaymentMethod; amount: number; count: number; percentage: number }[] {
  const map = new Map<PaymentMethod, { amount: number; count: number }>();
  for (const m of PAYMENT_METHODS) {
    map.set(m, { amount: 0, count: 0 });
  }
  let total = 0;
  for (const p of payments) {
    if (p.status !== 'Paid' && p.status !== 'Partially Paid') continue;
    const net = Math.max(0, p.amount - (p.refundedAmount ?? 0));
    const entry = map.get(p.method) ?? { amount: 0, count: 0 };
    entry.amount += net;
    entry.count += 1;
    map.set(p.method, entry);
    total += net;
  }
  return PAYMENT_METHODS.map((method) => {
    const entry = map.get(method) ?? { amount: 0, count: 0 };
    return {
      method,
      amount: roundMoney(entry.amount),
      count: entry.count,
      percentage: total > 0 ? Math.round((entry.amount / total) * 100) : 0,
    };
  }).filter((row) => row.count > 0 || row.amount > 0);
}

export function computeCourseWiseRevenue(
  payments: Payment[],
  courses: Course[],
  learners: Learner[],
): { courseId: string; courseName: string; code: string; collected: number; pending: number; learners: number }[] {
  return courses
    .map((c) => {
      const coursePayments = payments.filter((p) => p.courseId === c.id);
      const collected = roundMoney(
        coursePayments
          .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
          .reduce((s, p) => s + Math.max(0, p.amount - (p.refundedAmount ?? 0)), 0),
      );
      const pending = roundMoney(
        coursePayments
          .filter((p) => p.status === 'Pending' || p.status === 'Overdue')
          .reduce((s, p) => s + p.amount, 0),
      );
      return {
        courseId: c.id,
        courseName: c.name,
        code: c.code,
        collected,
        pending,
        learners: learners.filter((l) => l.courseId === c.id).length,
      };
    })
    .sort((a, b) => b.collected - a.collected);
}

export function computeMonthlyRevenueFromPayments(
  payments: Payment[],
  expenses: Expense[],
  baseSeries: { month: string; revenue: number; expenses: number }[],
): { month: string; revenue: number; expenses: number }[] {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const collectedByMonth = new Map<string, number>();
  const expensesByMonth = new Map<string, number>();

  for (const p of payments) {
    if (p.status !== 'Paid' && p.status !== 'Partially Paid') continue;
    const mIdx = Number(p.date.slice(5, 7)) - 1;
    const label = monthNames[mIdx];
    if (!label) continue;
    collectedByMonth.set(
      label,
      (collectedByMonth.get(label) ?? 0) + Math.max(0, p.amount - (p.refundedAmount ?? 0)),
    );
  }
  for (const e of expenses) {
    const mIdx = Number(e.date.slice(5, 7)) - 1;
    const label = monthNames[mIdx];
    if (!label) continue;
    expensesByMonth.set(label, (expensesByMonth.get(label) ?? 0) + e.amount);
  }

  return baseSeries.map((row) => ({
    month: row.month,
    revenue: roundMoney(collectedByMonth.get(row.month) ?? row.revenue),
    expenses: roundMoney(expensesByMonth.get(row.month) ?? row.expenses),
  }));
}

export function computeFreezeDurationDays(startDate: string, endDate: string): number {
  const s = new Date(`${startDate}T00:00:00Z`).getTime();
  const e = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
}

export function hasActiveFreezeRequest(learner: Learner): boolean {
  return learner.freezeHistory.some(
    (f) => f.status === 'Pending' || f.status === 'Approved' || f.status === 'Resume Requested',
  );
}

export function canRequestCourseFreeze(
  learner: Learner,
  payload?: {
    startDate?: string;
    expectedResumeDate?: string;
    reasonCategory?: string;
    supportingDocumentName?: string;
  },
  policy: FreezePolicySettings = DEFAULT_FREEZE_POLICY,
): { allowed: boolean; reason?: string } {
  if (learner.courseStatus !== 'Active') {
    return {
      allowed: false,
      reason: `Only Active enrollments can be frozen (current status: ${learner.courseStatus}).`,
    };
  }
  if (hasActiveFreezeRequest(learner)) {
    return {
      allowed: false,
      reason: 'An active freeze request or frozen period already exists for this enrollment.',
    };
  }
  if (payload?.startDate && payload?.expectedResumeDate) {
    if (payload.expectedResumeDate <= payload.startDate) {
      return {
        allowed: false,
        reason: 'Expected resume date must be after the freeze start date.',
      };
    }
    const days = computeFreezeDurationDays(payload.startDate, payload.expectedResumeDate);
    if (policy.maxFreezeDays > 0 && days > policy.maxFreezeDays) {
      return {
        allowed: false,
        reason: `Requested freeze duration (${days} days) exceeds the school limit of ${policy.maxFreezeDays} days.`,
      };
    }
  }
  if (
    policy.requireSupportingDocumentForMedical &&
    payload?.reasonCategory === 'Medical' &&
    !payload?.supportingDocumentName?.trim()
  ) {
    return {
      allowed: false,
      reason: 'School policy requires a supporting document reference for Medical freeze requests.',
    };
  }
  return { allowed: true };
}

export function canApproveOrRejectFreeze(
  learner: Learner,
  freezeId: string,
): { allowed: boolean; reason?: string; entry?: FreezeHistoryEntry } {
  const entry = learner.freezeHistory.find((f) => f.id === freezeId);
  if (!entry) {
    return { allowed: false, reason: 'Freeze request record not found.' };
  }
  if (entry.status !== 'Pending') {
    return {
      allowed: false,
      reason: `Freeze request has already been processed (${entry.status}).`,
    };
  }
  if (learner.courseStatus === 'Completed') {
    return { allowed: false, reason: 'Cannot freeze a completed enrollment.' };
  }
  return { allowed: true, entry };
}

export function canRequestCourseResume(
  learner: Learner,
): { allowed: boolean; reason?: string; activeFreeze?: FreezeHistoryEntry } {
  if (learner.courseStatus !== 'Frozen') {
    return {
      allowed: false,
      reason: `Only Frozen enrollments can request resumption (current status: ${learner.courseStatus}).`,
    };
  }
  const activeFreeze = learner.freezeHistory.find(
    (f) => f.status === 'Approved' || f.status === 'Resume Requested',
  );
  if (!activeFreeze) {
    return {
      allowed: false,
      reason: 'No active approved freeze record found for this enrollment.',
    };
  }
  if (activeFreeze.status === 'Resume Requested') {
    return {
      allowed: false,
      reason: 'A course resume request is already awaiting Owner/Admin approval.',
    };
  }
  return { allowed: true, activeFreeze };
}

export function canApproveOrRejectResume(
  learner: Learner,
  freezeId: string,
): { allowed: boolean; reason?: string; entry?: FreezeHistoryEntry } {
  const entry = learner.freezeHistory.find((f) => f.id === freezeId);
  if (!entry) return { allowed: false, reason: 'Freeze record not found.' };
  if (learner.courseStatus !== 'Frozen') {
    return { allowed: false, reason: 'Enrollment is not currently Frozen.' };
  }
  if (entry.status !== 'Approved' && entry.status !== 'Resume Requested') {
    return { allowed: false, reason: `Cannot resume from freeze status "${entry.status}".` };
  }
  return { allowed: true, entry };
}

export function getUpcomingBookingsDuringFreeze(
  learnerId: string,
  bookings: Booking[],
  startDate: string,
  expectedResumeDate?: string,
): Booking[] {
  return bookings
    .filter((b) => {
      if (b.learnerId !== learnerId) return false;
      if (b.status === 'Cancelled' || b.status === 'Completed' || b.status === 'No Show') return false;
      if (b.date < startDate) return false;
      if (expectedResumeDate && b.date > expectedResumeDate) return false;
      return true;
    })
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
}

/* ---------- Phase 10 RBAC Helpers ---------- */

export function canActorManagePayments(role: UserRole): boolean {
  return role === 'owner' || role === 'staff';
}

export function canActorRecordPayment(role: UserRole): boolean {
  return role === 'owner' || role === 'staff';
}

export function canActorRefundPayment(role: UserRole): boolean {
  return role === 'owner';
}

export function canActorApproveFreeze(role: UserRole): boolean {
  return role === 'owner';
}

export function canActorSubmitFreeze(
  role: UserRole,
  actorId: string,
  targetLearnerId: string,
  policy: FreezePolicySettings = DEFAULT_FREEZE_POLICY,
): boolean {
  if (role === 'owner' || role === 'staff') return true;
  if (role === 'learner') return policy.allowLearnerFreezeRequest && actorId === targetLearnerId;
  return false;
}

export function canActorRequestResume(
  role: UserRole,
  actorId: string,
  targetLearnerId: string,
  policy: FreezePolicySettings = DEFAULT_FREEZE_POLICY,
): boolean {
  if (role === 'owner' || role === 'staff') return true;
  if (role === 'learner') return policy.allowLearnerResumeRequest && actorId === targetLearnerId;
  return false;
}

export function getAccessiblePayments(
  role: UserRole,
  actorId: string,
  payments: Payment[],
): Payment[] {
  if (role === 'owner' || role === 'staff') return payments;
  if (role === 'learner') return payments.filter((p) => p.learnerId === actorId);
  return [];
}

export function getAccessiblePaymentReminders(
  role: UserRole,
  actorId: string,
  reminders: PaymentReminder[],
): PaymentReminder[] {
  if (role === 'owner' || role === 'staff') return reminders;
  if (role === 'learner') return reminders.filter((r) => r.learnerId === actorId);
  return [];
}



