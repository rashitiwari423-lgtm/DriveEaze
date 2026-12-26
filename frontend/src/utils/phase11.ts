import type {
  Booking,
  Course,
  FraudAlert,
  FraudAlertCategory,
  FraudReviewStatus,
  FraudRuleConfig,
  Instructor,
  Learner,
  NotificationCategory,
  NotificationItem,
  ShareConfig,
  SharePermissions,
  SkillScore,
  UserRole,
} from '../types';
import {
  computeLearnerLogbookStats,
  computeSkillProficiencySummary,
  getBookingDurationMinutes,
  normalizeLearnerSkills,
  timeToMinutes,
} from './domain';

/* ============================================================================
 * A. PROGRESS SHARING — PRIVACY, TOKENS, VALIDATION & READ-ONLY SNAPSHOT
 * ============================================================================ */

export const DEFAULT_SHARE_PERMISSIONS: SharePermissions = {
  basicInfo: true,
  courseInfo: true,
  overallProgress: true,
  completedLessons: true,
  remainingLessons: true,
  drivingSkills: true,
  instructorFeedback: false,
};

export const SHARE_PERMISSION_OPTIONS: {
  key: keyof SharePermissions;
  label: string;
  description: string;
}[] = [
  {
    key: 'basicInfo',
    label: 'Basic Learner Information',
    description: 'Display learner first name and enrollment status.',
  },
  {
    key: 'courseInfo',
    label: 'Course Information',
    description: 'Show enrolled course title and assigned instructor first name.',
  },
  {
    key: 'overallProgress',
    label: 'Overall Progress',
    description: 'Display overall course completion percentage and progress ring.',
  },
  {
    key: 'completedLessons',
    label: 'Completed Lessons',
    description: 'Show count of valid completed lessons.',
  },
  {
    key: 'remainingLessons',
    label: 'Remaining Lessons',
    description: 'Show count of lessons remaining in the course.',
  },
  {
    key: 'drivingSkills',
    label: 'Driving Skill Progress',
    description: 'Include proficiency summary and individual driving skill bars.',
  },
  {
    key: 'instructorFeedback',
    label: 'Approved Instructor Feedback',
    description: 'Show summarized feedback from submitted lesson reports only.',
  },
];

/**
 * These fields are structurally excluded from public progress reports and
 * cannot be toggled on by learners or staff.
 */
export const EXCLUDED_SENSITIVE_FIELDS: { label: string; reason: string }[] = [
  { label: 'Payment & Billing Information', reason: 'Invoices, balances, and receipts stay private.' },
  { label: 'Personal Identity Documents', reason: 'ID proofs and uploaded PDFs are never exposed.' },
  { label: 'Licence Document Images & Numbers', reason: 'Government permit scans and IDs stay internal.' },
  { label: 'Private Contact Details', reason: 'Phone numbers, emails, home addresses, and emergency contacts are blocked.' },
  { label: 'Internal Administrative Notes', reason: 'Staff and school remarks never appear publicly.' },
  { label: 'Suspicious Activity / Review Alerts', reason: 'Internal monitoring data is strictly restricted.' },
];

export function resolveSharePermissions(config?: ShareConfig): SharePermissions {
  return {
    ...DEFAULT_SHARE_PERMISSIONS,
    ...(config?.permissions ?? {}),
  };
}

/**
 * Generates a clearly marked MOCK share token for frontend demonstration.
 * Never embeds internal database IDs (like `l-emily`). In production, the
 * Spring Boot backend must generate cryptographically secure opaque tokens.
 */
export function generateMockShareToken(seedLabel?: string): string {
  const randomBytes = new Uint8Array(9);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const cleanPrefix = (seedLabel ?? 'share')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .slice(0, 4) || 'prog';
  return `fg-demo-${cleanPrefix}-${hex}`;
}

export function isShareLinkExpired(expiresAt: string | undefined, referenceDateIso: string): boolean {
  if (!expiresAt) return false;
  return expiresAt < referenceDateIso;
}

