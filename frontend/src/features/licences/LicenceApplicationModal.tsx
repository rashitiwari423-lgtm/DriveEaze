import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { Button, InputField, Modal, SelectField, StatusLabel, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import type { LicenceApplication, LicenceApplicationStatus, LicenceType, VehicleClassCode } from '../../types';
import {
  VALID_LICENCE_TRANSITIONS,
  VEHICLE_CLASS_OPTIONS,
  doesRtoSupportClasses,
  formatShortDate,
  getLicenceStageTone,
} from '../../utils/domain';

interface LicenceApplicationModalProps {
  open: boolean;
  onClose: () => void;
  defaultLearnerId?: string;
}

export const LicenceApplicationModal: React.FC<LicenceApplicationModalProps> = ({
  open,
  onClose,
  defaultLearnerId,
}) => {
  const { learners, rtos, createLicenceApplication } = useApp();
  const [learnerId, setLearnerId] = useState(defaultLearnerId || learners[0]?.id || '');
  const [licenceType, setLicenceType] = useState<LicenceType>('LL');
  const [applicationNumber, setApplicationNumber] = useState('');
  const [applicationDate, setApplicationDate] = useState(TODAY_ISO);
  const [rtoId, setRtoId] = useState(rtos[0]?.id || '');
  const [vehicleClasses, setVehicleClasses] = useState<VehicleClassCode[]>(['LMV-NT']);
  const [linkedLlNumber, setLinkedLlNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const targetLearner = learners.find((l) => l.id === (defaultLearnerId || learners[0]?.id));
    setLearnerId(targetLearner?.id || '');
    setLicenceType('LL');
    setApplicationNumber(`APP-LL-${TODAY_ISO.slice(0, 4)}-${Math.floor(1000 + Math.random() * 8999)}`);
    setApplicationDate(TODAY_ISO);
    setRtoId(targetLearner?.licence.rtoId || rtos[0]?.id || '');
    setVehicleClasses(targetLearner?.licence.vehicleClasses?.length ? targetLearner.licence.vehicleClasses : ['LMV-NT']);
    setLinkedLlNumber(targetLearner?.licence.licenceNumber || '');
    setNotes('');
    setError('');
  }, [open, defaultLearnerId, learners, rtos]);

  const selectedRto = rtos.find((r) => r.id === rtoId);
  const compatibility = doesRtoSupportClasses(selectedRto, vehicleClasses);

  const handleTypeChange = (nextType: LicenceType) => {
    setLicenceType(nextType);
    setApplicationNumber(
      `APP-${nextType}-${TODAY_ISO.slice(0, 4)}-${Math.floor(1000 + Math.random() * 8999)}`,
    );
  };

  const handleLearnerChange = (id: string) => {
    setLearnerId(id);
    const l = learners.find((item) => item.id === id);
    if (l) {
      setLinkedLlNumber(l.licence.licenceNumber || '');
      if (l.licence.rtoId) setRtoId(l.licence.rtoId);
      if (l.licence.vehicleClasses?.length) setVehicleClasses(l.licence.vehicleClasses);
    }
  };

  const toggleClass = (cls: VehicleClassCode) => {
    setVehicleClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = createLicenceApplication({
      learnerId,
      licenceType,
      applicationNumber,
      vehicleClasses,
      rtoId,
      applicationDate,
      status: 'Documents Pending',
      linkedLlNumber: licenceType === 'DL' ? linkedLlNumber : undefined,
      notes,
    });
    if (!res.ok) {
      setError(res.error ?? 'Failed to create application.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Licence Application"
      subtitle="Link an LL or DL application to an existing learner profile and validate RTO vehicle class support."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Existing Learner *"
            value={learnerId}
            onChange={(e) => handleLearnerChange(e.target.value)}
            options={learners.map((l) => ({
              label: `${l.name} (${l.learnerCode ?? l.id})`,
              value: l.id,
            }))}
            required
          />
          <SelectField
            label="Licence Type *"
            value={licenceType}
            onChange={(e) => handleTypeChange(e.target.value as LicenceType)}
            options={[
              { label: 'Learner Licence (LL)', value: 'LL' },
              { label: 'Permanent Driving Licence (DL)', value: 'DL' },
            ]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <InputField
            label="Application Number *"
            value={applicationNumber}
            onChange={(e) => setApplicationNumber(e.target.value.toUpperCase())}
            placeholder="APP-DL-2026-3001"
            required
          />
          <InputField
            label="Application Date *"
            type="date"
            value={applicationDate}
            onChange={(e) => setApplicationDate(e.target.value)}
            required
          />
          <SelectField
            label="Assigned RTO Office *"
            value={rtoId}
            onChange={(e) => setRtoId(e.target.value)}
            options={rtos.map((r) => ({ label: `${r.code} — ${r.name}`, value: r.id }))}
            required
          />
        </div>

        {licenceType === 'DL' && (
          <InputField
            label="Linked Learner Licence (LL) Number"
            value={linkedLlNumber}
            onChange={(e) => setLinkedLlNumber(e.target.value.toUpperCase())}
            placeholder="e.g., LL-2026-88412"
          />
        )}

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#29242F]">Vehicle Classes *</span>
            {selectedRto && (
              <span className="text-[11px] text-[#7D7784]">
                {selectedRto.code} supports: {selectedRto.supportedClasses.join(', ')}
              </span>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {VEHICLE_CLASS_OPTIONS.map((opt) => {
              const checked = vehicleClasses.includes(opt.code);
              const supported = selectedRto?.supportedClasses.includes(opt.code) ?? true;
              return (
                <label
                  key={opt.code}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                    checked && !supported
                      ? 'border-[#D66B65] bg-[#FAE2E0]/60 text-[#9C3B36]'
                      : checked
                        ? 'border-[#49365F] bg-[#EDE6F5]/60 text-[#29242F]'
                        : !supported
                          ? 'border-[#EAE5DC] bg-[#F3EFE6]/50 text-[#8F8996]'
                          : 'border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleClass(opt.code)}
                    className="mt-0.5 accent-[#49365F]"
                  />
                  <span className="flex-1">
                    <span className="flex items-center justify-between gap-2 font-semibold text-[#29242F]">
                      <span>{opt.label}</span>
                      {!supported && (
                        <span className="text-[10px] font-medium text-[#9C3B36]">Unsupported</span>
                      )}
                    </span>
                    <span className="block text-[11px] text-[#7D7784]">{opt.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {!compatibility.supported && vehicleClasses.length > 0 && (
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-[#FCECD2] px-3 py-2 text-xs text-[#8F5B0F]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {selectedRto?.code} does not support {compatibility.unsupportedClasses.join(', ')}. Switch RTO or remove unsupported classes.
              </span>
            </div>
          )}
        </div>

        <TextareaField
          label="Application Notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Document checklist status, Sarathi receipt ref, or remarks..."
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!compatibility.supported || vehicleClasses.length === 0}>
            Create Application
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface IssueLicenceModalProps {
  open: boolean;
  onClose: () => void;
  application: LicenceApplication | null;
}

export const IssueLicenceModal: React.FC<IssueLicenceModalProps> = ({
  open,
  onClose,
  application,
}) => {
  const { issueLicenceFromApplication } = useApp();
  const [issuedLicenceNumber, setIssuedLicenceNumber] = useState('');
  const [issueDate, setIssueDate] = useState(TODAY_ISO);
  const [expiryDate, setExpiryDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !application) return;
    setIssuedLicenceNumber(
      application.licenceType === 'LL'
        ? `LL-${TODAY_ISO.slice(0, 4)}-${Math.floor(10000 + Math.random() * 89999)}`
        : `MH01-${TODAY_ISO.slice(0, 4)}-${Math.floor(1000000 + Math.random() * 8999999)}`,
    );
    setIssueDate(TODAY_ISO);
    setExpiryDate('');
    setNote('');
    setError('');
  }, [open, application]);

  if (!application) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = issueLicenceFromApplication(application.id, {
      issuedLicenceNumber,
      issueDate,
      expiryDate,
      note,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not issue licence.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Issue ${application.licenceType} — ${application.applicationNumber}`}
      subtitle="Enter official licence details and verify validity dates (configured per Indian RTO order)."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
            {error}
          </div>
        )}
        <InputField
          label="Official Licence Number *"
          value={issuedLicenceNumber}
          onChange={(e) => setIssuedLicenceNumber(e.target.value.toUpperCase())}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Issue Date *"
            type="date"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            required
          />
          <InputField
            label="Expiry Date *"
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            required
          />
        </div>
        <p className="text-[11px] text-[#7D7784]">
          Note: Expiry date is not auto-hardcoded because legal validity periods vary by state, licence type, and applicant age. Enter the exact date printed on the issued RTO record.
        </p>
        <TextareaField
          label="Issuance Note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Smart-card dispatch tracking or verification note..."
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Issue Licence
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface ApplicationTimelineModalProps {
  open: boolean;
  onClose: () => void;
  application: LicenceApplication | null;
  canManage: boolean;
  onRequestIssue: (app: LicenceApplication) => void;
}

export const ApplicationTimelineModal: React.FC<ApplicationTimelineModalProps> = ({
  open,
  onClose,
  application,
  canManage,
  onRequestIssue,
}) => {
  const { learners, rtos, updateLicenceApplicationStatus } = useApp();
  const [nextStatus, setNextStatus] = useState<LicenceApplicationStatus | ''>('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !application) return;
    const transitions = VALID_LICENCE_TRANSITIONS[application.status] ?? [];
    setNextStatus(transitions.find((s) => s !== 'Licence Issued') ?? '');
    setNote('');
    setError('');
  }, [open, application]);

  if (!application) return null;

  const learner = learners.find((l) => l.id === application.learnerId);
  const rto = rtos.find((r) => r.id === application.rtoId);
  const transitions = VALID_LICENCE_TRANSITIONS[application.status] ?? [];
  const manualTransitions = transitions.filter((s) => s !== 'Licence Issued');
  const canOpenIssue =
    canManage &&
    application.status === 'Approved' &&
    application.testResult !== 'Failed' &&
    (application.licenceType === 'LL' || application.testResult === 'Passed');

  const handleTransition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextStatus) return;
    setError('');
    const res = updateLicenceApplicationStatus(application.id, nextStatus, note);
    if (!res.ok) {
      setError(res.error ?? 'Could not update application status.');
      return;
    }
    setNote('');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${application.applicationNumber} — Workflow Timeline`}
      subtitle={`${learner?.name ?? 'Learner'} · ${application.licenceType} · ${rto ? `${rto.code} (${rto.name})` : 'RTO'}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5">
          <div className="space-y-1">
            <p className="text-xs text-[#7D7784]">Current Stage</p>
            <StatusLabel label={application.status} tone={getLicenceStageTone(application.status)} />
          </div>
          <div className="space-y-1 text-xs">
            <p className="text-[#7D7784]">Vehicle Classes</p>
            <p className="font-semibold text-[#29242F]">{application.vehicleClasses.join(', ')}</p>
          </div>
          <div className="space-y-1 text-xs">
            <p className="text-[#7D7784]">Test Result</p>
            <p className="font-semibold text-[#29242F]">{application.testResult ?? 'Not Scheduled'}</p>
          </div>
          {canOpenIssue && (
            <Button variant="primary" size="sm" onClick={() => onRequestIssue(application)}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Issue Licence
            </Button>
          )}
        </div>

        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#7D7784]">
            Audit & Status History
          </h4>
          <ol className="space-y-3 border-l-2 border-[#EAE5DC] pl-4">
            {application.statusHistory.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full bg-[#49365F] ring-2 ring-white" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusLabel label={entry.status} tone={getLicenceStageTone(entry.status)} />
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#7D7784]">
                    <Clock className="h-3 w-3" />
                    {formatShortDate(entry.changedAt)} · {entry.changedBy}
                  </span>
                </div>
                {entry.note && <p className="mt-1 text-xs text-[#5B5560]">{entry.note}</p>}
              </li>
            ))}
          </ol>
        </div>

        {canManage && manualTransitions.length > 0 && (
          <form onSubmit={handleTransition} className="space-y-3 rounded-xl border border-[#EAE5DC] p-4">
            <h4 className="text-xs font-semibold text-[#29242F]">Advance Workflow Stage</h4>
            {error && (
              <div className="rounded-lg bg-[#FAE2E0] px-3 py-2 text-xs text-[#9C3B36]">{error}</div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Next Stage"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as LicenceApplicationStatus)}
                options={manualTransitions.map((st) => ({ label: st, value: st }))}
              />
              <InputField
                label="Transition Note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason or verification note..."
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="purple" size="sm">
                Update Stage
              </Button>
            </div>
          </form>
        )}

        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
