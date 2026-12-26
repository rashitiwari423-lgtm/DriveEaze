import { apiClient, apiEndpoints, setStoredToken } from './api';
import type {
  Booking,
  BookingStatus,
  Course,
  CourseStatus,
  CourseVehicleType,
  Enquiry,
  EnquiryStatus,
  Expense,
  ExpenseCategory,
  FraudAlert,
  FraudReviewStatus,
  FraudSeverity,
  FreezeHistoryEntry,
  Instructor,
  InstructorSkill,
  Learner,
  LicenceApplication,
  NotificationItem,
  Payment,
  PaymentMethod,
  PracticeTest,
  RtoAppointment,
  SkillName,
  SkillScore,
  SkillStatus,
  TransmissionType,
  UserProfile,
  UserRole,
  Vehicle,
  VehicleStatus,
  WeeklyWorkingHours,
} from '../types';
import { normalizeLearnerSkills } from '../utils/domain';
import { TODAY_ISO } from './mockData';

// ---------- Backend DTO Shapes ----------
export interface BackendUser {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: 'OWNER' | 'STAFF' | 'INSTRUCTOR' | 'LEARNER';
  active: boolean;
}

interface BackendCourse {
  id: number;
  name: string;
  description?: string | null;
  vehicleType: string;
  price: number;
  totalLessons: number;
  lessonDurationMinutes: number;
  theoryClasses: number;
  simulatorSessions: number;
  licenceServiceIncluded: boolean;
  active: boolean;
}

interface BackendLearner {
  id: number;
  userId?: number | null;
  fullName: string;
  email?: string | null;
  phone: string;
  dateOfBirth?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
  vehiclePreference?: string | null;
  pickupLocation?: string | null;
  existingLicence?: string | null;
  active: boolean;
  createdAt?: string;
}

interface BackendEnrollment {
  id: number;
  learnerId: number;
  learnerName: string;
  courseId: number;
  courseName: string;
  sourceEnquiryId?: number | null;
  enrollmentDate: string;
  startDate?: string | null;
  expectedEndDate?: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'FROZEN';
  totalLessons: number;
  completedLessons: number;
  remainingLessons: number;
  agreedFee: number;
}

interface BackendEnquiry {
  id: number;
  name: string;
  email?: string | null;
  phone: string;
  courseInterested: string;
  vehicleType?: string | null;
  preferredTime?: string | null;
  pickupRequired: boolean;
  source?: string | null;
  status: string;
  notes?: string | null;
  followUpDate?: string | null;
  convertedLearnerId?: number | null;
  createdAt: string;
}

interface BackendInstructor {
  id: number;
  userId?: number | null;
  employeeCode: string;
  fullName: string;
  phone: string;
  experienceYears: number;
  status: string;
  active: boolean;
  preferredShift?: string | null;
  skills: string[];
}

interface BackendVehicle {
  id: number;
  vehicleNumber: string;
  model: string;
  vehicleType: 'CAR' | 'SCOOTER';
  fuelType: string;
  status: string;
  active: boolean;
}

interface BackendLesson {
  id: number;
  learnerId: number;
  learnerName: string;
  enrollmentId: number;
  courseId: number;
  courseName: string;
  instructorId: number;
  instructorName: string;
  vehicleId: number;
  vehicleNumber: string;
  vehicleType: 'CAR' | 'SCOOTER';
  lessonDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  status: string;
  pickupRequired: boolean;
  pickupLocation?: string | null;
  notes?: string | null;
  createdAt?: string;
}

interface BackendPayment {
  id: number;
  learnerId: number;
  learnerName: string;
  enrollmentId: number;
  courseName: string;
  amount: number;
  paymentMethod: string;
  paymentType: string;
  transactionReference?: string | null;
  paymentDate: string;
  notes?: string | null;
}

interface BackendExpense {
  id: number;
  category: string;
  amount: number;
  description: string;
  expenseDate: string;
}

interface BackendFraudAlert {
  id: number;
  learnerId?: number | null;
  learnerName?: string | null;
  lessonId?: number | null;
  alertDate?: string | null;
  type: string;
  message: string;
  severity: string;
  status: string;
  createdAt: string;
}

interface BackendLicence {
  id: number;
  learnerId: number;
  learnerName: string;
  licenceNumber: string;
  issueDate: string;
  expiryDate: string;
  eligibilityDate?: string | null;
  licenceType: string;
  status: string;
  eligibleForTest: boolean;
}

