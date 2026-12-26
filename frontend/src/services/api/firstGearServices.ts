import { requestWithFallback } from './httpClient';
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
  list: () => requestWithFallback<Learner[]>({ url: '/learners', method: 'GET' }, () => INITIAL_LEARNERS),
  create: (payload: Learner) =>
    requestWithFallback<Learner>({ url: '/learners', method: 'POST', data: payload }, () => payload),
};

export const enquiriesApi = {
  list: () => requestWithFallback<Enquiry[]>({ url: '/enquiries', method: 'GET' }, () => INITIAL_ENQUIRIES),
};

export const coursesApi = {
  list: () => requestWithFallback<Course[]>({ url: '/courses', method: 'GET' }, () => INITIAL_COURSES),
};

export const instructorsApi = {
  list: () =>
    requestWithFallback<Instructor[]>({ url: '/instructors', method: 'GET' }, () => INITIAL_INSTRUCTORS),
};

export const vehiclesApi = {
  list: () => requestWithFallback<Vehicle[]>({ url: '/vehicles', method: 'GET' }, () => INITIAL_VEHICLES),
};

export const bookingsApi = {
  list: () => requestWithFallback<Booking[]>({ url: '/bookings', method: 'GET' }, () => INITIAL_BOOKINGS),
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
