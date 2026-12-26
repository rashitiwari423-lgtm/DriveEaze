import { apiClient, apiEndpoints } from './api';
import type {
  Booking,
  LessonAttendance,
  LessonReport,
  LessonSkillUpdate,
  PerformanceAssessment,
  SkillAssessmentRecord,
  SkillName,
  SkillStatus,
} from '../types';

export interface RecordAttendancePayload {
  attendance: Exclude<LessonAttendance, 'Pending'>;
  attendanceNote?: string;
}

export interface SubmitLessonReportPayload {
  attendance: Exclude<LessonAttendance, 'Pending' | 'Absent'>;
  attendanceNote?: string;
  lessonNotes: string;
  overallFeedback: string;
  strengths: string;
  areasNeedingImprovement: string;
  recommendedPractice: string;
  performanceAssessment: PerformanceAssessment;
  rating: number;
  skillsPracticed: SkillName[];
  skillAssessments: LessonSkillUpdate[];
}

export interface CorrectLessonReportPayload {
  reason: string;
  overallFeedback: string;
  strengths?: string;
  areasNeedingImprovement?: string;
  recommendedPractice?: string;
  performanceAssessment?: PerformanceAssessment;
  rating?: number;
}

export interface UpdateSkillAssessmentPayload {
  skill: SkillName;
  status: SkillStatus;
  score: number;
  feedback: string;
  improvementArea?: string;
  lessonId?: string;
}

export interface LearnerLogbookResponse {
  learnerId: string;
  completedLessons: number;
  totalCourseLessons: number;
  cancelledLessons: number;
  upcomingLessons: number;
  lessons: Booking[];
  skillAssessments: SkillAssessmentRecord[];
}

/**
 * Spring Boot REST API-ready service module for Lesson Progress & Digital Learner Logbook.
 * Authoritative RBAC, duplicate-completion prevention, and historical report immutability
 * must be enforced on the backend in production.
 */
export const lessonsApi = {
  async listLessons(params?: {
    instructorId?: string;
    learnerId?: string;
    date?: string;
    status?: string;
    pendingReportsOnly?: boolean;
  }): Promise<Booking[]> {
    const { data } = await apiClient.get<Booking[]>(apiEndpoints.lessons, { params });
    return data;
  },

  async getLessonById(lessonId: string): Promise<Booking> {
    const { data } = await apiClient.get<Booking>(`${apiEndpoints.lessons}/${lessonId}`);
    return data;
  },

  async recordAttendance(
    lessonId: string,
    payload: RecordAttendancePayload,
  ): Promise<Booking> {
    const { data } = await apiClient.patch<Booking>(
      `${apiEndpoints.lessons}/${lessonId}/attendance`,
      payload,
    );
    return data;
  },

  async submitLessonReport(
    lessonId: string,
    payload: SubmitLessonReportPayload,
  ): Promise<{ lesson: Booking; report: LessonReport }> {
    const { data } = await apiClient.post<{ lesson: Booking; report: LessonReport }>(
      `${apiEndpoints.lessons}/${lessonId}/report`,
      payload,
    );
    return data;
  },

  async correctLessonReport(
    lessonId: string,
    payload: CorrectLessonReportPayload,
  ): Promise<LessonReport> {
    const { data } = await apiClient.patch<LessonReport>(
      `${apiEndpoints.lessons}/${lessonId}/report/correction`,
      payload,
    );
    return data;
  },

  async getLearnerLogbook(learnerId: string): Promise<LearnerLogbookResponse> {
    const { data } = await apiClient.get<LearnerLogbookResponse>(
      `${apiEndpoints.logbook}/${learnerId}`,
    );
    return data;
  },

  async getLearnerSkillAssessments(learnerId: string): Promise<SkillAssessmentRecord[]> {
    const { data } = await apiClient.get<SkillAssessmentRecord[]>(
      `${apiEndpoints.progress}/${learnerId}/assessments`,
    );
    return data;
  },

  async updateSkillAssessment(
    learnerId: string,
    payload: UpdateSkillAssessmentPayload,
  ): Promise<SkillAssessmentRecord> {
    const { data } = await apiClient.post<SkillAssessmentRecord>(
      `${apiEndpoints.progress}/${learnerId}/assessments`,
      payload,
    );
    return data;
  },
};