interface BackendRtoTest {
  id: number;
  learnerId: number;
  learnerName: string;
  licenceId?: number | null;
  licenceNumber?: string | null;
  testDate: string;
  testTime?: string | null;
  testType: string;
  testCenter: string;
  bookingReference?: string | null;
  status: string;
  result: string;
  attemptNumber: number;
  notes?: string | null;
}

interface BackendNotification {
  id: number;
  lessonId?: number | null;
  notificationType?: string;
  message: string;
  read?: boolean;
  createdAt: string;
}

interface BackendFreeze {
  id: number;
  enrollmentId: number;
  enrollmentStatus: string;
  reason: string;
  startDate?: string | null;
  endDate?: string | null;
  status: string;
  requestedAt: string;
  approvedAt?: string | null;
  resumedAt?: string | null;
}

// ---------- Helpers ----------
const toUserRole = (r: BackendUser['role']): UserRole => r.toLowerCase() as UserRole;

const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner / Admin',
  staff: 'Front Desk Staff',
  instructor: 'Instructor',
  learner: 'Learner',
};

export function mapBackendUserToProfile(u: BackendUser): UserProfile {
  const role = toUserRole(u.role);
  return {
    id: String(u.id),
    name: u.name,
    email: u.email,
    phone: u.phone ?? undefined,
    role,
    roleLabel: ROLE_LABELS[role],
  };
}

const mapCourseVehicleType = (vt: string): CourseVehicleType =>
  vt.toUpperCase().includes('TWO') || vt.toUpperCase().includes('SCOOTER') ? 'Two-Wheeler' : 'Manual';

const mapEnquiryStatus = (st: string): EnquiryStatus => {
  switch (st) {
    case 'CONTACTED': return 'Contacted';
    case 'TRIAL_SCHEDULED': return 'Trial Scheduled';
    case 'TRIAL_COMPLETED': return 'Trial Completed';
    case 'ENROLLED': return 'Enrolled';
    case 'LOST': return 'Lost';
    default: return 'New';
  }
};

export const mapEnquiryStatusToBackend = (st: EnquiryStatus): string => {
  switch (st) {
    case 'Contacted': return 'CONTACTED';
    case 'Trial Scheduled': return 'TRIAL_SCHEDULED';
    case 'Trial Completed': return 'TRIAL_COMPLETED';
    case 'Enrolled': return 'ENROLLED';
    case 'Lost': return 'LOST';
    default: return 'NEW';
  }
};

const mapEnquirySource = (src?: string | null): Enquiry['source'] => {
  switch ((src ?? '').toUpperCase()) {
    case 'CALL': return 'Phone';
    case 'WALK_IN': return 'Walk-in';
    case 'WEBSITE': return 'Website';
    case 'REFERRAL': return 'Referral';
    default: return 'Social Media';
  }
};

const mapVehicleStatus = (st: string): VehicleStatus => {
  switch (st.toUpperCase()) {
    case 'BOOKED': return 'Booked';
    case 'MAINTENANCE': return 'Maintenance';
    case 'BREAKDOWN': return 'Breakdown';
    case 'INACTIVE': return 'Inactive';
    default: return 'Available';
  }
};

const mapBookingStatus = (st: string): BookingStatus => {
  switch (st.toUpperCase()) {
    case 'COMPLETED': return 'Completed';
    case 'CANCELLED': return 'Cancelled';
    case 'RESCHEDULED': return 'Rescheduled';
    default: return 'Scheduled';
  }
};

const mapCourseStatus = (st?: string): CourseStatus => {
  switch ((st ?? '').toUpperCase()) {
    case 'COMPLETED': return 'Completed';
    case 'FROZEN': return 'Frozen';
    default: return 'Active';
  }
};

const mapPaymentMethod = (m: string): PaymentMethod => {
  switch (m.toUpperCase()) {
    case 'UPI': return 'UPI';
    case 'CARD': return 'Card';
    case 'CASH': return 'Cash';
    default: return 'Other';
  }
};

const mapExpenseCategory = (c: string): ExpenseCategory => {
  switch (c.toUpperCase()) {
    case 'FUEL': return 'Fuel';
    case 'MAINTENANCE': return 'Vehicle Maintenance';
    case 'INSTRUCTOR': return 'Instructor Salary';
    default: return 'Other Expenses';
  }
};

