export type UserRole = 'owner' | 'staff' | 'instructor' | 'learner';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  avatarUrl?: string;
  phone?: string;
}

export type SkillName =
  | 'Steering'
  | 'Clutch'
  | 'Gear shifting'
  | 'Braking'
  | 'Turning'
  | 'Reverse parking'
  | 'Parallel parking'
  | 'Hill start'
  | 'Road awareness'
  | 'Traffic awareness'
  | 'Road signs'
  | 'Lane discipline';

export type SkillStatus =
  | 'Not Started'
  | 'Learning'
  | 'Improving'
  | 'Proficient'
  | 'Completed';

export interface SkillAssessmentRecord {
  id: string;
  lessonId?: string;
  skill: SkillName;
  previousStatus?: SkillStatus;
  status: SkillStatus;
  score: number; // 0-100
  feedback: string;
  improvementArea?: string;
  assessedBy: string;
  assessedById?: string;
  assessedAt: string; // YYYY-MM-DD
}

export interface SkillScore {
  skill: SkillName;
  score: number; // 0-100
  status?: SkillStatus;
  notes: string;
  improvementArea?: string;
  updatedAt: string;
  history?: SkillAssessmentRecord[];
}

export interface PracticeTest {
  id: string;
  title: string;
  date: string;
  score: number;
  maxScore: number;
  status: 'Passed' | 'Needs Review';
}

export type LearnerDocumentCategory =
  | 'ID Proof'
  | 'Identity Proof'
  | 'Medical Certificate'
  | 'Learner Licence'
  | 'Permanent Driving Licence'
  | 'Address Proof'
  | 'Application Receipt'
  | 'Agreement'
  | 'Other Supporting Document';

export interface LearnerDocument {
  id: string;
  name: string;
  type: LearnerDocumentCategory;
  uploadedAt: string;
  status: 'Verified' | 'Pending' | 'Expired' | 'Rejected';
  fileSize: string;
  remarks?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  expiryDate?: string;
  isSensitive?: boolean;
  isLocalMockUpload?: boolean;
  mimeType?: string;
  previewDataUrl?: string;
}

export type CourseStatus = 'Active' | 'Freeze Requested' | 'Frozen' | 'Completed';

export type FreezeReasonCategory = 'Medical' | 'Personal' | 'Travel' | 'Emergency' | 'Other';

export interface FreezeApprovalHistoryEntry {
  id: string;
  action:
    | 'Freeze Requested'
    | 'Freeze Approved'
    | 'Freeze Rejected'
    | 'Resume Requested'
    | 'Resume Approved'
    | 'Resume Rejected';
  timestamp: string;
  actor: string;
  actorRole: UserRole;
  note?: string;
}

export interface FreezeHistoryEntry {
  id: string;
  requestedAt: string;
  startDate: string;
  expectedResumeDate: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Resume Requested' | 'Resumed';
  decisionNote?: string;
  // Phase 10 extended freeze & resume tracking
  enrollmentId?: string;
  courseId?: string;
  reasonCategory?: FreezeReasonCategory;
  additionalNotes?: string;
  supportingDocumentName?: string;
  supportingDocumentSize?: string;
  requestedBy?: string;
  requestedByRole?: UserRole;
  reviewedBy?: string;
  reviewedAt?: string;
  actualStartDate?: string;
  resumeRequestedAt?: string;
  resumeRequestedBy?: string;
  resumeRequestNote?: string;
  actualResumeDate?: string;
  resumeReviewedBy?: string;
  resumeReviewedAt?: string;
  resumeDecisionNote?: string;
  policySnapshot?: FreezePolicySettings;
  approvalHistory?: FreezeApprovalHistoryEntry[];
}

export type VehicleClassCode = 'MCWG' | 'MCWOG' | 'LMV' | 'LMV-NT' | 'LMV-TR' | 'HMV' | 'TRANS';
export type LicenceType = 'LL' | 'DL';

export type LicenceApplicationStatus =
  | 'Not Started'
  | 'Documents Pending'
  | 'Application Submitted'
  | 'Application Under Review'
  | 'Test Scheduled'
  | 'Test Completed'
  | 'Approved'
  | 'Rejected'
  | 'Licence Issued';

export type RtoTestStatus =
  | 'Scheduled'
  | 'Confirmed'
  | 'Completed'
  | 'Passed'
  | 'Failed'
  | 'Cancelled'
  | 'Rescheduled';

