/**
 * Formatting helpers ensuring all school dates and times display in Asia/Kolkata (IST)
 * while audit timestamps remain UTC on the backend.
 */
export const SCHOOL_TIME_ZONE = 'Asia/Kolkata';

export function formatSchoolDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: SCHOOL_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatSchoolDateTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: SCHOOL_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}
