import { httpClient, requestWithFallback } from './httpClient';
import type {
  BackendConvertEnquiryPayload,
  BackendCoursePayload,
  BackendCourseResponse,
  BackendEnquiryConversionResponse,
  BackendEnquiryPayload,
  BackendEnquiryResponse,
  BackendEnquiryStatus,
  BackendEnrollmentPayload,
  BackendEnrollmentResponse,
  BackendEnrollmentStatus,
  BackendLearnerPayload,
  BackendLearnerResponse,
} from './phase2Adapters';
import {
  DEMO_USERS,
  INITIAL_BOOKINGS,
  INITIAL_COURSES,
  INITIAL_ENQUIRIES,
  INITIAL_EXPENSES,
  INITIAL_FRAUD_ALERTS,
  INITIAL_FREEZE_REQUESTS,
  INITIAL_INSTRUCTORS,
  INITIAL_LEARNERS,
  INITIAL_LICENCE_CASES,
  INITIAL_LOGBOOK_EVENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYMENTS,
  INITIAL_SHARE_LINKS,
  INITIAL_VEHICLES,
} from './mockData';
import type {
  AuthUser,
  Booking,
  Course,
  Enquiry,
  Expense,
  FraudAlert,
  FreezeRequest,
  Instructor,
  Learner,
  LicenceCase,
  LogbookEvent,
  NotificationItem,
  Payment,
  ShareLink,
  UserRole,
  Vehicle,
} from '@/types/domain';

interface BackendUserSummary {
  id: number | string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  active?: boolean;
}

interface BackendAuthResponse {
  token: string;
  user: BackendUserSummary;
}

const ROLE_LABELS: Record<UserRole, string> = {
  OWNER: 'Owner / Admin',
  STAFF: 'Front Desk Staff',
  INSTRUCTOR: 'Senior Instructor',
  LEARNER: 'Learner',
};

function mapBackendUser(u: BackendUserSummary): AuthUser {
  const parts = (u.name || 'FG').trim().split(/\s+/);
  const initials = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'FG';
  return {
    id: String(u.id),
    name: u.name,
    email: u.email,
    role: u.role,
    roleLabel: ROLE_LABELS[u.role] ?? u.role,
    avatarInitials: initials,
    phone: u.phone ?? '+91 98220 00000',
    instructorId: u.role === 'INSTRUCTOR' ? 'inst-1' : undefined,
    learnerId: u.role === 'LEARNER' ? 'lrn-1' : undefined,
  };
}

export const authApi = {
  login: async (email: string, password: string, role?: UserRole) => {
    const res = await requestWithFallback<BackendAuthResponse | { token: string; user: AuthUser }>(
      { url: '/auth/login', method: 'POST', data: { email, password } },
      () => {
        const chosenRole =
          role ??
          (email.includes('staff')
            ? 'STAFF'
            : email.includes('vikram') || email.includes('instructor')
              ? 'INSTRUCTOR'
              : email.includes('aarav') || email.includes('learner')
                ? 'LEARNER'
                : 'OWNER');
        return {
          token: `fg-demo-${chosenRole.toLowerCase()}-token`,
          user: DEMO_USERS[chosenRole],
        };
      }
    );
    const mappedUser = 'roleLabel' in res.user ? res.user : mapBackendUser(res.user);
    return { token: res.token, user: mappedUser };
  },
  me: async () => {
    const res = await requestWithFallback<BackendUserSummary | AuthUser>(
      { url: '/auth/me', method: 'GET' },
      () => DEMO_USERS.OWNER
    );
    return 'roleLabel' in res ? res : mapBackendUser(res);
  },
  logout: () =>
    requestWithFallback<{ message: string }>(
      { url: '/auth/logout', method: 'POST' },
      () => ({ message: 'Logged out locally.' })
    ),
  health: () =>
    requestWithFallback<{ status: string; service: string }>(
      { url: '/health', method: 'GET' },
      () => ({ status: 'UP', service: 'FirstGear Frontend Workspace' })
    ),
  requestPasswordReset: (email: string) =>
    requestWithFallback<{ sent: boolean; message: string }>(
      { url: '/auth/forgot-password', method: 'POST', data: { email } },
      () => ({
        sent: true,
        message: `Reset link dispatched to ${email} (if registered).`,
      })
    ),
  resetPassword: (token: string) =>
    requestWithFallback<{ updated: boolean }>(
      { url: '/auth/reset-password', method: 'POST', data: { token } },
      () => ({ updated: true })
    ),
};