export type RenewalStatus =
  | 'Not Required'
  | 'Due Soon'
  | 'Renewal Pending'
  | 'Submitted'
  | 'Renewed';

export interface LicenceRenewalRecord {
  id: string;
  licenceType: LicenceType;
  previousLicenceNumber: string;
  previousIssueDate: string;
  previousExpiryDate: string;
  renewalApplicationNumber: string;
  renewalApplicationDate: string;
  renewalStatus: RenewalStatus;
  updatedLicenceNumber?: string;
  updatedIssueDate?: string;
  updatedExpiryDate?: string;
  rtoId?: string;
  rtoName?: string;
  notes?: string;
  recordedBy: string;
  recordedAt: string;
}

export interface LicenceRecord {
  licenceNumber: string;
  category: string;
  issueDate: string;
  expiryDate: string;
  testEligible: boolean;
  rtoTestDate?: string;
  rtoResult?: 'Pending' | 'Passed' | 'Failed' | 'Not Scheduled';
  rtoCenter?: string;
  // Phase 9 LL & DL extended tracking
  rtoId?: string;
  vehicleClasses?: VehicleClassCode[];
  llApplicationNumber?: string;
  llApplicationDate?: string;
  llApplicationStatus?: LicenceApplicationStatus;
  dlNumber?: string;
  dlApplicationNumber?: string;
  dlApplicationDate?: string;
  dlApplicationStatus?: LicenceApplicationStatus;
  dlIssueDate?: string;
  dlExpiryDate?: string;
  dlTestDate?: string;
  dlTestResult?: 'Pending' | 'Passed' | 'Failed' | 'Not Scheduled';
  renewalStatus?: RenewalStatus;
  renewalHistory?: LicenceRenewalRecord[];
}

export interface LicenceStatusHistoryEntry {
  id: string;
  status: LicenceApplicationStatus;
  changedAt: string;
  changedBy: string;
  note?: string;
}

export interface RtoOffice {
  id: string;
  name: string;
  code: string;
  location: string;
  address: string;
  phone: string;
  email: string;
  supportedClasses: VehicleClassCode[];
  appointmentHours: string;
  slotDurationMinutes: number;
  notes?: string;
}

export interface LicenceApplication {
  id: string;
  applicationNumber: string;
  learnerId: string;
  licenceType: LicenceType;
  vehicleClasses: VehicleClassCode[];
  rtoId: string;
  applicationDate: string;
  status: LicenceApplicationStatus;
  linkedLlNumber?: string;
  testDate?: string;
  testResult?: 'Pending' | 'Passed' | 'Failed' | 'Not Scheduled';
  issuedLicenceNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  notes?: string;
  statusHistory: LicenceStatusHistoryEntry[];
  createdBy: string;
  updatedAt: string;
}

export interface RtoAppointmentHistoryEntry {
  id: string;
  action: 'Scheduled' | 'Confirmed' | 'Rescheduled' | 'Cancelled' | 'Result Recorded' | 'Updated';
  previousDate?: string;
  previousTime?: string;
  newDate?: string;
  newTime?: string;
  status: RtoTestStatus;
  timestamp: string;
  actor: string;
  note?: string;
}

export interface RtoAppointment {
  id: string;
  learnerId: string;
  applicationId: string;
  rtoId: string;
  testDate: string;
  appointmentTime: string;
  licenceType: LicenceType;
  vehicleClasses: VehicleClassCode[];
  status: RtoTestStatus;
  examinerNote?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  history: RtoAppointmentHistoryEntry[];
}

export interface ExpiryAlertThresholds {
  firstReminderDays: number;
  secondReminderDays: number;
  criticalReminderDays: number;
}

export interface SharePermissions {
  basicInfo: boolean;
  courseInfo: boolean;
  overallProgress: boolean;
  completedLessons: boolean;
  remainingLessons: boolean;
  drivingSkills: boolean;
  instructorFeedback: boolean;
}

export interface ShareHistoryEntry {
  id: string;
  action:
    | 'Generated'
    | 'Regenerated'
    | 'Enabled'
    | 'Disabled'
    | 'Revoked'
    | 'Expiry Updated'
    | 'Permissions Updated';
  timestamp: string;
  actor: string;
  note?: string;
  tokenPreview?: string;
}

