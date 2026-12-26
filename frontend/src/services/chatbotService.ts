import type {
  ChatChartPreview,
  ChatMessage,
  ChatNavLink,
  ChatTablePreview,
  UserRole,
} from '../types';
import {
  computeAnalyticsSnapshot,
  isActiveExpense,
  normalizeExpenseCategory,
  resolveDateRange,
  type AnalyticsInputData,
} from '../utils/analytics';
import { computeLearnerFinance, computeLicenceExpiryState, formatCurrency } from '../utils/domain';

export interface ChatbotReplyPayload {
  text: string;
  sourceMode: 'demo-local';
  blocked?: boolean;
  card?: ChatMessage['card'];
  table?: ChatTablePreview;
  chartPreview?: ChatChartPreview;
  links?: ChatNavLink[];
}

export const OWNER_SUGGESTED_QUESTIONS = [
  'What is my total revenue this month?',
  'How much did I spend this month?',
  'What is my net profit?',
  'How many active learners do I have?',
  'How many payments are pending?',
  'Which instructor completed the most lessons?',
  'Which vehicles are under maintenance?',
  'Compare this month with last month.',
  'Show me course-wise revenue.',
  'How many courses are currently frozen?',
];

export const STAFF_SUGGESTED_QUESTIONS = [
  'How many active learners do I have?',
  'Which vehicles are under maintenance?',
  'How many courses are currently frozen?',
  'Which licences expire soon?',
  'How many bookings are scheduled this month?',
];

export const INSTRUCTOR_SUGGESTED_QUESTIONS = [
  'How many lessons have I completed this month?',
  'Which vehicles are under maintenance?',
  'Show my booking summary this month.',
];

const WRITE_ACTION_PATTERN =
  /\b(delete|remove|drop|void|cancel|modify|edit|update|change|approve|reject|refund|reassign|freeze|resume|wipe|reset|transfer)\b/i;

const FINANCIAL_SENSITIVE_PATTERN =
  /\b(revenue|income|earn|earning|earnings|profit|loss|p&l|margin|expense|expenses|spend|spent|salary|salaries|rent|payout|fraud|suspicious|alert|investigation|bank|cash collected)\b/i;

function detectPeriodFromQuery(q: string, referenceDateIso: string) {
  if (q.includes('today')) return resolveDateRange('today', referenceDateIso);
  if (q.includes('this week') || q.includes('week')) return resolveDateRange('week', referenceDateIso);
  if (q.includes('last month') || q.includes('previous month')) {
    return resolveDateRange('last_month', referenceDateIso);
  }
  if (q.includes('this year') || q.includes('annual') || q.includes('yearly') || q.includes('year')) {
    return resolveDateRange('year', referenceDateIso);
  }
  return resolveDateRange('month', referenceDateIso);
}

/**
 * Local demo/mock natural-language query engine grounded strictly in live state.
 * Prepared to be replaced by a secure Spring Boot API endpoint:
 * React Chat UI -> Chat Service -> Backend API -> AI Service -> Authorized Data Services.
 *
 * Strictly READ-ONLY and enforces role permissions before reading any sensitive data.
 */
