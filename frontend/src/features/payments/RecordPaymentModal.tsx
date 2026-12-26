import React, { useEffect, useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { Button, InputField, Modal, SelectField, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { PaymentMethod, PaymentStatus } from '../../types';
import { TODAY_ISO } from '../../services/mockData';
import { formatCurrency } from '../../utils/domain';
import { METHOD_OPTIONS, computeLearnerFinanceForEnrollment } from './paymentShared';

interface RecordPaymentModalProps {
  open: boolean;
  onClose: () => void;
  defaultLearnerId?: string;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  open,
  onClose,
  defaultLearnerId,
}) => {
  const { learners, courses, payments, settings, recordPayment } = useApp();
  const activeLearnerId = defaultLearnerId || learners[0]?.id || '';

  const [learnerId, setLearnerId] = useState(activeLearnerId);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(TODAY_ISO);
  const [dueDate, setDueDate] = useState('2027-01-10');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [status, setStatus] = useState<PaymentStatus>('Paid');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const nextId = defaultLearnerId || learners[0]?.id || '';
    setLearnerId(nextId);
    const learner = learners.find((l) => l.id === nextId);
    const course = courses.find((c) => c.id === learner?.courseId);
    if (learner) {
      const fin = computeLearnerFinanceForEnrollment(learner, payments, course, settings.invoiceTax, TODAY_ISO);
      setAmount(fin.balance > 0 ? String(Math.round(fin.balance)) : '');
    } else {
      setAmount('');
    }
    setDate(TODAY_ISO);
    setDueDate('2027-01-10');
    setMethod('UPI');
    setStatus('Paid');
    setReference('');
    setNotes('');
    setError('');
  }, [open, defaultLearnerId, learners, courses, payments, settings.invoiceTax]);

  const selectedLearner = useMemo(
    () => learners.find((l) => l.id === learnerId),
    [learners, learnerId],
  );
  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedLearner?.courseId),
    [courses, selectedLearner],
  );
  const finance = useMemo(
    () =>
      selectedLearner
        ? computeLearnerFinanceForEnrollment(selectedLearner, payments, selectedCourse, settings.invoiceTax, TODAY_ISO)
        : null,
    [selectedLearner, payments, selectedCourse, settings.invoiceTax],
  );

  const handleLearnerChange = (nextId: string) => {
    setLearnerId(nextId);
    setError('');
    const lrn = learners.find((l) => l.id === nextId);
    const crs = courses.find((c) => c.id === lrn?.courseId);
    if (lrn) {
      const fin = computeLearnerFinanceForEnrollment(lrn, payments, crs, settings.invoiceTax, TODAY_ISO);
      setAmount(fin.balance > 0 ? String(Math.round(fin.balance)) : '');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedLearner) {
      setError('Please select a learner.');
      return;
    }
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    const res = recordPayment({
      learnerId: selectedLearner.id,
      courseId: selectedLearner.courseId,
      enrollmentId: `ENR-${selectedLearner.learnerCode ?? selectedLearner.id}`,
      amount: parsed,
      date,
      dueDate: status === 'Pending' || status === 'Overdue' ? dueDate : undefined,
      method,
      status,
      reference: reference.trim() || `DEMO-${method.toUpperCase().replace(/\s+/g, '')}-${Date.now().toString().slice(-5)}`,
      notes: notes.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not record payment.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Payment"
      subtitle="Manual school ledger entry (INR)"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-[#DFECF6] bg-[#DFECF6]/45 p-3 text-xs text-[#2C5B7D]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong className="font-semibold">Mock / Demo Record:</strong> Manually recorded entries do not charge any real UPI, card, or bank payment gateway. An invoice and receipt preview will be generated for demonstration.
          </p>
        </div>

        <SelectField
          label="Learner & Enrollment"
          value={learnerId}
          disabled={Boolean(defaultLearnerId)}
          onChange={(e) => handleLearnerChange(e.target.value)}
          options={learners.map((l) => {
            const c = courses.find((crs) => crs.id === l.courseId);
            return {
              value: l.id,
              label: `${l.name} (${l.learnerCode ?? l.id}) — ${c?.name ?? 'Course'}`,
            };
          })}
        />

        {finance && selectedLearner && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-[#EAE5DC] bg-white p-3 text-xs">
            <div>
              <p className="text-[#77717B]">Final Payable</p>
              <p className="mt-0.5 font-display font-bold tabular-nums text-[#29242F]">
                {formatCurrency(finance.finalPayable)}
              </p>
            </div>
            <div>
              <p className="text-[#77717B]">Total Paid</p>
              <p className="mt-0.5 font-display font-bold tabular-nums text-[#22664E]">
                {formatCurrency(finance.paid)}
              </p>
            </div>
            <div>
              <p className="text-[#77717B]">Remaining</p>
              <p className="mt-0.5 font-display font-bold tabular-nums text-[#9C3B36]">
                {formatCurrency(finance.balance)}
              </p>
            </div>
            <div>
              <p className="text-[#77717B]">Current Status</p>
              <p className="mt-0.5 font-semibold text-[#49365F]">{finance.status}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InputField
            label="Amount (INR ₹)"
            type="number"
            min="1"
            step="1"
            placeholder="e.g. 2500"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <SelectField
            label="Payment Method"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            options={METHOD_OPTIONS}
          />
          <InputField
            label="Payment / Entry Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          <SelectField
            label="Payment Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as PaymentStatus)}
            options={[
              { label: 'Paid', value: 'Paid' },
              { label: 'Partially Paid', value: 'Partially Paid' },
              { label: 'Pending', value: 'Pending' },
            ]}
          />
        </div>

        {(status === 'Pending' || status === 'Overdue') && (
          <InputField
            label="Fee Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        )}

        <InputField
          label="Reference / Transaction ID (optional)"
          placeholder="e.g. UPI-REF-44219 or Cash Desk Receipt"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />

        <TextareaField
          label="Notes (optional)"
          placeholder="Installment details, discount note, or payer name"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        {error && (
          <p className="rounded-lg bg-[#FAE2E0] px-3 py-2 text-xs font-medium text-[#9C3B36]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save Demo Record
          </Button>
        </div>
      </form>
    </Modal>
  );
};