export interface ShareConfig {
  enabled: boolean;
  token: string;
  expiresAt: string;
  views: number;
  permissions?: SharePermissions;
  revoked?: boolean;
  revokedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  history?: ShareHistoryEntry[];
}

export interface EmergencyContact {
  name: string;
  phone: string;
  relationship: string;
}

export interface Learner {
  id: string;
  learnerCode?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  dateOfBirth: string;
  emergencyContact?: EmergencyContact;
  avatarUrl?: string;
  courseId: string;
  instructorId: string;
  vehicleId: string;
  vehiclePreference?: TransmissionType;
  pickupLocation?: string;
  enrollmentDate: string;
  completedLessons: number;
  totalLessons: number;
  courseStatus: CourseStatus;
  skills: SkillScore[];
  practiceTests: PracticeTest[];
  documents: LearnerDocument[];
  licence: LicenceRecord;
  freezeHistory: FreezeHistoryEntry[];
  shareConfig: ShareConfig;
  notes: string;
  sourceEnquiryId?: string;
  agreedCourseFee?: number;
  enrolledCourseName?: string;
  courseDiscount?: number;
  feeDueDate?: string;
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
  channel: 'Phone' | 'WhatsApp' | 'Email' | 'Walk-in';
  note: string;
  by: string;
}

export interface Enquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  address?: string;
  source: 'Website' | 'Referral' | 'Walk-in' | 'Social Media' | 'Phone';
  interestedCourseId: string;
  preferredVehicle?: string;
  preferredTime?: string;
  followUpDate?: string;
  status: EnquiryStatus;
  createdAt: string;
  trialDate?: string;
  trialTime?: string;
  trialInstructorId?: string;
  trialVehicleId?: string;
  trialBookingId?: string;
  convertedLearnerId?: string;
  assignedTo: string;
  notes: string;
  followUps: EnquiryFollowUp[];
}

export type TransmissionType = 'Manual' | 'Automatic' | 'Dual-Control EV';
export type CourseVehicleType = TransmissionType | 'Two-Wheeler';
export type CoursePricingType = 'Package' | 'Per Lesson';
export type CourseLifecycleStatus = 'Active' | 'Inactive' | 'Paused' | 'Archived';

export interface CourseFeeHistoryEntry {
  id: string;
  previousFee: number;
  newFee: number;
  changedAt: string;
  changedBy: string;
  note?: string;
}

export interface Course {
  id: string;
  name: string;
  code: string;
  durationWeeks: number;
  totalLessons: number;
  lessonMinutes: number;
  fee: number;
  pricingType?: CoursePricingType;
  currency?: 'INR' | 'USD';
  vehicleType: CourseVehicleType;
  theoryClasses?: number;
  simulatorSessions?: number;
  licenceAssistance?: boolean;
  pickupAvailable?: boolean;
  status: CourseLifecycleStatus;
  description: string;
  enrolledCount: number;
  feeHistory?: CourseFeeHistoryEntry[];
}

export type InstructorSkill = TransmissionType | 'Two-Wheeler';

export interface AvailabilitySlot {
  id: string;
  start: string; // HH:MM
  end: string; // HH:MM
}

export interface WeeklyWorkingHours {
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  enabled: boolean;
  start: string; // HH:MM (summary / legacy single-slot start)
  end: string; // HH:MM (summary / legacy single-slot end)
  slots?: AvailabilitySlot[];
}

export interface InstructorQualification {
  id: string;
  title: string;
  authority: string;
  credentialId: string;
  issuedDate: string;
  expiryDate?: string;
  status: 'Verified' | 'Expiring Soon' | 'Pending';
}

export interface BlockedSlotEntry {
  id: string;
  date: string;
  endDate?: string;
  allDay?: boolean;
  startTime: string;
  endTime: string;
  reason: string;
}

export interface LeaveRequest {
  id: string;
  instructorId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'Approved' | 'Pending' | 'Declined';
  appliedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNote?: string;
}

export interface Instructor {
  id: string;
  instructorCode?: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  dateOfBirth?: string;
  joiningDate?: string;
  shiftLabel?: string;
  emergencyContact?: EmergencyContact;
  avatarUrl?: string;
  experienceYears: number;
  rating: number;
  vehicleSkills: InstructorSkill[];
  licenseId: string;
  qualifications?: InstructorQualification[];
  status: 'Active' | 'On Leave' | 'Inactive';
  assignedVehicleId: string;
  bio: string;
  workingHours: WeeklyWorkingHours[];
  blockedSlots: BlockedSlotEntry[];
}