export type ShareAccessValidation =
  | { valid: true; learner: Learner }
  | { valid: false; reason: 'not_found' | 'revoked' | 'disabled' | 'expired'; message: string };

export function validateShareLinkAccess(
  learners: Learner[],
  token: string | undefined,
  referenceDateIso: string,
): ShareAccessValidation {
  const cleanToken = (token ?? '').trim();
  if (!cleanToken) {
    return {
      valid: false,
      reason: 'not_found',
      message: 'No progress share token was provided in this link.',
    };
  }
  const learner = learners.find((l) => l.shareConfig.token === cleanToken);
  if (!learner) {
    return {
      valid: false,
      reason: 'not_found',
      message: 'This progress share link is invalid or has been replaced by a newer link.',
    };
  }
  if (learner.shareConfig.revoked) {
    return {
      valid: false,
      reason: 'revoked',
      message: 'This progress share link was revoked by the learner or administrator and can no longer be viewed.',
    };
  }
  if (!learner.shareConfig.enabled) {
    return {
      valid: false,
      reason: 'disabled',
      message: 'Sharing is currently disabled for this progress report.',
    };
  }
  if (isShareLinkExpired(learner.shareConfig.expiresAt, referenceDateIso)) {
    return {
      valid: false,
      reason: 'expired',
      message: `This progress share link expired on ${learner.shareConfig.expiresAt}. Ask the learner for an updated link.`,
    };
  }
  return { valid: true, learner };
}

export interface PublicFeedbackItem {
  id: string;
  date: string;
  lessonType: string;
  performanceAssessment: string;
  overallFeedback: string;
  strengths: string;
  recommendedPractice: string;
}

export interface PublicProgressSnapshot {
  isMockDemoToken: boolean;
  permissions: SharePermissions;
  lastUpdated: string;
  expiresAt: string;
  courseStatus?: string;
  learnerFirstName?: string;
  courseName?: string;
  instructorFirstName?: string;
  courseProgressPct?: number;
  completedLessons?: number;
  remainingLessons?: number;
  totalLessons?: number;
  skillAverageScore?: number;
  skillProficiencyLabel?: string;
  skills?: Pick<SkillScore, 'skill' | 'score' | 'status' | 'updatedAt'>[];
  feedbackItems?: PublicFeedbackItem[];
}

/**
 * Strictly allow-lists only permitted non-sensitive fields for the public report.
 * Sensitive details (phone, email, address, DOB, emergency contacts, documents,
 * licence numbers, internal notes, payments, fraud alerts) are NEVER returned.
 */
