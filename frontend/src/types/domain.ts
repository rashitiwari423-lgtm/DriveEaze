export type UserRole = 'OWNER' | 'STAFF' | 'INSTRUCTOR' | 'LEARNER';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  avatarInitials: string;
  phone: string;
  instructorId?: string;
  learnerId?: string;
}

export type LearnerStatus = 'Active' | 'Frozen' | 'Completed' | 'Awaiting Activation';
export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';
export type VehicleCategory = 'Car (Manual)' | 'Car (Automatic)' | 'Scooter' | 'Simulator';

export interface SkillProgress {
  skill:
    | 'Steering'
    | 'Braking'
    | 'Clutch'
    | 'Gear shifting'
    | 'Turning'
    | 'Reverse parking'
    | 'Hill start'
    | 'Traffic awareness'
    | 'Road signs';
  rating: 'Not Assessed' | 'Needs Practice' | 'Improving' | 'Competent';
  score: number; // 0-100
  lastUpdated: string;
  instructorNote?: string;
}

export interface LearnerDocument {
  id: string;
  name: string;
  type: 'ID Proof' | 'Address Proof' | 'Medical Certificate' | 'Photo' | 'Learner Licence';
  status: 'Verified' | 'Pending Review' | 'Missing';
  uploadedAt: string;
}

export interface PracticeTestAttempt {
  id: string;
  title: string;
  date: string;
  score: number;
  totalQuestions: number;
  passed: boolean;
  weakTopic?: string;
}

export interface Learner {
  id: string;
  enrollmentCode: string;
  name: string;
  dateOfBirth: string;
  phone: string;
  email: string;
  address: string;
  pickupAddress: string;
  emergencyContact: string;
  courseId: string;
  courseName: string;
  enrollmentDate: string;
  purchasedCredits: number;
  reservedCredits: number;
  completedLessons: number;
  forfeitedCredits: number;
  totalLessons: number;
  progressPercent: number;
  totalFee: number;
  amountPaid: number;
  paymentStatus: PaymentStatus;
  status: LearnerStatus;
  assignedInstructorId: string;
  assignedInstructorName: string;
  preferredVehicleType: VehicleCategory;
  femaleInstructorPreferred?: boolean;
  licenceStatus: LicenceStage;
  convertedFromEnquiryId?: string;
  skills: SkillProgress[];
  documents: LearnerDocument[];
  practiceTests: PracticeTestAttempt[];
}

export type EnquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Trial Scheduled'
  | 'Trial Completed'
  | 'Enrolled'
  | 'Lost';

export interface EnquiryFollowUp {
  id: string;
  date: string;
  note: string;
  by: string;
}

export interface Enquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  source: 'Walk-in' | 'Phone Call' | 'Website' | 'WhatsApp' | 'Referral';
  desiredCourseId: string;
  desiredCourseName: string;
  preferredVehicle: VehicleCategory;
  preferredTimeSlot: string;
  pickupArea: string;
  hasLearnersLicence: boolean;
  femaleInstructorPreferred: boolean;
  status: EnquiryStatus;
  assignedStaff: string;
  nextFollowUp: string;
  createdAt: string;
  trialBookingDate?: string;
  trialSlot?: string;
  trialInstructorId?: string;
  trialInstructorName?: string;
  trialVehicleId?: string;
  trialVehicleName?: string;
  convertedLearnerId?: string;
  notes: string;
  followUps: EnquiryFollowUp[];
}

export interface Course {
  id: string;
  name: string;
  code: string;
  vehicleType: VehicleCategory;
  durationLabel: string;
  lessonDurationMinutes: number;
  totalLessons: number;
  theorySessions: number;
  simulatorSessions: number;
  fee: number;
  extraLessonFee: number;
  includesLicenceAssistance: boolean;
  includesHomePickup: boolean;
  status: 'Active' | 'Inactive';
  enrolledCount: number;
  description: string;
}

export interface DayAvailability {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  enabled: boolean;
  startTime: string;
  endTime: string;
  breakStart?: string;
  breakEnd?: string;
}

export interface LeaveRecord {
  id: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'Approved' | 'Pending';
}

export interface Instructor {
  id: string;
  name: string;
  phone: string;
  email: string;
  experienceYears: number;
  vehicleSkills: VehicleCategory[];
  workingHours: string;
  hourlyRate: number;
  assignedLearnersCount: number;
  rating: number;
  utilizationPercent: number;
  status: 'Active' | 'On Leave' | 'Inactive';
  weeklyAvailability: DayAvailability[];
  leaves: LeaveRecord[];
  languages: string[];
}

export type VehicleStatus = 'Available' | 'Booked' | 'Maintenance' | 'Breakdown' | 'Inactive';

export interface MaintenanceRecord {
  id: string;
  date: string;
  type: 'Periodic Service' | 'Brake & Clutch' | 'Dual-Control Inspection' | 'Repair' | 'Tyres';
  cost: number;
  odometerKm: number;
  vendor: string;
  notes: string;
}