export const learnersApi = {
  list: (params?: { search?: string; active?: boolean }) =>
    requestWithFallback<Learner[]>({ url: '/learners', method: 'GET', params }, () => INITIAL_LEARNERS),
  listLive: async (params?: { search?: string; active?: boolean }) =>
    (await httpClient.get<BackendLearnerResponse[]>('/learners', { params })).data,
  getById: (id: string) =>
    requestWithFallback<Learner | undefined>(
      { url: `/learners/${id}`, method: 'GET' },
      () => INITIAL_LEARNERS.find((l) => l.id === id)
    ),
  me: () =>
    requestWithFallback<Learner>({ url: '/learners/me', method: 'GET' }, () => INITIAL_LEARNERS[0]),
  meLive: async () => (await httpClient.get<BackendLearnerResponse>('/learners/me')).data,
  create: (payload: Learner) =>
    requestWithFallback<Learner>({ url: '/learners', method: 'POST', data: payload }, () => payload),
  createLive: async (payload: BackendLearnerPayload) =>
    (await httpClient.post<BackendLearnerResponse>('/learners', payload)).data,
  update: (id: string, payload: Partial<Learner>) =>
    requestWithFallback<Partial<Learner>>(
      { url: `/learners/${id}`, method: 'PUT', data: payload },
      () => payload
    ),
  updateLive: async (id: string | number, payload: BackendLearnerPayload) =>
    (await httpClient.put<BackendLearnerResponse>(`/learners/${id}`, payload)).data,
  updateStatus: (id: string, active: boolean) =>
    requestWithFallback<{ active: boolean }>(
      { url: `/learners/${id}/status`, method: 'PATCH', data: { active } },
      () => ({ active })
    ),
  updateStatusLive: async (id: string | number, active: boolean) =>
    (await httpClient.patch<BackendLearnerResponse>(`/learners/${id}/status`, { active })).data,
};

export const enquiriesApi = {
  list: (status?: string) =>
    requestWithFallback<Enquiry[]>(
      { url: '/enquiries', method: 'GET', params: status ? { status } : undefined },
      () => INITIAL_ENQUIRIES
    ),
  listLive: async (status?: BackendEnquiryStatus) =>
    (
      await httpClient.get<BackendEnquiryResponse[]>('/enquiries', {
        params: status ? { status } : undefined,
      })
    ).data,
  getById: (id: string) =>
    requestWithFallback<Enquiry | undefined>(
      { url: `/enquiries/${id}`, method: 'GET' },
      () => INITIAL_ENQUIRIES.find((e) => e.id === id)
    ),
  create: (payload: Enquiry) =>
    requestWithFallback<Enquiry>({ url: '/enquiries', method: 'POST', data: payload }, () => payload),
  createLive: async (payload: BackendEnquiryPayload) =>
    (await httpClient.post<BackendEnquiryResponse>('/enquiries', payload)).data,
  update: (id: string, payload: Partial<Enquiry>) =>
    requestWithFallback<Partial<Enquiry>>(
      { url: `/enquiries/${id}`, method: 'PUT', data: payload },
      () => payload
    ),
  updateLive: async (id: string | number, payload: BackendEnquiryPayload) =>
    (await httpClient.put<BackendEnquiryResponse>(`/enquiries/${id}`, payload)).data,
  updateStatus: (id: string, status: string) =>
    requestWithFallback<{ status: string }>(
      { url: `/enquiries/${id}/status`, method: 'PATCH', data: { status } },
      () => ({ status })
    ),
  updateStatusLive: async (id: string | number, status: BackendEnquiryStatus) =>
    (await httpClient.patch<BackendEnquiryResponse>(`/enquiries/${id}/status`, { status })).data,
  deleteLive: async (id: string | number) => {
    await httpClient.delete(`/enquiries/${id}`);
  },
  convert: (
    id: string,
    payload: { courseId: number | string; pickupLocation: string; startDate: string; agreedFee: number }
  ) =>
    requestWithFallback<{ converted: boolean }>(
      { url: `/enquiries/${id}/convert`, method: 'POST', data: payload },
      () => ({ converted: true })
    ),
  convertLive: async (id: string | number, payload: BackendConvertEnquiryPayload) =>
    (await httpClient.post<BackendEnquiryConversionResponse>(`/enquiries/${id}/convert`, payload))
      .data,
};

export const coursesApi = {
  list: () => requestWithFallback<Course[]>({ url: '/courses', method: 'GET' }, () => INITIAL_COURSES),
  listLive: async () => (await httpClient.get<BackendCourseResponse[]>('/courses')).data,
  listActive: () =>
    requestWithFallback<Course[]>(
      { url: '/courses/active', method: 'GET' },
      () => INITIAL_COURSES.filter((c) => c.status === 'Active')
    ),
  listActiveLive: async () =>
    (await httpClient.get<BackendCourseResponse[]>('/courses/active')).data,
  createLive: async (payload: BackendCoursePayload) =>
    (await httpClient.post<BackendCourseResponse>('/courses', payload)).data,
  updateLive: async (id: string | number, payload: BackendCoursePayload) =>
    (await httpClient.put<BackendCourseResponse>(`/courses/${id}`, payload)).data,
  updateStatusLive: async (id: string | number, active: boolean) =>
    (await httpClient.patch<BackendCourseResponse>(`/courses/${id}/status`, { active })).data,
};

