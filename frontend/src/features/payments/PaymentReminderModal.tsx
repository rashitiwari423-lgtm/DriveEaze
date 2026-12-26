import React, { useEffect, useState } from 'react';
import { Bell, Info } from 'lucide-react';
import { Button, Modal, SelectField, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { PaymentReminderChannel, PaymentReminderStatus } from '../../types';
import { TODAY_ISO } from '../../services/mockData';
import { formatCurrency, formatShortDate } from '../../utils/domain';
import {
  REMINDER_CHANNEL_OPTIONS,
  buildReminderMessagePreview,
  computeLearnerFinanceForEnrollment,
} from './paymentShared';

interface PaymentReminderModalProps {
  open: boolean;
  onClose: () => void;
  defaultLearnerId?: string;
}

export const PaymentReminderModal: React.FC<PaymentReminderModalProps> = ({
  open,
  onClose,
  defaultLearnerId,
}) => {
  const { learners, courses, payments, settings, createPaymentReminder } = useApp();
  const [learnerId, setLearnerId] = useState(defaultLearnerId || '');
  const [channel, setChannel] = useState<PaymentReminderChannel>('WhatsApp Preview');
  const [status, setStatus] = useState<PaymentReminderStatus>('Logged (Mock Sent)');
  const [messagePreview, setMessagePreview] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const openBalanceLearners = learners.filter((l) => {
    const c = courses.find((crs) => crs.id === l.courseId);
    const fin = computeLearnerFinanceForEnrollment(l, payments, c, settings.invoiceTax, TODAY_ISO);
    return fin.balance > 0;
  });

  const list = openBalanceLearners.length > 0 ? openBalanceLearners : learners;

  useEffect(() => {
    if (!open) return;
    const nextId = defaultLearnerId || list[0]?.id || '';
    setLearnerId(nextId);
    setChannel('WhatsApp Preview');
    setStatus('Logged (Mock Sent)');
    setNotes('');
    setError('');
    const lrn = learners.find((l) => l.id === nextId);
    const crs = courses.find((c) => c.id === lrn?.courseId);
    if (lrn) {
      const fin = computeLearnerFinanceForEnrollment(lrn, payments, crs, settings.invoiceTax, TODAY_ISO);
      setMessagePreview(
        buildReminderMessagePreview({
          learnerName: lrn.name,
          schoolName: settings.schoolName,
          balance: fin.balance,
          courseName: lrn.enrolledCourseName ?? crs?.name,
          dueDate: lrn.feeDueDate,
          currency: settings.currency,
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultLearnerId]);

  const selectedLearner = learners.find((l) => l.id === learnerId);
  const selectedCourse = courses.find((c) => c.id === selectedLearner?.courseId);
  const fin = selectedLearner
    ? computeLearnerFinanceForEnrollment(selectedLearner, payments, selectedCourse, settings.invoiceTax, TODAY_ISO)
    : null;

  const handleLearnerChange = (nextId: string) => {
    setLearnerId(nextId);
    const lrn = learners.find((l) => l.id === nextId);
    const crs = courses.find((c) => c.id === lrn?.courseId);
    if (lrn) {
      const nextFin = computeLearnerFinanceForEnrollment(lrn, payments, crs, settings.invoiceTax, TODAY_ISO);
      setMessagePreview(
        buildReminderMessagePreview({
          learnerName: lrn.name,
          schoolName: settings.schoolName,
          balance: nextFin.balance,
          courseName: lrn.enrolledCourseName ?? crs?.name,
          dueDate: lrn.feeDueDate,
          currency: settings.currency,
        }),
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedLearner || !fin) {
      setError('Select a learner first.');
      return;
    }
    if (!messagePreview.trim()) {
      setError('Reminder message preview cannot be empty.');
      return;
    }
    const latestOpenPayment = payments.find(
      (p) => p.learnerId === selectedLearner.id && (p.status === 'Pending' || p.status === 'Overdue'),
    );
    const res = createPaymentReminder({
      learnerId: selectedLearner.id,
      paymentId: latestOpenPayment?.id,
      outstandingBalance: fin.balance,
      dueDate: selectedLearner.feeDueDate ?? latestOpenPayment?.dueDate,
      channel,
      messagePreview: messagePreview.trim(),
      status,
      notes: notes.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error ?? 'Failed to save reminder preview.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Payment Reminder"
      subtitle="Frontend preview log only"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-[#DFECF6] bg-[#DFECF6]/45 p-3 text-xs text-[#2C5B7D]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong className="font-semibold">Preview Only:</strong> No real SMS, WhatsApp, or email message is sent. Saving logs a mock reminder record in your demo history.
          </p>
        </div>

        <SelectField
          label="Learner"
          value={learnerId}
          disabled={Boolean(defaultLearnerId)}
          onChange={(e) => handleLearnerChange(e.target.value)}
          options={list.map((l) => {
            const c = courses.find((crs) => crs.id === l.courseId);
            const f = computeLearnerFinanceForEnrollment(l, payments, c, settings.invoiceTax, TODAY_ISO);
            return {
              value: l.id,
              label: `${l.name} — Balance ${formatCurrency(f.balance)}`,
            };
          })}
        />

        {fin && selectedLearner && (
          <div className="flex items-center justify-between rounded-xl border border-[#EAE5DC] bg-white px-4 py-3 text-xs">
            <div>
              <p className="font-semibold text-[#29242F]">Outstanding Balance</p>
              <p className="text-[#77717B]">
                Due: {selectedLearner.feeDueDate ? formatShortDate(selectedLearner.feeDueDate) : 'Not set'}
              </p>
            </div>
            <p className="font-display text-lg font-bold tabular-nums text-[#9C3B36]">
              {formatCurrency(fin.balance)}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SelectField
            label="Channel Preview"
            value={channel}
            onChange={(e) => setChannel(e.target.value as PaymentReminderChannel)}
            options={REMINDER_CHANNEL_OPTIONS}
          />
          <SelectField
            label="Initial Log Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as PaymentReminderStatus)}
            options={[
              { label: 'Draft', value: 'Draft' },
              { label: 'Logged (Mock Sent)', value: 'Logged (Mock Sent)' },
            ]}
          />
        </div>

        <TextareaField
          label="Message Preview"
          rows={4}
          value={messagePreview}
          onChange={(e) => setMessagePreview(e.target.value)}
          required
        />

        <TextareaField
          label="Internal Follow-up Notes (optional)"
          rows={2}
          placeholder="e.g. Learner requested reminder before weekend"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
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
          <Button type="submit" variant="primary">
            <Bell className="h-3.5 w-3.5" />
            Save Reminder Preview
          </Button>
        </div>
      </form>
    </Modal>
  );
};