export interface BreakdownRecord {
  id: string;
  date: string;
  time: string;
  issue: string;
  affectedLessonId?: string;
  replacementVehicleId?: string;
  resolved: boolean;
  downtimeHours: number;
}

export interface Vehicle {
  id: string;
  code: string;
  name: string;
  registrationNumber: string;
  category: VehicleCategory;
  dualControl: boolean;
  odometerKm: number;
  status: VehicleStatus;
  insuranceExpiry: string;
  pucExpiry: string;
  fitnessExpiry: string;
  nextServiceDue: string;
  monthlyExpense: number;
  utilizationPercent: number;
  maintenanceHistory: MaintenanceRecord[];
  breakdownHistory: BreakdownRecord[];
}

export type BookingStatus =
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'Breakdown Interrupted';

export type LessonType = 'Practical' | 'Theory' | 'Simulator' | 'Trial' | 'RTO Test';

export interface Booking {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  learnerId: string;
  learnerName: string;
  instructorId: string;
  instructorName: string;
  vehicleId: string;
  vehicleName: string;
  vehicleReg: string;
  courseName: string;
  lessonType: LessonType;
  lessonNumber: number;
  status: BookingStatus;
  pickupLocation?: string;
  attendance?: 'Present' | 'Absent' | 'Pending';
  deliveredMinutes?: number;
  instructorFeedback?: string;
  skillsFocused?: string[];
  replacedFromVehicleId?: string;
  replacedFromVehicleName?: string;
  replacementReason?: string;
}

export type LicenceStage =
  | 'Documents Pending'
  | 'Documents Collected'
  | 'LL Applied'
  | 'LL Issued'
  | 'Eligible for DL Test'
  | 'RTO Test Booked'
  | 'Passed'
  | 'Failed';

export interface LicenceCase {
  id: string;
  learnerId: string;
  learnerName: string;
  phone: string;
  courseName: string;
  licenceNumber: string;
  stage: LicenceStage;
  issueDate?: string;
  expiryDate?: string;
  testEligibilityDate?: string;
  rtoTestDate?: string;
  rtoCenter: string;
  assignedVehicleName?: string;
  testResult: 'Pending' | 'Passed' | 'Failed' | 'Not Scheduled';
  attemptCount: number;
  notes: string;
}

export type FreezeStatus = 'Active' | 'Freeze Requested' | 'Frozen' | 'Completed';

export interface FreezeRequest {
  id: string;
  learnerId: string;
  learnerName: string;
  courseName: string;
  reason: string;
  startDate: string;
  expectedResumeDate: string;
  actualResumeDate?: string;
  status: 'Pending Approval' | 'Approved' | 'Rejected' | 'Resumed';
  enrollmentStatus: FreezeStatus;
  preservedCredits: number;
  requestedAt: string;
  reviewedBy?: string;
}

export type PaymentMethod = 'Cash' | 'Card' | 'UPI';

export interface Payment {
  id: string;
  invoiceNumber: string;
  learnerId: string;
  learnerName: string;
  courseName: string;
  totalFee: number;
  amountPaid: number;
  paymentAmount: number;
  remainingBalance: number;
  method: PaymentMethod;
  referenceId: string;
  date: string;
  status: PaymentStatus;
  collectedBy: string;
}

export type ExpenseCategory = 'Fuel' | 'Maintenance' | 'Repairs' | 'Instructor Payout' | 'Other';

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  title: string;
  vehicleId?: string;
  vehicleName?: string;
  instructorName?: string;
  amount: number;
  vendor: string;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export interface ShareLink {
  id: string;
  learnerId: string;
  learnerName: string;
  courseName: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  active: boolean;
  includeSkills: boolean;
  includePracticeTests: boolean;
  viewCount: number;
}

export type FraudSeverity = 'Low' | 'Medium' | 'High';
export type FraudReviewStatus = 'Open' | 'Under Review' | 'Marked Valid' | 'Flagged' | 'Resolved';

export interface FraudAlert {
  id: string;
  ruleName: string;
  learnerId: string;
  learnerName: string;
  relatedLessonId?: string;
  severity: FraudSeverity;
  date: string;
  description: string;
  reviewStatus: FraudReviewStatus;
  reviewerNote?: string;
  reviewedBy?: string;
}

export interface LogbookEvent {
  id: string;
  learnerId: string;
  date: string;
  time: string;
  category: 'Lesson' | 'Assessment' | 'Licence' | 'Payment' | 'Freeze' | 'Replacement';
  title: string;
  description: string;
  actor: string;
  meta?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'Lesson' | 'Breakdown' | 'Payment' | 'Licence' | 'Booking' | 'Fraud';
  timestamp: string;
  read: boolean;
  targetRoute: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  highlights?: Array<{ label: string; value: string }>;
  actionLink?: { label: string; to: string };
  error?: boolean;
}