const mapFraudSeverity = (s: string): FraudSeverity => {
  switch (s.toUpperCase()) {
    case 'HIGH': return 'High';
    case 'MEDIUM': return 'Medium';
    default: return 'Low';
  }
};

const mapFraudStatus = (s: string): FraudReviewStatus => {
  switch (s.toUpperCase()) {
    case 'REVIEWED': return 'Under Investigation';
    case 'RESOLVED': return 'Resolved';
    case 'DISMISSED': return 'False Positive';
    default: return 'Pending Review';
  }
};

const mapSkillName = (name: string): SkillName => {
  const n = name.toLowerCase();
  if (n.includes('steer')) return 'Steering';
  if (n.includes('clutch')) return 'Clutch';
  if (n.includes('gear')) return 'Gear shifting';
  if (n.includes('brak')) return 'Braking';
  if (n.includes('turn')) return 'Turning';
  if (n.includes('reverse')) return 'Reverse parking';
  if (n.includes('parallel')) return 'Parallel parking';
  if (n.includes('hill')) return 'Hill start';
  if (n.includes('sign')) return 'Road signs';
  if (n.includes('lane')) return 'Lane discipline';
  if (n.includes('traffic')) return 'Traffic awareness';
  return 'Road awareness';
};

const mapSkillStatus = (s: string): SkillStatus => {
  switch (s.toUpperCase()) {
    case 'LEARNING': return 'Learning';
    case 'IMPROVING': return 'Improving';
    case 'CONFIDENT': return 'Proficient';
    default: return 'Not Started';
  }
};

const DEFAULT_HOURS: WeeklyWorkingHours[] = (
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
).map((day) => ({
  day,
  enabled: day !== 'Sunday',
  start: '06:00',
  end: '20:00',
  slots: day !== 'Sunday'
    ? [{ id: `${day}-m`, start: '06:00', end: '12:00' }, { id: `${day}-e`, start: '16:00', end: '20:00' }]
    : [],
}));

const safeGet = async <T,>(path: string, fallback: T): Promise<T> => {
  try {
    const { data } = await apiClient.get<T>(path);
    return data;
  } catch {
    return fallback;
  }
};

export interface HydratedBackendData {
  courses: Course[];
  vehicles: Vehicle[];
  instructors: Instructor[];
  learners: Learner[];
  bookings: Booking[];
  enquiries: Enquiry[];
  payments: Payment[];
  expenses: Expense[];
  fraudAlerts: FraudAlert[];
  notifications: NotificationItem[];
  rtoAppointments: RtoAppointment[];
  licenceApplications: LicenceApplication[];
}

// Track numeric backend IDs cleanly for mutations
const stripPrefix = (id: string) => {
  const num = Number(id);
  return Number.isFinite(num) && num > 0 ? num : null;
};

export async function backendAuthLogin(email: string, password: string): Promise<{ token: string; profile: UserProfile }> {
  const { data } = await apiClient.post<{ token: string; user: BackendUser }>(
    apiEndpoints.auth.login,
    { email: email.trim(), password },
  );
  setStoredToken(data.token);
  return { token: data.token, profile: mapBackendUserToProfile(data.user) };
}

export async function backendAuthMe(): Promise<UserProfile> {
  const { data } = await apiClient.get<BackendUser>(apiEndpoints.auth.me);
  return mapBackendUserToProfile(data);
}

export async function backendAuthLogout(): Promise<void> {
  try {
    await apiClient.post(apiEndpoints.auth.logout);
  } catch {
    // Stateless JWT
  } finally {
    setStoredToken(null);
  }
}

export async function backendChatQuery(message: string): Promise<string> {
  const { data } = await apiClient.post<{ answer: string }>(apiEndpoints.chatbot, { message });
  return data.answer;
}

/**
 * Fetches all authorized backend data for the signed-in role and maps it
 * directly into the existing ZIP frontend state types (zero UI changes).
 */
