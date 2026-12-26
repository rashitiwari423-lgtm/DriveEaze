import type { LessonAttendance, PerformanceAssessment, SkillStatus } from '../../types';

export const SKILL_STATUS_OPTIONS: SkillStatus[] = [
  'Not Started',
  'Learning',
  'Improving',
  'Proficient',
  'Completed',
];

export const ATTENDANCE_OPTIONS: {
  value: Exclude<LessonAttendance, 'Pending'>;
  label: string;
  description: string;
}[] = [
  {
    value: 'Present',
    label: 'Present',
    description: 'Learner attended on time and completed the scheduled practical session.',
  },
  {
    value: 'Late',
    label: 'Late',
    description: 'Learner arrived late; eligible to complete with shortened duration noted.',
  },
  {
    value: 'Absent',
    label: 'Absent',
    description: 'Learner did not attend. Lesson will NOT be counted as completed.',
  },
];

export const PERFORMANCE_ASSESSMENTS: PerformanceAssessment[] = [
  'Needs Practice',
  'Developing',
  'Satisfactory',
  'Good',
  'Excellent',
];

export function getPerformanceTone(
  assessment?: PerformanceAssessment,
): 'danger' | 'warning' | 'info' | 'purple' | 'success' | 'neutral' {
  switch (assessment) {
    case 'Needs Practice':
      return 'danger';
    case 'Developing':
      return 'warning';
    case 'Satisfactory':
      return 'info';
    case 'Good':
      return 'purple';
    case 'Excellent':
      return 'success';
    default:
      return 'neutral';
  }
}
