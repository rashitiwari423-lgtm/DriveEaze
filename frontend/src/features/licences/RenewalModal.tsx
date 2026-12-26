import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { Button, InputField, Modal, SelectField, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import type { Learner, LicenceType, RenewalStatus } from '../../types';
import { formatShortDate } from '../../utils/domain';

interface RenewalModalProps {
  open: boolean;
  onClose: () => void;
  learner: Learner | null;
  defaultType?: LicenceType;
}

export const RenewalModal: React.FC<RenewalModalProps> = ({
  open,
  onClose,
  learner,
  defaultType = 'LL',
}) => {
  const { rtos, recordLicenceRenewal } = useApp();
  const [licenceType, setLicenceType] = useState<LicenceType>(defaultType);
  const [renewalAppNumber, setRenewalAppNumber] = useState('');
  const [renewalAppDate, setRenewalAppDate] = useState(TODAY_ISO);
  const [renewalStatus, setRenewalStatus] = useState<RenewalStatus>('Renewal Pending');
  const [updatedLicenceNumber, setUpdatedLicenceNumber] = useState('');
  const [updatedIssueDate, setUpdatedIssueDate] = useState(TODAY_ISO);
  const [updatedExpiryDate, setUpdatedExpiryDate] = useState('');
  const [rtoId, setRtoId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !learner) return;
    setLicenceType(learner.licence.dlNumber ? defaultType : 'LL');
    setRenewalAppNumber(`REN-${defaultType}-${TODAY_ISO.slice(0, 4)}-${Math.floor(1000 + Math.random() * 8999)}`);
    setRenewalAppDate(TODAY_ISO);
    setRenewalStatus('Renewal Pending');
    setUpdatedLicenceNumber('');
    setUpdatedIssueDate(TODAY_ISO);
    setUpdatedExpiryDate('');
    setRtoId(learner.licence.rtoId || rtos[0]?.id || '');
    setNotes('');
    setError('');
  }, [open, learner, defaultType, rtos]);

  if (!learner) return null;

  const currentNumber =
    licenceType === 'DL'
      ? learner.licence.dlNumber || 'Not issued'
      : learner.licence.licenceNumber || '—';
  const currentIssue =
    licenceType === 'DL' ? learner.licence.dlIssueDate : learner.licence.issueDate;
  const currentExpiry =
    licenceType === 'DL' ? learner.licence.dlExpiryDate : learner.licence.expiryDate;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = recordLicenceRenewal(learner.id, {
      licenceType,
      renewalApplicationNumber: renewalAppNumber,
      renewalApplicationDate: renewalAppDate,
      renewalStatus,
      updatedLicenceNumber: renewalStatus === 'Renewed' ? updatedLicenceNumber : undefined,
      updatedIssueDate: renewalStatus === 'Renewed' ? updatedIssueDate : undefined,
      updatedExpiryDate: renewalStatus === 'Renewed' ? updatedExpiryDate : undefined,
      rtoId,
      notes,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not save renewal record.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Record Licence Renewal — ${learner.name}`}
      subtitle="Previous licence details are permanently preserved inside the learner's renewal history."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#49365F]">
            <History className="h-3.5 w-3.5" />
            Current {licenceType} Snapshot (Preserved in History)
          </div>
          <div className="mt-2 grid gap-2 text-xs sm:grid-cols-3">
            <div>
              <span className="text-[#7D7784]">Licence Number</span>
              <p className="font-semibold text-[#29242F]">{currentNumber}</p>
            </div>
            <div>
              <span className="text-[#7D7784]">Issue Date</span>
              <p className="font-semibold text-[#29242F]">
                {currentIssue ? formatShortDate(currentIssue) : '—'}
              </p>
            </div>
            <div>
              <span className="text-[#7D7784]">Expiry Date</span>
              <p className="font-semibold text-[#29242F]">
                {currentExpiry ? formatShortDate(currentExpiry) : '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Licence Type"
            value={licenceType}
            onChange={(e) => setLicenceType(e.target.value as LicenceType)}
            options={[
              { label: 'Learner Licence (LL)', value: 'LL' },
              { label: 'Permanent Driving Licence (DL)', value: 'DL' },
            ]}
          />
          <SelectField
            label="Renewal Status"
            value={renewalStatus}
            onChange={(e) => setRenewalStatus(e.target.value as RenewalStatus)}
            options={[
              { label: 'Due Soon', value: 'Due Soon' },
              { label: 'Renewal Pending', value: 'Renewal Pending' },
              { label: 'Submitted', value: 'Submitted' },
              { label: 'Renewed (Issue New Validity)', value: 'Renewed' },
            ]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <InputField
            label="Renewal Application No. *"
            value={renewalAppNumber}
            onChange={(e) => setRenewalAppNumber(e.target.value.toUpperCase())}
            required
          />
          <InputField
            label="Application Date *"
            type="date"
            value={renewalAppDate}
            onChange={(e) => setRenewalAppDate(e.target.value)}
            required
          />
          <SelectField
            label="RTO Office"
            value={rtoId}
            onChange={(e) => setRtoId(e.target.value)}
            options={rtos.map((r) => ({ label: `${r.code} — ${r.name}`, value: r.id }))}
          />
        </div>

        {renewalStatus === 'Renewed' && (
          <div className="rounded-xl border border-[#C6E4D9] bg-[#DFF2EB]/45 p-3.5">
            <p className="mb-2.5 text-xs font-semibold text-[#22664E]">
              Updated Licence Details (Replaces active validity while archiving previous record)
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <InputField
                label="Renewed Licence No. *"
                value={updatedLicenceNumber}
                onChange={(e) => setUpdatedLicenceNumber(e.target.value.toUpperCase())}
                placeholder="e.g., LL-2027-10291"
                required
              />
              <InputField
                label="New Issue Date *"
                type="date"
                value={updatedIssueDate}
                onChange={(e) => setUpdatedIssueDate(e.target.value)}
                required
              />
              <InputField
                label="New Expiry Date *"
                type="date"
                value={updatedExpiryDate}
                onChange={(e) => setUpdatedExpiryDate(e.target.value)}
                required
              />
            </div>
          </div>
        )}

        <TextareaField
          label="Notes / Remarks"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional renewal receipt reference or officer remarks..."
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save Renewal Record
          </Button>
        </div>
      </form>
    </Modal>
  );
};
