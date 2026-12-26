import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FileUp, Info, Snowflake } from 'lucide-react';
import { Button, InputField, Modal, SelectField, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { FreezeReasonCategory } from '../../types';
import { TODAY_ISO } from '../../services/mockData';
import {
  DEFAULT_FREEZE_POLICY,
  computeFreezeDurationDays,
  formatShortDate,
  formatTime12h,
  getUpcomingBookingsDuringFreeze,
} from '../../utils/domain';
import { FREEZE_CATEGORY_OPTIONS } from './paymentShared';

interface FreezeRequestModalProps {
  open: boolean;
  onClose: () => void;
  defaultLearnerId?: string;
}

export const FreezeRequestModal: React.FC<FreezeRequestModalProps> = ({
  open,
  onClose,
  defaultLearnerId,
}) => {
  const { role, currentUser, learners, bookings, settings, requestCourseFreeze } = useApp();
  const policy = settings.freezePolicy ?? DEFAULT_FREEZE_POLICY;

  const eligibleLearners = useMemo(() => {
    if (role === 'learner') {
      return learners.filter((l) => l.id === currentUser.id);
    }
    return learners.filter((l) => l.courseStatus === 'Active');
  }, [learners, role, currentUser.id]);

  const [learnerId, setLearnerId] = useState(defaultLearnerId || '');
  const [reasonCategory, setReasonCategory] = useState<FreezeReasonCategory>('Personal');
  const [startDate, setStartDate] = useState('2026-12-28');
  const [expectedResumeDate, setExpectedResumeDate] = useState('2027-01-12');
  const [reason, setReason] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [docName, setDocName] = useState('');
  const [docSize, setDocSize] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const nextId = defaultLearnerId || eligibleLearners[0]?.id || learners[0]?.id || '';
    setLearnerId(nextId);
    setReasonCategory('Personal');
    setStartDate('2026-12-28');
    setExpectedResumeDate('2027-01-12');
    setReason('');
    setAdditionalNotes('');
    setDocName('');
    setDocSize('');
    setError('');
  }, [open, defaultLearnerId, eligibleLearners, learners]);

  const selectedLearner = learners.find((l) => l.id === learnerId);
  const durationDays = computeFreezeDurationDays(startDate, expectedResumeDate);
  const exceedsMax = policy.maxFreezeDays > 0 && durationDays > policy.maxFreezeDays;

  const affectedBookings = useMemo(
    () =>
      selectedLearner
        ? getUpcomingBookingsDuringFreeze(selectedLearner.id, bookings, startDate, expectedResumeDate)
        : [],
    [selectedLearner, bookings, startDate, expectedResumeDate],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setDocName('');
      setDocSize('');
      return;
    }
    setDocName(file.name);
    setDocSize(`${Math.max(1, Math.round(file.size / 1024))} KB`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedLearner) {
      setError('Select a learner enrollment.');
      return;
    }
    if (!reason.trim()) {
      setError('Please enter the reason for requesting a course freeze.');
      return;
    }
    const res = requestCourseFreeze(selectedLearner.id, {
      startDate,
      expectedResumeDate,
      reason: reason.trim(),
      reasonCategory,
      additionalNotes: additionalNotes.trim() || undefined,
      supportingDocumentName: docName || undefined,
      supportingDocumentSize: docSize || undefined,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not submit freeze request.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Submit Course Freeze Request"
      subtitle="Request a temporary pause without cancelling progress or payments"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[#EDE6F5] bg-[#EDE6F5]/45 p-3 text-xs text-[#49365F]">
          <p className="font-semibold flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5" /> School Freeze Policy Preview
          </p>
          <p className="mt-1 text-[#5B5560]">{policy.policySummaryNote}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-medium">
            <span>Max duration: {policy.maxFreezeDays} days</span>
            <span>Auto-refund: {policy.autoRefundOnFreeze ? 'Yes' : 'No'}</span>
            <span>Fee waiver: {policy.waivePendingFeesOnFreeze ? 'Yes' : 'No'}</span>
            <span>Auto-extend validity: {policy.autoExtendValidityOnFreeze ? 'Yes' : 'No'}</span>
          </div>
        </div>

        <SelectField
          label="Learner Enrollment"
          value={learnerId}
          disabled={Boolean(defaultLearnerId) || role === 'learner'}
          onChange={(e) => setLearnerId(e.target.value)}
          options={(eligibleLearners.length > 0 ? eligibleLearners : learners).map((l) => ({
            value: l.id,
            label: `${l.name} (${l.learnerCode ?? l.id}) — ${l.enrolledCourseName ?? 'Course'} [${l.courseStatus}]`,
          }))}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SelectField
            label="Reason Category"
            value={reasonCategory}
            onChange={(e) => setReasonCategory(e.target.value as FreezeReasonCategory)}
            options={FREEZE_CATEGORY_OPTIONS}
          />
          <InputField
            label="Start Date"
            type="date"
            min={TODAY_ISO}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
          <InputField
            label="Expected Resume"
            type="date"
            min={startDate}
            value={expectedResumeDate}
            onChange={(e) => setExpectedResumeDate(e.target.value)}
            required
          />
        </div>

        {durationDays > 0 && (
          <p className={`text-xs font-medium ${exceedsMax ? 'text-[#9C3B36]' : 'text-[#5B5560]'}`}>
            Requested duration: <strong className="tabular-nums">{durationDays} days</strong>
            {exceedsMax ? ` — exceeds maximum limit of ${policy.maxFreezeDays} days.` : ` (limit: ${policy.maxFreezeDays} days)`}
          </p>
        )}

        {affectedBookings.length > 0 && (
          <div className="rounded-xl border border-[#FCECD2] bg-[#FCECD2]/55 p-3 text-xs text-[#8F5B0F]">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {affectedBookings.length} upcoming booking{affectedBookings.length > 1 ? 's' : ''} overlap this freeze window
            </p>
            <p className="mt-1">
              Submitting or approving a freeze will <strong>NOT auto-cancel or delete</strong> these lessons. Review and reschedule them separately if needed:
            </p>
            <ul className="mt-1.5 space-y-1 text-[11px]">
              {affectedBookings.slice(0, 4).map((b) => (
                <li key={b.id}>
                  • {formatShortDate(b.date)} · {formatTime12h(b.startTime)} — {b.lessonType} ({b.bookingCode ?? b.id})
                </li>
              ))}
              {affectedBookings.length > 4 && <li>• +{affectedBookings.length - 4} more</li>}
            </ul>
          </div>
        )}

        <InputField
          label="Reason Summary"
          placeholder="e.g. Scheduled surgery, out-of-city work travel"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />

        <TextareaField
          label="Additional Notes (optional)"
          rows={2}
          placeholder="Any extra context for the school owner/admin"
          value={additionalNotes}
          onChange={(e) => setAdditionalNotes(e.target.value)}
        />

        <div className="rounded-xl border border-dashed border-[#D8D1C4] bg-white p-3">
          <label className="flex cursor-pointer items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#49365F]">
              <FileUp className="h-4 w-4" />
              <div>
                <p className="font-semibold">
                  Supporting Document Metadata (optional{policy.requireSupportingDocumentForMedical && reasonCategory === 'Medical' ? ' — required for Medical' : ''})
                </p>
                <p className="text-[11px] text-[#77717B]">
                  {docName ? `${docName} (${docSize})` : 'Select a file to store metadata only (no cloud upload in demo).'}
                </p>
              </div>
            </div>
            <input type="file" className="hidden" onChange={handleFileChange} />
            <span className="rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 py-1 font-medium text-[#29242F]">
              Choose
            </span>
          </label>
        </div>

        {error && (
          <p className="rounded-lg bg-[#FAE2E0] px-3 py-2 text-xs font-medium text-[#9C3B36]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="purple">
            <Snowflake className="h-3.5 w-3.5" />
            Submit Request
          </Button>
        </div>
      </form>
    </Modal>
  );
};
