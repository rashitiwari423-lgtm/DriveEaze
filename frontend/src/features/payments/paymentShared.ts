import type {
  Course,
  FreezeHistoryEntry,
  InvoiceTaxSettings,
  Learner,
  Payment,
  PaymentMethod,
  PaymentReminderChannel,
  PaymentReminderStatus,
  PaymentStatus,
} from '../../types';
import type { StatusTone } from '../../components/common/UI';
import {
  DEFAULT_INVOICE_TAX,
  FREEZE_REASON_CATEGORIES,
  PAYMENT_METHODS,
  computeCourseEffectiveFee,
  computeLearnerFinance,
  formatCurrency,
  formatShortDate,
} from '../../utils/domain';

export function computeLearnerFinanceForEnrollment(
  learner: Learner,
  payments: Payment[],
  course?: Course,
  invoiceTax?: InvoiceTaxSettings,
  referenceDateIso = '2026-12-25',
) {
  const tax = invoiceTax ?? DEFAULT_INVOICE_TAX;
  const effectiveFee = course ? computeCourseEffectiveFee(course, learner) : (learner.agreedCourseFee ?? 0);
  return computeLearnerFinance(payments, learner.id, effectiveFee, {
    discount: learner.courseDiscount,
    taxEnabled: tax.taxEnabled,
    taxRatePercent: tax.taxRatePercent,
    dueDate: learner.feeDueDate,
    referenceDateIso,
  });
}

export function getPaymentStatusTone(status: PaymentStatus): StatusTone {
  switch (status) {
    case 'Paid':
      return 'success';
    case 'Partially Paid':
      return 'warning';
    case 'Overdue':
      return 'danger';
    case 'Refunded':
      return 'purple';
    case 'Pending':
    default:
      return 'info';
  }
}

export function getFreezeStatusTone(status: FreezeHistoryEntry['status']): StatusTone {
  switch (status) {
    case 'Approved':
      return 'info';
    case 'Pending':
      return 'warning';
    case 'Resume Requested':
      return 'purple';
    case 'Rejected':
      return 'danger';
    case 'Resumed':
    default:
      return 'success';
  }
}

export function getReminderStatusTone(status: PaymentReminderStatus): StatusTone {
  switch (status) {
    case 'Resolved':
      return 'success';
    case 'Acknowledged':
      return 'purple';
    case 'Logged (Mock Sent)':
      return 'info';
    case 'Draft':
    default:
      return 'warning';
  }
}

export const METHOD_OPTIONS: { label: string; value: PaymentMethod }[] = PAYMENT_METHODS.map((m) => ({
  label: m,
  value: m,
}));

export const FREEZE_CATEGORY_OPTIONS = FREEZE_REASON_CATEGORIES.map((c) => ({
  label: c,
  value: c,
}));

export const REMINDER_CHANNEL_OPTIONS: { label: string; value: PaymentReminderChannel }[] = [
  { label: 'WhatsApp Preview', value: 'WhatsApp Preview' },
  { label: 'Email Preview', value: 'Email Preview' },
  { label: 'SMS Preview', value: 'SMS Preview' },
  { label: 'In-App Preview', value: 'In-App Preview' },
];

export const REMINDER_STATUS_OPTIONS: { label: string; value: PaymentReminderStatus }[] = [
  { label: 'Draft', value: 'Draft' },
  { label: 'Logged (Mock Sent)', value: 'Logged (Mock Sent)' },
  { label: 'Acknowledged', value: 'Acknowledged' },
  { label: 'Resolved', value: 'Resolved' },
];

export function buildReminderMessagePreview(params: {
  learnerName: string;
  schoolName: string;
  balance: number;
  courseName?: string;
  dueDate?: string;
  currency?: string;
}): string {
  const dueText = params.dueDate ? ` by ${formatShortDate(params.dueDate)}` : '';
  const courseText = params.courseName ? ` for ${params.courseName}` : '';
  return `Hello ${params.learnerName}, this is a friendly fee reminder from ${params.schoolName}. Your remaining balance${courseText} is ${formatCurrency(params.balance, params.currency ?? 'INR')}${dueText}. Please contact the front desk or share your payment reference once completed. (Demo preview — no external message sent.)`;
}
