import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { Button, InputField, Modal, StatusLabel, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { FreezeHistoryEntry, Learner } from '../../types';
import { TODAY_ISO } from '../../services/mockData';
import {
  DEFAULT_FREEZE_POLICY,
  computeFreezeDurationDays,
  formatShortDate,
  formatTime12h,
  getUpcomingBookingsDuringFreeze,
} from '../../utils/domain';
import { getFreezeStatusTone } from './paymentShared';

interface FreezeDecisionModalProps {
  open: boolean;
  learner: Learner | null;
  entry: FreezeHistoryEntry | null;
  mode: 'freeze' | 'resume';
  initialDecision?: 'Approved' | 'Rejected';
  onClose: () => void;
}

export const FreezeDecisionModal: React.FC<FreezeDecisionModalProps> = ({
  open,
  learner,
  entry,
  mode,
  initialDecision = 'Approved',
  onClose,
}) => {
  const { bookings, settings, decideCourseFreeze, decideCourseResume } = useApp();
  const policy = settings.freezePolicy ?? DEFAULT_FREEZE_POLICY;

  const [decision, setDecision] = useState<'Approved' | 'Rejected'>(initialDecision);
  const [effectiveDate, setEffectiveDate] = useState(TODAY_ISO);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !entry) return;
    setDecision(initialDecision);
    setEffectiveDate(mode === 'freeze' ? entry.startDate : TODAY_ISO);
    setRemarks('');
    setError('');
  }, [open, entry, mode, initialDecision]);

  const affectedBookings = useMemo(() => {
    if (!learner || !entry || mode !== 'freeze') return [];
    return getUpcomingBookingsDuringFreeze(learner.id, bookings, effectiveDate || entry.startDate, entry.expectedResumeDate);
  }, [learner, entry, mode, bookings, effectiveDate]);

  if (!learner || !entry) return null;

  const durationDays = computeFreezeDurationDays(entry.startDate, entry.expectedResumeDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const note = remarks.trim() || (decision === 'Approved' ? 'Approved by owner.' : 'Rejected by owner.');
    const res =
      mode === 'freeze'
        ? decideCourseFreeze(learner.id, entry.id, decision, note, decision === 'Approved' ? effectiveDate : undefined)
        : decideCourseResume(learner.id, entry.id, decision, note, decision === 'Approved' ? effectiveDate : undefined);

    if (!res.ok) {
      setError(res.error ?? 'Action could not be completed.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'freeze' ? 'Review Freeze Request' : 'Review Course Resume'}
      subtitle={`${learner.name} · ${learner.enrolledCourseName ?? 'Course'}`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#29242F]">
              {entry.reasonCategory ?? 'General'} Freeze Request
            </span>
            <StatusLabel label={entry.status} tone={getFreezeStatusTone(entry.status)} />
          </div>
          <p className="text-[#5B5560]">{entry.reason}</p>
          <p className="text-[#77717B]">
            Period: {formatShortDate(entry.startDate)} → {formatShortDate(entry.expectedResumeDate)} ({durationDays} days)
          </p>
          {entry.supportingDocumentName && (
            <p className="text-[#49365F]">
              Attachment metadata: {entry.supportingDocumentName} {entry.supportingDocumentSize ? `(${entry.supportingDocumentSize})` : ''}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDecision('Approved')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
              decision === 'Approved'
                ? 'border-[#3D9877] bg-[#DFF2EB] text-[#22664E]'
                : 'border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            Approve {mode === 'freeze' ? 'Freeze' : 'Resume'}
          </button>
          <button
            type="button"
            onClick={() => setDecision('Rejected')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
              decision === 'Rejected'
                ? 'border-[#D66B65] bg-[#FAE2E0] text-[#9C3B36]'
                : 'border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED]'
            }`}
          >
            <XCircle className="h-4 w-4" />
            Reject
          </button>
        </div>

        {decision === 'Approved' && mode === 'freeze' && (
          <>
            <InputField
              label="Effective Freeze Start Date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
            />
            <div className="rounded-xl border border-[#EDE6F5] bg-[#EDE6F5]/45 p-3 text-xs text-[#49365F]">
              <p className="font-semibold flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5" /> Policy Snapshot Applied
              </p>
              <ul className="mt-1 space-y-0.5 text-[11px] text-[#5B5560]">
                <li>• Completed lessons, payment history &amp; agreed fee remain preserved.</li>
                <li>• Auto-refund: <strong>{policy.autoRefundOnFreeze ? 'Enabled' : 'No (manual owner action only)'}</strong></li>
                <li>• Pending fee waiver: <strong>{policy.waivePendingFeesOnFreeze ? 'Enabled' : 'No'}</strong></li>
                <li>• Auto-extend validity: <strong>{policy.autoExtendValidityOnFreeze ? 'Enabled' : 'No'}</strong></li>
              </ul>
            </div>
            {affectedBookings.length > 0 && (
              <div className="rounded-xl border border-[#FCECD2] bg-[#FCECD2]/55 p-3 text-xs text-[#8F5B0F]">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {affectedBookings.length} upcoming booking{affectedBookings.length > 1 ? 's' : ''} require manual review
                </p>
                <p className="mt-1">Approving will NOT auto-cancel or delete bookings.</p>
                <ul className="mt-1 space-y-0.5 text-[11px]">
                  {affectedBookings.slice(0, 4).map((b) => (
                    <li key={b.id}>
                      • {formatShortDate(b.date)} · {formatTime12h(b.startTime)} ({b.bookingCode ?? b.id})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {decision === 'Approved' && mode === 'resume' && (
          <InputField
            label="Actual Resume Date"
            type="date"
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
            required
          />
        )}

        <TextareaField
          label="Owner / Admin Remarks"
          placeholder={
            decision === 'Approved'
              ? 'Confirmation note and any booking reschedule reminders'
              : 'Explain clearly why this request is rejected'
          }
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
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
          <Button type="submit" variant={decision === 'Approved' ? 'primary' : 'danger'}>
            Confirm {decision === 'Approved' ? 'Approval' : 'Rejection'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