export function buildPublicProgressSnapshot(
  learner: Learner,
  course: Course | undefined,
  bookings: Booking[],
  instructor: Instructor | undefined,
  referenceDateIso: string,
): PublicProgressSnapshot {
  const permissions = resolveSharePermissions(learner.shareConfig);
  const stats = computeLearnerLogbookStats(learner, bookings, course, referenceDateIso);
  const normalizedSkills = normalizeLearnerSkills(learner.skills, referenceDateIso);
  const proficiency = computeSkillProficiencySummary(normalizedSkills);

  const submittedReports = bookings
    .filter((b) => b.learnerId === learner.id && b.status === 'Completed' && b.lessonReport)
    .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));

  const latestSkillDate = normalizedSkills
    .map((s) => s.updatedAt)
    .filter(Boolean)
    .sort()
    .pop();
  const latestReportDate = submittedReports[0]?.date;
  const lastUpdated =
    [learner.shareConfig.updatedAt, latestReportDate, latestSkillDate]
      .filter((d): d is string => Boolean(d))
      .sort()
      .pop() ?? referenceDateIso;

  const snapshot: PublicProgressSnapshot = {
    isMockDemoToken: learner.shareConfig.token.startsWith('fg-demo-'),
    permissions,
    lastUpdated,
    expiresAt: learner.shareConfig.expiresAt,
    courseStatus: learner.courseStatus,
  };

  if (permissions.basicInfo) {
    snapshot.learnerFirstName = learner.name.split(' ')[0] || 'Learner';
  }
  if (permissions.courseInfo) {
    snapshot.courseName = course?.name ?? learner.enrolledCourseName ?? 'Driving Course';
    if (instructor) {
      snapshot.instructorFirstName = instructor.name.split(' ')[0];
    }
  }
  if (permissions.overallProgress) {
    snapshot.courseProgressPct = stats.courseProgressPct;
  }
  if (permissions.completedLessons) {
    snapshot.completedLessons = stats.completedLessons;
  }
  if (permissions.remainingLessons) {
    snapshot.remainingLessons = stats.remainingLessons;
  }
  if (permissions.overallProgress || permissions.completedLessons || permissions.remainingLessons) {
    snapshot.totalLessons = stats.totalCourseLessons;
  }
  if (permissions.drivingSkills) {
    snapshot.skillAverageScore = proficiency.averageScore;
    snapshot.skillProficiencyLabel = proficiency.label;
    snapshot.skills = normalizedSkills.map((s) => ({
      skill: s.skill,
      score: s.score,
      status: s.status ?? 'Not Started',
      updatedAt: s.updatedAt,
    }));
  }
  if (permissions.instructorFeedback) {
    snapshot.feedbackItems = submittedReports.slice(0, 5).map((b) => ({
      id: b.id,
      date: b.date,
      lessonType: b.lessonType,
      performanceAssessment: b.lessonReport!.performanceAssessment,
      overallFeedback: b.lessonReport!.overallFeedback,
      strengths: b.lessonReport!.strengths,
      recommendedPractice: b.lessonReport!.recommendedPractice,
    }));
  }

  return snapshot;
}

/* ============================================================================
 * B. SUSPICIOUS ACTIVITY MONITORING — 7 MODULAR CONFIGURABLE RULES
 * ============================================================================ */

export const DEFAULT_FRAUD_RULE_CONFIG: FraudRuleConfig = {
  maxDailyLessonsPerLearner: 2,
  enableHighLessonCompletion: true,
  enableDuplicateCompletion: true,
  durationToleranceMinutes: 25,
  enableDurationMismatch: true,
  enableAttendanceMismatch: true,
  maxDailyLessonsPerInstructor: 5,
  enableInstructorActivity: true,
  enableOverlappingLessons: true,
  repeatedChangesThreshold: 3,
  enableRepeatedRecordChanges: true,
};

export interface DetectionRuleMeta {
  id: string;
  title: string;
  category: FraudAlertCategory;
  description: string;
  enabledKey: keyof FraudRuleConfig;
  thresholdKey?: keyof FraudRuleConfig;
  thresholdLabel?: string;
  min?: number;
  max?: number;
}