export type VehicleStatus = 'Available' | 'Booked' | 'Maintenance' | 'Breakdown' | 'Inactive';
export type VehicleCategory = 'Car' | 'Two-Wheeler' | 'Training Dual-Control';
export type VehicleType = 'Sedan' | 'Hatchback' | 'SUV' | 'EV Crossover' | 'Scooter' | 'Motorcycle';
export type MaintenanceStatus = 'Scheduled' | 'In Progress' | 'Completed';

export interface VehicleDocument {
  id: string;
  name: string;
  type: 'Insurance' | 'Registration' | 'Pollution (PUC)' | 'Fitness Certificate' | 'Permit' | 'Other';
  documentNumber?: string;
  expiryDate: string;
  status: 'Valid' | 'Expiring Soon' | 'Expired';
  notes?: string;
}

export interface MaintenanceRecord {
  id: string;
  date: string;
  type: 'Routine Service' | 'Brakes' | 'Tyres' | 'Clutch' | 'Electrical' | 'Breakdown Repair';
  status?: MaintenanceStatus;
  cost: number;
  odometerKm: number;
  vendor: string;
  notes: string;
  nextServiceDate?: string;
}

export interface BreakdownRecord {
  id: string;
  date: string;
  time: string;
  issue: string;
  location: string;
  maintenanceAction?: string;
  repairCost?: number;
  affectedLessonId?: string;
  replacementVehicleId?: string;
  resolved: boolean;
}

export interface Vehicle {
  id: string;
  vehicleCode?: string;
  imageUrl?: string;
  name: string;
  make: string;
  model: string;
  year: number;
  registrationNumber: string;
  vehicleType?: VehicleType;
  vehicleCategory?: VehicleCategory;
  transmission: TransmissionType;
  fuelType: 'Petrol' | 'Hybrid' | 'Electric' | 'Diesel';
  mileageKm: number;
  status: VehicleStatus;
  purchaseDate?: string;
  insuranceNumber?: string;
  insuranceExpiry: string;
  fitnessCertificateExpiry?: string;
  lastServiceDate?: string;
  nextServiceDue: string;
  lastServiceKm: number;
  dualControls: boolean;
  blockedSlots?: BlockedSlotEntry[];
  documents: VehicleDocument[];
  maintenanceHistory: MaintenanceRecord[];
  breakdownHistory: BreakdownRecord[];
}

export type LessonType = 'Driving Lesson' | 'Assessment' | 'Highway Lesson' | 'Theory Class' | 'Mock Test';

export type BookingStatus =
  | 'Pending'
  | 'Scheduled'
  | 'Confirmed'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'Rescheduled'
  | 'No Show';

export interface BookingHistoryEntry {
  id: string;
  action:
    | 'Created'
    | 'Updated'
    | 'Rescheduled'
    | 'Cancelled'
    | 'Completed'
    | 'Vehicle Replaced'
    | 'Confirmed'
    | 'Attendance Recorded'
    | 'Report Corrected';
  timestamp: string;
  actor: string;
  summary: string;
  previousDate?: string;
  previousStartTime?: string;
  previousEndTime?: string;
  reason?: string;
}

export type ReplacementReason =
  | 'Vehicle Breakdown'
  | 'Unexpected Maintenance'
  | 'Vehicle Unavailable'
  | 'Technical Problem'
  | 'Other';

export interface VehicleReplacementRecord {
  id: string;
  previousVehicleId: string;
  replacementVehicleId: string;
  reason: ReplacementReason;
  description?: string;
  replacedDate: string; // YYYY-MM-DD
  replacedTime: string; // HH:MM
  changedBy: string;
  location?: string;
}

export type LessonAttendance = 'Pending' | 'Present' | 'Absent' | 'Late';

export type PerformanceAssessment =
  | 'Needs Practice'
  | 'Developing'
  | 'Satisfactory'
  | 'Good'
  | 'Excellent';

export interface LessonSkillUpdate {
  skill: SkillName;
  status: SkillStatus;
  score?: number;
  feedback: string;
  improvementArea?: string;
}

