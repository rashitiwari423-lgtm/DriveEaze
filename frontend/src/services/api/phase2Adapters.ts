import type {
  Course,
  Enquiry,
  EnquiryStatus,
  Learner,
  PaymentStatus,
  VehicleCategory,
} from '@/types/domain';

export type BackendEnquirySource =
  | 'CALL'
  | 'WALK_IN'
  | 'WHATSAPP'
  | 'WEBSITE'
  | 'REFERRAL'
  | 'OTHER';

export type BackendEnquiryStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'TRIAL_SCHEDULED'
  | 'TRIAL_COMPLETED'
  | 'ENROLLED'
  | 'LOST';

export type BackendEnrollmentStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'FROZEN';

export interface BackendCourseResponse {
  id: number;
  name: string;
  description: string | null;
  vehicleType: string;
  price: number;
  totalLessons: number;
  lessonDurationMinutes: number;
  theoryClasses: number;
  simulatorSessions: number;
  licenceServiceIncluded: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BackendCoursePayload {
  name: string;
  description?: string;
  vehicleType: string;
  price: number;
  totalLessons: number;
  lessonDurationMinutes: number;
  theoryClasses: number;
  simulatorSessions: number;
  licenceServiceIncluded: boolean;
}

export interface BackendEnquiryResponse {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  courseInterested: string;
  vehicleType: string | null;
  preferredTime: string | null;
  pickupRequired: boolean;
  source: BackendEnquirySource;
  status: BackendEnquiryStatus;
  notes: string | null;
  followUpDate: string | null;
  convertedLearnerId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackendEnquiryPayload {
  name: string;
  email?: string;
  phone: string;
  courseInterested: string;
  vehicleType?: string;
  preferredTime?: string;
  pickupRequired?: boolean;
  source?: BackendEnquirySource;
  notes?: string;
  followUpDate?: string;
}

export interface BackendConvertEnquiryPayload {
  courseId: number;
  existingLearnerId?: number;
  userId?: number;
  dateOfBirth?: string;
  address?: string;
  emergencyContact?: string;
  pickupLocation?: string;
  existingLicence?: string;
  startDate?: string;
  expectedEndDate?: string;
  agreedFee?: number;
}

export interface BackendLearnerResponse {
  id: number;
  userId: number | null;
  fullName: string;
  email: string | null;
  phone: string;
  dateOfBirth: string | null;
  address: string | null;
  emergencyContact: string | null;
  vehiclePreference: string | null;
  pickupLocation: string | null;
  existingLicence: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BackendLearnerPayload {
  userId?: number;
  fullName: string;
  email?: string;
  phone: string;
  dateOfBirth?: string;
  address?: string;
  emergencyContact?: string;
  vehiclePreference?: string;
  pickupLocation?: string;
  existingLicence?: string;
}

export interface BackendEnrollmentResponse {
  id: number;
  learnerId: number;
  learnerName: string;
  courseId: number;
  courseName: string;
  sourceEnquiryId: number | null;
  enrollmentDate: string;
  startDate: string | null;
  expectedEndDate: string | null;
  status: BackendEnrollmentStatus;
  totalLessons: number;
  completedLessons: number;
  remainingLessons: number;
  agreedFee: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackendEnrollmentPayload {
  learnerId: number;
  courseId: number;
  sourceEnquiryId?: number;
  enrollmentDate?: string;
  startDate?: string;
  expectedEndDate?: string;
  agreedFee?: number;
}

export interface BackendEnquiryConversionResponse {
  enquiry: BackendEnquiryResponse;
  learner: BackendLearnerResponse;
  enrollment: BackendEnrollmentResponse;
}

const SOURCE_TO_UI: Record<BackendEnquirySource, Enquiry['source']> = {
  CALL: 'Phone Call',
  WALK_IN: 'Walk-in',
  WHATSAPP: 'WhatsApp',
  WEBSITE: 'Website',
  REFERRAL: 'Referral',
  OTHER: 'Phone Call',
};

const SOURCE_TO_BACKEND: Record<Enquiry['source'], BackendEnquirySource> = {
  'Phone Call': 'CALL',
  'Walk-in': 'WALK_IN',
  WhatsApp: 'WHATSAPP',
  Website: 'WEBSITE',
  Referral: 'REFERRAL',
};

const STATUS_TO_UI: Record<BackendEnquiryStatus, EnquiryStatus> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  TRIAL_SCHEDULED: 'Trial Scheduled',
  TRIAL_COMPLETED: 'Trial Completed',
  ENROLLED: 'Enrolled',
  LOST: 'Lost',
};

const STATUS_TO_BACKEND: Record<EnquiryStatus, BackendEnquiryStatus> = {
  New: 'NEW',
  Contacted: 'CONTACTED',
  'Trial Scheduled': 'TRIAL_SCHEDULED',
  'Trial Completed': 'TRIAL_COMPLETED',
  Enrolled: 'ENROLLED',
  Lost: 'LOST',
};

export function toBackendEnquirySource(source: Enquiry['source']): BackendEnquirySource {
  return SOURCE_TO_BACKEND[source] ?? 'OTHER';
}

export function toBackendEnquiryStatus(status: EnquiryStatus): BackendEnquiryStatus {
  return STATUS_TO_BACKEND[status] ?? 'NEW';
}

export function toBackendVehicleType(category: VehicleCategory | string): string {
  const normalized = category.toLowerCase();
  if (normalized.includes('scooter') || normalized.includes('two')) return 'TWO_WHEELER';
  if (normalized.includes('sim')) return 'SIMULATOR';
  return 'CAR';
}

export function toUiVehicleCategory(vehicleType?: string | null): VehicleCategory {
  if (!vehicleType) return 'Car (Manual)';
  const normalized = vehicleType.toUpperCase();
  if (normalized.includes('TWO') || normalized.includes('SCOOT')) return 'Scooter';
  if (normalized.includes('SIM')) return 'Simulator';
  if (normalized.includes('AUTO')) return 'Car (Automatic)';
  return 'Car (Manual)';
}

export function mapBackendCourse(dto: BackendCourseResponse, enrolledCount = 0): Course {
  return {
    id: String(dto.id),
    code: `CRS-${String(dto.id).padStart(3, '0')}`,
    name: dto.name,
    vehicleType: toUiVehicleCategory(dto.vehicleType),
    durationLabel: `${Math.max(1, Math.ceil(dto.totalLessons / 5))} weeks`,
    lessonDurationMinutes: dto.lessonDurationMinutes,
    totalLessons: dto.totalLessons,
    theorySessions: dto.theoryClasses,
    simulatorSessions: dto.simulatorSessions,
    fee: Number(dto.price),
    extraLessonFee: dto.vehicleType === 'TWO_WHEELER' ? 300 : dto.lessonDurationMinutes >= 60 ? 700 : 450,
    includesLicenceAssistance: dto.licenceServiceIncluded,
    includesHomePickup: dto.vehicleType !== 'TWO_WHEELER',
    status: dto.active ? 'Active' : 'Inactive',
    enrolledCount,
    description: dto.description || `${dto.name} driving training program.`,
  };
}

export function mapBackendEnquiry(
  dto: BackendEnquiryResponse,
  courses: Course[]
): Enquiry {
  const matchedCourse = courses.find(
    (c) => c.name.toLowerCase() === dto.courseInterested.toLowerCase()
  );
  return {
    id: String(dto.id),
    name: dto.name,
    phone: dto.phone,
    email: dto.email ?? '',
    address: dto.pickupRequired ? 'Pickup requested' : 'Not provided',
    source: SOURCE_TO_UI[dto.source] ?? 'Phone Call',
    desiredCourseId: matchedCourse?.id ?? courses[0]?.id ?? '',
    desiredCourseName: dto.courseInterested,
    preferredVehicle: toUiVehicleCategory(dto.vehicleType ?? matchedCourse?.vehicleType),
    preferredTimeSlot: dto.preferredTime ?? 'Flexible',
    pickupArea: dto.pickupRequired ? 'Home pickup' : 'Center pickup',
    hasLearnersLicence: false,
    femaleInstructorPreferred: false,
    status: STATUS_TO_UI[dto.status] ?? 'New',
    assignedStaff: 'Front Desk Staff',
    nextFollowUp: dto.followUpDate ?? dto.createdAt.slice(0, 10),
    createdAt: dto.createdAt.slice(0, 10),
    convertedLearnerId: dto.convertedLearnerId ? String(dto.convertedLearnerId) : undefined,
    notes: dto.notes ?? '',
    followUps: [],
  };
}

export function mapBackendLearner(
  dto: BackendLearnerResponse,
  enrollments: BackendEnrollmentResponse[],
  courses: Course[]
): Learner {
  const learnerEnrollments = enrollments.filter((e) => e.learnerId === dto.id);
  const primary =
    learnerEnrollments.find((e) => e.status === 'ACTIVE') ?? learnerEnrollments[0];
  const matchedCourse = primary
    ? courses.find((c) => c.id === String(primary.courseId))
    : undefined;
  const totalLessons = primary?.totalLessons ?? matchedCourse?.totalLessons ?? 0;
  const completedLessons = primary?.completedLessons ?? 0;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  let status: Learner['status'] = dto.active ? 'Awaiting Activation' : 'Completed';
  if (primary) {
    if (primary.status === 'ACTIVE') status = 'Active';
    else if (primary.status === 'FROZEN') status = 'Frozen';
    else if (primary.status === 'COMPLETED') status = 'Completed';
    else status = 'Awaiting Activation';
  }

  const paymentStatus: PaymentStatus = 'Unpaid';

  return {
    id: String(dto.id),
    enrollmentCode: primary
      ? `ENR-${String(primary.id).padStart(4, '0')}`
      : `LRN-${String(dto.id).padStart(4, '0')}`,
    name: dto.fullName,
    dateOfBirth: dto.dateOfBirth ?? '',
    phone: dto.phone,
    email: dto.email ?? '',
    address: dto.address ?? '',
    pickupAddress: dto.pickupLocation ?? '',
    emergencyContact: dto.emergencyContact ?? '',
    courseId: primary ? String(primary.courseId) : '',
    courseName: primary?.courseName ?? 'Not enrolled',
    enrollmentDate: primary?.enrollmentDate ?? dto.createdAt.slice(0, 10),
    purchasedCredits: totalLessons,
    reservedCredits: 0,
    completedLessons,
    forfeitedCredits: 0,
    totalLessons,
    progressPercent,
    totalFee: primary ? Number(primary.agreedFee) : 0,
    amountPaid: 0,
    paymentStatus,
    status,
    assignedInstructorId: '',
    assignedInstructorName: 'Unassigned',
    preferredVehicleType: toUiVehicleCategory(dto.vehiclePreference ?? matchedCourse?.vehicleType),
    licenceStatus: dto.existingLicence ? 'LL Issued' : 'Documents Pending',
    convertedFromEnquiryId: primary?.sourceEnquiryId ? String(primary.sourceEnquiryId) : undefined,
    skills: [],
    documents: [],
    practiceTests: [],
  };
}