export const DETECTION_RULE_CATALOG: DetectionRuleMeta[] = [
  {
    id: 'RULE_HIGH_DAILY_LEARNER_COMPLETION',
    title: 'Rule 1 — Unusually High Lesson Completion',
    category: 'Lesson Completion',
    description: 'Flags when a learner has more lessons marked completed in one day than expected.',
    enabledKey: 'enableHighLessonCompletion',
    thresholdKey: 'maxDailyLessonsPerLearner',
    thresholdLabel: 'Max completed / day',
    min: 1,
    max: 10,
  },
  {
    id: 'RULE_DUPLICATE_LESSON_COMPLETION',
    title: 'Rule 2 — Duplicate Lesson Completion',
    category: 'Duplicate Completion',
    description: 'Flags when the same lesson booking records more than one completion event.',
    enabledKey: 'enableDuplicateCompletion',
  },
  {
    id: 'RULE_DURATION_MISMATCH',
    title: 'Rule 3 — Duration Mismatch',
    category: 'Duration Mismatch',
    description: 'Flags when recorded lesson duration differs significantly from scheduled slot duration.',
    enabledKey: 'enableDurationMismatch',
    thresholdKey: 'durationToleranceMinutes',
    thresholdLabel: 'Tolerance (minutes)',
    min: 5,
    max: 90,
  },
  {
    id: 'RULE_ATTENDANCE_MISMATCH',
    title: 'Rule 4 — Attendance Mismatch',
    category: 'Attendance Mismatch',
    description: 'Flags when attendance is recorded as Absent while lesson status is Completed.',
    enabledKey: 'enableAttendanceMismatch',
  },
  {
    id: 'RULE_UNUSUAL_INSTRUCTOR_ACTIVITY',
    title: 'Rule 5 — Unusual Instructor Activity',
    category: 'Instructor Activity',
    description: 'Flags when an instructor completes an unusually high number of lessons in a single day.',
    enabledKey: 'enableInstructorActivity',
    thresholdKey: 'maxDailyLessonsPerInstructor',
    thresholdLabel: 'Max completed / day',
    min: 2,
    max: 14,
  },
  {
    id: 'RULE_OVERLAPPING_LESSON_RECORDS',
    title: 'Rule 6 — Overlapping Lesson Records',
    category: 'Scheduling Conflict',
    description: 'Flags active or completed lessons with conflicting time windows for the same learner, instructor, or vehicle.',
    enabledKey: 'enableOverlappingLessons',
  },
  {
    id: 'RULE_REPEATED_RECORD_CHANGES',
    title: 'Rule 7 — Repeated Record Changes',
    category: 'Record Modification',
    description: 'Flags repeated modifications to sensitive lesson completion, report, or attendance records.',
    enabledKey: 'enableRepeatedRecordChanges',
    thresholdKey: 'repeatedChangesThreshold',
    thresholdLabel: 'Changes threshold',
    min: 2,
    max: 10,
  },
];

export const FRAUD_REVIEW_STATUS_OPTIONS: FraudReviewStatus[] = [
  'Pending Review',
  'Under Investigation',
  'Verified',
  'False Positive',
  'Resolved',
];

export function getFraudStatusTone(
  status: FraudReviewStatus,
): 'warning' | 'info' | 'danger' | 'neutral' | 'success' | 'purple' {
  switch (status) {
    case 'Pending Review':
      return 'warning';
    case 'Under Investigation':
      return 'purple';
    case 'Verified':
    case 'Flagged':
      return 'danger';
    case 'False Positive':
      return 'info';
    case 'Resolved':
    case 'Valid':
      return 'success';
    default:
      return 'neutral';
  }
}

export function normalizeFraudStatusLabel(status: FraudReviewStatus): string {
  if (status === 'Valid') return 'False Positive';
  if (status === 'Flagged') return 'Verified';
  return status;
}

export interface EvaluateSuspiciousInput {
  bookings: Booking[];
  learners: Learner[];
  instructors: Instructor[];
  existingAlerts: FraudAlert[];
  rules: FraudRuleConfig;
  referenceDateIso: string;
}

function makeAlertFingerprint(ruleId: string, subjectKey: string): string {
  return `${ruleId}::${subjectKey}`;
}

function intervalsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const s1 = timeToMinutes(aStart);
  const e1 = timeToMinutes(aEnd);
  const s2 = timeToMinutes(bStart);
  const e2 = timeToMinutes(bEnd);
  if (e1 <= s1 || e2 <= s2) return false;
  return s1 < e2 && s2 < e1;
}

/**
 * Pure, deterministic, event-safe evaluation across all 7 configurable rules.
 * Deduplicates by `eventFingerprint` so unchanged records never spawn repeat alerts.
 * All descriptions use neutral "Review Required" phrasing and never accuse users.
 */
