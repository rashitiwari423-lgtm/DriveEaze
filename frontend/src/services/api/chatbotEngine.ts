import type {
  Booking,
  ChatMessage,
  Course,
  Expense,
  Learner,
  LicenceCase,
  Payment,
  UserRole,
  Vehicle,
} from '@/types/domain';
import { daysUntil, formatCurrency, formatDate } from '@/utils/formatters';

interface ChatbotContextData {
  role: UserRole;
  learnerId?: string;
  learners: Learner[];
  courses: Course[];
  bookings: Booking[];
  payments: Payment[];
  expenses: Expense[];
  vehicles: Vehicle[];
  licences: LicenceCase[];
}

export function generateChatbotReply(query: string, ctx: ChatbotContextData): Omit<ChatMessage, 'id' | 'sender' | 'timestamp'> {
  const q = query.toLowerCase().trim();

  // Role guard for learners asking restricted school financials
  if (
    ctx.role === 'LEARNER' &&
    (q.includes('earn') ||
      q.includes('revenue') ||
      q.includes('expense') ||
      q.includes('owe') ||
      q.includes('who has pending') ||
      q.includes('maintenance cost'))
  ) {
    return {
      text: 'School-wide financial figures and other learners’ records are restricted to Owner and Accounting roles. I can help with your own course credits, upcoming lessons, payment balance, or learner’s licence expiry.',
      actionLink: { label: 'Open My Dashboard', to: '/learner-dashboard' },
    };
  }

  if (ctx.role === 'INSTRUCTOR' && (q.includes('earn') || q.includes('revenue') || q.includes('expense'))) {
    return {
      text: 'School revenue and expense reports are restricted to Owner / Admin access. Ask me about today’s assigned lessons, learner skill focus, or vehicle status.',
      actionLink: { label: 'View My Lessons', to: '/instructor-dashboard' },
    };
  }

  // Learner-scoped questions
  if (ctx.role === 'LEARNER') {
    const me = ctx.learners.find((l) => l.id === ctx.learnerId) ?? ctx.learners[0];
    const myLicence = ctx.licences.find((lc) => lc.learnerId === me?.id);
    if (q.includes('freeze') || q.includes('pause')) {
      return {
        text: `You can pause ${me?.courseName ?? 'your course'} from Course Freeze / Resume. Preserved practical credits (${Math.max(0, (me?.purchasedCredits ?? 0) - (me?.completedLessons ?? 0) - (me?.reservedCredits ?? 0))} remaining) stay untouched while paused.`,
        actionLink: { label: 'Request Course Freeze', to: '/course-freeze' },
      };
    }
    if (q.includes('licence') || q.includes('license') || q.includes('expire')) {
      return myLicence?.expiryDate
        ? {
            text: `Your Learner’s Licence (${myLicence.licenceNumber}) is in stage "${myLicence.stage}" and expires on ${formatDate(myLicence.expiryDate)}.`,
            highlights: [
              { label: 'Licence No.', value: myLicence.licenceNumber },
              { label: 'Expiry Date', value: formatDate(myLicence.expiryDate) },
            ],
            actionLink: { label: 'View Licence Status', to: '/licences' },
          }
        : {
            text: 'No verified expiry date is recorded on your licence case yet. Please contact the Licence Desk.',
            actionLink: { label: 'Open Licence Management', to: '/licences' },
          };
    }
    const available = Math.max(0, (me?.purchasedCredits ?? 0) - (me?.completedLessons ?? 0) - (me?.reservedCredits ?? 0));
    return {
      text: `You have completed ${me?.completedLessons ?? 0} of ${me?.totalLessons ?? 0} practical lessons in ${me?.courseName}. ${me?.reservedCredits ?? 0} session(s) are currently booked and ${available} credit(s) remain available to schedule.`,
      highlights: [
        { label: 'Completed', value: `${me?.completedLessons ?? 0} / ${me?.totalLessons ?? 0}` },
        { label: 'Available Credits', value: String(available) },
      ],
      actionLink: { label: 'Open Digital Logbook', to: '/logbook' },
    };
  }

  // Monthly earnings / revenue
  if (q.includes('earn') || q.includes('income') || q.includes('revenue this month')) {
    const collected = ctx.payments.reduce((sum, p) => sum + p.amountPaid, 0);
    const invoiced = ctx.learners.reduce((sum, l) => sum + l.totalFee, 0);
    const pending = Math.max(0, invoiced - collected);
    return {
      text: `For the current active cohort (Asia/Kolkata, through 26 Dec 2026), reconciled collections stand at ${formatCurrency(collected)} against ${formatCurrency(invoiced)} total invoiced course fees.`,
      highlights: [
        { label: 'Collected Receipts', value: formatCurrency(collected) },
        { label: 'Total Invoiced', value: formatCurrency(invoiced) },
        { label: 'Outstanding', value: formatCurrency(pending) },
      ],
      actionLink: { label: 'Open Revenue Reports', to: '/reports' },
    };
  }

  // Total expenses
  if (q.includes('expense') || q.includes('cost') && !q.includes('vehicle')) {
    const totalExp = ctx.expenses.reduce((sum, e) => sum + e.amount, 0);
    const payouts = ctx.expenses.filter((e) => e.category === 'Instructor Payout').reduce((s, e) => s + e.amount, 0);
    const fleet = totalExp - payouts;
    return {
      text: `Recorded operating expenses total ${formatCurrency(totalExp)} across ${ctx.expenses.length} posted vouchers.`,
      highlights: [
        { label: 'Total Expenses', value: formatCurrency(totalExp) },
        { label: 'Instructor Payouts', value: formatCurrency(payouts) },
        { label: 'Fleet & Admin', value: formatCurrency(fleet) },
      ],
      actionLink: { label: 'View Expense Ledger', to: '/expenses' },
    };
  }

  // Highest revenue course
  if (q.includes('which course') || q.includes('highest revenue')) {
    const totals = ctx.courses.map((c) => {
      const rev = ctx.learners
        .filter((l) => l.courseId === c.id)
        .reduce((sum, l) => sum + l.totalFee, 0);
      return { course: c.name, rev, count: ctx.learners.filter((l) => l.courseId === c.id).length };
    });
    totals.sort((a, b) => b.rev - a.rev);
    const top = totals[0];
    return {
      text: `"${top.course}" generated the highest invoiced revenue at ${formatCurrency(top.rev)} across ${top.count} active enrollments.`,
      highlights: totals.slice(0, 3).map((t) => ({
        label: t.course,
        value: formatCurrency(t.rev),
      })),
      actionLink: { label: 'Course Breakdown', to: '/reports' },
    };
  }

  // Pending payments
  if (q.includes('pending payment') || q.includes('owe')) {
    const pendingLearners = ctx.learners.filter((l) => l.totalFee - l.amountPaid > 0);
    const totalPending = pendingLearners.reduce((sum, l) => sum + (l.totalFee - l.amountPaid), 0);
    return {
      text: `${pendingLearners.length} learner(s) currently carry an outstanding fee balance totaling ${formatCurrency(totalPending)}.`,
      highlights: pendingLearners.slice(0, 3).map((l) => ({
        label: l.name,
        value: `${formatCurrency(l.totalFee - l.amountPaid)} due`,
      })),
      actionLink: { label: 'Manage Payments', to: '/payments' },
    };
  }

  // Expiring licences
  if (q.includes('licence') || q.includes('license') || q.includes('expire')) {
    const expiring = ctx.licences.filter((lc) => {
      if (!lc.expiryDate) return false;
      const d = daysUntil(lc.expiryDate);
      return d <= 30;
    });
    return {
      text: `${expiring.length} licence case(s) are expired or expiring within 30 days.`,
      highlights: expiring.map((lc) => {
        const d = daysUntil(lc.expiryDate!);
        return {
          label: lc.learnerName,
          value: d < 0 ? `Expired ${Math.abs(d)}d ago` : `${d}d left (${formatDate(lc.expiryDate!)})`,
        };
      }),
      actionLink: { label: 'Open Licence Desk', to: '/licences' },
    };
  }

  // Vehicle maintenance cost
  if (q.includes('vehicle') || q.includes('maintenance')) {
    const sorted = [...ctx.vehicles].sort((a, b) => b.monthlyExpense - a.monthlyExpense);
    const top = sorted[0];
    return {
      text: `${top.name} (${top.registrationNumber}) has the highest monthly operating & maintenance spend at ${formatCurrency(top.monthlyExpense)}.`,
      highlights: sorted.slice(0, 3).map((v) => ({
        label: v.code,
        value: formatCurrency(v.monthlyExpense),
      })),
      actionLink: { label: 'Open Fleet & Vehicles', to: '/vehicles' },
    };
  }

  return {
    text: 'I can answer operational and financial questions using verified FirstGear data—such as monthly revenue, operating expenses, top-earning courses, pending fee balances, expiring licences, or highest-cost vehicles. Pick a suggested prompt or ask directly.',
  };
}
