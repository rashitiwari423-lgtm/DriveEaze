import React from 'react';
import { Printer, Receipt, FileText } from 'lucide-react';
import { Button, Modal, StatusLabel } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { Payment } from '../../types';
import { TODAY_ISO } from '../../services/mockData';
import {
  DEFAULT_INVOICE_TAX,
  computeEffectivePaymentStatus,
  formatCurrency,
  formatShortDate,
} from '../../utils/domain';
import { computeLearnerFinanceForEnrollment, getPaymentStatusTone } from './paymentShared';

interface InvoiceReceiptModalProps {
  payment: Payment | null;
  mode: 'invoice' | 'receipt';
  onSwitchMode: (mode: 'invoice' | 'receipt') => void;
  onClose: () => void;
}

export const InvoiceReceiptModal: React.FC<InvoiceReceiptModalProps> = ({
  payment,
  mode,
  onSwitchMode,
  onClose,
}) => {
  const { learners, courses, payments, settings } = useApp();

  if (!payment) return null;

  const learner = learners.find((l) => l.id === payment.learnerId);
  const course = courses.find((c) => c.id === payment.courseId);
  const taxSettings = settings.invoiceTax ?? DEFAULT_INVOICE_TAX;
  const effStatus = computeEffectivePaymentStatus(payment, TODAY_ISO);
  const fin = learner
    ? computeLearnerFinanceForEnrollment(learner, payments, course, taxSettings, TODAY_ISO)
    : null;

  const isReceipt = mode === 'receipt';

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title={isReceipt ? 'Payment Receipt' : 'Course Invoice'}
      subtitle={`${isReceipt ? payment.receiptNumber ?? `RCP-${payment.invoiceNumber}` : payment.invoiceNumber} · ${learner?.name ?? 'Learner'}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="fg-no-print flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-[#F0EBDD] p-1">
            <button
              type="button"
              onClick={() => onSwitchMode('invoice')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                !isReceipt ? 'bg-white text-[#29242F] shadow-sm' : 'text-[#6A6370] hover:text-[#29242F]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Invoice
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('receipt')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                isReceipt ? 'bg-white text-[#29242F] shadow-sm' : 'text-[#6A6370] hover:text-[#29242F]'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" /> Receipt
            </button>
          </div>

          <Button variant="purple" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print / Save as PDF
          </Button>
        </div>

        {/* Printable sheet */}
        <div className="fg-print-sheet rounded-2xl border border-[#EAE5DC] bg-white p-6 text-[#29242F]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE5DC] pb-4">
            <div>
              <p className="font-display text-lg font-bold tracking-tight text-[#49365F]">
                {settings.schoolName}
              </p>
              <p className="mt-0.5 text-xs text-[#6A6370]">{settings.address}</p>
              <p className="text-xs text-[#6A6370]">
                {settings.phone} · {settings.email}
              </p>
              {taxSettings.schoolGstinOrRegNo && (
                <p className="mt-0.5 text-xs font-medium text-[#49365F]">
                  Reg / GSTIN: {taxSettings.schoolGstinOrRegNo}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#77717B]">
                {isReceipt ? 'Payment Receipt' : 'Tax / Fee Invoice'}
              </p>
              <p className="font-display text-lg font-bold tabular-nums text-[#29242F]">
                {isReceipt ? payment.receiptNumber ?? `RCP-${payment.invoiceNumber}` : payment.invoiceNumber}
              </p>
              <p className="mt-0.5 text-xs text-[#77717B]">
                Issued: {formatShortDate(payment.date)}
              </p>
              <div className="mt-1.5 flex justify-end">
                <StatusLabel label={effStatus} tone={getPaymentStatusTone(effStatus)} />
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl bg-[#FAF7ED] p-3.5">
              <p className="font-semibold text-[#6E6774]">Billed To (Learner)</p>
              <p className="mt-1 font-display text-sm font-bold text-[#29242F]">
                {learner?.name ?? 'Unknown Learner'}
              </p>
              <p className="text-[#5B5560]">ID: {learner?.learnerCode ?? payment.learnerId}</p>
              {learner?.phone && <p className="text-[#5B5560]">{learner.phone}</p>}
              {learner?.email && <p className="text-[#5B5560]">{learner.email}</p>}
            </div>
            <div className="rounded-xl bg-[#FAF7ED] p-3.5">
              <p className="font-semibold text-[#6E6774]">Enrollment & Reference</p>
              <p className="mt-1 font-display text-sm font-bold text-[#29242F]">
                {learner?.enrolledCourseName ?? course?.name ?? 'Driving Course'}
              </p>
              <p className="text-[#5B5560]">
                Enrollment: {payment.enrollmentId ?? `ENR-${learner?.learnerCode ?? payment.learnerId}`}
              </p>
              <p className="text-[#5B5560]">Method: {payment.method}</p>
              <p className="text-[#5B5560]">Reference: {payment.reference}</p>
            </div>
          </div>

          {!isReceipt ? (
            <div className="mt-5 overflow-hidden rounded-xl border border-[#EAE5DC]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7ED] text-[#6E6774]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Description</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1ECE2]">
                  {fin && (
                    <>
                      <tr>
                        <td className="px-4 py-2.5">
                          Agreed Course Fee — {learner?.enrolledCourseName ?? course?.name ?? 'Driving Course'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                          {formatCurrency(fin.agreedCourseFee)}
                        </td>
                      </tr>
                      {fin.discount > 0 && (
                        <tr>
                          <td className="px-4 py-2.5 text-[#22664E]">Course Discount</td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-medium text-[#22664E]">
                            - {formatCurrency(fin.discount)}
                          </td>
                        </tr>
                      )}
                      {taxSettings.taxEnabled && fin.taxAmount > 0 && (
                        <tr>
                          <td className="px-4 py-2.5">
                            {taxSettings.taxLabel} ({taxSettings.taxRatePercent}%)
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                            {formatCurrency(fin.taxAmount)}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-[#FAF7ED]/60 font-semibold">
                        <td className="px-4 py-2.5">Total Course Payable</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {formatCurrency(fin.finalPayable)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 text-[#22664E]">Total Paid to Date</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#22664E]">
                          {formatCurrency(fin.paid)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold text-[#9C3B36]">Remaining Balance</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-bold text-[#9C3B36]">
                          {formatCurrency(fin.balance)}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-[#DFF2EB] bg-[#DFF2EB]/35 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#22664E]">Receipt Entry Amount</p>
                  <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#29242F]">
                    {formatCurrency(payment.amount)}
                  </p>
                </div>
                <div className="text-right text-xs text-[#5B5560]">
                  <p>Date: {formatShortDate(payment.date)}</p>
                  <p>Method: {payment.method}</p>
                  <p>Invoice Ref: {payment.invoiceNumber}</p>
                </div>
              </div>
              {payment.refundedAmount && payment.refundedAmount > 0 ? (
                <p className="mt-3 rounded-lg bg-[#EDE6F5] px-3 py-2 text-xs text-[#49365F]">
                  Refund recorded: {formatCurrency(payment.refundedAmount)}
                  {payment.refundReason ? ` — ${payment.refundReason}` : ''}
                </p>
              ) : null}
            </div>
          )}

          {payment.notes && (
            <p className="mt-4 text-xs text-[#5B5560]">
              <strong className="font-semibold text-[#29242F]">Notes:</strong> {payment.notes}
            </p>
          )}

          <div className="mt-5 border-t border-dashed border-[#D8D1C4] pt-3 text-[11px] text-[#77717B]">
            <p className="font-semibold text-[#49365F]">Mock / Demo Record Notice</p>
            <p className="mt-0.5">
              {taxSettings.invoiceFooterNote}
            </p>
            <p className="mt-1">
              Recorded manually inside FirstGear frontend demo state. Use your browser&apos;s Print dialog to save as PDF.
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
};
