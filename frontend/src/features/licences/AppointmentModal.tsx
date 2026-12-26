import React, { useEffect, useState } from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import { Button, InputField, Modal, SelectField, StatusLabel, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import type { LicenceApplication, LicenceType, RtoAppointment, VehicleClassCode } from '../../types';
import {
  doesRtoSupportClasses,
  formatShortDate,
  formatTime12h,
  getRtoTestStatusTone,
} from '../../utils/domain';
import { APPOINTMENT_TIME_SLOTS } from './licenceShared';

interface ScheduleAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  defaultLearnerId?: string;
  defaultApplication?: LicenceApplication | null;
}

export const ScheduleAppointmentModal: React.FC<ScheduleAppointmentModalProps> = ({
  open,
  onClose,
  defaultLearnerId,
  defaultApplication,
}) => {
  const { learners, licenceApplications, rtos, scheduleRtoAppointment } = useApp();
  const [applicationId, setApplicationId] = useState('');
  const [rtoId, setRtoId] = useState('');
  const [testDate, setTestDate] = useState(TODAY_ISO);
  const [appointmentTime, setAppointmentTime] = useState('10:00');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const eligibleApps = licenceApplications.filter(
    (a) =>
      a.status !== 'Licence Issued' &&
      (!defaultLearnerId || a.learnerId === defaultLearnerId),
  );

  useEffect(() => {
    if (!open) return;
    const picked = defaultApplication || eligibleApps[0] || null;
    setApplicationId(picked?.id || '');
    setRtoId(picked?.rtoId || rtos[0]?.id || '');
    setTestDate(TODAY_ISO);
    setAppointmentTime('10:00');
    setNotes('');
    setError('');
  }, [open, defaultApplication, defaultLearnerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedApp = licenceApplications.find((a) => a.id === applicationId);
  const selectedRto = rtos.find((r) => r.id === rtoId);
  const classCheck = doesRtoSupportClasses(
    selectedRto,
    selectedApp?.vehicleClasses ?? ([] as VehicleClassCode[]),
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) {
      setError('Select an active licence application first.');
      return;
    }
    setError('');
    const res = scheduleRtoAppointment({
      learnerId: selectedApp.learnerId,
      applicationId: selectedApp.id,
      rtoId,
      testDate,
      appointmentTime,
      licenceType: selectedApp.licenceType as LicenceType,
      vehicleClasses: selectedApp.vehicleClasses,
      notes,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not schedule appointment.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Schedule RTO Test Appointment"
      subtitle="Book a test slot linked to an existing learner application and compatible RTO."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
            {error}
          </div>
        )}

        <SelectField
          label="Licence Application *"
          value={applicationId}
          onChange={(e) => {
            const nextId = e.target.value;
            setApplicationId(nextId);
            const match = licenceApplications.find((a) => a.id === nextId);
            if (match) setRtoId(match.rtoId);
          }}
          options={
            eligibleApps.length === 0
              ? [{ label: 'No open applications available', value: '' }]
              : eligibleApps.map((a) => {
                  const lrn = learners.find((l) => l.id === a.learnerId);
                  return {
                    label: `${a.applicationNumber} — ${lrn?.name ?? 'Learner'} (${a.licenceType}: ${a.vehicleClasses.join(', ')})`,
                    value: a.id,
                  };
                })
          }
          required
        />

        <SelectField
          label="RTO Test Center *"
          value={rtoId}
          onChange={(e) => setRtoId(e.target.value)}
          options={rtos.map((r) => ({ label: `${r.code} — ${r.name}`, value: r.id }))}
          required
        />

        {selectedApp && !classCheck.supported && (
          <div className="flex items-center gap-2 rounded-lg bg-[#FCECD2] px-3 py-2 text-xs text-[#8F5B0F]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {selectedRto?.code} does not support {classCheck.unsupportedClasses.join(', ')}. Choose another RTO.
            </span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Test Date *"
            type="date"
            value={testDate}
            onChange={(e) => setTestDate(e.target.value)}
            required
          />
          <SelectField
            label="Time Slot *"
            value={appointmentTime}
            onChange={(e) => setAppointmentTime(e.target.value)}
            options={APPOINTMENT_TIME_SLOTS.map((t) => ({ label: formatTime12h(t), value: t }))}
          />
        </div>

        <TextareaField
          label="Instructions / Track Notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Documents to carry, vehicle to use, meeting gate..."
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!selectedApp || !classCheck.supported}>
            Schedule Appointment
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface RescheduleModalProps {
  open: boolean;
  onClose: () => void;
  appointment: RtoAppointment | null;
}

export const RescheduleAppointmentModal: React.FC<RescheduleModalProps> = ({
  open,
  onClose,
  appointment,
}) => {
  const { rescheduleRtoAppointment } = useApp();
  const [testDate, setTestDate] = useState(TODAY_ISO);
  const [appointmentTime, setAppointmentTime] = useState('10:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !appointment) return;
    setTestDate(appointment.testDate);
    setAppointmentTime(appointment.appointmentTime);
    setReason('');
    setError('');
  }, [open, appointment]);

  if (!appointment) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = rescheduleRtoAppointment(appointment.id, { testDate, appointmentTime, reason });
    if (!res.ok) {
      setError(res.error ?? 'Could not reschedule appointment.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reschedule RTO Appointment"
      subtitle={`Previous slot (${formatShortDate(appointment.testDate)} · ${formatTime12h(appointment.appointmentTime)}) will remain in history.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
            {error}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="New Date *"
            type="date"
            value={testDate}
            onChange={(e) => setTestDate(e.target.value)}
            required
          />
          <SelectField
            label="New Time Slot *"
            value={appointmentTime}
            onChange={(e) => setAppointmentTime(e.target.value)}
            options={APPOINTMENT_TIME_SLOTS.map((t) => ({ label: formatTime12h(t), value: t }))}
          />
        </div>
        <TextareaField
          label="Reschedule Reason *"
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Learner travel, RTO holiday, vehicle availability..."
          required
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Keep Original
          </Button>
          <Button type="submit" variant="primary">
            Confirm Reschedule
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface RecordTestResultModalProps {
  open: boolean;
  onClose: () => void;
  appointment: RtoAppointment | null;
}

export const RecordTestResultModal: React.FC<RecordTestResultModalProps> = ({
  open,
  onClose,
  appointment,
}) => {
  const { recordRtoTestResult } = useApp();
  const [result, setResult] = useState<'Passed' | 'Failed'>('Passed');
  const [examinerNote, setExaminerNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !appointment) return;
    setResult('Passed');
    setExaminerNote(appointment.examinerNote ?? '');
    setError('');
  }, [open, appointment]);

  if (!appointment) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordRtoTestResult(appointment.id, { result, examinerNote });
    if (!res.ok) {
      setError(res.error ?? 'Could not record test result.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record RTO Test Result"
      subtitle="Recording Passed does not automatically issue a licence — manual approval and valid licence entry are still required."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
            {error}
          </div>
        )}
        <SelectField
          label="Test Outcome *"
          value={result}
          onChange={(e) => setResult(e.target.value as 'Passed' | 'Failed')}
          options={[
            { label: 'Passed', value: 'Passed' },
            { label: 'Failed', value: 'Failed' },
          ]}
        />
        {result === 'Failed' && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0]/70 px-3 py-2 text-xs text-[#9C3B36]">
            Marking this test as Failed blocks licence issuance on the linked application until a retest is passed.
          </div>
        )}
        <TextareaField
          label="Examiner Feedback / Remarks *"
          rows={3}
          value={examinerNote}
          onChange={(e) => setExaminerNote(e.target.value)}
          placeholder="Track score, maneuvers observed, or reason for retest..."
          required
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save Test Result
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface CancelAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  appointment: RtoAppointment | null;
}

export const CancelAppointmentModal: React.FC<CancelAppointmentModalProps> = ({
  open,
  onClose,
  appointment,
}) => {
  const { cancelRtoAppointment } = useApp();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  if (!appointment) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    cancelRtoAppointment(appointment.id, reason);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cancel RTO Appointment"
      subtitle={`Cancel slot on ${formatShortDate(appointment.testDate)} at ${formatTime12h(appointment.appointmentTime)}?`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextareaField
          label="Cancellation Reason *"
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Provide a reason for the audit log..."
          required
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Keep Slot
          </Button>
          <Button type="submit" variant="danger">
            Cancel Appointment
          </Button>
        </div>
      </form>
    </Modal>
  );
};

interface AppointmentHistoryModalProps {
  open: boolean;
  onClose: () => void;
  appointment: RtoAppointment | null;
}

export const AppointmentHistoryModal: React.FC<AppointmentHistoryModalProps> = ({
  open,
  onClose,
  appointment,
}) => {
  const { learners, rtos } = useApp();
  if (!appointment) return null;
  const learner = learners.find((l) => l.id === appointment.learnerId);
  const rto = rtos.find((r) => r.id === appointment.rtoId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Appointment History"
      subtitle={`${learner?.name ?? 'Learner'} · ${rto?.code ?? 'RTO'} · ${appointment.licenceType}`}
    >
      <div className="space-y-4">
        <ol className="space-y-3 border-l-2 border-[#EAE5DC] pl-4">
          {appointment.history.map((entry) => (
            <li key={entry.id} className="relative">
              <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full bg-[#49365F] ring-2 ring-white" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#29242F]">{entry.action}</span>
                  <StatusLabel label={entry.status} tone={getRtoTestStatusTone(entry.status)} />
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#7D7784]">
                  <Clock className="h-3 w-3" />
                  {entry.timestamp} · {entry.actor}
                </span>
              </div>
              {entry.previousDate && (
                <p className="mt-0.5 text-[11px] text-[#7D7784]">
                  Previous: {formatShortDate(entry.previousDate)}
                  {entry.previousTime ? ` · ${formatTime12h(entry.previousTime)}` : ''}
                </p>
              )}
              {entry.note && <p className="mt-1 text-xs text-[#5B5560]">{entry.note}</p>}
            </li>
          ))}
        </ol>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
