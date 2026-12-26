import type { Learner, LicenceApplication, RtoOffice, VehicleClassCode } from '../../types';
import { VEHICLE_CLASS_OPTIONS } from '../../utils/domain';

export const APPOINTMENT_TIME_SLOTS = [
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
];

export function formatClassBadges(classes: VehicleClassCode[] | undefined): string {
  if (!classes || classes.length === 0) return '—';
  return classes.join(', ');
}

export function getRtoDisplayLabel(rto: RtoOffice | undefined): string {
  if (!rto) return 'Unassigned RTO';
  return `${rto.code} — ${rto.name}`;
}

export function getLearnerName(learners: Learner[], learnerId: string): string {
  return learners.find((l) => l.id === learnerId)?.name ?? 'Unknown Learner';
}

export function getApplicationNumber(
  applications: LicenceApplication[],
  applicationId: string,
): string {
  return applications.find((a) => a.id === applicationId)?.applicationNumber ?? '—';
}

export function getVehicleClassDescription(code: VehicleClassCode): string {
  return VEHICLE_CLASS_OPTIONS.find((opt) => opt.code === code)?.description ?? code;
}

export function readFileAsPreviewDataUrl(file: File): Promise<string | undefined> {
  // Only store lightweight local previews (<= 2 MB) to avoid overflowing localStorage
  if (file.size > 2 * 1024 * 1024) return Promise.resolve(undefined);
  if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : undefined);
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
