import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, InputField, Modal, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { Payment } from '../../types';
import { formatCurrency } from '../../utils/domain';

interface RefundPaymentModalProps {
  payment: Payment | null;
  onClose: () => void;
}

export const RefundPaymentModal: React.FC<RefundPaymentModalProps> = ({ payment, onClose }) => {
  const { learners, refundPayment } = useApp();
  const [refundAmount, setRefundAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!payment) return;
    const refundable = Math.max(0, payment.amount - (payment.refundedAmount ?? 0));
    setRefundAmount(String(refundable));
    setReason('');
    setError('');
  }, [payment]);

  if (!payment) return null;

  const learner = learners.find((l) => l.id === payment.learnerId);
  const maxRefundable = Math.max(0, payment.amount - (payment.refundedAmount ?? 0));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = Number(refundAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a refund amount greater than zero.');
      return;
    }
    if (amt > maxRefundable) {
      setError(`Refund cannot exceed ${formatCurrency(maxRefundable)}.`);
      return;
    }
    if (!reason.trim()) {
      setError('Please provide a reason for the refund.');
      return;
    }
    const res = refundPayment(payment.id, { refundAmount: amt, reason: reason.trim() });
    if (!res.ok) {
      setError(res.error ?? 'Unable to record refund.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title="Record Refund"
      subtitle={`${payment.invoiceNumber} · ${learner?.name ?? 'Learner'}`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FCECD2] bg-[#FCECD2]/55 p-3 text-xs text-[#8F5B0F]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Owner-only mock ledger adjustment. This does not initiate any real bank or UPI refund transfer.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#EAE5DC] bg-white p-3 text-xs">
          <div>
            <p className="text-[#77717B]">Original Amount</p>
            <p className="mt-0.5 font-display font-bold tabular-nums text-[#29242F]">
              {formatCurrency(payment.amount)}
            </p>
          </div>
          <div>
            <p className="text-[#77717B]">Max Refundable</p>
            <p className="mt-0.5 font-display font-bold tabular-nums text-[#49365F]">
              {formatCurrency(maxRefundable)}
            </p>
          </div>
        </div>

        <InputField
          label="Refund Amount (INR ₹)"
          type="number"
          min="1"
          max={maxRefundable}
          step="1"
          value={refundAmount}
          onChange={(e) => setRefundAmount(e.target.value)}
          required
        />

        <TextareaField
          label="Refund Reason"
          placeholder="e.g. Course withdrawal adjustment, duplicate entry reversal"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />

        {error && (
          <p className="rounded-lg bg-[#FAE2E0] px-3 py-2 text-xs font-medium text-[#9C3B36]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger">
            Record Refund
          </Button>
        </div>
      </form>
    </Modal>
  );
};