export const enrollmentsApi = {
  listLive: async () =>
    (await httpClient.get<BackendEnrollmentResponse[]>('/enrollments')).data,
  listMineLive: async () =>
    (await httpClient.get<BackendEnrollmentResponse[]>('/enrollments/me')).data,
  getByIdLive: async (id: string | number) =>
    (await httpClient.get<BackendEnrollmentResponse>(`/enrollments/${id}`)).data,
  listByLearnerLive: async (learnerId: string | number) =>
    (await httpClient.get<BackendEnrollmentResponse[]>(`/learners/${learnerId}/enrollments`)).data,
  createLive: async (payload: BackendEnrollmentPayload) =>
    (await httpClient.post<BackendEnrollmentResponse>('/enrollments', payload)).data,
  updateLive: async (
    id: string | number,
    payload: {
      startDate?: string;
      expectedEndDate?: string;
      agreedFee?: number;
      status?: BackendEnrollmentStatus;
    }
  ) => (await httpClient.put<BackendEnrollmentResponse>(`/enrollments/${id}`, payload)).data,
  cancelLive: async (id: string | number) =>
    (await httpClient.patch<BackendEnrollmentResponse>(`/enrollments/${id}/cancel`)).data,
};

export const instructorsApi = {
  list: () =>
    requestWithFallback<Instructor[]>({ url: '/instructors', method: 'GET' }, () => INITIAL_INSTRUCTORS),
};

export const vehiclesApi = {
  list: () => requestWithFallback<Vehicle[]>({ url: '/vehicles', method: 'GET' }, () => INITIAL_VEHICLES),
  updateStatus: (id: string, status: string) =>
    requestWithFallback<{ status: string }>(
      { url: `/vehicles/${id}/status`, method: 'PATCH', data: { status } },
      () => ({ status })
    ),
};

export const bookingsApi = {
  list: (params?: { date?: string; status?: string }) =>
    requestWithFallback<Booking[]>({ url: '/lessons', method: 'GET', params }, () => INITIAL_BOOKINGS),
  reschedule: (id: string, payload: { lessonDate: string; startTime: string }) =>
    requestWithFallback<{ updated: boolean }>(
      { url: `/lessons/${id}/reschedule`, method: 'PATCH', data: payload },
      () => ({ updated: true })
    ),
  cancel: (id: string) =>
    requestWithFallback<{ cancelled: boolean }>(
      { url: `/lessons/${id}/cancel`, method: 'PATCH' },
      () => ({ cancelled: true })
    ),
  availableSlots: (date: string, courseId: string) =>
    requestWithFallback<unknown[]>(
      { url: '/availability', method: 'GET', params: { date, courseId } },
      () => []
    ),
};

export const licencesApi = {
  list: () =>
    requestWithFallback<LicenceCase[]>({ url: '/licences', method: 'GET' }, () => INITIAL_LICENCE_CASES),
};

export const paymentsApi = {
  list: () => requestWithFallback<Payment[]>({ url: '/payments', method: 'GET' }, () => INITIAL_PAYMENTS),
};

export const expensesApi = {
  list: () => requestWithFallback<Expense[]>({ url: '/expenses', method: 'GET' }, () => INITIAL_EXPENSES),
};

export const freezeApi = {
  list: () =>
    requestWithFallback<FreezeRequest[]>({ url: '/freeze-requests', method: 'GET' }, () => INITIAL_FREEZE_REQUESTS),
};

export const shareApi = {
  list: () => requestWithFallback<ShareLink[]>({ url: '/progress-shares', method: 'GET' }, () => INITIAL_SHARE_LINKS),
};

export const fraudApi = {
  list: () =>
    requestWithFallback<FraudAlert[]>({ url: '/fraud-alerts', method: 'GET' }, () => INITIAL_FRAUD_ALERTS),
};

export const logbookApi = {
  list: () =>
    requestWithFallback<LogbookEvent[]>({ url: '/logbook', method: 'GET' }, () => INITIAL_LOGBOOK_EVENTS),
};

export const notificationsApi = {
  list: () =>
    requestWithFallback<NotificationItem[]>({ url: '/notifications', method: 'GET' }, () => INITIAL_NOTIFICATIONS),
};