export interface LessonReportCorrection {
  id: string;
  correctedAt: string;
  correctedBy: string;
  reason: string;
  previousFeedback: string;
  updatedFeedback: string;
  previousAssessment?: PerformanceAssessment;
  updatedAssessment?: PerformanceAssessment;
  previousRating?: number;
  updatedRating?: number;
}

export interface LessonReport {
  submittedAt: string;
  submittedBy: string;
  submittedById: string;
  attendance: Exclude<LessonAttendance, 'Pending'>;
  attendanceNote?: string;
  lessonNotes: string;
  overallFeedback: string;
  strengths: string;
  areasNeedingImprovement: string;
  recommendedPractice: string;
  performanceAssessment: PerformanceAssessment;
  rating: number; // 1-5
  skillsPracticed: SkillName[];
  skillAssessments: LessonSkillUpdate[];
  corrections?: LessonReportCorrection[];
}

export interface Booking {
  id: string;
  bookingCode?: string;
  learnerId: string;
  courseId?: string;
  instructorId: string;
  vehicleId: string;
  originalVehicleId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  durationMinutes?: number;
  lessonType: LessonType;
  status: BookingStatus;
  attendance: LessonAttendance;
  attendanceNote?: string;
  pickupLocation: string;
  feedback?: string;
  rating?: number;
  skillsPracticed?: SkillName[];
  notes?: string;
  cancellationReason?: string;
  cancelledAt?: string;
  rescheduledCount?: number;
  createdAt?: string;
  completedAt?: string;
  completedBy?: string;
  lessonReport?: LessonReport;
  history?: BookingHistoryEntry[];
  replacementHistory?: VehicleReplacementRecord[];
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other';
export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Pending' | 'Overdue' | 'Refunded';

export interface Payment {
  id: string;
  invoiceNumber: string;
  receiptNumber?: string;
  learnerId: string;
  courseId: string;
  enrollmentId?: string;
  amount: number;
  date: string;
  dueDate?: string;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string;
  notes?: string;
  discount?: number;
  taxAmount?: number;
  refundedAmount?: number;
  refundedAt?: string;
  refundReason?: string;
  recordedBy?: string;
  updatedAt?: string;
  isDemoMockRecord?: boolean;
}

export type PaymentReminderStatus = 'Draft' | 'Logged (Mock Sent)' | 'Acknowledged' | 'Resolved';
export type PaymentReminderChannel = 'In-App Preview' | 'SMS Preview' | 'WhatsApp Preview' | 'Email Preview';

export interface PaymentReminder {
  id: string;
  learnerId: string;
  paymentId?: string;
  outstandingBalance: number;
  dueDate?: string;
  channel: PaymentReminderChannel;
  status: PaymentReminderStatus;
  messagePreview: string;
  createdAt: string;
  createdBy: string;
  lastReminderDate: string;
  notes?: string;
  isMockReminder: boolean;
}

export type ExpenseCategory =
  | 'Office Rent'
  | 'Fuel'
  | 'Vehicle Maintenance'
  | 'Instructor Salary'
  | 'Staff Salary'
  | 'Electricity'
  | 'Internet'
  | 'Marketing'
  | 'Insurance'
  | 'Vehicle Documents'
  | 'Other Expenses'
  // Legacy values preserved for existing stored records
  | 'Maintenance'
  | 'Repairs'
  | 'Instructor Payments'
  | 'Other';

export interface ExpenseAuditEntry {
  id: string;
  action: 'Created' | 'Updated' | 'Voided';
  timestamp: string;
  actor: string;
  note: string;
}

export interface Expense {
  id: string;
  title?: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  vehicleId?: string;
  instructorId?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  vendor: string;
  referenceNumber?: string;
  receiptName?: string;
  receiptSize?: string;
  recordedBy?: string;
  status?: 'Active' | 'Voided';
  voidReason?: string;
  voidedBy?: string;
  voidedAt?: string;
  updatedAt?: string;
  history?: ExpenseAuditEntry[];
}

export type DateRangePreset = 'today' | 'week' | 'month' | 'last_month' | 'year' | 'custom';

export interface DateRangeFilter {
  preset: DateRangePreset;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  label: string;
}

export type FraudSeverity = 'Low' | 'Medium' | 'High';
export type FraudReviewStatus =
  | 'Pending Review'
  | 'Under Investigation'
  | 'Verified'
  | 'False Positive'
  | 'Resolved'
  | 'Valid'
  | 'Flagged';

export type FraudAlertCategory =
  | 'Lesson Completion'
  | 'Duplicate Completion'
  | 'Duration Mismatch'
  | 'Attendance Mismatch'
  | 'Instructor Activity'
  | 'Scheduling Conflict'
  | 'Record Modification'
  | 'Payment & Receipt';

export interface FraudReviewHistoryEntry {
  id: string;
  action: string;
  previousStatus?: FraudReviewStatus;
  newStatus: FraudReviewStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export interface FraudRuleConfig {
  maxDailyLessonsPerLearner: number;
  enableHighLessonCompletion: boolean;
  enableDuplicateCompletion: boolean;
  durationToleranceMinutes: number;
  enableDurationMismatch: boolean;
  enableAttendanceMismatch: boolean;
  maxDailyLessonsPerInstructor: number;
  enableInstructorActivity: boolean;
  enableOverlappingLessons: boolean;
  repeatedChangesThreshold: number;
  enableRepeatedRecordChanges: boolean;
}

export interface FraudAlert {
  id: string;
  alertType: string;
  category?: FraudAlertCategory;
  learnerId: string;
  bookingId?: string;
  lessonId?: string;
  instructorId?: string;
  severity: FraudSeverity;
  date: string;
  description: string;
  ruleTriggered: string;
  reviewStatus: FraudReviewStatus;
  reviewNote?: string;
  evidenceSummary?: string;
  eventFingerprint?: string;
  reviewHistory?: FraudReviewHistoryEntry[];
}

export interface ActivityItem {
  id: string;
  type: 'booking' | 'payment' | 'vehicle' | 'learner' | 'licence' | 'fraud' | 'freeze' | 'share';
  title: string;
  detail: string;
  timestamp: string;
  actor: string;
}

export type NotificationCategory =
  | 'booking'
  | 'lesson'
  | 'payment'
  | 'course'
  | 'licence'
  | 'vehicle'
  | 'breakdown'
  | 'security'
  | 'fraud';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  eventType?: string;
  title: string;
  message: string;
  timestamp: string;
  createdAtIso?: string;
  read: boolean;
  link?: string;
  targetRoles?: UserRole[];
  targetUserIds?: string[];
  entityId?: string;
  priority?: 'low' | 'medium' | 'high';
  deletable?: boolean;
}

export interface FreezePolicySettings {
  autoRefundOnFreeze: boolean;
  waivePendingFeesOnFreeze: boolean;
  autoExtendValidityOnFreeze: boolean;
  maxFreezeDays: number;
  allowLearnerFreezeRequest: boolean;
  allowLearnerResumeRequest: boolean;
  requireSupportingDocumentForMedical: boolean;
  policySummaryNote: string;
}

export interface InvoiceTaxSettings {
  taxEnabled: boolean;
  taxLabel: string;
  taxRatePercent: number;
  schoolGstinOrRegNo?: string;
  invoiceFooterNote: string;
}

export interface SchoolSettings {
  schoolName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  timezone: string;
  currency: string;
  defaultLessonMinutes: number;
  maxDailyBookingsPerInstructor: number;
  cancellationWindowHours: number;
  allowOnlineRescheduling: boolean;
  freezePolicy?: FreezePolicySettings;
  invoiceTax?: InvoiceTaxSettings;
  notifications: {
    lessonReminders: boolean;
    vehicleBreakdown: boolean;
    paymentReminders: boolean;
    licenceExpiry: boolean;
    newBooking: boolean;
    fraudAlerts: boolean;
  };
}

export interface ChatChartPreview {
  type: 'bar' | 'pie';
  title: string;
  valueType?: 'currency' | 'count';
  data: { label: string; value: number; color?: string }[];
}

export interface ChatTablePreview {
  headers: string[];
  rows: string[][];
}

export interface ChatNavLink {
  label: string;
  to: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sourceMode?: 'demo-local' | 'backend-api';
  blocked?: boolean;
  card?: {
    title: string;
    metrics: { label: string; value: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }[];
    listItems?: string[];
  };
  table?: ChatTablePreview;
  chartPreview?: ChatChartPreview;
  links?: ChatNavLink[];
  error?: boolean;
}