export async function hydrateAllFromBackend(role: UserRole): Promise<HydratedBackendData> {
  const isAdmin = role === 'owner' || role === 'staff';
  const isLearner = role === 'learner';

  const [
    rawCourses,
    rawVehicles,
    rawInstructors,
    rawLearners,
    rawEnrollments,
    rawEnquiries,
    rawLessons,
    rawPayments,
    rawExpenses,
    rawFraud,
    rawLicences,
    rawRtoTests,
    rawNotifs,
  ] = await Promise.all([
    isAdmin ? safeGet<BackendCourse[]>(apiEndpoints.courses, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendVehicle[]>(apiEndpoints.vehicles, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendInstructor[]>(apiEndpoints.instructors, []) : Promise.resolve([]),
    isLearner
      ? safeGet<BackendLearner | null>(`${apiEndpoints.learners}/me`, null).then((l) => (l ? [l] : []))
      : isAdmin
        ? safeGet<BackendLearner[]>(apiEndpoints.learners, [])
        : Promise.resolve([]),
    isLearner
      ? safeGet<BackendEnrollment[]>(`${apiEndpoints.enrollments}/me`, [])
      : isAdmin
        ? safeGet<BackendEnrollment[]>(apiEndpoints.enrollments, [])
        : Promise.resolve([]),
    isAdmin ? safeGet<BackendEnquiry[]>(apiEndpoints.enquiries, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendLesson[]>(apiEndpoints.lessons, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendPayment[]>(apiEndpoints.payments, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendExpense[]>(apiEndpoints.expenses, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendFraudAlert[]>(apiEndpoints.fraudAlerts, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendLicence[]>(apiEndpoints.licences, []) : Promise.resolve([]),
    isAdmin ? safeGet<BackendRtoTest[]>(apiEndpoints.rtoTests, []) : Promise.resolve([]),
    safeGet<BackendNotification[]>(`${apiEndpoints.notifications}/me`, []),
  ]);

  // For learner, fetch own lessons, payments, licence, rto tests, and logbook
  let effectiveLessons = rawLessons;
  let effectivePayments = rawPayments;
  let effectiveLicences = rawLicences;
  let effectiveRtoTests = rawRtoTests;
  const learnerExtras = new Map<number, { skills: SkillScore[]; tests: PracticeTest[]; freeze?: BackendFreeze | null }>();

  if (isLearner && rawLearners[0]) {
    const lid = rawLearners[0].id;
    const [les, pays, lic, rtos, lb] = await Promise.all([
      safeGet<BackendLesson[]>(`${apiEndpoints.learners}/${lid}/lessons`, []),
      safeGet<BackendPayment[]>(`${apiEndpoints.learners}/${lid}/payments`, []),
      safeGet<BackendLicence | null>(`${apiEndpoints.learners}/${lid}/licence`, null),
      safeGet<BackendRtoTest[]>(`${apiEndpoints.learners}/${lid}/rto-tests`, []),
      safeGet<{ skills?: { skillName: string; status: string; score: number; instructorComment?: string; lastUpdatedAt?: string }[]; practiceTests?: { id: number; testType: string; totalQuestions: number; correctAnswers: number; passed: boolean; attemptedAt: string }[] } | null>(
        `${apiEndpoints.learners}/${lid}/logbook`,
        null,
      ),
    ]);
    effectiveLessons = les;
    effectivePayments = pays;
    effectiveLicences = lic ? [lic] : [];
    effectiveRtoTests = rtos;
    const frz = rawEnrollments[0]
      ? await safeGet<BackendFreeze | null>(`${apiEndpoints.enrollments}/${rawEnrollments[0].id}/freeze`, null)
      : null;
    learnerExtras.set(lid, {
      skills: (lb?.skills ?? []).map((s) => ({
        skill: mapSkillName(s.skillName),
        score: s.score,
        status: mapSkillStatus(s.status),
        notes: s.instructorComment ?? '',
        updatedAt: (s.lastUpdatedAt ?? TODAY_ISO).slice(0, 10),
      })),
      tests: (lb?.practiceTests ?? []).map((t) => ({
        id: String(t.id),
        title: t.testType.replaceAll('_', ' '),
        date: (t.attemptedAt ?? TODAY_ISO).slice(0, 10),
        score: t.correctAnswers,
        maxScore: t.totalQuestions,
        status: t.passed ? 'Passed' : 'Needs Review',
      })),
      freeze: frz,
    });
  }

  // For instructor, fetch today's lessons
  if (role === 'instructor') {
    const todayItems = await safeGet<{ lessonId: number }[]>(`${apiEndpoints.dashboard}/today-lessons`, []);
    const details = await Promise.all(
      todayItems.map((it) => safeGet<BackendLesson | null>(`${apiEndpoints.lessons}/${it.lessonId}`, null)),
    );
    effectiveLessons = details.filter((x): x is BackendLesson => x !== null);
  }

  // Enrollments count per course
  const enrCountByCourse = new Map<number, number>();
  const enrByLearner = new Map<number, BackendEnrollment>();
  const enrById = new Map<number, BackendEnrollment>();
  for (const e of rawEnrollments) {
    enrCountByCourse.set(e.courseId, (enrCountByCourse.get(e.courseId) ?? 0) + 1);
    enrById.set(e.id, e);
    if (!enrByLearner.has(e.learnerId) || e.status === 'ACTIVE' || e.status === 'FROZEN') {
      enrByLearner.set(e.learnerId, e);
    }
  }

  const licByLearner = new Map<number, BackendLicence>();
  for (const lc of effectiveLicences) {
    licByLearner.set(lc.learnerId, lc);
  }

  const courses: Course[] = rawCourses.map((c) => ({
    id: String(c.id),
    name: c.name,
    code: `CRS-${c.id}`,
    durationWeeks: Math.max(1, Math.ceil(c.totalLessons / 5)),
    totalLessons: c.totalLessons,
    lessonMinutes: c.lessonDurationMinutes,
    fee: Number(c.price),
    pricingType: c.totalLessons === 1 ? 'Per Lesson' : 'Package',
    currency: 'INR',
    vehicleType: mapCourseVehicleType(c.vehicleType),
    theoryClasses: c.theoryClasses,
    simulatorSessions: c.simulatorSessions,
    licenceAssistance: c.licenceServiceIncluded,
    pickupAvailable: true,
    status: c.active ? 'Active' : 'Inactive',
    description: c.description ?? '',
    enrolledCount: enrCountByCourse.get(c.id) ?? 0,
    feeHistory: [],
  }));

  const vehicles: Vehicle[] = rawVehicles.map((v) => ({
    id: String(v.id),
    vehicleCode: v.vehicleNumber,
    name: v.model,
    make: v.model.split(' ')[0] || 'Training',
    model: v.model,
    year: 2023,
    registrationNumber: v.vehicleNumber,
    vehicleType: v.vehicleType === 'SCOOTER' ? 'Scooter' : 'Hatchback',
    vehicleCategory: v.vehicleType === 'SCOOTER' ? 'Two-Wheeler' : 'Training Dual-Control',
    transmission: 'Manual' as TransmissionType,
    fuelType: v.fuelType.toUpperCase() === 'DIESEL' ? 'Diesel' : v.fuelType.toUpperCase() === 'ELECTRIC' ? 'Electric' : 'Petrol',
    mileageKm: 18500,
    status: mapVehicleStatus(v.status),
    insuranceExpiry: TODAY_ISO,
    nextServiceDue: TODAY_ISO,
    lastServiceKm: 15000,
    dualControls: v.vehicleType === 'CAR',
    blockedSlots: [],
    documents: [],
    maintenanceHistory: [],
    breakdownHistory: [],
  }));

  const instructors: Instructor[] = rawInstructors.map((i) => ({
    id: String(i.id),
    instructorCode: i.employeeCode,
    name: i.fullName,
    email: `${i.employeeCode.toLowerCase()}@demo.driveeaze.local`,
    phone: i.phone,
    shiftLabel: i.preferredShift ?? 'Full Day',
    experienceYears: i.experienceYears,
    rating: 4.8,
    vehicleSkills: (i.skills ?? []).map((s): InstructorSkill =>
      s.toUpperCase().includes('TWO') ? 'Two-Wheeler' : 'Manual',
    ),
    licenseId: i.employeeCode,
    status: i.status === 'ON_LEAVE' ? 'On Leave' : i.active ? 'Active' : 'Inactive',
    assignedVehicleId: vehicles[0]?.id ?? '',
    bio: `${i.experienceYears} years teaching experience.`,
    workingHours: DEFAULT_HOURS,
    blockedSlots: [],
    qualifications: [],
  }));

  const firstLessonByLearner = new Map<number, BackendLesson>();
  for (const les of effectiveLessons) {
    if (!firstLessonByLearner.has(les.learnerId)) {
      firstLessonByLearner.set(les.learnerId, les);
    }
  }

  const learners: Learner[] = rawLearners.map((l) => {
    const enr = enrByLearner.get(l.id);
    const lic = licByLearner.get(l.id);
    const les = firstLessonByLearner.get(l.id);
    const extra = learnerExtras.get(l.id);
    const freezes: FreezeHistoryEntry[] = extra?.freeze
      ? [{
          id: String(extra.freeze.id),
          requestedAt: extra.freeze.requestedAt.slice(0, 10),
          startDate: extra.freeze.startDate ?? TODAY_ISO,
          expectedResumeDate: extra.freeze.endDate ?? TODAY_ISO,
          reason: extra.freeze.reason,
          status: extra.freeze.status === 'APPROVED' ? 'Approved' : extra.freeze.status === 'COMPLETED' ? 'Resumed' : extra.freeze.status === 'REJECTED' ? 'Rejected' : 'Pending',
        }]
      : [];

    return {
      id: String(l.id),
      learnerCode: `LRN-${l.id}`,
      name: l.fullName,
      email: l.email ?? '',
      phone: l.phone,
      address: l.address ?? l.pickupLocation ?? '',
      dateOfBirth: l.dateOfBirth ?? '2000-01-01',
      courseId: enr ? String(enr.courseId) : (courses[0]?.id ?? ''),
      instructorId: les ? String(les.instructorId) : (instructors[0]?.id ?? ''),
      vehicleId: les ? String(les.vehicleId) : (vehicles[0]?.id ?? ''),
      vehiclePreference: 'Manual',
      pickupLocation: l.pickupLocation ?? '',
      enrollmentDate: enr?.enrollmentDate ?? (l.createdAt ?? TODAY_ISO).slice(0, 10),
      completedLessons: enr?.completedLessons ?? 0,
      totalLessons: enr?.totalLessons ?? 20,
      courseStatus: mapCourseStatus(enr?.status),
      agreedCourseFee: enr ? Number(enr.agreedFee) : undefined,
      enrolledCourseName: enr?.courseName,
      skills: normalizeLearnerSkills(extra?.skills ?? [], TODAY_ISO),
      practiceTests: extra?.tests ?? [],
      documents: [],
      licence: {
        licenceNumber: lic?.licenceNumber ?? l.existingLicence ?? 'Pending',
        category: lic?.licenceType ?? (l.vehiclePreference ?? 'CAR'),
        issueDate: lic?.issueDate ?? TODAY_ISO,
        expiryDate: lic?.expiryDate ?? TODAY_ISO,
        testEligible: lic?.eligibleForTest ?? false,
        rtoResult: 'Not Scheduled',
      },
      freezeHistory: freezes,
      shareConfig: {
        enabled: false,
        token: '',
        expiresAt: '',
        includeSkills: true,
        includeFeedback: true,
        includePracticeTests: true,
        views: 0,
      } as Learner['shareConfig'],
      notes: '',
    };
  });

  const enquiries: Enquiry[] = rawEnquiries.map((e) => {
    const matchedCourse = courses.find((c) => c.name.toLowerCase() === e.courseInterested.toLowerCase());
    return {
      id: String(e.id),
      name: e.name,
      phone: e.phone,
      email: e.email ?? '',
      source: mapEnquirySource(e.source),
      interestedCourseId: matchedCourse?.id ?? courses[0]?.id ?? '',
      preferredVehicle: e.vehicleType ?? 'CAR',
      preferredTime: e.preferredTime ?? undefined,
      followUpDate: e.followUpDate ?? undefined,
      status: mapEnquiryStatus(e.status),
      createdAt: (e.createdAt ?? TODAY_ISO).slice(0, 10),
      convertedLearnerId: e.convertedLearnerId ? String(e.convertedLearnerId) : undefined,
      assignedTo: 'Front Desk',
      notes: e.notes ?? '',
      followUps: [],
    };
  });

  const bookings: Booking[] = effectiveLessons.map((les) => ({
    id: String(les.id),
    bookingCode: `LES-${les.id}`,
    learnerId: String(les.learnerId),
    courseId: String(les.courseId),
    instructorId: String(les.instructorId),
    vehicleId: String(les.vehicleId),
    date: les.lessonDate,
    startTime: les.startTime.slice(0, 5),
    endTime: les.endTime.slice(0, 5),
    durationMinutes: les.durationMinutes,
    lessonType: 'Driving Lesson',
    status: mapBookingStatus(les.status),
    attendance: les.status === 'COMPLETED' ? 'Present' : 'Pending',
    pickupLocation: les.pickupLocation ?? 'Driving School',
    notes: les.notes ?? '',
    createdAt: (les.createdAt ?? TODAY_ISO).slice(0, 10),
    history: [],
    replacementHistory: [],
  }));

  const payments: Payment[] = effectivePayments.map((p) => {
    const enr = enrById.get(p.enrollmentId);
    return {
      id: String(p.id),
      invoiceNumber: `INV-${p.id}`,
      receiptNumber: `RCP-${p.id}`,
      learnerId: String(p.learnerId),
      courseId: enr ? String(enr.courseId) : (courses[0]?.id ?? ''),
      enrollmentId: String(p.enrollmentId),
      amount: Number(p.amount),
      date: p.paymentDate,
      method: mapPaymentMethod(p.paymentMethod),
      status: 'Paid',
      reference: p.transactionReference ?? `PAY-${p.id}`,
      notes: p.notes ?? '',
      isDemoMockRecord: false,
    };
  });

  const expenses: Expense[] = rawExpenses.map((ex) => ({
    id: String(ex.id),
    title: ex.description,
    date: ex.expenseDate,
    category: mapExpenseCategory(ex.category),
    description: ex.description,
    amount: Number(ex.amount),
    paymentMethod: 'Bank Transfer',
    vendor: 'DriveEaze Vendor',
    status: 'Active',
  }));

  const fraudAlerts: FraudAlert[] = rawFraud.map((fa) => ({
    id: String(fa.id),
    alertType: fa.type.replaceAll('_', ' '),
    learnerId: fa.learnerId ? String(fa.learnerId) : '',
    lessonId: fa.lessonId ? String(fa.lessonId) : undefined,
    severity: mapFraudSeverity(fa.severity),
    date: fa.alertDate ?? (fa.createdAt ?? TODAY_ISO).slice(0, 10),
    description: fa.message,
    ruleTriggered: fa.type.replaceAll('_', ' '),
    reviewStatus: mapFraudStatus(fa.status),
  }));

  const notifications: NotificationItem[] = rawNotifs.map((n) => ({
    id: String(n.id),
    category: n.notificationType === 'REPLACEMENT_UNAVAILABLE' ? 'breakdown' : 'vehicle',
    eventType: n.notificationType,
    title: (n.notificationType ?? 'Notification').replaceAll('_', ' '),
    message: n.message,
    timestamp: (n.createdAt ?? TODAY_ISO).slice(0, 10),
    createdAtIso: n.createdAt,
    read: Boolean(n.read),
    link: n.lessonId ? '/lessons' : '/notifications',
    deletable: false,
  }));

  const licenceApplications: LicenceApplication[] = effectiveLicences.map((lc) => ({
    id: String(lc.id),
    applicationNumber: lc.licenceNumber,
    learnerId: String(lc.learnerId),
    licenceType: 'LL',
    vehicleClasses: lc.licenceType.includes('TWO') ? ['MCWG'] : ['LMV'],
    rtoId: 'rto-1',
    applicationDate: lc.issueDate,
    status: lc.status === 'EXPIRED' ? 'Rejected' : lc.status === 'ACTIVE' ? 'Approved' : 'Application Under Review',
    documentsVerified: true,
    notes: `Expiry: ${lc.expiryDate}`,
    statusHistory: [],
    createdBy: 'Backend',
    updatedAt: TODAY_ISO,
  }));

  const rtoAppointments: RtoAppointment[] = effectiveRtoTests.map((rt) => ({
    id: String(rt.id),
    applicationId: rt.licenceId ? String(rt.licenceId) : '',
    learnerId: String(rt.learnerId),
    rtoId: 'rto-1',
    licenceType: rt.testType.includes('TWO') ? 'LL' : 'DL',
    vehicleClasses: rt.testType.includes('TWO') ? ['MCWG'] : ['LMV'],
    testDate: rt.testDate,
    appointmentTime: (rt.testTime ?? '10:00').slice(0, 5),
    slotLabel: rt.testCenter,
    status:
      rt.result === 'PASSED'
        ? 'Passed'
        : rt.result === 'FAILED'
          ? 'Failed'
          : rt.status === 'COMPLETED'
            ? 'Completed'
            : rt.status === 'CANCELLED'
              ? 'Cancelled'
              : 'Scheduled',
    result: rt.result === 'PASSED' ? 'Passed' : rt.result === 'FAILED' ? 'Failed' : 'Pending',
    attemptNumber: rt.attemptNumber,
    notes: rt.notes ?? '',
    createdAt: TODAY_ISO,
    updatedAt: TODAY_ISO,
    history: [],
  }));

  return {
    courses,
    vehicles,
    instructors,
    learners,
    bookings,
    enquiries,
    payments,
    expenses,
    fraudAlerts,
    notifications,
    rtoAppointments,
    licenceApplications,
  };
}

// Fire-and-forget backend persistence helpers called from AppContext mutators
export const backendMutations = {
  createEnquiry: (e: { name: string; phone: string; email?: string; courseName: string; vehicleType?: string; notes?: string }) =>
    apiClient.post(apiEndpoints.enquiries, {
      name: e.name,
      phone: e.phone,
      email: e.email || undefined,
      courseInterested: e.courseName || 'Car Learner',
      vehicleType: e.vehicleType || 'CAR',
      source: 'WALK_IN',
      notes: e.notes || undefined,
    }),
  updateEnquiryStatus: (id: string, status: EnquiryStatus) => {
    const nid = stripPrefix(id);
    return nid ? apiClient.patch(`${apiEndpoints.enquiries}/${nid}/status`, { status: mapEnquiryStatusToBackend(status) }) : Promise.resolve();
  },
  createLearner: (l: { fullName: string; phone: string; email?: string; address?: string; pickupLocation?: string; dateOfBirth?: string }) =>
    apiClient.post(apiEndpoints.learners, {
      fullName: l.fullName,
      phone: l.phone,
      email: l.email || undefined,
      address: l.address || undefined,
      pickupLocation: l.pickupLocation || undefined,
      dateOfBirth: l.dateOfBirth || undefined,
    }),
  createExpense: (ex: { category: string; amount: number; description: string; expenseDate?: string }) => {
    const cat = ex.category.toUpperCase().includes('FUEL')
      ? 'FUEL'
      : ex.category.toUpperCase().includes('MAINT') || ex.category.toUpperCase().includes('REPAIR')
        ? 'MAINTENANCE'
        : ex.category.toUpperCase().includes('INSTRUCT')
          ? 'INSTRUCTOR'
          : 'OTHER';
    return apiClient.post(apiEndpoints.expenses, {
      category: cat,
      amount: ex.amount,
      description: ex.description || ex.category,
      expenseDate: ex.expenseDate,
    });
  },
  cancelLesson: (id: string) => {
    const nid = stripPrefix(id);
    return nid ? apiClient.patch(`${apiEndpoints.lessons}/${nid}/cancel`) : Promise.resolve();
  },
  reviewFraudAlert: (id: string, status: FraudReviewStatus) => {
    const nid = stripPrefix(id);
    if (!nid) return Promise.resolve();
    const action = status === 'Resolved' ? 'resolve' : status === 'False Positive' ? 'dismiss' : 'review';
    return apiClient.patch(`${apiEndpoints.fraudAlerts}/${nid}/${action}`);
  },
  scanFraudAlerts: () => apiClient.post(`${apiEndpoints.fraudAlerts}/scan`),
  createPayment: (p: { learnerId: string; enrollmentId?: string; amount: number; method: string; reference?: string; date?: string; notes?: string }) => {
    const lid = stripPrefix(p.learnerId);
    const eid = p.enrollmentId ? stripPrefix(p.enrollmentId) : null;
    if (!lid || !eid) return Promise.resolve();
    const pm = p.method.toUpperCase().includes('UPI') ? 'UPI' : p.method.toUpperCase().includes('CARD') ? 'CARD' : 'CASH';
    return apiClient.post(apiEndpoints.payments, {
      learnerId: lid,
      enrollmentId: eid,
      amount: p.amount,
      paymentMethod: pm,
      paymentType: 'COURSE_FEE',
      transactionReference: p.reference || undefined,
      paymentDate: p.date || undefined,
      notes: p.notes || undefined,
    });
  },
};