export function generatePhase12ChatReply(
  query: string,
  role: UserRole,
  userId: string,
  data: AnalyticsInputData,
  referenceDateIso: string,
): ChatbotReplyPayload {
  const q = query.trim().toLowerCase();

  // 1. Hard role gate: Learners must never access the owner/business chatbot
  if (role === 'learner') {
    return {
      sourceMode: 'demo-local',
      blocked: true,
      text: 'The FirstGear business assistant is restricted to authorized school staff and owners. You can view your personal training progress in your Digital Logbook.',
      links: [{ label: 'Open My Logbook', to: '/logbook' }],
    };
  }

  // 2. Read-only safety guard: refuse mutation commands regardless of phrasing
  const looksLikeWriteCommand =
    WRITE_ACTION_PATTERN.test(q) &&
    !q.startsWith('how many') &&
    !q.startsWith('which') &&
    !q.startsWith('what') &&
    !q.startsWith('show');
  if (looksLikeWriteCommand) {
    return {
      sourceMode: 'demo-local',
      blocked: true,
      text: 'I operate in read-only mode and cannot delete records, modify payments, approve refunds, change course statuses, reassign vehicles, or update lesson logs. Please use the dedicated management page to perform authorized changes.',
      links: [
        { label: 'Payments', to: '/payments' },
        { label: 'Bookings', to: '/bookings' },
        { label: 'Expenses', to: '/expenses' },
      ],
    };
  }

  // 3. Enforce role-based financial & fraud restrictions (prevents prompt-bypass)
  const asksSensitive = FINANCIAL_SENSITIVE_PATTERN.test(q);
  if (role !== 'owner' && asksSensitive) {
    return {
      sourceMode: 'demo-local',
      blocked: true,
      text: 'Owner-level financial figures (revenue, expenses, profit & loss, salaries) and internal suspicious activity alerts are restricted to the School Owner account.',
      links:
        role === 'instructor'
          ? [{ label: 'My Reports', to: '/reports' }]
          : [{ label: 'Operational Reports', to: '/reports' }],
    };
  }

  // 4. Instructor-scoped personal performance assistant
  if (role === 'instructor') {
    const range = detectPeriodFromQuery(q, referenceDateIso);
    const snap = computeAnalyticsSnapshot(data, range, referenceDateIso);
    const me = snap.instructorRows.find((r) => r.instructorId === userId);
    if (q.includes('vehicle') || q.includes('maintenance') || q.includes('breakdown')) {
      const flagged = data.vehicles.filter(
        (v) => v.status === 'Maintenance' || v.status === 'Breakdown',
      );
      return {
        sourceMode: 'demo-local',
        text:
          flagged.length === 0
            ? 'All fleet vehicles are currently available with no active maintenance or breakdown flags.'
            : `${flagged.length} vehicle(s) currently require attention: ${flagged.map((v) => `${v.name} (${v.status})`).join(', ')}.`,
        card: {
          title: 'Fleet Attention List',
          metrics: [
            { label: 'Maintenance', value: String(data.vehicles.filter((v) => v.status === 'Maintenance').length), tone: 'warning' },
            { label: 'Breakdown', value: String(data.vehicles.filter((v) => v.status === 'Breakdown').length), tone: 'danger' },
          ],
          listItems: flagged.map((v) => `${v.name} (${v.registrationNumber}) — ${v.status}`),
        },
        links: [{ label: 'Open Vehicles', to: '/vehicles' }],
      };
    }

    if (!me) {
      return {
        sourceMode: 'demo-local',
        text: 'No lesson performance records were found for your instructor profile in the selected period.',
        links: [{ label: 'Open Bookings', to: '/bookings' }],
      };
    }
    return {
      sourceMode: 'demo-local',
      text: `For ${range.label}, you have ${me.totalAssignedLessons} assigned lesson(s) with ${me.completedLessons} completed (${me.completionRatePct}% completion rate) and ${me.cancelledLessons} cancelled.`,
      card: {
        title: `My Lesson Summary — ${range.label}`,
        metrics: [
          { label: 'Assigned Lessons', value: String(me.totalAssignedLessons), tone: 'neutral' },
          { label: 'Completed', value: String(me.completedLessons), tone: 'success' },
          { label: 'Completion Rate', value: `${me.completionRatePct}%`, tone: 'neutral' },
        ],
      },
      links: [{ label: 'View My Report', to: '/reports' }],
    };
  }

  // 5. Determine date range & compute grounded snapshot
  const range = detectPeriodFromQuery(q, referenceDateIso);
  const snap = computeAnalyticsSnapshot(data, range, referenceDateIso);
  const lastMonthRange = resolveDateRange('last_month', referenceDateIso);
  const lastMonthSnap = computeAnalyticsSnapshot(data, lastMonthRange, referenceDateIso);
  const thisMonthRange = resolveDateRange('month', referenceDateIso);
  const thisMonthSnap = computeAnalyticsSnapshot(data, thisMonthRange, referenceDateIso);

  // Month-over-Month Comparison (Owner only)
  if (q.includes('compare') && role === 'owner') {
    const revDelta = thisMonthSnap.pnl.recognizedRevenue - lastMonthSnap.pnl.recognizedRevenue;
    const expDelta = thisMonthSnap.pnl.recordedExpenses - lastMonthSnap.pnl.recordedExpenses;
    const hasLastMonthData =
      lastMonthSnap.pnl.recognizedRevenue > 0 || lastMonthSnap.pnl.recordedExpenses > 0;
    return {
      sourceMode: 'demo-local',
      text: hasLastMonthData
        ? `This month's recognized revenue is ${formatCurrency(thisMonthSnap.pnl.recognizedRevenue)} vs ${formatCurrency(lastMonthSnap.pnl.recognizedRevenue)} last month (${revDelta >= 0 ? '+' : ''}${formatCurrency(revDelta)}). Expenses changed by ${expDelta >= 0 ? '+' : ''}${formatCurrency(expDelta)}.`
        : `This month shows ${formatCurrency(thisMonthSnap.pnl.recognizedRevenue)} in recognized revenue and ${formatCurrency(thisMonthSnap.pnl.recordedExpenses)} in recorded expenses. Last month has no recorded payment or expense entries in the current dataset, so no fabricated comparison was generated.`,
      card: {
        title: 'This Month vs Last Month',
        metrics: [
          { label: 'This Month Rev.', value: formatCurrency(thisMonthSnap.pnl.recognizedRevenue), tone: 'success' },
          { label: 'Last Month Rev.', value: formatCurrency(lastMonthSnap.pnl.recognizedRevenue), tone: 'neutral' },
          { label: 'This Month Profit', value: formatCurrency(thisMonthSnap.pnl.netProfit), tone: thisMonthSnap.pnl.netProfit >= 0 ? 'success' : 'danger' },
        ],
      },
      chartPreview: {
        type: 'bar',
        title: 'Monthly Revenue & Expenses',
        valueType: 'currency',
        data: [
          { label: 'Last Mo Rev', value: lastMonthSnap.pnl.recognizedRevenue, color: '#5D91B7' },
          { label: 'This Mo Rev', value: thisMonthSnap.pnl.recognizedRevenue, color: '#3D9877' },
          { label: 'Last Mo Exp', value: lastMonthSnap.pnl.recordedExpenses, color: '#E8B94F' },
          { label: 'This Mo Exp', value: thisMonthSnap.pnl.recordedExpenses, color: '#D66B65' },
        ],
      },
      links: [{ label: 'Open Analytics', to: '/reports' }],
    };
  }

  // Profit & Loss (Owner only)
  if ((q.includes('profit') || q.includes('loss') || q.includes('p&l') || q.includes('margin')) && role === 'owner') {
    const { pnl } = snap;
    return {
      sourceMode: 'demo-local',
      text: `For ${range.label}, Net Profit is ${formatCurrency(pnl.netProfit)} (${pnl.profitMarginPct}% margin), calculated as Recognized Revenue (${formatCurrency(pnl.recognizedRevenue)}) minus Recorded Expenses (${formatCurrency(pnl.recordedExpenses)}). Pending payments (${formatCurrency(pnl.outstandingPayments)}) are excluded from revenue.`,
      card: {
        title: `Profit & Loss — ${range.label}`,
        metrics: [
          { label: 'Recognized Rev.', value: formatCurrency(pnl.recognizedRevenue), tone: 'success' },
          { label: 'Recorded Expenses', value: formatCurrency(pnl.recordedExpenses), tone: 'danger' },
          { label: 'Net Profit', value: formatCurrency(pnl.netProfit), tone: pnl.netProfit >= 0 ? 'success' : 'danger' },
        ],
        listItems: [
          `Cash collected (net of refunds): ${formatCurrency(pnl.cashCollected)}`,
          `Refunds excluded: ${formatCurrency(pnl.refundedAmount)}`,
          `Outstanding pending invoices: ${formatCurrency(pnl.outstandingPayments)}`,
        ],
      },
      links: [
        { label: 'View Profit & Loss', to: '/pnl' },
        { label: 'Manage Expenses', to: '/expenses' },
      ],
    };
  }

  // Course-wise Revenue (Owner only)
  if (q.includes('course') && (q.includes('revenue') || q.includes('highest') || q.includes('top') || q.includes('earn')) && role === 'owner') {
    return {
      sourceMode: 'demo-local',
      text:
        snap.courseRevenue.every((c) => c.revenue === 0)
          ? `No paid course revenue is recorded inside ${range.label}.`
          : `${snap.courseRevenue[0].name} leads course revenue for ${range.label} with ${formatCurrency(snap.courseRevenue[0].revenue)} collected across ${snap.courseRevenue[0].enrolled} enrolled learner(s).`,
      table: {
        headers: ['Course', 'Enrolled', 'Collected Revenue'],
        rows: snap.courseRevenue.map((c) => [c.name, String(c.enrolled), formatCurrency(c.revenue)]),
      },
      chartPreview: {
        type: 'bar',
        title: `Course Revenue (${range.label})`,
        valueType: 'currency',
        data: snap.courseRevenue.slice(0, 5).map((c, idx) => ({
          label: c.code,
          value: c.revenue,
          color: ['#49365F', '#3D9877', '#E8B94F', '#5D91B7', '#705987'][idx % 5],
        })),
      },
      links: [{ label: 'Revenue Reports', to: '/reports' }],
    };
  }

  // Revenue / Income (Owner only)
  if ((q.includes('revenue') || q.includes('income') || q.includes('earn') || q.includes('sales')) && role === 'owner') {
    const { pnl } = snap;
    return {
      sourceMode: 'demo-local',
      text: `For ${range.label}, actual Cash Collected / Recognized Revenue (net of refunds) is ${formatCurrency(pnl.recognizedRevenue)} across ${pnl.paymentCountPaid} paid record(s). Pending invoices totaling ${formatCurrency(pnl.outstandingPayments)} are excluded until collected.`,
      card: {
        title: `Revenue Summary — ${range.label}`,
        metrics: [
          { label: 'Cash Collected', value: formatCurrency(pnl.cashCollected), tone: 'success' },
          { label: 'Outstanding', value: formatCurrency(pnl.outstandingPayments), tone: 'warning' },
          { label: 'Refunds', value: formatCurrency(pnl.refundedAmount), tone: 'neutral' },
        ],
        listItems: snap.paymentMethodBreakdown.map(
          (m) => `${m.method}: ${formatCurrency(m.amount)} (${m.count} tx)`,
        ),
      },
      chartPreview:
        snap.paymentMethodBreakdown.length > 0
          ? {
              type: 'pie',
              title: 'By Payment Method',
              valueType: 'currency',
              data: snap.paymentMethodBreakdown.map((m, idx) => ({
                label: m.method,
                value: m.amount,
                color: ['#49365F', '#3D9877', '#E8B94F', '#5D91B7', '#D66B65'][idx % 5],
              })),
            }
          : undefined,
      links: [
        { label: 'Open Revenue Reports', to: '/reports' },
        { label: 'Open Payments', to: '/payments' },
      ],
    };
  }

  // Expenses (Owner only)
  if ((q.includes('expense') || q.includes('spend') || q.includes('spent') || q.includes('cost')) && role === 'owner') {
    const activeExp = snap.periodExpenses.filter(isActiveExpense);
    const grouped = snap.expenseCategoryBreakdown;
    return {
      sourceMode: 'demo-local',
      text:
        activeExp.length === 0
          ? `No active expenses are recorded for ${range.label}.`
          : `You recorded ${formatCurrency(snap.pnl.recordedExpenses)} across ${activeExp.length} active expense entries for ${range.label}. Highest category: ${snap.highestExpenseCategory?.category ?? '—'} (${formatCurrency(snap.highestExpenseCategory?.amount ?? 0)}).`,
      card: {
        title: `Expense Breakdown — ${range.label}`,
        metrics: [
          { label: 'Total Expenses', value: formatCurrency(snap.pnl.recordedExpenses), tone: 'danger' },
          { label: 'Active Entries', value: String(activeExp.length), tone: 'neutral' },
          { label: 'Voided Excluded', value: String(snap.pnl.voidedExpensesCount), tone: 'warning' },
        ],
        listItems: grouped.slice(0, 5).map((g) => `${g.category}: ${formatCurrency(g.amount)} (${g.sharePct}%)`),
      },
      chartPreview:
        grouped.length > 0
          ? {
              type: 'bar',
              title: 'Expenses by Category',
              valueType: 'currency',
              data: grouped.slice(0, 5).map((g, idx) => ({
                label: g.category.split(' ')[0],
                value: g.amount,
                color: ['#D66B65', '#49365F', '#E8B94F', '#5D91B7', '#3D9877'][idx % 5],
              })),
            }
          : undefined,
      links: [{ label: 'Manage Expenses', to: '/expenses' }],
    };
  }

  // Pending Payments (Owner only for dollar balances; staff gets restricted note handled above or count-only)
  if (q.includes('pending') || q.includes('due') || q.includes('owe') || q.includes('unpaid')) {
    if (role !== 'owner') {
      const pendingCount = data.payments.filter(
        (p) => p.status === 'Pending' || p.status === 'Overdue',
      ).length;
      return {
        sourceMode: 'demo-local',
        text: `There are currently ${pendingCount} pending/overdue invoice record(s) queued for follow-up. Detailed financial totals are visible in authorized payment workflows.`,
        links: [{ label: 'Open Payments', to: '/payments' }],
      };
    }
    const pendingInvoices = data.payments.filter(
      (p) => p.status === 'Pending' || p.status === 'Overdue',
    );
    const owingLearners = data.learners
      .map((l) => {
        const course = data.courses.find((c) => c.id === l.courseId);
        const fin = computeLearnerFinance(data.payments, l.id, l.agreedCourseFee ?? course?.fee ?? 0);
        return { learner: l, balance: fin.balance };
      })
      .filter((x) => x.balance > 0)
      .sort((a, b) => b.balance - a.balance);
    const totalDue = owingLearners.reduce((s, x) => s + x.balance, 0);
    return {
      sourceMode: 'demo-local',
      text: `${pendingInvoices.length} invoice(s) are currently Pending/Overdue, and ${owingLearners.length} learner account(s) show an outstanding balance totaling ${formatCurrency(totalDue)}.`,
      card: {
        title: 'Pending Payments Watchlist',
        metrics: [
          { label: 'Pending Invoices', value: String(pendingInvoices.length), tone: 'warning' },
          { label: 'Learners Owing', value: String(owingLearners.length), tone: 'warning' },
          { label: 'Total Balance', value: formatCurrency(totalDue), tone: 'danger' },
        ],
        listItems: owingLearners.slice(0, 5).map((x) => `${x.learner.name} — ${formatCurrency(x.balance)}`),
      },
      links: [{ label: 'Open Payments', to: '/payments' }],
    };
  }

  // Course Freeze Status
  if (q.includes('freeze') || q.includes('frozen') || q.includes('paused')) {
    const frozen = data.learners.filter(
      (l) => l.courseStatus === 'Frozen' || l.courseStatus === 'Freeze Requested',
    );
    return {
      sourceMode: 'demo-local',
      text:
        frozen.length === 0
          ? 'No courses are currently frozen or awaiting freeze approval.'
          : `${frozen.length} learner enrollment(s) are currently Frozen or have a Freeze Requested.`,
      card: {
        title: 'Course Freeze Status',
        metrics: [
          { label: 'Frozen', value: String(data.learners.filter((l) => l.courseStatus === 'Frozen').length), tone: 'warning' },
          { label: 'Requested', value: String(data.learners.filter((l) => l.courseStatus === 'Freeze Requested').length), tone: 'neutral' },
        ],
        listItems: frozen.map((l) => `${l.name} — ${l.courseStatus}`),
      },
      links: [{ label: 'Open Course Freezes', to: '/course-freezes' }],
    };
  }

  // Vehicles / Maintenance / Breakdown
  if (q.includes('vehicle') || q.includes('car') || q.includes('fleet') || q.includes('maintenance') || q.includes('breakdown')) {
    const maintenance = data.vehicles.filter((v) => v.status === 'Maintenance');
    const broken = data.vehicles.filter((v) => v.status === 'Breakdown');
    const attention = [...broken, ...maintenance];
    return {
      sourceMode: 'demo-local',
      text:
        attention.length === 0
          ? `All ${data.vehicles.length} vehicles are operational with none currently under maintenance or broken down.`
          : `${attention.length} vehicle(s) need attention (${maintenance.length} under maintenance, ${broken.length} broken down).`,
      card: {
        title: 'Fleet Maintenance Status',
        metrics: [
          { label: 'Total Fleet', value: String(data.vehicles.length), tone: 'neutral' },
          { label: 'Maintenance', value: String(maintenance.length), tone: 'warning' },
          { label: 'Breakdown', value: String(broken.length), tone: 'danger' },
        ],
        listItems: attention.map((v) => `${v.name} (${v.registrationNumber}) — ${v.status}`),
      },
      links: [
        { label: 'Open Vehicles', to: '/vehicles' },
        { label: 'Vehicle Swap', to: '/vehicles/replace' },
      ],
    };
  }

  // Instructor Completed Lessons (factual, transparent — no unfair ranking)
  if (q.includes('instructor') || q.includes('teacher') || q.includes('trainer')) {
    const sorted = [...snap.instructorRows].sort((a, b) => b.completedLessons - a.completedLessons);
    const leader = sorted[0];
    return {
      sourceMode: 'demo-local',
      text: leader
        ? `For ${range.label}, ${leader.name} completed the highest number of recorded lessons (${leader.completedLessons} completed out of ${leader.totalAssignedLessons} assigned). Full transparent attendance metrics are shown below.`
        : 'No instructor lesson data is available for this date range.',
      table: {
        headers: ['Instructor', 'Assigned', 'Completed', 'Cancelled', 'Rate'],
        rows: sorted.map((r) => [
          r.name,
          String(r.totalAssignedLessons),
          String(r.completedLessons),
          String(r.cancelledLessons),
          `${r.completionRatePct}%`,
        ]),
      },
      links: [{ label: 'Instructor Analytics', to: '/reports' }],
    };
  }

  // Active / Total Learners
  if (q.includes('learner') || q.includes('student') || q.includes('enrollment')) {
    return {
      sourceMode: 'demo-local',
      text: `You have ${snap.overview.activeLearners} active learner(s) out of ${snap.overview.totalLearners} total enrollments (${snap.overview.frozenLearners} frozen/pending freeze, ${snap.overview.completedCourses} completed).`,
      card: {
        title: 'Learner Overview',
        metrics: [
          { label: 'Active Learners', value: String(snap.overview.activeLearners), tone: 'success' },
          { label: 'Total Enrolled', value: String(snap.overview.totalLearners), tone: 'neutral' },
          { label: 'Completed', value: String(snap.overview.completedCourses), tone: 'neutral' },
        ],
        listItems: [
          `New enrollments (${range.label}): ${snap.overview.newEnrollments}`,
          `Course completion rate: ${snap.overview.courseCompletionRatePct}%`,
        ],
      },
      links: [{ label: 'Open Learners', to: '/learners' }],
    };
  }

  // Bookings / Schedule / Lessons
  if (q.includes('booking') || q.includes('lesson') || q.includes('schedule')) {
    return {
      sourceMode: 'demo-local',
      text: `Inside ${range.label}, there are ${snap.overview.totalBookings} booking(s): ${snap.overview.confirmedBookings} confirmed, ${snap.overview.completedBookings} completed, and ${snap.overview.cancelledBookings} cancelled. There are ${snap.overview.upcomingBookings} upcoming lesson(s).`,
      card: {
        title: `Bookings — ${range.label}`,
        metrics: [
          { label: 'Total Bookings', value: String(snap.overview.totalBookings), tone: 'neutral' },
          { label: 'Completed', value: String(snap.overview.completedBookings), tone: 'success' },
          { label: 'Upcoming', value: String(snap.overview.upcomingBookings), tone: 'warning' },
        ],
      },
      links: [{ label: 'Open Bookings', to: '/bookings' }],
    };
  }

  // Licence Expiry
  if (q.includes('licence') || q.includes('license') || q.includes('rto') || q.includes('expir')) {
    const expiring = data.learners
      .map((l) => ({ learner: l, state: computeLicenceExpiryState(l.licence.expiryDate) }))
      .filter((x) => x.state.status !== 'valid')
      .sort((a, b) => a.state.daysRemaining - b.state.daysRemaining);
    return {
      sourceMode: 'demo-local',
      text:
        expiring.length === 0
          ? 'No learner licences are currently expired or expiring within 30 days.'
          : `${expiring.length} learner licence(s) are expired or expiring within 30 days and may need RTO test scheduling.`,
      card: {
        title: 'Licence Expiry Watchlist',
        metrics: [
          { label: 'Attention Needed', value: String(expiring.length), tone: expiring.length > 0 ? 'warning' : 'success' },
        ],
        listItems: expiring.slice(0, 5).map((x) => `${x.learner.name} — expires ${x.learner.licence.expiryDate}`),
      },
      links: [{ label: 'Open Licence & RTO', to: '/licences' }],
    };
  }

  // Suspicious Activity / Review Alerts (Owner only)
  if ((q.includes('suspicious') || q.includes('fraud') || q.includes('alert') || q.includes('review')) && role === 'owner') {
    const pending = data.fraudAlerts.filter(
      (a) => a.reviewStatus === 'Pending Review' || a.reviewStatus === 'Under Investigation',
    );
    return {
      sourceMode: 'demo-local',
      text: `There are ${data.fraudAlerts.length} suspicious activity alert(s) logged for administrative review (${pending.length} currently Pending Review / Under Investigation). These alerts flag patterns for manual check and do not confirm misconduct.`,
      card: {
        title: 'Suspicious Activity Queue',
        metrics: [
          { label: 'Total Logged', value: String(data.fraudAlerts.length), tone: 'neutral' },
          { label: 'Needs Review', value: String(pending.length), tone: pending.length > 0 ? 'warning' : 'success' },
        ],
        listItems: pending.slice(0, 4).map((a) => `${a.alertType} (${a.severity})`),
      },
      links: [{ label: 'Open Review Queue', to: '/fraud-alerts' }],
    };
  }

  // Honest fallback — never fabricate data
  return {
    sourceMode: 'demo-local',
    text:
      role === 'owner'
        ? `I could not match that phrasing to a specific metric. In this demo mode, I answer read-only questions strictly from live FirstGear records for revenue, expenses, profit & loss, learners, pending payments, instructors, vehicles, bookings, course freezes, licences, and suspicious activity alerts.`
        : `I can answer operational read-only questions about active learners, bookings, vehicle maintenance, course freezes, and expiring licences based on your role permissions.`,
    links: [{ label: 'Open Reports', to: '/reports' }],
  };
}

export function describeExpenseCategoryLabel(category: string): string {
  return normalizeExpenseCategory(category as never);
}