export function evaluateSuspiciousActivities(input: EvaluateSuspiciousInput): FraudAlert[] {
  const { bookings, learners, instructors, existingAlerts, rules, referenceDateIso } = input;
  const knownFingerprints = new Set(
    existingAlerts
      .map((a) => a.eventFingerprint ?? `${a.ruleTriggered}::${a.bookingId ?? a.lessonId ?? a.id}`)
      .filter(Boolean),
  );
  const discovered: FraudAlert[] = [];

  const registerAlert = (
    fingerprint: string,
    payload: Omit<FraudAlert, 'id' | 'eventFingerprint' | 'reviewStatus' | 'reviewHistory'>,
  ) => {
    if (knownFingerprints.has(fingerprint)) return;
    knownFingerprints.add(fingerprint);
    discovered.push({
      ...payload,
      id: `sa-${Date.now()}-${discovered.length}-${Math.random().toString(36).slice(2, 5)}`,
      eventFingerprint: fingerprint,
      reviewStatus: 'Pending Review',
      reviewHistory: [
        {
          id: `frh-${Date.now()}-${discovered.length}`,
          action: 'Alert Created for Review',
          newStatus: 'Pending Review',
          timestamp: `${referenceDateIso} ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
          actor: 'Rule Monitor',
          note: `Flagged automatically by ${payload.ruleTriggered} for manual administrative review.`,
        },
      ],
    });
  };

  const completedBookings = bookings.filter((b) => b.status === 'Completed');

  // Rule 1: Unusually High Lesson Completion (Learner / Day)
  if (rules.enableHighLessonCompletion) {
    const byLearnerDate = new Map<string, Booking[]>();
    for (const b of completedBookings) {
      const key = `${b.learnerId}::${b.date}`;
      const list = byLearnerDate.get(key) ?? [];
      list.push(b);
      byLearnerDate.set(key, list);
    }
    for (const [key, list] of byLearnerDate.entries()) {
      if (list.length > rules.maxDailyLessonsPerLearner) {
        const sample = list[0];
        const learnerName = learners.find((l) => l.id === sample.learnerId)?.name ?? 'Learner';
        const fp = makeAlertFingerprint('RULE_HIGH_DAILY_LEARNER_COMPLETION', `${key}::${list.length}`);
        registerAlert(fp, {
          alertType: 'Unusually High Daily Lesson Completion',
          category: 'Lesson Completion',
          learnerId: sample.learnerId,
          bookingId: sample.id,
          lessonId: sample.id,
          instructorId: sample.instructorId,
          severity: list.length >= rules.maxDailyLessonsPerLearner + 2 ? 'High' : 'Medium',
          date: sample.date,
          ruleTriggered: 'RULE_HIGH_DAILY_LEARNER_COMPLETION',
          description: `${learnerName} has ${list.length} completed lessons recorded on ${sample.date} (review threshold: ${rules.maxDailyLessonsPerLearner}/day). Review required to confirm scheduling accuracy.`,
          evidenceSummary: `Bookings: ${list.map((b) => b.bookingCode ?? b.id).join(', ')}`,
        });
      }
    }
  }

  // Rule 2: Duplicate Lesson Completion
  if (rules.enableDuplicateCompletion) {
    for (const b of bookings) {
      const completionEvents = (b.history ?? []).filter((h) => h.action === 'Completed');
      if (completionEvents.length > 1) {
        const learnerName = learners.find((l) => l.id === b.learnerId)?.name ?? 'Learner';
        const fp = makeAlertFingerprint('RULE_DUPLICATE_LESSON_COMPLETION', `${b.id}::${completionEvents.length}`);
        registerAlert(fp, {
          alertType: 'Duplicate Lesson Completion Recorded',
          category: 'Duplicate Completion',
          learnerId: b.learnerId,
          bookingId: b.id,
          lessonId: b.id,
          instructorId: b.instructorId,
          severity: 'High',
          date: b.date,
          ruleTriggered: 'RULE_DUPLICATE_LESSON_COMPLETION',
          description: `Booking ${b.bookingCode ?? b.id} for ${learnerName} shows ${completionEvents.length} completion history events. Please verify against the lesson report log.`,
          evidenceSummary: `${completionEvents.length} completion timestamps recorded.`,
        });
      }
    }
  }

  // Rule 3: Duration Mismatch
  if (rules.enableDurationMismatch) {
    for (const b of completedBookings) {
      const slotMinutes = getBookingDurationMinutes(b.startTime, b.endTime);
      const recordedMinutes = b.durationMinutes ?? slotMinutes;
      const diff = Math.abs(recordedMinutes - slotMinutes);
      if (diff > rules.durationToleranceMinutes) {
        const learnerName = learners.find((l) => l.id === b.learnerId)?.name ?? 'Learner';
        const fp = makeAlertFingerprint('RULE_DURATION_MISMATCH', `${b.id}::${recordedMinutes}-${slotMinutes}`);
        registerAlert(fp, {
          alertType: 'Lesson Duration Mismatch',
          category: 'Duration Mismatch',
          learnerId: b.learnerId,
          bookingId: b.id,
          lessonId: b.id,
          instructorId: b.instructorId,
          severity: diff > rules.durationToleranceMinutes * 2 ? 'High' : 'Medium',
          date: b.date,
          ruleTriggered: 'RULE_DURATION_MISMATCH',
          description: `Recorded duration (${recordedMinutes} min) differs from scheduled slot (${slotMinutes} min) by ${diff} min for ${learnerName} (tolerance: ${rules.durationToleranceMinutes} min).`,
          evidenceSummary: `Slot ${b.startTime}–${b.endTime} (${slotMinutes} min) vs recorded ${recordedMinutes} min.`,
        });
      }
    }
  }

  // Rule 4: Attendance Mismatch
  if (rules.enableAttendanceMismatch) {
    for (const b of bookings) {
      if (b.status === 'Completed' && b.attendance === 'Absent') {
        const learnerName = learners.find((l) => l.id === b.learnerId)?.name ?? 'Learner';
        const fp = makeAlertFingerprint('RULE_ATTENDANCE_MISMATCH', b.id);
        registerAlert(fp, {
          alertType: 'Attendance & Completion Mismatch',
          category: 'Attendance Mismatch',
          learnerId: b.learnerId,
          bookingId: b.id,
          lessonId: b.id,
          instructorId: b.instructorId,
          severity: 'High',
          date: b.date,
          ruleTriggered: 'RULE_ATTENDANCE_MISMATCH',
          description: `Lesson ${b.bookingCode ?? b.id} for ${learnerName} is marked Completed while attendance is recorded as Absent. Review required.`,
          evidenceSummary: `Status: Completed · Attendance: Absent`,
        });
      }
    }
  }

  // Rule 5: Unusual Instructor Activity
  if (rules.enableInstructorActivity) {
    const byInstDate = new Map<string, Booking[]>();
    for (const b of completedBookings) {
      const key = `${b.instructorId}::${b.date}`;
      const list = byInstDate.get(key) ?? [];
      list.push(b);
      byInstDate.set(key, list);
    }
    for (const [key, list] of byInstDate.entries()) {
      if (list.length > rules.maxDailyLessonsPerInstructor) {
        const sample = list[0];
        const instName = instructors.find((i) => i.id === sample.instructorId)?.name ?? 'Instructor';
        const fp = makeAlertFingerprint('RULE_UNUSUAL_INSTRUCTOR_ACTIVITY', `${key}::${list.length}`);
        registerAlert(fp, {
          alertType: 'Unusual Instructor Completion Volume',
          category: 'Instructor Activity',
          learnerId: sample.learnerId,
          bookingId: sample.id,
          lessonId: sample.id,
          instructorId: sample.instructorId,
          severity: 'Medium',
          date: sample.date,
          ruleTriggered: 'RULE_UNUSUAL_INSTRUCTOR_ACTIVITY',
          description: `${instName} recorded ${list.length} completed lessons on ${sample.date} (review threshold: ${rules.maxDailyLessonsPerInstructor}/day). Review required to confirm schedule.`,
          evidenceSummary: `Bookings: ${list.map((b) => b.bookingCode ?? b.id).join(', ')}`,
        });
      }
    }
  }

  // Rule 6: Overlapping Lesson Records
  if (rules.enableOverlappingLessons) {
    const activeOrDone = bookings.filter((b) => b.status !== 'Cancelled' && b.status !== 'No Show');
    for (let i = 0; i < activeOrDone.length; i += 1) {
      for (let j = i + 1; j < activeOrDone.length; j += 1) {
        const a = activeOrDone[i];
        const b = activeOrDone[j];
        if (a.date !== b.date) continue;
        if (!intervalsOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) continue;

        const sharedResource =
          a.instructorId === b.instructorId
            ? 'instructor'
            : a.learnerId === b.learnerId
              ? 'learner'
              : a.vehicleId === b.vehicleId
                ? 'vehicle'
                : null;
        if (!sharedResource) continue;

        const pairKey = [a.id, b.id].sort().join('__');
        const fp = makeAlertFingerprint('RULE_OVERLAPPING_LESSON_RECORDS', pairKey);
        const learnerName = learners.find((l) => l.id === a.learnerId)?.name ?? 'Learner';
        registerAlert(fp, {
          alertType: 'Overlapping Lesson Time Records',
          category: 'Scheduling Conflict',
          learnerId: a.learnerId,
          bookingId: a.id,
          lessonId: a.id,
          instructorId: a.instructorId,
          severity: 'Medium',
          date: a.date,
          ruleTriggered: 'RULE_OVERLAPPING_LESSON_RECORDS',
          description: `Lessons ${a.bookingCode ?? a.id} (${a.startTime}–${a.endTime}) and ${b.bookingCode ?? b.id} (${b.startTime}–${b.endTime}) overlap on ${a.date} for the same ${sharedResource} (${learnerName}).`,
          evidenceSummary: `Conflicting ${sharedResource} window on ${a.date}.`,
        });
      }
    }
  }

  // Rule 7: Repeated Sensitive Record Changes
  if (rules.enableRepeatedRecordChanges) {
    for (const b of bookings) {
      const reportCorrections = b.lessonReport?.corrections?.length ?? 0;
      const sensitiveHistory = (b.history ?? []).filter(
        (h) =>
          h.action === 'Attendance Recorded' ||
          h.action === 'Report Corrected' ||
          h.action === 'Completed',
      ).length;
      const totalChanges = reportCorrections + Math.max(0, sensitiveHistory - 1);
      if (totalChanges >= rules.repeatedChangesThreshold) {
        const learnerName = learners.find((l) => l.id === b.learnerId)?.name ?? 'Learner';
        const fp = makeAlertFingerprint('RULE_REPEATED_RECORD_CHANGES', `${b.id}::${totalChanges}`);
        registerAlert(fp, {
          alertType: 'Repeated Sensitive Record Changes',
          category: 'Record Modification',
          learnerId: b.learnerId,
          bookingId: b.id,
          lessonId: b.id,
          instructorId: b.instructorId,
          severity: totalChanges >= rules.repeatedChangesThreshold + 2 ? 'High' : 'Low',
          date: b.date,
          ruleTriggered: 'RULE_REPEATED_RECORD_CHANGES',
          description: `Lesson ${b.bookingCode ?? b.id} for ${learnerName} has ${totalChanges} repeated edits across attendance/completion/report records (threshold: ${rules.repeatedChangesThreshold}).`,
          evidenceSummary: `${reportCorrections} report correction(s), ${sensitiveHistory} sensitive status event(s).`,
        });
      }
    }
  }

  return discovered;
}

/* ============================================================================
 * C. NOTIFICATION CENTER — CATEGORIES, RBAC FILTERING & HELPERS
 * ============================================================================ */

export const NOTIFICATION_CATEGORY_META: Record<
  NotificationCategory,
  { label: string; group: string; tone: 'info' | 'success' | 'warning' | 'danger' | 'purple' | 'neutral' }
> = {
  booking: { label: 'Booking', group: 'booking', tone: 'info' },
  lesson: { label: 'Lesson', group: 'lesson', tone: 'success' },
  payment: { label: 'Payment', group: 'payment', tone: 'warning' },
  course: { label: 'Course', group: 'course', tone: 'purple' },
  licence: { label: 'Licence & RTO', group: 'licence', tone: 'info' },
  vehicle: { label: 'Vehicle', group: 'vehicle', tone: 'warning' },
  breakdown: { label: 'Vehicle Alert', group: 'vehicle', tone: 'danger' },
  security: { label: 'Security', group: 'security', tone: 'purple' },
  fraud: { label: 'Review Required', group: 'security', tone: 'danger' },
};

export const NOTIFICATION_FILTER_GROUPS = [
  { id: 'all', label: 'All' },
  { id: 'booking', label: 'Booking' },
  { id: 'lesson', label: 'Lesson' },
  { id: 'payment', label: 'Payment' },
  { id: 'course', label: 'Course' },
  { id: 'licence', label: 'Licence' },
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'security', label: 'Security' },
] as const;

export type NotificationFilterGroup = (typeof NOTIFICATION_FILTER_GROUPS)[number]['id'];

export function matchesNotificationGroup(
  category: NotificationCategory,
  group: NotificationFilterGroup,
): boolean {
  if (group === 'all') return true;
  return NOTIFICATION_CATEGORY_META[category]?.group === group;
}

/**
 * Enforces strict role-based notification access.
 * - Owner / Admin sees all administrative alerts including fraud review alerts.
 * - Staff sees operational updates (bookings, payments, courses, licences, vehicles),
 *   excluding owner-only internal fraud investigation alerts.
 * - Instructor sees assigned learner bookings, lesson updates, feedback, and relevant vehicle notices.
 * - Learner sees ONLY their personal booking, lesson, payment, course, licence, and progress-share updates.
 *   Learners NEVER see internal fraud investigation details.
 */
export function filterNotificationsForUser(
  notifications: NotificationItem[],
  role: UserRole,
  userId: string,
): NotificationItem[] {
  return notifications.filter((n) => {
    // Hard security guarantee: never expose internal fraud investigation alerts to learners
    if (role === 'learner' && n.category === 'fraud') return false;
    if (role === 'instructor' && n.category === 'fraud') return false;

    if (role === 'owner') return true;

    if (n.targetRoles && n.targetRoles.length > 0 && !n.targetRoles.includes(role)) {
      return false;
    }

    if (n.targetUserIds && n.targetUserIds.length > 0 && !n.targetUserIds.includes(userId)) {
      return false;
    }

    // Fallback rules for legacy notifications created without explicit targetRoles
    if (!n.targetRoles) {
      if (role === 'staff') return n.category !== 'fraud';
      if (role === 'instructor') {
        return ['booking', 'lesson', 'breakdown', 'vehicle'].includes(n.category);
      }
      if (role === 'learner') {
        return ['booking', 'lesson', 'payment', 'course', 'licence', 'security'].includes(n.category);
      }
    }
    return true;
  });
}

export function canDeleteNotification(role: UserRole, notification: NotificationItem): boolean {
  // Never allow deleting suspicious activity / fraud audit notifications from the bell
  if (notification.category === 'fraud') return false;
  if (notification.deletable === false) return false;
  if (role === 'owner') return true;
  if (role === 'staff') return notification.category !== 'security';
  if (role === 'learner' || role === 'instructor') {
    return notification.read || notification.category !== 'security';
  }
  return false;
}

export function formatNotificationDateTime(notification: NotificationItem): string {
  if (!notification.createdAtIso) return notification.timestamp;
  const parsed = new Date(notification.createdAtIso);
  if (Number.isNaN(parsed.getTime())) return notification.timestamp;
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
