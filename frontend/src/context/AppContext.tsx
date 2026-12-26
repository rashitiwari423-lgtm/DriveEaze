import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ActivityItem,
  BlockedSlotEntry,
  Booking,
  BookingHistoryEntry,
  ChatMessage,
  Course,
  Enquiry,
  EnquiryStatus,
  Expense,
  ExpenseAuditEntry,
  ExpiryAlertThresholds,
  FraudAlert,
  FraudReviewHistoryEntry,
  FraudReviewStatus,
  FraudRuleConfig,
  FreezeApprovalHistoryEntry,
  FreezePolicySettings,
  FreezeReasonCategory,
  Instructor,
  InstructorQualification,
  InvoiceTaxSettings,
  Learner,
  LearnerDocument,
  LeaveRequest,
  LessonAttendance,
  LessonReport,
  LessonReportCorrection,
  LessonSkillUpdate,
  LicenceApplication,
  LicenceApplicationStatus,
  LicenceRenewalRecord,
  LicenceType,
  MaintenanceStatus,
  NotificationItem,
  Payment,
  PaymentMethod,
  PaymentReminder,
  PaymentReminderChannel,
  PaymentReminderStatus,
  PaymentStatus,
  PerformanceAssessment,
  RenewalStatus,
  ReplacementReason,
  RtoAppointment,
  RtoOffice,
  SchoolSettings,
  ShareHistoryEntry,
  SharePermissions,
  SkillAssessmentRecord,
  SkillName,
  SkillStatus,
  UserProfile,
  UserRole,
  Vehicle,
  VehicleClassCode,
  VehicleDocument,
  VehicleReplacementRecord,
  VehicleStatus,
  WeeklyWorkingHours,
} from '../types';
import {
  INITIAL_ACTIVITIES,
  INITIAL_BOOKINGS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_COURSES,
  INITIAL_ENQUIRIES,
  INITIAL_EXPENSES,
  INITIAL_FRAUD_ALERTS,
  INITIAL_INSTRUCTORS,
  INITIAL_LEARNERS,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_LICENCE_APPLICATIONS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYMENT_REMINDERS,
  INITIAL_PAYMENTS,
  INITIAL_RTO_APPOINTMENTS,
  INITIAL_RTOS,
  INITIAL_SETTINGS,
  INITIAL_VEHICLES,
  ROLE_USERS,
  TODAY_ISO,
} from '../services/mockData';
import {
  ALL_SKILL_KEYS,
  DEFAULT_EXPIRY_THRESHOLDS,
  DEFAULT_FREEZE_POLICY,
  DEFAULT_INVOICE_TAX,
  canActorApproveFreeze,
  canActorCorrectLessonReport,
  canActorManageLicences,
  canActorManagePayments,
  canActorModifyLesson,
  canActorRecordPayment,
  canActorRefundPayment,
  canActorRequestResume,
  canActorSubmitFreeze,
  canApproveOrRejectFreeze,
  canApproveOrRejectResume,
  canCompleteLesson,
  canConvertEnquiry,
  canDeleteCourse,
  canDeleteVehicle,
  canEnrollInCourse,
  canRequestCourseFreeze,
  canRequestCourseResume,
  canTransitionApplicationStatus,
  defaultScoreForSkillStatus,
  deriveSkillStatusFromScore,
  doesRtoSupportClasses,
  findConflictingBookingsForLeave,
  findDuplicatePhoneRecord,
  formatCurrency,
  generateBookingCode,
  generateInstructorCode,
  generateInvoiceNumber,
  generateLearnerCode,
  generateReceiptNumber,
  generateVehicleCode,
  getBookingDurationMinutes,
  hasBookingConflict,
  hasPendingMaintenance,
  isDuplicateApplicationNumber,
  normalizeLearnerSkills,
  roundMoney,
  validateComprehensiveBooking,
  validateLicenceDates,
  validateVehicleReplacement,
  validateWeeklyAvailability,
} from '../utils/domain';
import {
  DEFAULT_FRAUD_RULE_CONFIG,
  DEFAULT_SHARE_PERMISSIONS,
  canDeleteNotification,
  evaluateSuspiciousActivities,
  filterNotificationsForUser,
  generateMockShareToken,
  resolveSharePermissions,
} from '../utils/phase11';
import { generatePhase12ChatReply } from '../services/chatbotService';
import { getStoredToken, setUnauthorizedCallback } from '../services/api';
import {
  backendAuthLogin,
  backendAuthLogout,
  backendAuthMe,
  backendChatQuery,
  backendMutations,
  hydrateAllFromBackend,
} from '../services/backendSync';

const STORAGE_KEY = 'firstgear_state_v7';

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'warning' | 'danger' | 'info';
}

interface PersistedState {
  isAuthenticated: boolean;
  role: UserRole;
  courses: Course[];
  vehicles: Vehicle[];
  instructors: Instructor[];
  leaveRequests: LeaveRequest[];
  learners: Learner[];
  bookings: Booking[];
  enquiries: Enquiry[];
  payments: Payment[];
  paymentReminders: PaymentReminder[];
  expenses: Expense[];
  fraudAlerts: FraudAlert[];
  fraudRuleConfig: FraudRuleConfig;
  activities: ActivityItem[];
  notifications: NotificationItem[];
  settings: SchoolSettings;
  chatMessages: ChatMessage[];
  rtos: RtoOffice[];
  licenceApplications: LicenceApplication[];
  rtoAppointments: RtoAppointment[];
  expiryThresholds: ExpiryAlertThresholds;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.learners && parsed.bookings && parsed.vehicles) {
        return {
          isAuthenticated: parsed.isAuthenticated ?? false,
          role: parsed.role ?? 'owner',
          courses: (parsed.courses ?? INITIAL_COURSES).map((c) => ({
            ...c,
            pricingType: c.pricingType ?? 'Package',
            currency: c.currency ?? 'INR',
            theoryClasses: c.theoryClasses ?? 0,
            simulatorSessions: c.simulatorSessions ?? 0,
            licenceAssistance: c.licenceAssistance ?? false,
            pickupAvailable: c.pickupAvailable ?? false,
            feeHistory: c.feeHistory ?? [],
          })),
          vehicles: (parsed.vehicles ?? INITIAL_VEHICLES).map((v, idx) => ({
            ...v,
            vehicleCode: v.vehicleCode ?? `VEH-${1001 + idx}`,
            blockedSlots: v.blockedSlots ?? [],
          })),
          instructors: (parsed.instructors ?? INITIAL_INSTRUCTORS).map((inst, idx) => ({
            ...inst,
            instructorCode: inst.instructorCode ?? `INS-${1001 + idx}`,
            qualifications: inst.qualifications ?? [],
            blockedSlots: inst.blockedSlots ?? [],
          })),
          leaveRequests: parsed.leaveRequests ?? INITIAL_LEAVE_REQUESTS,
          learners: (parsed.learners ?? INITIAL_LEARNERS).map((l, idx) => {
            const matchedCourse = (parsed.courses ?? INITIAL_COURSES).find((c) => c.id === l.courseId);
            return {
              ...l,
              learnerCode: l.learnerCode ?? `LRN-${1001 + idx}`,
              agreedCourseFee: l.agreedCourseFee ?? matchedCourse?.fee,
              enrolledCourseName: l.enrolledCourseName ?? matchedCourse?.name,
              skills: normalizeLearnerSkills(l.skills, TODAY_ISO),
            };
          }),
          bookings: (parsed.bookings ?? INITIAL_BOOKINGS).map((b, idx) => {
            const learnerMatch = (parsed.learners ?? INITIAL_LEARNERS).find((l) => l.id === b.learnerId);
            return {
              ...b,
              bookingCode: b.bookingCode ?? `BKG-${1001 + idx}`,
              courseId: b.courseId ?? learnerMatch?.courseId,
              durationMinutes: b.durationMinutes ?? getBookingDurationMinutes(b.startTime, b.endTime),
              rescheduledCount: b.rescheduledCount ?? 0,
              createdAt: b.createdAt ?? b.history?.find((h) => h.action === 'Created')?.timestamp ?? b.date,
              history: b.history ?? [],
            };
          }),
          enquiries: parsed.enquiries ?? INITIAL_ENQUIRIES,
          payments: (parsed.payments ?? INITIAL_PAYMENTS).map((p) => ({
            ...p,
            isDemoMockRecord: p.isDemoMockRecord ?? true,
          })),
          paymentReminders: parsed.paymentReminders ?? INITIAL_PAYMENT_REMINDERS,
          expenses: parsed.expenses ?? INITIAL_EXPENSES,
          fraudAlerts: parsed.fraudAlerts ?? INITIAL_FRAUD_ALERTS,
          fraudRuleConfig: {
            ...DEFAULT_FRAUD_RULE_CONFIG,
            ...(parsed.fraudRuleConfig ?? {}),
          },
          activities: parsed.activities ?? INITIAL_ACTIVITIES,
          notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
          settings: {
            ...INITIAL_SETTINGS,
            ...(parsed.settings ?? {}),
            currency: parsed.settings?.currency === 'USD' ? 'INR' : (parsed.settings?.currency ?? 'INR'),
            freezePolicy: parsed.settings?.freezePolicy ?? DEFAULT_FREEZE_POLICY,
            invoiceTax: parsed.settings?.invoiceTax ?? DEFAULT_INVOICE_TAX,
          },
          chatMessages: parsed.chatMessages ?? INITIAL_CHAT_MESSAGES,
          rtos: parsed.rtos && parsed.rtos.length > 0 ? parsed.rtos : INITIAL_RTOS,
          licenceApplications: parsed.licenceApplications ?? INITIAL_LICENCE_APPLICATIONS,
          rtoAppointments: parsed.rtoAppointments ?? INITIAL_RTO_APPOINTMENTS,
          expiryThresholds: parsed.expiryThresholds ?? DEFAULT_EXPIRY_THRESHOLDS,
        };
      }
    }
  } catch {
    // Fallback to clean seed state if localStorage is unavailable or corrupt
  }
  return {
    isAuthenticated: false,
    role: 'owner',
    courses: INITIAL_COURSES,
    vehicles: INITIAL_VEHICLES,
    instructors: INITIAL_INSTRUCTORS,
    leaveRequests: INITIAL_LEAVE_REQUESTS,
    learners: INITIAL_LEARNERS,
    bookings: INITIAL_BOOKINGS,
    enquiries: INITIAL_ENQUIRIES,
    payments: INITIAL_PAYMENTS,
    paymentReminders: INITIAL_PAYMENT_REMINDERS,
    expenses: INITIAL_EXPENSES,
    fraudAlerts: INITIAL_FRAUD_ALERTS,
    fraudRuleConfig: DEFAULT_FRAUD_RULE_CONFIG,
    activities: INITIAL_ACTIVITIES,
    notifications: INITIAL_NOTIFICATIONS,
    settings: INITIAL_SETTINGS,
    chatMessages: INITIAL_CHAT_MESSAGES,
    rtos: INITIAL_RTOS,
    licenceApplications: INITIAL_LICENCE_APPLICATIONS,
    rtoAppointments: INITIAL_RTO_APPOINTMENTS,
    expiryThresholds: DEFAULT_EXPIRY_THRESHOLDS,
  };
}

interface AppContextValue extends PersistedState {
  currentUser: UserProfile;
  toasts: ToastMessage[];
  quickBookingOpen: boolean;
  setQuickBookingOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  setRole: (role: UserRole) => void;
  login: (role: UserRole) => void;
  loginWithCredentials: (email: string, password: string) => Promise<UserProfile>;
  refreshFromBackend: () => Promise<void>;
  logout: () => void;
  resetDemoData: () => void;

  // Bookings & Lessons
  addBooking: (input: Omit<Booking, 'id' | 'attendance'>) => { ok: boolean; error?: string; booking?: Booking };
  updateBooking: (id: string, patch: Partial<Booking>, auditSummary?: string) => { ok: boolean; error?: string };
  rescheduleBooking: (
    id: string,
    payload: {
      date: string;
      startTime: string;
      endTime: string;
      instructorId?: string;
      vehicleId?: string;
      reason?: string;
    },
  ) => { ok: boolean; error?: string; booking?: Booking };
  confirmBooking: (id: string) => void;
  cancelBooking: (id: string, reason?: string) => void;
  completeLesson: (
    id: string,
    payload: {
      feedback: string;
      rating: number;
      skillsPracticed: SkillName[];
      attendance: Exclude<LessonAttendance, 'Pending'>;
      attendanceNote?: string;
    },
  ) => { ok: boolean; error?: string };
  recordLessonAttendance: (
    bookingId: string,
    payload: { attendance: Exclude<LessonAttendance, 'Pending'>; attendanceNote?: string },
  ) => { ok: boolean; error?: string };
  submitLessonReport: (
    bookingId: string,
    payload: {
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
    },
  ) => { ok: boolean; error?: string };
  correctLessonReport: (
    bookingId: string,
    payload: {
      reason: string;
      overallFeedback: string;
      strengths?: string;
      areasNeedingImprovement?: string;
      recommendedPractice?: string;
      performanceAssessment?: PerformanceAssessment;
      rating?: number;
    },
  ) => { ok: boolean; error?: string };

  // Learners
  addLearner: (input: Omit<Learner, 'id' | 'skills' | 'practiceTests' | 'documents' | 'freezeHistory' | 'shareConfig' | 'completedLessons'>) => Learner;
  updateLearner: (id: string, patch: Partial<Learner>) => void;
  updateLearnerSkill: (learnerId: string, skill: SkillName, score: number, notes: string) => void;
  updateLearnerSkillAssessment: (
    learnerId: string,
    payload: {
      skill: SkillName;
      status: SkillStatus;
      score?: number;
      feedback: string;
      improvementArea?: string;
      lessonId?: string;
    },
  ) => { ok: boolean; error?: string };
  addPracticeTest: (learnerId: string, test: { title: string; date: string; score: number; maxScore: number }) => void;
  addLearnerDocument: (learnerId: string, doc: Omit<LearnerDocument, 'id' | 'uploadedAt'>) => void;
  updateLearnerDocumentStatus: (learnerId: string, docId: string, status: LearnerDocument['status']) => void;
  deleteLearnerDocument: (learnerId: string, docId: string) => void;
  requestCourseFreeze: (
    learnerId: string,
    payload: {
      startDate: string;
      expectedResumeDate: string;
      reason: string;
      reasonCategory?: FreezeReasonCategory;
      additionalNotes?: string;
      supportingDocumentName?: string;
      supportingDocumentSize?: string;
    },
  ) => { ok: boolean; error?: string };
  decideCourseFreeze: (
    learnerId: string,
    freezeId: string,
    decision: 'Approved' | 'Rejected',
    note: string,
    actualStartDate?: string,
  ) => { ok: boolean; error?: string };
  requestCourseResume: (learnerId: string, note?: string) => { ok: boolean; error?: string };
  decideCourseResume: (
    learnerId: string,
    freezeId: string,
    decision: 'Approved' | 'Rejected',
    note: string,
    actualResumeDate?: string,
  ) => { ok: boolean; error?: string };
  resumeLearnerCourse: (learnerId: string) => void;
  updateShareConfig: (learnerId: string, patch: Partial<Learner['shareConfig']>) => void;
  generateShareLink: (
    learnerId: string,
    options?: { expiresAt?: string; permissions?: SharePermissions; replaceActive?: boolean },
  ) => { ok: boolean; token?: string; error?: string };
  revokeShareLink: (learnerId: string, reason?: string) => { ok: boolean; error?: string };
  updateSharePermissions: (learnerId: string, permissions: SharePermissions) => void;
  recordShareLinkView: (learnerId: string) => void;

  // Enquiries
  addEnquiry: (input: Omit<Enquiry, 'id' | 'createdAt' | 'followUps'>) => Enquiry;
  updateEnquiry: (id: string, patch: Partial<Enquiry>) => void;
  updateEnquiryStatus: (id: string, status: EnquiryStatus, trialDate?: string) => void;
  addEnquiryFollowUp: (id: string, followUp: { channel: 'Phone' | 'WhatsApp' | 'Email' | 'Walk-in'; note: string; followUpDate?: string }) => void;
  scheduleEnquiryTrial: (
    id: string,
    payload: { trialDate: string; trialTime: string; instructorId: string; vehicleId: string; note?: string },
  ) => { ok: boolean; error?: string };
  convertEnquiryToLearner: (
    enquiryId: string,
    options: {
      courseId?: string;
      instructorId: string;
      vehicleId: string;
      pickupLocation?: string;
      dateOfBirth?: string;
      emergencyContact?: Learner['emergencyContact'];
      createInitialInvoice?: boolean;
      initialPaymentAmount?: number;
      initialPaymentMethod?: PaymentMethod;
      initialPaymentStatus?: 'Paid' | 'Pending';
    },
  ) => { ok: boolean; learner?: Learner; error?: string; existingLearnerId?: string };

  // Courses
  addCourse: (course: Omit<Course, 'id' | 'enrolledCount' | 'feeHistory'>) => Course;
  updateCourse: (id: string, patch: Partial<Course>, feeChangeNote?: string) => void;
  toggleCourseStatus: (id: string, status: Course['status']) => void;
  deleteCourse: (id: string) => { ok: boolean; error?: string };

  // Instructors & Availability
  addInstructor: (
    instructor: Omit<Instructor, 'id' | 'blockedSlots' | 'workingHours' | 'qualifications'> & {
      workingHours?: WeeklyWorkingHours[];
      qualifications?: InstructorQualification[];
    },
  ) => Instructor;
  updateInstructor: (id: string, patch: Partial<Instructor>) => void;
  toggleInstructorStatus: (id: string, status: Instructor['status']) => void;
  addInstructorQualification: (
    instructorId: string,
    qual: Omit<InstructorQualification, 'id'>,
  ) => void;
  removeInstructorQualification: (instructorId: string, qualId: string) => void;
  updateInstructorHours: (
    id: string,
    workingHours: WeeklyWorkingHours[],
  ) => { ok: boolean; error?: string };
  addBlockedSlot: (
    instructorId: string,
    slot: Omit<BlockedSlotEntry, 'id'>,
  ) => { ok: boolean; error?: string };
  removeBlockedSlot: (instructorId: string, slotId: string) => void;
  updateLeaveStatus: (
    leaveId: string,
    status: LeaveRequest['status'],
    adminNote?: string,
  ) => { ok: boolean; error?: string; conflicts?: Booking[] };
  addLeaveRequest: (
    req: Omit<LeaveRequest, 'id' | 'status' | 'appliedAt'>,
  ) => { ok: boolean; error?: string; conflicts?: Booking[] };

  // Vehicles & Replacement
  addVehicle: (vehicle: Omit<Vehicle, 'id' | 'documents' | 'maintenanceHistory' | 'breakdownHistory' | 'blockedSlots'>) => Vehicle;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  updateVehicleStatus: (id: string, status: VehicleStatus) => void;
  deleteVehicle: (id: string) => { ok: boolean; error?: string };
  addVehicleDocument: (vehicleId: string, doc: Omit<VehicleDocument, 'id'>) => void;
  removeVehicleDocument: (vehicleId: string, docId: string) => void;
  addMaintenanceRecord: (
    vehicleId: string,
    record: {
      date: string;
      type: Vehicle['maintenanceHistory'][number]['type'];
      status?: MaintenanceStatus;
      cost: number;
      odometerKm: number;
      vendor: string;
      notes: string;
      nextServiceDate?: string;
    },
  ) => void;
  updateMaintenanceStatus: (vehicleId: string, maintenanceId: string, status: MaintenanceStatus) => void;
  addVehicleBlockedSlot: (
    vehicleId: string,
    slot: Omit<BlockedSlotEntry, 'id'>,
  ) => { ok: boolean; error?: string };
  removeVehicleBlockedSlot: (vehicleId: string, slotId: string) => void;
  resolveBreakdown: (
    vehicleId: string,
    breakdownId: string,
    payload?: { maintenanceAction?: string; repairCost?: number; returnToAvailable?: boolean },
  ) => { ok: boolean; keptInMaintenance?: boolean };
  reportBreakdownAndReplace: (payload: {
    originalVehicleId: string;
    issue: string;
    location: string;
    maintenanceAction?: string;
    repairCost?: number;
    affectedLessonId?: string;
    replacementVehicleId?: string;
    reason?: ReplacementReason;
  }) => { ok: boolean; error?: string };
  replaceBookingVehicle: (payload: {
    bookingId: string;
    replacementVehicleId: string;
    reason: ReplacementReason;
    description?: string;
    location?: string;
    markOriginalAs?: 'Breakdown' | 'Maintenance' | 'keep';
  }) => { ok: boolean; error?: string };
  requestReplacementEscalation: (payload: {
    bookingId?: string;
    vehicleId: string;
    message: string;
  }) => void;

  // Finance & Phase 10
  addPayment: (payment: Omit<Payment, 'id' | 'invoiceNumber'>) => Payment;
  recordPayment: (
    payment: Omit<Payment, 'id' | 'invoiceNumber' | 'receiptNumber' | 'recordedBy' | 'isDemoMockRecord'>,
  ) => { ok: boolean; error?: string; payment?: Payment };
  markPaymentPaid: (id: string) => void;
  refundPayment: (
    id: string,
    payload: { refundAmount: number; reason: string },
  ) => { ok: boolean; error?: string };
  createPaymentReminder: (payload: {
    learnerId: string;
    paymentId?: string;
    outstandingBalance: number;
    dueDate?: string;
    channel: PaymentReminderChannel;
    messagePreview: string;
    status?: PaymentReminderStatus;
    notes?: string;
  }) => { ok: boolean; error?: string; reminder?: PaymentReminder };
  updatePaymentReminderStatus: (
    id: string,
    status: PaymentReminderStatus,
    notes?: string,
  ) => { ok: boolean; error?: string };
  updateFreezePolicy: (policy: FreezePolicySettings) => { ok: boolean; error?: string };
  updateInvoiceTaxSettings: (tax: InvoiceTaxSettings) => { ok: boolean; error?: string };
  addExpense: (expense: Omit<Expense, 'id'>) => Expense;
  updateExpense: (
    id: string,
    patch: Partial<Omit<Expense, 'id' | 'history' | 'status'>>,
    note?: string,
  ) => { ok: boolean; error?: string };
  voidExpense: (id: string, reason: string) => { ok: boolean; error?: string };

  // Fraud
  reviewFraudAlert: (id: string, status: FraudReviewStatus, note?: string) => void;
  runFraudDetectionScan: () => { newAlertsCount: number; newAlerts: FraudAlert[] };
  updateFraudRuleConfig: (patch: Partial<FraudRuleConfig>) => { ok: boolean; error?: string };

  // Notifications, Settings, Chat
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => { ok: boolean; error?: string };
  updateSettings: (patch: Partial<SchoolSettings>) => void;
  sendChatQuery: (query: string) => void;
  clearChat: () => void;

  // Phase 9: Driving Licence & RTO Management
  addRtoOffice: (office: Omit<RtoOffice, 'id'>) => { ok: boolean; error?: string; rto?: RtoOffice };
  updateRtoOffice: (id: string, patch: Partial<RtoOffice>) => { ok: boolean; error?: string };
  createLicenceApplication: (payload: {
    learnerId: string;
    licenceType: LicenceType;
    applicationNumber: string;
    vehicleClasses: VehicleClassCode[];
    rtoId: string;
    applicationDate: string;
    status?: LicenceApplicationStatus;
    linkedLlNumber?: string;
    notes?: string;
  }) => { ok: boolean; error?: string; application?: LicenceApplication };
  updateLicenceApplicationStatus: (
    applicationId: string,
    status: LicenceApplicationStatus,
    note?: string,
  ) => { ok: boolean; error?: string };
  issueLicenceFromApplication: (
    applicationId: string,
    payload: {
      issuedLicenceNumber: string;
      issueDate: string;
      expiryDate: string;
      note?: string;
    },
  ) => { ok: boolean; error?: string };
  scheduleRtoAppointment: (payload: {
    learnerId: string;
    applicationId: string;
    rtoId: string;
    testDate: string;
    appointmentTime: string;
    licenceType: LicenceType;
    vehicleClasses: VehicleClassCode[];
    notes?: string;
  }) => { ok: boolean; error?: string; appointment?: RtoAppointment };
  rescheduleRtoAppointment: (
    appointmentId: string,
    payload: { testDate: string; appointmentTime: string; reason: string },
  ) => { ok: boolean; error?: string };
  cancelRtoAppointment: (appointmentId: string, reason: string) => { ok: boolean; error?: string };
  recordRtoTestResult: (
    appointmentId: string,
    payload: { result: 'Passed' | 'Failed'; examinerNote: string },
  ) => { ok: boolean; error?: string };
  recordLicenceRenewal: (
    learnerId: string,
    payload: {
      licenceType: LicenceType;
      renewalApplicationNumber: string;
      renewalApplicationDate: string;
      renewalStatus: RenewalStatus;
      updatedLicenceNumber?: string;
      updatedIssueDate?: string;
      updatedExpiryDate?: string;
      rtoId?: string;
      notes?: string;
    },
  ) => { ok: boolean; error?: string; record?: LicenceRenewalRecord };
  verifyLearnerDocument: (
    learnerId: string,
    docId: string,
    status: LearnerDocument['status'],
    remarks?: string,
  ) => { ok: boolean; error?: string };
  updateExpiryThresholds: (thresholds: ExpiryAlertThresholds) => { ok: boolean; error?: string };
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [backendUser, setBackendUser] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [quickBookingOpen, setQuickBookingOpen] = useState(false);

  const applyHydratedData = async (role: UserRole) => {
    const data = await hydrateAllFromBackend(role);
    setState((prev) => ({
      ...prev,
      courses: data.courses.length > 0 ? data.courses : prev.courses,
      vehicles: data.vehicles.length > 0 ? data.vehicles : prev.vehicles,
      instructors: data.instructors.length > 0 ? data.instructors : prev.instructors,
      learners: data.learners,
      bookings: data.bookings,
      enquiries: data.enquiries,
      payments: data.payments,
      expenses: data.expenses,
      fraudAlerts: data.fraudAlerts,
      notifications: data.notifications,
      rtoAppointments: data.rtoAppointments,
      licenceApplications: data.licenceApplications,
    }));
  };

  useEffect(() => {
    setUnauthorizedCallback(() => {
      setBackendUser(null);
      setState((prev) => ({ ...prev, isAuthenticated: false }));
    });
    return () => setUnauthorizedCallback(null);
  }, []);

  useEffect(() => {
    if (!getStoredToken()) return;
    let active = true;
    backendAuthMe()
      .then(async (profile) => {
        if (!active) return;
        setBackendUser(profile);
        setState((prev) => ({ ...prev, isAuthenticated: true, role: profile.role }));
        await applyHydratedData(profile.role);
      })
      .catch(() => {
        if (!active) return;
        setBackendUser(null);
        setState((prev) => ({ ...prev, isAuthenticated: false }));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const currentUser = useMemo(() => backendUser ?? ROLE_USERS[state.role], [backendUser, state.role]);

  const pushToast = (toast: Omit<ToastMessage, 'id'>) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const prependActivity = (
    prev: PersistedState,
    type: ActivityItem['type'],
    title: string,
    detail: string,
  ): ActivityItem[] => [
    {
      id: `act-${Date.now()}`,
      type,
      title,
      detail,
      timestamp: 'Just now',
      actor: ROLE_USERS[prev.role].name,
    },
    ...prev.activities.slice(0, 14),
  ];

  const setRole = (role: UserRole) => {
    setState((prev) => ({ ...prev, role }));
    pushToast({
      title: `Switched to ${ROLE_USERS[role].roleLabel}`,
      description: `Viewing FirstGear as ${ROLE_USERS[role].name}.`,
      tone: 'info',
    });
  };

  const login = (role: UserRole) => {
    setState((prev) => ({ ...prev, isAuthenticated: true, role }));
    pushToast({
      title: `Welcome back, ${ROLE_USERS[role].name.split(' ')[0]}!`,
      description: `Signed in as ${ROLE_USERS[role].roleLabel}.`,
      tone: 'success',
    });
  };

  const loginWithCredentials = async (email: string, password: string): Promise<UserProfile> => {
    const { profile } = await backendAuthLogin(email, password);
    setBackendUser(profile);
    setState((prev) => ({ ...prev, isAuthenticated: true, role: profile.role }));
    await applyHydratedData(profile.role);
    pushToast({
      title: `Welcome back, ${profile.name.split(' ')[0]}!`,
      description: `Signed in as ${profile.roleLabel}.`,
      tone: 'success',
    });
    return profile;
  };

  const refreshFromBackend = async () => {
    if (!getStoredToken()) return;
    await applyHydratedData(state.role);
  };

  const logout = () => {
    void backendAuthLogout();
    setBackendUser(null);
    setState((prev) => ({ ...prev, isAuthenticated: false }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      isAuthenticated: true,
      role: 'owner',
      courses: INITIAL_COURSES,
      vehicles: INITIAL_VEHICLES,
      instructors: INITIAL_INSTRUCTORS,
      leaveRequests: INITIAL_LEAVE_REQUESTS,
      learners: INITIAL_LEARNERS,
      bookings: INITIAL_BOOKINGS,
      enquiries: INITIAL_ENQUIRIES,
      payments: INITIAL_PAYMENTS,
      paymentReminders: INITIAL_PAYMENT_REMINDERS,
      expenses: INITIAL_EXPENSES,
      fraudAlerts: INITIAL_FRAUD_ALERTS,
      fraudRuleConfig: DEFAULT_FRAUD_RULE_CONFIG,
      activities: INITIAL_ACTIVITIES,
      notifications: INITIAL_NOTIFICATIONS,
      settings: INITIAL_SETTINGS,
      chatMessages: INITIAL_CHAT_MESSAGES,
      rtos: INITIAL_RTOS,
      licenceApplications: INITIAL_LICENCE_APPLICATIONS,
      rtoAppointments: INITIAL_RTO_APPOINTMENTS,
      expiryThresholds: DEFAULT_EXPIRY_THRESHOLDS,
    });
    pushToast({ title: 'Demo data restored', tone: 'info' });
  };

  const formatAuditTimestamp = () => {
    const now = new Date();
    const t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return `${TODAY_ISO} ${t}`;
  };

  const addBooking: AppContextValue['addBooking'] = (input) => {
    const learner = state.learners.find((l) => l.id === input.learnerId);
    const resolvedCourseId = input.courseId || learner?.courseId || '';
    const validation = validateComprehensiveBooking(
      {
        learnerId: input.learnerId,
        courseId: resolvedCourseId,
        instructorId: input.instructorId,
        vehicleId: input.vehicleId,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        lessonType: input.lessonType,
      },
      {
        learners: state.learners,
        courses: state.courses,
        instructors: state.instructors,
        vehicles: state.vehicles,
        bookings: state.bookings,
        leaveRequests: state.leaveRequests,
        referenceDateIso: TODAY_ISO,
      },
    );
    if (!validation.valid) {
      return { ok: false, error: validation.firstError ?? 'Booking validation failed.' };
    }
    const actor = ROLE_USERS[state.role].name;
    const bookingCode = input.bookingCode ?? generateBookingCode(state.bookings);
    const createdTimestamp = formatAuditTimestamp();
    const durationMinutes =
      input.durationMinutes ?? getBookingDurationMinutes(input.startTime, input.endTime);
    const initialHistory: BookingHistoryEntry[] = [
      {
        id: `bh-${Date.now()}`,
        action: 'Created',
        timestamp: createdTimestamp,
        actor,
        summary: `Scheduled ${input.lessonType} for ${input.date} (${input.startTime}–${input.endTime}) as ${input.status}.`,
      },
    ];
    const newBooking: Booking = {
      ...input,
      id: `b-${Date.now()}`,
      bookingCode,
      courseId: resolvedCourseId,
      durationMinutes,
      attendance: 'Pending',
      rescheduledCount: 0,
      createdAt: input.createdAt ?? createdTimestamp,
      history: input.history ?? initialHistory,
    };
    const vehicle = state.vehicles.find((v) => v.id === input.vehicleId);
    setState((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
      activities: prependActivity(
        prev,
        'booking',
        'New booking created',
        `${bookingCode} · ${learner?.name ?? 'Learner'} · ${vehicle?.name ?? 'Vehicle'} · ${input.date}`,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: 'booking',
          eventType: 'New Booking',
          title: 'New lesson scheduled',
          message: `${input.lessonType} for ${learner?.name ?? 'Learner'} on ${input.date} at ${input.startTime}.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/bookings',
          targetRoles: ['owner', 'staff', 'instructor', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', input.instructorId, input.learnerId],
          entityId: newBooking.id,
          priority: 'medium',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: `Booking ${bookingCode} confirmed`,
      description: `${input.lessonType} scheduled for ${learner?.name ?? 'learner'}.`,
      tone: 'success',
    });
    return { ok: true, booking: newBooking };
  };

  const updateBooking: AppContextValue['updateBooking'] = (id, patch, auditSummary) => {
    const existing = state.bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, error: 'Booking not found.' };
    const merged: Booking = { ...existing, ...patch };
    const learner = state.learners.find((l) => l.id === merged.learnerId);
    const resolvedCourseId = merged.courseId || learner?.courseId || '';
    merged.courseId = resolvedCourseId;
    merged.durationMinutes = getBookingDurationMinutes(merged.startTime, merged.endTime);

    const assignmentChanged =
      (patch.learnerId !== undefined && patch.learnerId !== existing.learnerId) ||
      (patch.courseId !== undefined && patch.courseId !== existing.courseId) ||
      (patch.instructorId !== undefined && patch.instructorId !== existing.instructorId) ||
      (patch.vehicleId !== undefined && patch.vehicleId !== existing.vehicleId) ||
      (patch.lessonType !== undefined && patch.lessonType !== existing.lessonType) ||
      (patch.date !== undefined && patch.date !== existing.date) ||
      (patch.startTime !== undefined && patch.startTime !== existing.startTime) ||
      (patch.endTime !== undefined && patch.endTime !== existing.endTime);

    if (patch.status !== 'Cancelled' && patch.status !== 'Completed' && patch.status !== 'No Show') {
      if (assignmentChanged) {
        const validation = validateComprehensiveBooking(
          {
            learnerId: merged.learnerId,
            courseId: resolvedCourseId,
            instructorId: merged.instructorId,
            vehicleId: merged.vehicleId,
            date: merged.date,
            startTime: merged.startTime,
            endTime: merged.endTime,
            lessonType: merged.lessonType,
          },
          {
            learners: state.learners,
            courses: state.courses,
            instructors: state.instructors,
            vehicles: state.vehicles,
            bookings: state.bookings,
            leaveRequests: state.leaveRequests,
            excludeBookingId: id,
            referenceDateIso: TODAY_ISO,
            allowPastDate: merged.date === existing.date && existing.date < TODAY_ISO,
          },
        );
        if (!validation.valid) {
          return { ok: false, error: validation.firstError ?? 'Booking conflicts detected.' };
        }
      }
    }

    const historyEntry: BookingHistoryEntry = {
      id: `bh-${Date.now()}`,
      action: patch.status === 'Cancelled' ? 'Cancelled' : 'Updated',
      timestamp: formatAuditTimestamp(),
      actor: ROLE_USERS[state.role].name,
      summary:
        auditSummary ||
        `Updated booking details (${merged.date} · ${merged.startTime}–${merged.endTime}).`,
    };
    merged.history = [...(existing.history ?? []), historyEntry];

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === id ? merged : b)),
      activities: prependActivity(
        prev,
        'booking',
        'Booking updated',
        `${merged.bookingCode ?? id} · ${merged.date} ${merged.startTime}–${merged.endTime}`,
      ),
    }));
    pushToast({ title: 'Booking updated', tone: 'success' });
    return { ok: true };
  };

  const rescheduleBooking: AppContextValue['rescheduleBooking'] = (id, payload) => {
    const existing = state.bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, error: 'Booking not found.' };
    if (existing.status === 'Cancelled' || existing.status === 'Completed') {
      return { ok: false, error: `Cannot reschedule a ${existing.status.toLowerCase()} booking.` };
    }
    const learner = state.learners.find((l) => l.id === existing.learnerId);
    const resolvedCourseId = existing.courseId || learner?.courseId || '';
    const nextInstructorId = payload.instructorId ?? existing.instructorId;
    const nextVehicleId = payload.vehicleId ?? existing.vehicleId;

    const validation = validateComprehensiveBooking(
      {
        learnerId: existing.learnerId,
        courseId: resolvedCourseId,
        instructorId: nextInstructorId,
        vehicleId: nextVehicleId,
        date: payload.date,
        startTime: payload.startTime,
        endTime: payload.endTime,
        lessonType: existing.lessonType,
      },
      {
        learners: state.learners,
        courses: state.courses,
        instructors: state.instructors,
        vehicles: state.vehicles,
        bookings: state.bookings,
        leaveRequests: state.leaveRequests,
        excludeBookingId: id,
        referenceDateIso: TODAY_ISO,
      },
    );
    if (!validation.valid) {
      return { ok: false, error: validation.firstError ?? 'Cannot reschedule to selected slot.' };
    }

    const entry: BookingHistoryEntry = {
      id: `bh-${Date.now()}`,
      action: 'Rescheduled',
      timestamp: formatAuditTimestamp(),
      actor: ROLE_USERS[state.role].name,
      summary: `Rescheduled from ${existing.date} (${existing.startTime}–${existing.endTime}) to ${payload.date} (${payload.startTime}–${payload.endTime}).`,
      previousDate: existing.date,
      previousStartTime: existing.startTime,
      previousEndTime: existing.endTime,
      reason: payload.reason?.trim() || undefined,
    };

    const updated: Booking = {
      ...existing,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      durationMinutes: getBookingDurationMinutes(payload.startTime, payload.endTime),
      instructorId: nextInstructorId,
      vehicleId: nextVehicleId,
      status: 'Rescheduled',
      rescheduledCount: (existing.rescheduledCount ?? 0) + 1,
      history: [...(existing.history ?? []), entry],
    };

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === id ? updated : b)),
      activities: prependActivity(
        prev,
        'booking',
        'Lesson rescheduled',
        `${updated.bookingCode ?? id} moved to ${payload.date} (${payload.startTime}–${payload.endTime})`,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: 'booking',
          eventType: 'Booking Rescheduled',
          title: 'Lesson rescheduled',
          message: `${learner?.name ?? 'Learner'} moved to ${payload.date} at ${payload.startTime}.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/bookings',
          targetRoles: ['owner', 'staff', 'instructor', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', nextInstructorId, existing.learnerId],
          entityId: id,
          priority: 'medium',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));

    pushToast({
      title: `Booking ${updated.bookingCode ?? ''} rescheduled`.trim(),
      description: `Moved to ${payload.date} · ${payload.startTime}–${payload.endTime}.`,
      tone: 'warning',
    });
    return { ok: true, booking: updated };
  };

  const confirmBooking = (id: string) => {
    const target = state.bookings.find((b) => b.id === id);
    if (!target || target.status === 'Cancelled' || target.status === 'Completed') return;
    const ts = formatAuditTimestamp();
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => {
        if (b.id !== id) return b;
        const entry: BookingHistoryEntry = {
          id: `bh-${Date.now()}`,
          action: 'Confirmed',
          timestamp: ts,
          actor: ROLE_USERS[prev.role].name,
          summary: `Booking confirmed for ${b.date} (${b.startTime}–${b.endTime}).`,
        };
        return {
          ...b,
          status: 'Confirmed',
          history: [...(b.history ?? []), entry],
        };
      }),
      activities: prependActivity(
        prev,
        'booking',
        'Booking confirmed',
        `${target.bookingCode ?? id} · ${target.date} ${target.startTime}–${target.endTime}`,
      ),
      notifications: [
        {
          id: `n-cnf-${Date.now()}`,
          category: 'booking',
          eventType: 'Booking Confirmed',
          title: 'Booking confirmed',
          message: `${target.lessonType} on ${target.date} (${target.startTime}–${target.endTime}) is confirmed.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/bookings',
          targetRoles: ['owner', 'staff', 'instructor', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', target.instructorId, target.learnerId],
          entityId: target.id,
          priority: 'low',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: `Booking ${target.bookingCode ?? ''} confirmed`.trim(),
      tone: 'success',
    });
  };

  const cancelBooking = (id: string, reason?: string) => {
    const target = state.bookings.find((b) => b.id === id);
    const cleanReason = reason?.trim() || 'Cancelled by administrator.';
    const ts = formatAuditTimestamp();
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => {
        if (b.id !== id) return b;
        const entry: BookingHistoryEntry = {
          id: `bh-${Date.now()}`,
          action: 'Cancelled',
          timestamp: ts,
          actor: ROLE_USERS[prev.role].name,
          summary: 'Booking cancelled and time slot released.',
          reason: cleanReason,
        };
        return {
          ...b,
          status: 'Cancelled',
          cancellationReason: cleanReason,
          cancelledAt: ts,
          history: [...(b.history ?? []), entry],
        };
      }),
      activities: prependActivity(
        prev,
        'booking',
        'Booking cancelled',
        `${target?.bookingCode ?? id} cancelled · ${cleanReason}`,
      ),
      notifications: target
        ? [
            {
              id: `n-cnl-${Date.now()}`,
              category: 'booking',
              eventType: 'Booking Cancelled',
              title: 'Booking cancelled',
              message: `${target.bookingCode ?? target.id} on ${target.date} was cancelled: ${cleanReason}`,
              timestamp: 'Just now',
              createdAtIso: new Date().toISOString(),
              read: false,
              link: '/bookings',
              targetRoles: ['owner', 'staff', 'instructor', 'learner'],
              targetUserIds: ['u-owner', 'u-staff', target.instructorId, target.learnerId],
              entityId: target.id,
              priority: 'medium',
              deletable: true,
            },
            ...prev.notifications,
          ]
        : prev.notifications,
    }));
    if (getStoredToken()) {
      void backendMutations.cancelLesson(id)
        .catch((err: Error) => pushToast({ title: 'Backend sync failed', description: err.message, tone: 'danger' }));
    }
    pushToast({
      title: `Booking ${target?.bookingCode ?? ''} cancelled`.trim(),
      description: cleanReason,
      tone: 'warning',
    });
  };

  const recordLessonAttendance: AppContextValue['recordLessonAttendance'] = (bookingId, payload) => {
    const target = state.bookings.find((b) => b.id === bookingId);
    if (!target) {
      return { ok: false, error: 'Lesson booking not found.' };
    }
    const auth = canActorModifyLesson(state.role, ROLE_USERS[state.role].id, target);
    if (!auth.allowed) {
      pushToast({ title: 'Permission denied', description: auth.reason, tone: 'danger' });
      return { ok: false, error: auth.reason };
    }
    if (target.status === 'Cancelled') {
      const msg = 'Cannot record attendance on a cancelled lesson.';
      pushToast({ title: 'Action blocked', description: msg, tone: 'warning' });
      return { ok: false, error: msg };
    }
    if (target.status === 'Completed' && payload.attendance === 'Absent') {
      const msg = 'A completed lesson cannot be changed to Absent. Use the report correction workflow.';
      pushToast({ title: 'Action blocked', description: msg, tone: 'warning' });
      return { ok: false, error: msg };
    }

    const ts = formatAuditTimestamp();
    const actorName = ROLE_USERS[state.role].name;
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => {
        if (b.id !== bookingId) return b;
        const entry: BookingHistoryEntry = {
          id: `bh-att-${Date.now()}`,
          action: 'Attendance Recorded',
          timestamp: ts,
          actor: actorName,
          summary: `Attendance marked ${payload.attendance}${payload.attendanceNote ? ` — ${payload.attendanceNote}` : ''}.`,
        };
        return {
          ...b,
          attendance: payload.attendance,
          attendanceNote: payload.attendanceNote?.trim() || undefined,
          // Absent lessons are never automatically marked Completed
          status: payload.attendance === 'Absent' ? 'No Show' : b.status === 'No Show' ? 'Confirmed' : b.status,
          history: [...(b.history ?? []), entry],
        };
      }),
      activities: prependActivity(
        prev,
        'booking',
        `Attendance: ${payload.attendance}`,
        `${target.bookingCode ?? target.id}${payload.attendanceNote ? ` · ${payload.attendanceNote}` : ''}`,
      ),
      notifications: [
        {
          id: `n-att-${Date.now()}`,
          category: 'lesson',
          eventType: 'Attendance Updated',
          title: `Attendance marked ${payload.attendance}`,
          message: `${target.bookingCode ?? target.id} on ${target.date} updated to ${payload.attendance}.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: `/lessons/${bookingId}`,
          targetRoles: ['owner', 'staff', 'instructor', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', target.instructorId, target.learnerId],
          entityId: bookingId,
          priority: payload.attendance === 'Absent' ? 'medium' : 'low',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: `Attendance saved as ${payload.attendance}`,
      description:
        payload.attendance === 'Absent'
          ? 'Lesson marked No Show and excluded from completed lessons.'
          : 'You can now proceed to submit the lesson report.',
      tone: payload.attendance === 'Absent' ? 'warning' : 'success',
    });
    return { ok: true };
  };

  const submitLessonReport: AppContextValue['submitLessonReport'] = (bookingId, payload) => {
    const target = state.bookings.find((b) => b.id === bookingId);
    if (!target) {
      return { ok: false, error: 'Lesson booking not found.' };
    }
    const auth = canActorModifyLesson(state.role, ROLE_USERS[state.role].id, target);
    if (!auth.allowed) {
      pushToast({ title: 'Permission denied', description: auth.reason, tone: 'danger' });
      return { ok: false, error: auth.reason };
    }
    const check = canCompleteLesson(target, payload.attendance);
    if (!check.allowed) {
      pushToast({ title: 'Cannot complete lesson', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }

    const ts = formatAuditTimestamp();
    const actor = ROLE_USERS[state.role];
    const report: LessonReport = {
      submittedAt: ts,
      submittedBy: actor.name,
      submittedById: actor.id,
      attendance: payload.attendance,
      attendanceNote: payload.attendanceNote?.trim() || undefined,
      lessonNotes: payload.lessonNotes.trim(),
      overallFeedback: payload.overallFeedback.trim(),
      strengths: payload.strengths.trim(),
      areasNeedingImprovement: payload.areasNeedingImprovement.trim(),
      recommendedPractice: payload.recommendedPractice.trim(),
      performanceAssessment: payload.performanceAssessment,
      rating: Math.max(1, Math.min(5, payload.rating)),
      skillsPracticed: payload.skillsPracticed,
      skillAssessments: payload.skillAssessments,
      corrections: [],
    };

    const learnerName = state.learners.find((l) => l.id === target.learnerId)?.name ?? 'Learner';

    setState((prev) => {
      const nextBookings = prev.bookings.map((b) => {
        if (b.id !== bookingId) return b;
        const entry: BookingHistoryEntry = {
          id: `bh-rpt-${Date.now()}`,
          action: 'Completed',
          timestamp: ts,
          actor: actor.name,
          summary: `Lesson report submitted (${payload.attendance}) · ${payload.performanceAssessment} (${report.rating}/5).`,
        };
        return {
          ...b,
          status: 'Completed' as const,
          attendance: payload.attendance,
          attendanceNote: report.attendanceNote,
          feedback: report.overallFeedback,
          rating: report.rating,
          skillsPracticed: report.skillsPracticed,
          completedAt: ts,
          completedBy: actor.name,
          lessonReport: report,
          history: [...(b.history ?? []), entry],
        };
      });
      const detected = evaluateSuspiciousActivities({
        bookings: nextBookings,
        learners: prev.learners,
        instructors: prev.instructors,
        existingAlerts: prev.fraudAlerts,
        rules: prev.fraudRuleConfig,
        referenceDateIso: TODAY_ISO,
      });
      const alertNotifs: NotificationItem[] = detected.length
        ? [
            {
              id: `n-frd-${Date.now()}`,
              category: 'fraud',
              eventType: detected.some((a) => a.severity === 'High')
                ? 'High Priority Review Required'
                : 'Suspicious Activity Detected',
              title: `${detected.length} new review item${detected.length > 1 ? 's' : ''} detected`,
              message: detected[0].description,
              timestamp: 'Just now',
              createdAtIso: new Date().toISOString(),
              read: false,
              link: '/fraud-alerts',
              targetRoles: ['owner'],
              entityId: detected[0].id,
              priority: detected.some((a) => a.severity === 'High') ? 'high' : 'medium',
              deletable: false,
            },
          ]
        : [];
      return {
        ...prev,
        bookings: nextBookings,
        fraudAlerts: detected.length ? [...detected, ...prev.fraudAlerts] : prev.fraudAlerts,
        learners: prev.learners.map((l) => {
          if (l.id !== target.learnerId) return l;
          // Increment course lesson count cleanly; do NOT auto-mark skills completed!
          const completedLessons = Math.min(l.totalLessons, l.completedLessons + 1);
          const assessmentMap = new Map(payload.skillAssessments.map((u) => [u.skill, u]));
          const nextSkills = normalizeLearnerSkills(l.skills, TODAY_ISO).map((s) => {
            const update = assessmentMap.get(s.skill);
            if (!update) return s;
            const nextScore =
              typeof update.score === 'number'
                ? Math.max(0, Math.min(100, update.score))
                : defaultScoreForSkillStatus(update.status);
            const record: SkillAssessmentRecord = {
              id: `sa-${Date.now()}-${s.skill.replace(/\s+/g, '-')}`,
              lessonId: bookingId,
              skill: s.skill,
              previousStatus: s.status ?? deriveSkillStatusFromScore(s.score),
              status: update.status,
              score: nextScore,
              feedback: update.feedback.trim() || s.notes,
              improvementArea: update.improvementArea?.trim() || s.improvementArea,
              assessedBy: actor.name,
              assessedById: actor.id,
              assessedAt: TODAY_ISO,
            };
            return {
              ...s,
              score: nextScore,
              status: update.status,
              notes: update.feedback.trim() || s.notes,
              improvementArea: update.improvementArea?.trim() || s.improvementArea,
              updatedAt: TODAY_ISO,
              history: [...(s.history ?? []), record],
            };
          });
          return {
            ...l,
            completedLessons,
            courseStatus:
              l.totalLessons > 0 && completedLessons >= l.totalLessons
                ? 'Completed'
                : l.courseStatus,
            skills: nextSkills,
          };
        }),
        activities: prependActivity(
          prev,
          'booking',
          'Lesson report submitted',
          `${target.bookingCode ?? target.id} · ${learnerName} · ${payload.performanceAssessment}`,
        ),
        notifications: [
          ...alertNotifs,
          {
            id: `n-rpt-${Date.now()}`,
            category: 'lesson',
            eventType: 'Lesson Report Submitted',
            title: 'Lesson Report Added to Logbook',
            message: `${actor.name} submitted a report for ${learnerName} (${target.lessonType}).`,
            timestamp: 'Just now',
            createdAtIso: new Date().toISOString(),
            read: false,
            link: `/lessons/${bookingId}`,
            targetRoles: ['owner', 'staff', 'instructor', 'learner'],
            targetUserIds: ['u-owner', 'u-staff', target.instructorId, target.learnerId],
            entityId: bookingId,
            priority: 'low',
            deletable: true,
          },
          ...prev.notifications,
        ],
      };
    });

    pushToast({
      title: 'Lesson completed & added to logbook',
      description: `${learnerName}'s skill history and training timeline were updated.`,
      tone: 'success',
    });
    return { ok: true };
  };

  const correctLessonReport: AppContextValue['correctLessonReport'] = (bookingId, payload) => {
    const target = state.bookings.find((b) => b.id === bookingId);
    if (!target || !target.lessonReport) {
      return { ok: false, error: 'Submitted lesson report not found.' };
    }
    const auth = canActorCorrectLessonReport(state.role, ROLE_USERS[state.role].id, target);
    if (!auth.allowed) {
      pushToast({ title: 'Permission denied', description: auth.reason, tone: 'danger' });
      return { ok: false, error: auth.reason };
    }
    const cleanReason = payload.reason.trim();
    if (cleanReason.length < 4) {
      return { ok: false, error: 'Please provide a clear reason for this report correction.' };
    }
    const ts = formatAuditTimestamp();
    const actor = ROLE_USERS[state.role];

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => {
        if (b.id !== bookingId || !b.lessonReport) return b;
        const prevReport = b.lessonReport;
        const correction: LessonReportCorrection = {
          id: `lrc-${Date.now()}`,
          correctedAt: ts,
          correctedBy: actor.name,
          reason: cleanReason,
          previousFeedback: prevReport.overallFeedback,
          updatedFeedback: payload.overallFeedback.trim(),
          previousAssessment: prevReport.performanceAssessment,
          updatedAssessment: payload.performanceAssessment ?? prevReport.performanceAssessment,
          previousRating: prevReport.rating,
          updatedRating: payload.rating ?? prevReport.rating,
        };
        const updatedReport: LessonReport = {
          ...prevReport,
          overallFeedback: payload.overallFeedback.trim(),
          strengths: payload.strengths?.trim() ?? prevReport.strengths,
          areasNeedingImprovement:
            payload.areasNeedingImprovement?.trim() ?? prevReport.areasNeedingImprovement,
          recommendedPractice:
            payload.recommendedPractice?.trim() ?? prevReport.recommendedPractice,
          performanceAssessment: correction.updatedAssessment ?? prevReport.performanceAssessment,
          rating: correction.updatedRating ?? prevReport.rating,
          corrections: [...(prevReport.corrections ?? []), correction],
        };
        const entry: BookingHistoryEntry = {
          id: `bh-cor-${Date.now()}`,
          action: 'Report Corrected',
          timestamp: ts,
          actor: actor.name,
          summary: `Report amended by ${actor.name}. Prior feedback preserved in correction log.`,
          reason: cleanReason,
        };
        return {
          ...b,
          feedback: updatedReport.overallFeedback,
          rating: updatedReport.rating,
          lessonReport: updatedReport,
          history: [...(b.history ?? []), entry],
        };
      }),
      activities: prependActivity(
        prev,
        'booking',
        'Lesson report corrected',
        `${target.bookingCode ?? target.id} · ${cleanReason}`,
      ),
    }));
    pushToast({
      title: 'Correction logged',
      description: 'Previous report version remains preserved in the correction history.',
      tone: 'info',
    });
    return { ok: true };
  };

  const completeLesson: AppContextValue['completeLesson'] = (id, payload) => {
    const target = state.bookings.find((b) => b.id === id);
    if (!target) return { ok: false, error: 'Booking not found.' };
    if (payload.attendance === 'Absent') {
      return recordLessonAttendance(id, {
        attendance: 'Absent',
        attendanceNote: payload.attendanceNote ?? payload.feedback,
      });
    }
    return submitLessonReport(id, {
      attendance: payload.attendance,
      attendanceNote: payload.attendanceNote,
      lessonNotes: payload.feedback || 'Practical driving session completed.',
      overallFeedback: payload.feedback || 'Session completed cleanly.',
      strengths: 'Consistent engagement during session.',
      areasNeedingImprovement: 'Continue reinforcing current syllabus focus.',
      recommendedPractice: 'Review instructor remarks prior to next scheduled lesson.',
      performanceAssessment:
        payload.rating >= 5
          ? 'Excellent'
          : payload.rating === 4
            ? 'Good'
            : payload.rating === 3
              ? 'Satisfactory'
              : payload.rating === 2
                ? 'Developing'
                : 'Needs Practice',
      rating: payload.rating,
      skillsPracticed: payload.skillsPracticed,
      skillAssessments: [], // Never auto-complete skills from a quick completion!
    });
  };

  const addLearner: AppContextValue['addLearner'] = (input) => {
    const enrolledCourse = state.courses.find((c) => c.id === input.courseId);
    const learner: Learner = {
      ...input,
      id: `l-${Date.now()}`,
      learnerCode: input.learnerCode ?? generateLearnerCode(state.learners),
      agreedCourseFee: input.agreedCourseFee ?? enrolledCourse?.fee,
      enrolledCourseName: input.enrolledCourseName ?? enrolledCourse?.name,
      completedLessons: 0,
      skills: ALL_SKILL_KEYS.map((skill) => ({
        skill,
        score: 10,
        status: 'Not Started',
        notes: 'Baseline evaluation pending first practical lesson.',
        improvementArea: 'Initial orientation and vehicle controls.',
        updatedAt: TODAY_ISO,
        history: [],
      })),
      practiceTests: [],
      documents: [],
      freezeHistory: [],
      shareConfig: {
        enabled: false,
        token: `fg-${Math.random().toString(36).slice(2, 10)}`,
        expiresAt: '2027-03-31',
        views: 0,
      },
    };
    setState((prev) => ({
      ...prev,
      learners: [learner, ...prev.learners],
      courses: prev.courses.map((c) =>
        c.id === input.courseId ? { ...c, enrolledCount: c.enrolledCount + 1 } : c,
      ),
      activities: prependActivity(prev, 'learner', 'New learner enrolled', learner.name),
    }));
    if (getStoredToken()) {
      void backendMutations.createLearner({
        fullName: learner.name,
        phone: learner.phone,
        email: learner.email,
        address: learner.address,
        pickupLocation: learner.pickupLocation,
        dateOfBirth: learner.dateOfBirth,
      }).then(() => applyHydratedData(state.role))
        .catch((err: Error) => pushToast({ title: 'Backend sync failed', description: err.message, tone: 'danger' }));
    }
    pushToast({ title: `${learner.name} enrolled`, tone: 'success' });
    return learner;
  };

  const updateLearner = (id: string, patch: Partial<Learner>) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
    pushToast({ title: 'Learner record updated', tone: 'success' });
  };

  const updateLearnerSkillAssessment: AppContextValue['updateLearnerSkillAssessment'] = (
    learnerId,
    payload,
  ) => {
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner not found.' };
    if (state.role === 'learner' || state.role === 'staff') {
      const msg = 'Only the Owner/Admin or assigned Instructor can update skill assessments.';
      pushToast({ title: 'Permission denied', description: msg, tone: 'danger' });
      return { ok: false, error: msg };
    }
    const actor = ROLE_USERS[state.role];
    if (
      state.role === 'instructor' &&
      learner.instructorId !== actor.id &&
      !state.bookings.some((b) => b.learnerId === learnerId && b.instructorId === actor.id)
    ) {
      const msg = 'You can only assess skills for learners assigned to you.';
      pushToast({ title: 'Permission denied', description: msg, tone: 'danger' });
      return { ok: false, error: msg };
    }

    const nextScore =
      typeof payload.score === 'number'
        ? Math.max(0, Math.min(100, Math.round(payload.score)))
        : defaultScoreForSkillStatus(payload.status);

    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) => {
        if (l.id !== learnerId) return l;
        return {
          ...l,
          skills: normalizeLearnerSkills(l.skills, TODAY_ISO).map((s) => {
            if (s.skill !== payload.skill) return s;
            const entry: SkillAssessmentRecord = {
              id: `sa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              lessonId: payload.lessonId,
              skill: payload.skill,
              previousStatus: s.status ?? deriveSkillStatusFromScore(s.score),
              status: payload.status,
              score: nextScore,
              feedback: payload.feedback.trim() || s.notes,
              improvementArea: payload.improvementArea?.trim() || s.improvementArea,
              assessedBy: actor.name,
              assessedById: actor.id,
              assessedAt: TODAY_ISO,
            };
            return {
              ...s,
              score: nextScore,
              status: payload.status,
              notes: payload.feedback.trim() || s.notes,
              improvementArea: payload.improvementArea?.trim() || s.improvementArea,
              updatedAt: TODAY_ISO,
              history: [...(s.history ?? []), entry],
            };
          }),
        };
      }),
    }));
    pushToast({
      title: `${payload.skill} marked ${payload.status}`,
      description: 'Historical assessment record added to learner logbook.',
      tone: 'success',
    });
    return { ok: true };
  };

  const updateLearnerSkill = (learnerId: string, skill: SkillName, score: number, notes: string) => {
    const derived = deriveSkillStatusFromScore(score);
    updateLearnerSkillAssessment(learnerId, {
      skill,
      status: derived,
      score,
      feedback: notes,
    });
  };

  const addPracticeTest: AppContextValue['addPracticeTest'] = (learnerId, test) => {
    const pct = (test.score / test.maxScore) * 100;
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              practiceTests: [
                {
                  id: `pt-${Date.now()}`,
                  ...test,
                  status: pct >= 70 ? 'Passed' : 'Needs Review',
                },
                ...l.practiceTests,
              ],
            }
          : l,
      ),
    }));
    pushToast({ title: 'Practice test recorded', tone: 'success' });
  };

  const addLearnerDocument: AppContextValue['addLearnerDocument'] = (learnerId, doc) => {
    const newDoc: LearnerDocument = {
      ...doc,
      id: `ld-${Date.now()}`,
      uploadedAt: TODAY_ISO,
    };
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId ? { ...l, documents: [newDoc, ...l.documents] } : l,
      ),
      activities: prependActivity(prev, 'learner', 'Document uploaded', `${doc.name} (${doc.type})`),
    }));
    pushToast({ title: 'Document added', tone: 'success' });
  };

  const updateLearnerDocumentStatus: AppContextValue['updateLearnerDocumentStatus'] = (
    learnerId,
    docId,
    status,
  ) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              documents: l.documents.map((d) => (d.id === docId ? { ...d, status } : d)),
            }
          : l,
      ),
    }));
    pushToast({ title: `Document marked ${status}`, tone: 'info' });
  };

  const deleteLearnerDocument: AppContextValue['deleteLearnerDocument'] = (learnerId, docId) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? { ...l, documents: l.documents.filter((d) => d.id !== docId) }
          : l,
      ),
    }));
    pushToast({ title: 'Document removed', tone: 'warning' });
  };

  const requestCourseFreeze: AppContextValue['requestCourseFreeze'] = (learnerId, payload) => {
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner enrollment not found.' };
    const policy = state.settings.freezePolicy ?? DEFAULT_FREEZE_POLICY;
    const actor = ROLE_USERS[state.role];
    if (!canActorSubmitFreeze(state.role, actor.id, learnerId, policy)) {
      const error = 'You do not have permission to submit a course freeze request for this enrollment.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const eligibility = canRequestCourseFreeze(learner, payload, policy);
    if (!eligibility.allowed) {
      pushToast({ title: 'Freeze request blocked', description: eligibility.reason, tone: 'warning' });
      return { ok: false, error: eligibility.reason };
    }
    const ts = formatAuditTimestamp();
    const historyItem: FreezeApprovalHistoryEntry = {
      id: `fah-${Date.now()}`,
      action: 'Freeze Requested',
      timestamp: ts,
      actor: actor.name,
      actorRole: state.role,
      note: payload.additionalNotes?.trim() || payload.reason,
    };
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              courseStatus: 'Freeze Requested',
              freezeHistory: [
                {
                  id: `fr-${Date.now()}`,
                  requestedAt: TODAY_ISO,
                  startDate: payload.startDate,
                  expectedResumeDate: payload.expectedResumeDate,
                  reason: payload.reason.trim(),
                  reasonCategory: payload.reasonCategory ?? 'Other',
                  additionalNotes: payload.additionalNotes?.trim() || undefined,
                  supportingDocumentName: payload.supportingDocumentName?.trim() || undefined,
                  supportingDocumentSize: payload.supportingDocumentSize?.trim() || undefined,
                  courseId: l.courseId,
                  requestedBy: actor.name,
                  requestedByRole: prev.role,
                  status: 'Pending',
                  policySnapshot: policy,
                  approvalHistory: [historyItem],
                },
                ...l.freezeHistory,
              ],
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'freeze',
        'Course freeze requested',
        `${learner.name} · ${payload.reasonCategory ?? 'Other'}: ${payload.reason}`,
      ),
      notifications: [
        {
          id: `n-fr-${Date.now()}`,
          category: 'course',
          eventType: 'Course Freeze Requested',
          title: 'Course freeze awaiting approval',
          message: `${learner.name} requested a pause (${payload.startDate} → ${payload.expectedResumeDate}).`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/course-freezes',
          targetRoles: ['owner', 'staff', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', learnerId],
          entityId: learnerId,
          priority: 'medium',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({ title: 'Freeze request submitted', description: 'Awaiting Owner review.', tone: 'info' });
    return { ok: true };
  };

  const decideCourseFreeze: AppContextValue['decideCourseFreeze'] = (
    learnerId,
    freezeId,
    decision,
    note,
    actualStartDate,
  ) => {
    if (!canActorApproveFreeze(state.role)) {
      const error = 'Only the Owner/Admin can approve or reject course freeze requests.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner not found.' };
    const check = canApproveOrRejectFreeze(learner, freezeId);
    if (!check.allowed) {
      pushToast({ title: 'Action blocked', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }
    const policy = state.settings.freezePolicy ?? DEFAULT_FREEZE_POLICY;
    const actor = ROLE_USERS[state.role];
    const ts = formatAuditTimestamp();
    const resolvedStart = actualStartDate || check.entry?.startDate || TODAY_ISO;
    const cleanNote = note.trim() || `${decision} by ${actor.name}.`;

    const historyItem: FreezeApprovalHistoryEntry = {
      id: `fah-${Date.now()}`,
      action: decision === 'Approved' ? 'Freeze Approved' : 'Freeze Rejected',
      timestamp: ts,
      actor: actor.name,
      actorRole: state.role,
      note: cleanNote,
    };

    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              // Preserves completedLessons, payments, agreedCourseFee, and existing bookings untouched!
              courseStatus: decision === 'Approved' ? 'Frozen' : 'Active',
              freezeHistory: l.freezeHistory.map((f) =>
                f.id === freezeId
                  ? {
                      ...f,
                      status: decision,
                      decisionNote: cleanNote,
                      reviewedBy: actor.name,
                      reviewedAt: TODAY_ISO,
                      actualStartDate: decision === 'Approved' ? resolvedStart : undefined,
                      policySnapshot: f.policySnapshot ?? policy,
                      approvalHistory: [...(f.approvalHistory ?? []), historyItem],
                    }
                  : f,
              ),
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'freeze',
        `Freeze ${decision.toLowerCase()}`,
        `${learner.name} · ${cleanNote}`,
      ),
      notifications: [
        {
          id: `n-frd-${Date.now()}`,
          category: 'course',
          eventType: decision === 'Approved' ? 'Course Freeze Approved' : 'Course Freeze Rejected',
          title: `Course freeze ${decision.toLowerCase()}`,
          message: `${learner.name}'s course freeze request was ${decision.toLowerCase()}: ${cleanNote}`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/course-freezes',
          targetRoles: ['owner', 'staff', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', learnerId],
          entityId: freezeId,
          priority: decision === 'Approved' ? 'medium' : 'low',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: `Freeze request ${decision.toLowerCase()}`,
      description:
        decision === 'Approved'
          ? `${learner.name} is now Frozen. Completed lessons, payments, and existing bookings remain preserved.`
          : `${learner.name} remains Active.`,
      tone: decision === 'Approved' ? 'warning' : 'info',
    });
    return { ok: true };
  };

  const requestCourseResume: AppContextValue['requestCourseResume'] = (learnerId, note) => {
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner not found.' };
    const policy = state.settings.freezePolicy ?? DEFAULT_FREEZE_POLICY;
    const actor = ROLE_USERS[state.role];
    if (!canActorRequestResume(state.role, actor.id, learnerId, policy)) {
      const error = 'You do not have permission to request course resumption.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const check = canRequestCourseResume(learner);
    if (!check.allowed || !check.activeFreeze) {
      pushToast({ title: 'Resume request blocked', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }
    const ts = formatAuditTimestamp();
    const cleanNote = note?.trim() || 'Ready to resume driving lessons.';
    const historyItem: FreezeApprovalHistoryEntry = {
      id: `fah-${Date.now()}`,
      action: 'Resume Requested',
      timestamp: ts,
      actor: actor.name,
      actorRole: state.role,
      note: cleanNote,
    };
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              freezeHistory: l.freezeHistory.map((f) =>
                f.id === check.activeFreeze?.id
                  ? {
                      ...f,
                      status: 'Resume Requested',
                      resumeRequestedAt: TODAY_ISO,
                      resumeRequestedBy: actor.name,
                      resumeRequestNote: cleanNote,
                      approvalHistory: [...(f.approvalHistory ?? []), historyItem],
                    }
                  : f,
              ),
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'freeze',
        'Course resume requested',
        `${learner.name} requested to resume lessons.`,
      ),
    }));
    pushToast({
      title: 'Resume request submitted',
      description: 'Awaiting Owner/Admin approval to reactivate bookings.',
      tone: 'info',
    });
    return { ok: true };
  };

  const decideCourseResume: AppContextValue['decideCourseResume'] = (
    learnerId,
    freezeId,
    decision,
    note,
    actualResumeDate,
  ) => {
    if (!canActorApproveFreeze(state.role)) {
      const error = 'Only the Owner/Admin can approve or reject course resumption.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner not found.' };
    const check = canApproveOrRejectResume(learner, freezeId);
    if (!check.allowed) {
      pushToast({ title: 'Action blocked', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }
    const actor = ROLE_USERS[state.role];
    const ts = formatAuditTimestamp();
    const cleanNote = note.trim() || `Resume ${decision.toLowerCase()} by ${actor.name}.`;
    const historyItem: FreezeApprovalHistoryEntry = {
      id: `fah-${Date.now()}`,
      action: decision === 'Approved' ? 'Resume Approved' : 'Resume Rejected',
      timestamp: ts,
      actor: actor.name,
      actorRole: state.role,
      note: cleanNote,
    };

    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              // Restores Active eligibility without resetting lessons, fees, or freeze history!
              courseStatus: decision === 'Approved' ? 'Active' : 'Frozen',
              freezeHistory: l.freezeHistory.map((f) =>
                f.id === freezeId
                  ? {
                      ...f,
                      status: decision === 'Approved' ? 'Resumed' : 'Approved',
                      actualResumeDate:
                        decision === 'Approved' ? actualResumeDate || TODAY_ISO : f.actualResumeDate,
                      resumeReviewedBy: actor.name,
                      resumeReviewedAt: TODAY_ISO,
                      resumeDecisionNote: cleanNote,
                      approvalHistory: [...(f.approvalHistory ?? []), historyItem],
                    }
                  : f,
              ),
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'freeze',
        decision === 'Approved' ? 'Course resumed' : 'Resume request declined',
        `${learner.name} · ${cleanNote}`,
      ),
      notifications: decision === 'Approved'
        ? [
            {
              id: `n-res-${Date.now()}`,
              category: 'course',
              eventType: 'Course Resumed',
              title: 'Course resumed',
              message: `${learner.name}'s course is active again. Lessons and fees remain preserved.`,
              timestamp: 'Just now',
              createdAtIso: new Date().toISOString(),
              read: false,
              link: '/course-freezes',
              targetRoles: ['owner', 'staff', 'learner'],
              targetUserIds: ['u-owner', 'u-staff', learnerId],
              entityId: freezeId,
              priority: 'low',
              deletable: true,
            },
            ...prev.notifications,
          ]
        : prev.notifications,
    }));
    pushToast({
      title: decision === 'Approved' ? 'Course resumed' : 'Resume request declined',
      description:
        decision === 'Approved'
          ? `${learner.name} is back to Active. Prior lessons, payments, and freeze history are preserved.`
          : `${learner.name} remains Frozen.`,
      tone: decision === 'Approved' ? 'success' : 'info',
    });
    return { ok: true };
  };

  const resumeLearnerCourse = (learnerId: string) => {
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return;
    const active = learner.freezeHistory.find(
      (f) => f.status === 'Approved' || f.status === 'Resume Requested',
    );
    if (!active) return;
    if (canActorApproveFreeze(state.role)) {
      decideCourseResume(learnerId, active.id, 'Approved', 'Resumed directly by Owner/Admin.', TODAY_ISO);
    } else {
      requestCourseResume(learnerId, 'Requested continuation of course.');
    }
  };

  const updateShareConfig = (learnerId: string, patch: Partial<Learner['shareConfig']>) => {
    const ts = formatAuditTimestamp();
    const actor = ROLE_USERS[state.role].name;
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) => {
        if (l.id !== learnerId) return l;
        const nextConfig = { ...l.shareConfig, ...patch, updatedAt: TODAY_ISO };
        const historyAdditions: ShareHistoryEntry[] = [];
        if (patch.enabled !== undefined && patch.enabled !== l.shareConfig.enabled) {
          historyAdditions.push({
            id: `sh-en-${Date.now()}`,
            action: patch.enabled ? 'Enabled' : 'Disabled',
            timestamp: ts,
            actor,
            note: patch.enabled ? 'Public progress link enabled.' : 'Public progress link paused.',
            tokenPreview: `${nextConfig.token.slice(0, 14)}…`,
          });
        }
        if (patch.expiresAt && patch.expiresAt !== l.shareConfig.expiresAt) {
          historyAdditions.push({
            id: `sh-ex-${Date.now() + 1}`,
            action: 'Expiry Updated',
            timestamp: ts,
            actor,
            note: `Expiry set to ${patch.expiresAt}.`,
          });
        }
        if (patch.token && patch.token !== l.shareConfig.token) {
          historyAdditions.push({
            id: `sh-rg-${Date.now() + 2}`,
            action: 'Regenerated',
            timestamp: ts,
            actor,
            note: 'Replaced previous token with a new mock share link.',
            tokenPreview: `${patch.token.slice(0, 14)}…`,
          });
        }
        if (historyAdditions.length > 0) {
          nextConfig.history = [...historyAdditions, ...(l.shareConfig.history ?? [])];
        }
        return { ...l, shareConfig: nextConfig };
      }),
    }));
  };

  const generateShareLink: AppContextValue['generateShareLink'] = (learnerId, options) => {
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner not found.' };
    if (state.role === 'learner' && learnerId !== ROLE_USERS.learner.id) {
      return { ok: false, error: 'You can only manage your own progress share link.' };
    }
    const alreadyActive =
      learner.shareConfig.enabled &&
      !learner.shareConfig.revoked &&
      learner.shareConfig.expiresAt >= TODAY_ISO;
    if (alreadyActive && !options?.replaceActive) {
      return { ok: true, token: learner.shareConfig.token };
    }

    const token = generateMockShareToken(learner.name);
    const expiresAt = options?.expiresAt || '2027-03-01';
    const permissions = options?.permissions ?? resolveSharePermissions(learner.shareConfig);
    const ts = formatAuditTimestamp();
    const actor = ROLE_USERS[state.role].name;
    const entry: ShareHistoryEntry = {
      id: `sh-gen-${Date.now()}`,
      action: alreadyActive ? 'Regenerated' : 'Generated',
      timestamp: ts,
      actor,
      note: `Mock share link valid until ${expiresAt}.`,
      tokenPreview: `${token.slice(0, 14)}…`,
    };

    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              shareConfig: {
                enabled: true,
                revoked: false,
                revokedAt: undefined,
                token,
                expiresAt,
                views: alreadyActive ? 0 : l.shareConfig.views,
                permissions,
                createdAt: TODAY_ISO,
                updatedAt: TODAY_ISO,
                history: [entry, ...(l.shareConfig.history ?? [])],
              },
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'share',
        alreadyActive ? 'Progress link regenerated' : 'Progress link generated',
        `${learner.name} · expires ${expiresAt} (read-only mock token).`,
      ),
      notifications: [
        {
          id: `n-shr-${Date.now()}`,
          category: 'security',
          eventType: 'Shared Progress Link Generated',
          title: 'Shared progress link generated',
          message: `Read-only progress link for ${learner.name} is active until ${expiresAt}.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/sharing',
          targetRoles: ['owner', 'learner'],
          targetUserIds: ['u-owner', learnerId],
          entityId: learnerId,
          priority: 'low',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));

    pushToast({
      title: alreadyActive ? 'Share link regenerated' : 'Share link generated',
      description: alreadyActive
        ? 'Previous link is now inactive. Copy the new link to share.'
        : 'Read-only progress link is ready to share.',
      tone: 'success',
    });
    return { ok: true, token };
  };

  const revokeShareLink: AppContextValue['revokeShareLink'] = (learnerId, reason) => {
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner not found.' };
    if (state.role === 'learner' && learnerId !== ROLE_USERS.learner.id) {
      return { ok: false, error: 'You can only revoke your own progress share link.' };
    }
    const ts = formatAuditTimestamp();
    const actor = ROLE_USERS[state.role].name;
    const note = reason?.trim() || 'Link revoked manually; public access disabled immediately.';
    const entry: ShareHistoryEntry = {
      id: `sh-rev-${Date.now()}`,
      action: 'Revoked',
      timestamp: ts,
      actor,
      note,
      tokenPreview: `${learner.shareConfig.token.slice(0, 14)}…`,
    };

    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              shareConfig: {
                ...l.shareConfig,
                enabled: false,
                revoked: true,
                revokedAt: ts,
                updatedAt: TODAY_ISO,
                history: [entry, ...(l.shareConfig.history ?? [])],
              },
            }
          : l,
      ),
      activities: prependActivity(prev, 'share', 'Progress link revoked', `${learner.name} · ${note}`),
      notifications: [
        {
          id: `n-rev-${Date.now()}`,
          category: 'security',
          eventType: 'Shared Link Revoked',
          title: 'Shared progress link revoked',
          message: `The public progress link for ${learner.name} has been revoked and no longer works.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/sharing',
          targetRoles: ['owner', 'learner'],
          targetUserIds: ['u-owner', learnerId],
          entityId: learnerId,
          priority: 'medium',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));

    pushToast({
      title: 'Share link revoked',
      description: 'Public access to the previous URL has been disabled immediately.',
      tone: 'warning',
    });
    return { ok: true };
  };

  const updateSharePermissions: AppContextValue['updateSharePermissions'] = (
    learnerId,
    permissions,
  ) => {
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return;
    if (state.role === 'learner' && learnerId !== ROLE_USERS.learner.id) return;
    const ts = formatAuditTimestamp();
    const actor = ROLE_USERS[state.role].name;
    const enabledCount = Object.values(permissions).filter(Boolean).length;
    const entry: ShareHistoryEntry = {
      id: `sh-prm-${Date.now()}`,
      action: 'Permissions Updated',
      timestamp: ts,
      actor,
      note: `${enabledCount} of 7 shareable sections enabled. Sensitive data remains locked.`,
    };
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              shareConfig: {
                ...l.shareConfig,
                permissions: { ...DEFAULT_SHARE_PERMISSIONS, ...permissions },
                updatedAt: TODAY_ISO,
                history: [entry, ...(l.shareConfig.history ?? [])],
              },
            }
          : l,
      ),
    }));
    pushToast({
      title: 'Share permissions updated',
      description: `${enabledCount} sections visible on public report.`,
      tone: 'success',
    });
  };

  const recordShareLinkView = (learnerId: string) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? { ...l, shareConfig: { ...l.shareConfig, views: l.shareConfig.views + 1 } }
          : l,
      ),
    }));
  };

  const addEnquiry: AppContextValue['addEnquiry'] = (input) => {
    const enquiry: Enquiry = {
      ...input,
      id: `enq-${Date.now()}`,
      createdAt: TODAY_ISO,
      followUps: [],
    };
    setState((prev) => ({ ...prev, enquiries: [enquiry, ...prev.enquiries] }));
    if (getStoredToken()) {
      const courseName = state.courses.find((c) => c.id === enquiry.interestedCourseId)?.name ?? 'Car Learner';
      void backendMutations.createEnquiry({
        name: enquiry.name,
        phone: enquiry.phone,
        email: enquiry.email,
        courseName,
        vehicleType: enquiry.preferredVehicle,
        notes: enquiry.notes,
      }).then(() => applyHydratedData(state.role))
        .catch((err: Error) => pushToast({ title: 'Backend sync failed', description: err.message, tone: 'danger' }));
    }
    pushToast({ title: `Enquiry added for ${enquiry.name}`, tone: 'success' });
    return enquiry;
  };

  const updateEnquiry: AppContextValue['updateEnquiry'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      activities: prependActivity(prev, 'booking', 'Enquiry updated', `Updated lead record ${id}.`),
    }));
    pushToast({ title: 'Enquiry updated', tone: 'success' });
  };

  const updateEnquiryStatus = (id: string, status: EnquiryStatus, trialDate?: string) => {
    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) =>
        e.id === id ? { ...e, status, ...(trialDate ? { trialDate } : {}) } : e,
      ),
    }));
    if (getStoredToken()) {
      void backendMutations.updateEnquiryStatus(id, status)
        .catch((err: Error) => pushToast({ title: 'Backend sync failed', description: err.message, tone: 'danger' }));
    }
    pushToast({ title: `Enquiry moved to ${status}`, tone: 'info' });
  };

  const addEnquiryFollowUp: AppContextValue['addEnquiryFollowUp'] = (id, followUp) => {
    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) =>
        e.id === id
          ? {
              ...e,
              ...(followUp.followUpDate ? { followUpDate: followUp.followUpDate } : {}),
              status: e.status === 'New' ? 'Contacted' : e.status,
              followUps: [
                {
                  id: `fu-${Date.now()}`,
                  date: TODAY_ISO,
                  channel: followUp.channel,
                  note: followUp.note,
                  by: ROLE_USERS[prev.role].name,
                },
                ...e.followUps,
              ],
            }
          : e,
      ),
    }));
    pushToast({ title: 'Follow-up logged', tone: 'success' });
  };

  const scheduleEnquiryTrial: AppContextValue['scheduleEnquiryTrial'] = (id, payload) => {
    const enquiry = state.enquiries.find((e) => e.id === id);
    if (!enquiry) return { ok: false, error: 'Enquiry not found.' };
    const [h, m] = payload.trialTime.split(':').map(Number);
    const endTotal = (h || 9) * 60 + (m || 0) + 60;
    const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
    const conflict = hasBookingConflict(state.bookings, {
      date: payload.trialDate,
      startTime: payload.trialTime,
      endTime,
      instructorId: payload.instructorId,
      vehicleId: payload.vehicleId,
    });
    if (conflict.hasConflict) {
      return { ok: false, error: conflict.reason ?? 'Selected trial slot has a conflict.' };
    }

    const instructor = state.instructors.find((i) => i.id === payload.instructorId);
    const vehicle = state.vehicles.find((v) => v.id === payload.vehicleId);
    const noteText =
      payload.note?.trim() ||
      `Trial lesson scheduled with ${instructor?.name ?? 'Instructor'} in ${vehicle?.name ?? 'Vehicle'} on ${payload.trialDate} at ${payload.trialTime}.`;

    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) =>
        e.id === id
          ? {
              ...e,
              status: 'Trial Scheduled',
              trialDate: payload.trialDate,
              trialTime: payload.trialTime,
              trialInstructorId: payload.instructorId,
              trialVehicleId: payload.vehicleId,
              followUpDate: payload.trialDate,
              followUps: [
                {
                  id: `fu-${Date.now()}`,
                  date: TODAY_ISO,
                  channel: 'Phone',
                  note: noteText,
                  by: ROLE_USERS[prev.role].name,
                },
                ...e.followUps,
              ],
            }
          : e,
      ),
      activities: prependActivity(
        prev,
        'booking',
        'Trial lesson scheduled',
        `${enquiry.name} · ${payload.trialDate} at ${payload.trialTime}`,
      ),
    }));
    pushToast({ title: `Trial booked for ${enquiry.name}`, tone: 'success' });
    return { ok: true };
  };

  const convertEnquiryToLearner: AppContextValue['convertEnquiryToLearner'] = (
    enquiryId,
    options,
  ) => {
    const enquiry = state.enquiries.find((e) => e.id === enquiryId);
    if (!enquiry) return { ok: false, error: 'Enquiry not found.' };

    const check = canConvertEnquiry(enquiry, state.learners);
    if (!check.allowed) {
      pushToast({ title: 'Duplicate prevented', description: check.reason, tone: 'warning' });
      return {
        ok: false,
        error: check.reason,
        existingLearnerId: check.existingLearnerId,
      };
    }

    const dupPhone = findDuplicatePhoneRecord(enquiry.phone, state.learners);
    if (dupPhone) {
      const msg = `A learner with phone ${dupPhone.phone} already exists (${dupPhone.name}).`;
      pushToast({ title: 'Duplicate prevented', description: msg, tone: 'warning' });
      return { ok: false, error: msg, existingLearnerId: dupPhone.id };
    }

    const course =
      state.courses.find((c) => c.id === (options.courseId || enquiry.interestedCourseId)) ??
      state.courses[0];
    const courseCheck = canEnrollInCourse(course);
    if (!courseCheck.allowed) {
      pushToast({ title: 'Course unavailable', description: courseCheck.reason, tone: 'warning' });
      return { ok: false, error: courseCheck.reason };
    }
    const vehiclePref =
      enquiry.preferredVehicle === 'Manual' ||
      enquiry.preferredVehicle === 'Automatic' ||
      enquiry.preferredVehicle === 'Dual-Control EV'
        ? enquiry.preferredVehicle
        : course.vehicleType === 'Two-Wheeler'
          ? undefined
          : course.vehicleType;

    const learnerId = `l-${Date.now()}`;
    const learnerCode = generateLearnerCode(state.learners);
    const learner: Learner = {
      id: learnerId,
      learnerCode,
      name: enquiry.name,
      email: enquiry.email || `${enquiry.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@mail.com`,
      phone: enquiry.phone,
      address: enquiry.address?.trim() || 'Address pending update',
      dateOfBirth: options.dateOfBirth || '2004-01-01',
      emergencyContact: options.emergencyContact,
      courseId: course.id,
      agreedCourseFee: course.fee,
      enrolledCourseName: course.name,
      instructorId: options.instructorId,
      vehicleId: options.vehicleId,
      vehiclePreference: vehiclePref,
      pickupLocation: options.pickupLocation?.trim() || enquiry.address?.trim() || 'Main Branch',
      enrollmentDate: TODAY_ISO,
      completedLessons: 0,
      totalLessons: course.totalLessons,
      courseStatus: 'Active',
      skills: ALL_SKILL_KEYS.map((skill) => ({
        skill,
        score: 10,
        status: 'Not Started',
        notes: 'Baseline evaluation pending first practical lesson.',
        improvementArea: 'Initial orientation and vehicle controls.',
        updatedAt: TODAY_ISO,
        history: [],
      })),
      practiceTests: [],
      documents: [],
      licence: {
        licenceNumber: `LL-2026-${Math.floor(10000 + Math.random() * 89999)}`,
        category: course.vehicleType === 'Manual' ? 'LMV Manual' : 'LMV Non-Transport',
        issueDate: TODAY_ISO,
        expiryDate: '2027-06-25',
        testEligible: false,
        rtoResult: 'Not Scheduled',
      },
      freezeHistory: [],
      shareConfig: {
        enabled: false,
        token: `fg-${Math.random().toString(36).slice(2, 10)}`,
        expiresAt: '2027-03-31',
        views: 0,
      },
      notes: `Converted from enquiry (${enquiry.source}). ${enquiry.notes}`.trim(),
      sourceEnquiryId: enquiry.id,
    };

    const initialInvoice: Payment | null =
      options.createInitialInvoice !== false
        ? {
            id: `pay-${Date.now()}`,
            invoiceNumber: `FG-2026-${1053 + state.payments.length}`,
            learnerId,
            courseId: course.id,
            amount: options.initialPaymentAmount ?? course.fee,
            date: TODAY_ISO,
            method: options.initialPaymentMethod ?? 'Card',
            status: options.initialPaymentStatus ?? 'Pending',
            reference: `ENR-${learnerCode}`,
            notes: `Enrollment fee generated from enquiry conversion (${course.code})`,
          }
        : null;

    setState((prev) => ({
      ...prev,
      learners: [learner, ...prev.learners],
      courses: prev.courses.map((c) =>
        c.id === course.id ? { ...c, enrolledCount: c.enrolledCount + 1 } : c,
      ),
      enquiries: prev.enquiries.map((e) =>
        e.id === enquiryId
          ? {
              ...e,
              status: 'Enrolled',
              convertedLearnerId: learnerId,
              interestedCourseId: course.id,
              followUps: [
                {
                  id: `fu-${Date.now() + 1}`,
                  date: TODAY_ISO,
                  channel: 'Phone',
                  note: `Converted to learner ${learnerCode} (${course.name}).`,
                  by: ROLE_USERS[prev.role].name,
                },
                ...e.followUps,
              ],
            }
          : e,
      ),
      payments: initialInvoice ? [initialInvoice, ...prev.payments] : prev.payments,
      activities: prependActivity(
        prev,
        'learner',
        'Enquiry converted to learner',
        `${learner.name} (${learnerCode}) enrolled in ${course.code}`,
      ),
    }));

    pushToast({
      title: `${learner.name} enrolled`,
      description: `Learner ${learnerCode} created and linked to ${course.name}.`,
      tone: 'success',
    });
    return { ok: true, learner };
  };

  const addCourse: AppContextValue['addCourse'] = (course) => {
    const created: Course = {
      ...course,
      id: `c-${Date.now()}`,
      enrolledCount: 0,
      currency: course.currency ?? 'INR',
      pricingType: course.pricingType ?? 'Package',
      feeHistory: [],
    };
    setState((prev) => ({
      ...prev,
      courses: [created, ...prev.courses],
      activities: prependActivity(prev, 'booking', 'Course created', `${created.name} (${created.code})`),
    }));
    pushToast({ title: `Course "${created.name}" created`, tone: 'success' });
    return created;
  };

  const updateCourse: AppContextValue['updateCourse'] = (id, patch, feeChangeNote) => {
    const existing = state.courses.find((c) => c.id === id);
    if (!existing) return;
    const feeChanged = typeof patch.fee === 'number' && patch.fee !== existing.fee;
    const nextHistory = feeChanged
      ? [
          {
            id: `fh-${Date.now()}`,
            previousFee: existing.fee,
            newFee: patch.fee as number,
            changedAt: TODAY_ISO,
            changedBy: ROLE_USERS[state.role].name,
            note: feeChangeNote?.trim() || 'Price updated — existing learner snapshots preserved.',
          },
          ...(existing.feeHistory ?? []),
        ]
      : existing.feeHistory ?? [];

    setState((prev) => ({
      ...prev,
      // Existing learner agreedCourseFee snapshots are intentionally untouched
      courses: prev.courses.map((c) =>
        c.id === id ? { ...c, ...patch, feeHistory: nextHistory } : c,
      ),
      activities: prependActivity(
        prev,
        'booking',
        feeChanged ? 'Course pricing updated' : 'Course updated',
        `${patch.name ?? existing.name}${feeChanged ? ' · existing enrollments preserved' : ''}`,
      ),
    }));
    pushToast({
      title: 'Course updated',
      description: feeChanged ? 'Existing learner fee snapshots remain unchanged.' : undefined,
      tone: 'success',
    });
  };

  const toggleCourseStatus: AppContextValue['toggleCourseStatus'] = (id, status) => {
    const target = state.courses.find((c) => c.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === id ? { ...c, status } : c)),
      activities: prependActivity(prev, 'booking', `Course marked ${status}`, target.name),
    }));
    pushToast({
      title: `${target.name} marked ${status}`,
      description: status === 'Inactive' ? 'New enrollments are now paused for this course.' : 'Course is open for new enrollments.',
      tone: status === 'Active' ? 'success' : 'warning',
    });
  };

  const deleteCourse: AppContextValue['deleteCourse'] = (id) => {
    const target = state.courses.find((c) => c.id === id);
    if (!target) return { ok: false, error: 'Course not found.' };
    const check = canDeleteCourse(id, state.learners);
    if (!check.allowed) {
      pushToast({ title: 'Deletion blocked', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== id),
      activities: prependActivity(prev, 'booking', 'Course deleted', target.name),
    }));
    pushToast({ title: `Course "${target.name}" deleted`, tone: 'info' });
    return { ok: true };
  };

  const addInstructor: AppContextValue['addInstructor'] = (input) => {
    const instructorCode = input.instructorCode || generateInstructorCode(state.instructors);
    const created: Instructor = {
      ...input,
      id: `i-${Date.now()}`,
      instructorCode,
      qualifications: input.qualifications ?? [],
      workingHours:
        input.workingHours ??
        INITIAL_INSTRUCTORS[0].workingHours.map((w) => ({
          ...w,
          slots: w.enabled ? [{ id: `s-${Date.now()}-${w.day}`, start: w.start, end: w.end }] : [],
        })),
      blockedSlots: [],
    };
    setState((prev) => ({
      ...prev,
      instructors: [created, ...prev.instructors],
      activities: prependActivity(
        prev,
        'learner',
        'Instructor onboarded',
        `${created.name} (${created.instructorCode}) joined as ${created.status}.`,
      ),
    }));
    pushToast({ title: `${created.name} added to instructors`, tone: 'success' });
    return created;
  };

  const updateInstructor: AppContextValue['updateInstructor'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
    pushToast({ title: 'Instructor profile updated', tone: 'success' });
  };

  const toggleInstructorStatus: AppContextValue['toggleInstructorStatus'] = (id, status) => {
    const target = state.instructors.find((i) => i.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) => (i.id === id ? { ...i, status } : i)),
      activities: prependActivity(
        prev,
        'learner',
        `Instructor marked ${status}`,
        `${target.name} status updated to ${status}.`,
      ),
    }));
    pushToast({
      title: `${target.name} marked ${status}`,
      description:
        status !== 'Active'
          ? 'New bookings are blocked while historical lessons remain preserved.'
          : 'Instructor can now receive new lesson bookings.',
      tone: status === 'Active' ? 'success' : 'warning',
    });
  };

  const addInstructorQualification: AppContextValue['addInstructorQualification'] = (
    instructorId,
    qual,
  ) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? {
              ...i,
              qualifications: [
                { id: `q-${Date.now()}`, ...qual },
                ...(i.qualifications ?? []),
              ],
            }
          : i,
      ),
    }));
    pushToast({ title: 'Qualification added', tone: 'success' });
  };

  const removeInstructorQualification: AppContextValue['removeInstructorQualification'] = (
    instructorId,
    qualId,
  ) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? {
              ...i,
              qualifications: (i.qualifications ?? []).filter((q) => q.id !== qualId),
            }
          : i,
      ),
    }));
    pushToast({ title: 'Qualification removed', tone: 'info' });
  };

  const updateInstructorHours: AppContextValue['updateInstructorHours'] = (id, workingHours) => {
    const check = validateWeeklyAvailability(workingHours);
    if (!check.valid) {
      pushToast({
        title: 'Availability conflict',
        description: check.errors[0],
        tone: 'danger',
      });
      return { ok: false, error: check.errors[0] };
    }
    const normalized: WeeklyWorkingHours[] = workingHours.map((day) => {
      const slots = day.slots && day.slots.length > 0
        ? [...day.slots].sort((a, b) => a.start.localeCompare(b.start))
        : [{ id: `s-${day.day}`, start: day.start, end: day.end }];
      return {
        ...day,
        start: slots[0]?.start ?? day.start,
        end: slots[slots.length - 1]?.end ?? day.end,
        slots: day.enabled ? slots : slots,
      };
    });
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === id ? { ...i, workingHours: normalized } : i,
      ),
    }));
    pushToast({ title: 'Availability hours saved', tone: 'success' });
    return { ok: true };
  };

  const addBlockedSlot: AppContextValue['addBlockedSlot'] = (instructorId, slot) => {
    if (slot.endDate && slot.endDate < slot.date) {
      return { ok: false, error: 'End date cannot be before start date.' };
    }
    if (!slot.allDay && slot.endTime <= slot.startTime) {
      return { ok: false, error: 'End time must be after start time.' };
    }
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? { ...i, blockedSlots: [{ id: `blk-${Date.now()}`, ...slot }, ...i.blockedSlots] }
          : i,
      ),
    }));
    pushToast({ title: slot.allDay ? 'Date blocked' : 'Time slot blocked', tone: 'info' });
    return { ok: true };
  };

  const removeBlockedSlot = (instructorId: string, slotId: string) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? { ...i, blockedSlots: i.blockedSlots.filter((b) => b.id !== slotId) }
          : i,
      ),
    }));
    pushToast({ title: 'Blocked period removed', tone: 'info' });
  };

  const updateLeaveStatus: AppContextValue['updateLeaveStatus'] = (
    leaveId,
    status,
    adminNote,
  ) => {
    const leave = state.leaveRequests.find((l) => l.id === leaveId);
    if (!leave) return { ok: false, error: 'Leave request not found.' };
    if (status === 'Approved') {
      const conflicts = findConflictingBookingsForLeave(
        state.bookings,
        leave.instructorId,
        leave.startDate,
        leave.endDate,
      );
      if (conflicts.length > 0) {
        const msg = `Cannot approve leave: ${conflicts.length} active lesson booking(s) overlap ${leave.startDate} to ${leave.endDate}. Reassign or cancel them first.`;
        pushToast({ title: 'Booking conflict detected', description: msg, tone: 'warning' });
        return { ok: false, error: msg, conflicts };
      }
    }
    setState((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === leaveId
          ? {
              ...l,
              status,
              reviewedAt: TODAY_ISO,
              reviewedBy: prev.role === 'owner' ? 'Alex Morgan' : 'Maya Patel',
              adminNote: adminNote ?? l.adminNote,
            }
          : l,
      ),
    }));
    pushToast({
      title: `Leave request ${status}`,
      tone: status === 'Approved' ? 'success' : status === 'Declined' ? 'warning' : 'info',
    });
    return { ok: true };
  };

  const addLeaveRequest: AppContextValue['addLeaveRequest'] = (req) => {
    if (req.endDate < req.startDate) {
      return { ok: false, error: 'End date cannot be earlier than start date.' };
    }
    const conflicts = findConflictingBookingsForLeave(
      state.bookings,
      req.instructorId,
      req.startDate,
      req.endDate,
    );
    setState((prev) => ({
      ...prev,
      leaveRequests: [
        { ...req, id: `lv-${Date.now()}`, status: 'Pending', appliedAt: TODAY_ISO },
        ...prev.leaveRequests,
      ],
    }));
    pushToast({
      title: 'Leave request submitted',
      description:
        conflicts.length > 0
          ? `Note: ${conflicts.length} existing lesson(s) overlap this date range.`
          : 'Submitted for admin approval.',
      tone: conflicts.length > 0 ? 'warning' : 'success',
    });
    return { ok: true, conflicts };
  };

  const addVehicle: AppContextValue['addVehicle'] = (vehicle) => {
    const vehicleCode = vehicle.vehicleCode || generateVehicleCode(state.vehicles);
    const created: Vehicle = {
      ...vehicle,
      id: `v-${Date.now()}`,
      vehicleCode,
      blockedSlots: [],
      documents: vehicle.insuranceExpiry
        ? [
            {
              id: `vd-${Date.now()}`,
              name: 'Comprehensive Fleet Insurance',
              type: 'Insurance',
              documentNumber: vehicle.insuranceNumber,
              expiryDate: vehicle.insuranceExpiry,
              status: 'Valid',
            },
          ]
        : [],
      maintenanceHistory: [],
      breakdownHistory: [],
    };
    setState((prev) => ({
      ...prev,
      vehicles: [created, ...prev.vehicles],
      activities: prependActivity(
        prev,
        'vehicle',
        'Vehicle added to fleet',
        `${created.name} (${created.registrationNumber}) · ${created.vehicleCode}`,
      ),
    }));
    pushToast({ title: `${created.name} added to fleet`, tone: 'success' });
    return created;
  };

  const updateVehicle: AppContextValue['updateVehicle'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)),
      activities: prependActivity(
        prev,
        'vehicle',
        'Vehicle updated',
        `${patch.name ?? prev.vehicles.find((v) => v.id === id)?.name ?? 'Vehicle'} details saved.`,
      ),
    }));
    pushToast({ title: 'Vehicle updated', tone: 'success' });
  };

  const updateVehicleStatus = (id: string, status: VehicleStatus) => {
    const target = state.vehicles.find((v) => v.id === id);
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, status } : v)),
      activities: prependActivity(
        prev,
        'vehicle',
        `Vehicle marked ${status}`,
        target ? `${target.name} (${target.registrationNumber})` : id,
      ),
    }));
    pushToast({
      title: `Vehicle status set to ${status}`,
      description:
        status === 'Maintenance' || status === 'Breakdown' || status === 'Inactive'
          ? 'Vehicle is now blocked from new lesson bookings.'
          : 'Vehicle is eligible for scheduling.',
      tone: status === 'Available' ? 'success' : status === 'Breakdown' ? 'danger' : 'info',
    });
  };

  const deleteVehicle: AppContextValue['deleteVehicle'] = (id) => {
    const target = state.vehicles.find((v) => v.id === id);
    if (!target) return { ok: false, error: 'Vehicle not found.' };
    const check = canDeleteVehicle(target, state.bookings, state.expenses);
    if (!check.allowed) {
      pushToast({ title: 'Deletion blocked', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.filter((v) => v.id !== id),
      activities: prependActivity(prev, 'vehicle', 'Vehicle deleted', `${target.name} (${target.registrationNumber})`),
    }));
    pushToast({ title: `${target.name} removed from fleet`, tone: 'info' });
    return { ok: true };
  };

  const addVehicleDocument: AppContextValue['addVehicleDocument'] = (vehicleId, doc) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              documents: [{ id: `vd-${Date.now()}`, ...doc }, ...v.documents],
              ...(doc.type === 'Insurance' ? { insuranceExpiry: doc.expiryDate, insuranceNumber: doc.documentNumber ?? v.insuranceNumber } : {}),
              ...(doc.type === 'Fitness Certificate' ? { fitnessCertificateExpiry: doc.expiryDate } : {}),
            }
          : v,
      ),
    }));
    pushToast({ title: 'Vehicle document saved', tone: 'success' });
  };

  const removeVehicleDocument = (vehicleId: string, docId: string) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, documents: v.documents.filter((d) => d.id !== docId) } : v,
      ),
    }));
    pushToast({ title: 'Document removed', tone: 'info' });
  };

  const addMaintenanceRecord: AppContextValue['addMaintenanceRecord'] = (vehicleId, record) => {
    const recordStatus: MaintenanceStatus = record.status ?? 'Completed';
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              mileageKm: Math.max(v.mileageKm, record.odometerKm),
              lastServiceDate: recordStatus === 'Completed' ? record.date : v.lastServiceDate,
              lastServiceKm: recordStatus === 'Completed' ? Math.max(v.lastServiceKm, record.odometerKm) : v.lastServiceKm,
              nextServiceDue: record.nextServiceDate || v.nextServiceDue,
              status: recordStatus === 'In Progress' ? 'Maintenance' : v.status,
              maintenanceHistory: [
                { id: `m-${Date.now()}`, ...record, status: recordStatus },
                ...v.maintenanceHistory,
              ],
            }
          : v,
      ),
      expenses:
        record.cost > 0
          ? [
              {
                id: `exp-${Date.now()}`,
                date: record.date,
                category: record.type === 'Breakdown Repair' ? 'Repairs' : 'Maintenance',
                description: `${record.type}: ${record.notes || record.vendor}`,
                vehicleId,
                amount: record.cost,
                paymentMethod: 'Card',
                vendor: record.vendor,
              },
              ...prev.expenses,
            ]
          : prev.expenses,
    }));
    pushToast({
      title: recordStatus === 'Scheduled' ? 'Maintenance scheduled' : 'Maintenance & expense logged',
      tone: 'success',
    });
  };

  const updateMaintenanceStatus: AppContextValue['updateMaintenanceStatus'] = (
    vehicleId,
    maintenanceId,
    status,
  ) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              maintenanceHistory: v.maintenanceHistory.map((m) =>
                m.id === maintenanceId ? { ...m, status } : m,
              ),
              ...(status === 'Completed' && v.status === 'Maintenance' ? { status: 'Available' } : {}),
              ...(status === 'In Progress' ? { status: 'Maintenance' } : {}),
            }
          : v,
      ),
    }));
    pushToast({ title: `Maintenance marked ${status}`, tone: 'success' });
  };

  const addVehicleBlockedSlot: AppContextValue['addVehicleBlockedSlot'] = (vehicleId, slot) => {
    if (slot.endDate && slot.endDate < slot.date) {
      return { ok: false, error: 'End date cannot be earlier than start date.' };
    }
    if (!slot.allDay && slot.endTime <= slot.startTime) {
      return { ok: false, error: 'End time must be after start time.' };
    }
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              blockedSlots: [{ id: `vbs-${Date.now()}`, ...slot }, ...(v.blockedSlots ?? [])],
            }
          : v,
      ),
    }));
    pushToast({ title: 'Vehicle slot blocked', tone: 'info' });
    return { ok: true };
  };

  const removeVehicleBlockedSlot = (vehicleId: string, slotId: string) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? { ...v, blockedSlots: (v.blockedSlots ?? []).filter((b) => b.id !== slotId) }
          : v,
      ),
    }));
    pushToast({ title: 'Blocked slot removed', tone: 'info' });
  };

  const resolveBreakdown: AppContextValue['resolveBreakdown'] = (
    vehicleId,
    breakdownId,
    payload,
  ) => {
    const target = state.vehicles.find((v) => v.id === vehicleId);
    const pending = target ? hasPendingMaintenance(target) : { hasPending: false, count: 0, hasInProgress: false };
    const keptInMaintenance = Boolean(payload?.returnToAvailable && pending.hasPending);
    const nextStatus: VehicleStatus | undefined = payload?.returnToAvailable
      ? pending.hasPending
        ? 'Maintenance'
        : 'Available'
      : target?.status === 'Breakdown'
        ? 'Maintenance'
        : undefined;

    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (v.id !== vehicleId) return v;
        return {
          ...v,
          ...(nextStatus ? { status: nextStatus } : {}),
          breakdownHistory: v.breakdownHistory.map((b) =>
            b.id === breakdownId
              ? {
                  ...b,
                  resolved: true,
                  maintenanceAction: payload?.maintenanceAction ?? b.maintenanceAction,
                  repairCost: payload?.repairCost ?? b.repairCost,
                }
              : b,
          ),
        };
      }),
      activities: prependActivity(
        prev,
        'vehicle',
        keptInMaintenance ? 'Breakdown resolved (held in Maintenance)' : 'Breakdown marked resolved',
        target
          ? `${target.name} (${target.registrationNumber})${keptInMaintenance ? ` · ${pending.count} pending maintenance log(s)` : ''}`
          : vehicleId,
      ),
    }));

    if (keptInMaintenance) {
      pushToast({
        title: 'Breakdown resolved — kept in Maintenance',
        description: `${pending.count} pending maintenance record(s) must be completed before marking Available.`,
        tone: 'warning',
      });
    } else {
      pushToast({
        title: nextStatus === 'Available' ? 'Breakdown resolved — vehicle Available' : 'Breakdown marked resolved',
        description:
          nextStatus === 'Available'
            ? 'Vehicle passed repair resolution and is ready for booking checks.'
            : 'Vehicle status set to Maintenance until service sign-off.',
        tone: 'success',
      });
    }
    return { ok: true, keptInMaintenance };
  };

  const replaceBookingVehicle: AppContextValue['replaceBookingVehicle'] = ({
    bookingId,
    replacementVehicleId,
    reason,
    description,
    location,
    markOriginalAs = 'keep',
  }) => {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      return { ok: false, error: 'Booking not found.' };
    }
    if (booking.status === 'Completed' || booking.status === 'Cancelled') {
      return { ok: false, error: `Cannot replace vehicle on a ${booking.status} booking.` };
    }

    const original = state.vehicles.find((v) => v.id === booking.vehicleId);
    const replacement = state.vehicles.find((v) => v.id === replacementVehicleId);
    const learner = state.learners.find((l) => l.id === booking.learnerId);
    const course = state.courses.find((c) => c.id === (booking.courseId ?? learner?.courseId));
    const instructor = state.instructors.find((i) => i.id === booking.instructorId);

    const validation = validateVehicleReplacement(replacement, {
      booking,
      originalVehicle: original,
      course,
      instructor,
      bookings: state.bookings,
    });
    if (!validation.valid || !replacement) {
      pushToast({
        title: 'Replacement blocked',
        description: validation.reason ?? 'Selected vehicle is not eligible.',
        tone: 'danger',
      });
      return { ok: false, error: validation.reason ?? 'Selected vehicle is not eligible.' };
    }

    const nowTime = new Date().toTimeString().slice(0, 5);
    const timestamp = `${TODAY_ISO} ${nowTime}`;
    const actor = currentUser.name;
    const trimmedDesc = description?.trim() || undefined;
    const reasonText = trimmedDesc ? `${reason} — ${trimmedDesc}` : reason;

    const record: VehicleReplacementRecord = {
      id: `rep-${Date.now()}`,
      previousVehicleId: booking.vehicleId,
      replacementVehicleId: replacement.id,
      reason,
      description: trimmedDesc,
      replacedDate: TODAY_ISO,
      replacedTime: nowTime,
      changedBy: actor,
      location: location?.trim() || booking.pickupLocation,
    };

    const historyEntry: BookingHistoryEntry = {
      id: `bh-${Date.now()}`,
      action: 'Vehicle Replaced',
      timestamp,
      actor,
      summary: `Replaced ${original?.name ?? 'Previous vehicle'} (${original?.registrationNumber ?? '—'}) with ${replacement.name} (${replacement.registrationNumber}).`,
      reason: reasonText,
    };

    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (original && v.id === original.id) {
          if (markOriginalAs === 'Breakdown') {
            return {
              ...v,
              status: 'Breakdown',
              breakdownHistory: [
                {
                  id: `bd-${Date.now()}`,
                  date: TODAY_ISO,
                  time: nowTime,
                  issue: trimmedDesc || reason,
                  location: location?.trim() || booking.pickupLocation,
                  affectedLessonId: booking.id,
                  replacementVehicleId: replacement.id,
                  resolved: true,
                },
                ...v.breakdownHistory,
              ],
            };
          }
          if (markOriginalAs === 'Maintenance') {
            return { ...v, status: 'Maintenance' };
          }
        }
        return v;
      }),
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              originalVehicleId: b.originalVehicleId ?? booking.vehicleId,
              vehicleId: replacement.id,
              replacementHistory: [...(b.replacementHistory ?? []), record],
              history: [...(b.history ?? []), historyEntry],
            }
          : b,
      ),
      activities: prependActivity(
        prev,
        'vehicle',
        'Vehicle replaced',
        `${booking.bookingCode ?? booking.id} · ${original?.name ?? 'Previous'} → ${replacement.name} (${reason})`,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: 'breakdown',
          eventType: 'Vehicle Replacement',
          title: 'Vehicle replacement confirmed',
          message: `${booking.bookingCode ?? 'Lesson'} for ${learner?.name ?? 'learner'} moved from ${original?.name ?? 'previous vehicle'} to ${replacement.name}.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/bookings',
          targetRoles: ['owner', 'staff', 'instructor', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', booking.instructorId, booking.learnerId],
          entityId: bookingId,
          priority: 'high',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));

    pushToast({
      title: `Vehicle replaced with ${replacement.name}`,
      description: `${booking.bookingCode ?? 'Booking'} updated and original assignment preserved in history.`,
      tone: 'success',
    });
    return { ok: true };
  };

  const reportBreakdownAndReplace: AppContextValue['reportBreakdownAndReplace'] = ({
    originalVehicleId,
    issue,
    location,
    maintenanceAction,
    repairCost,
    affectedLessonId,
    replacementVehicleId,
    reason = 'Vehicle Breakdown',
  }) => {
    const original = state.vehicles.find((v) => v.id === originalVehicleId);
    const replacement = replacementVehicleId
      ? state.vehicles.find((v) => v.id === replacementVehicleId)
      : undefined;
    const affectedBooking = affectedLessonId
      ? state.bookings.find((b) => b.id === affectedLessonId)
      : undefined;

    if (replacementVehicleId) {
      const learner = affectedBooking
        ? state.learners.find((l) => l.id === affectedBooking.learnerId)
        : undefined;
      const course = affectedBooking
        ? state.courses.find((c) => c.id === (affectedBooking.courseId ?? learner?.courseId))
        : undefined;
      const instructor = affectedBooking
        ? state.instructors.find((i) => i.id === affectedBooking.instructorId)
        : undefined;

      const validation = validateVehicleReplacement(replacement, {
        booking: affectedBooking ?? null,
        originalVehicle: original,
        course,
        instructor,
        bookings: state.bookings,
      });
      if (!validation.valid) {
        pushToast({
          title: 'Replacement rejected',
          description: validation.reason ?? 'Selected vehicle cannot replace this booking.',
          tone: 'danger',
        });
        return { ok: false, error: validation.reason };
      }
    }

    const nowTime = new Date().toTimeString().slice(0, 5);
    const timestamp = `${TODAY_ISO} ${nowTime}`;
    const actor = currentUser.name;
    const reasonText = issue.trim() ? `${reason} — ${issue.trim()}` : reason;

    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (v.id === originalVehicleId) {
          return {
            ...v,
            status: 'Breakdown',
            breakdownHistory: [
              {
                id: `bd-${Date.now()}`,
                date: TODAY_ISO,
                time: nowTime,
                issue,
                location,
                maintenanceAction,
                repairCost,
                affectedLessonId,
                replacementVehicleId,
                resolved: Boolean(replacementVehicleId),
              },
              ...v.breakdownHistory,
            ],
          };
        }
        return v;
      }),
      bookings:
        affectedLessonId && replacementVehicleId && replacement
          ? prev.bookings.map((b) => {
              if (b.id !== affectedLessonId) return b;
              const repEntry: VehicleReplacementRecord = {
                id: `rep-${Date.now()}`,
                previousVehicleId: b.vehicleId,
                replacementVehicleId: replacement.id,
                reason,
                description: issue.trim() || undefined,
                replacedDate: TODAY_ISO,
                replacedTime: nowTime,
                changedBy: actor,
                location,
              };
              const histEntry: BookingHistoryEntry = {
                id: `bh-${Date.now()}`,
                action: 'Vehicle Replaced',
                timestamp,
                actor,
                summary: `Replaced ${original?.name ?? 'Previous vehicle'} (${original?.registrationNumber ?? '—'}) with ${replacement.name} (${replacement.registrationNumber}).`,
                reason: reasonText,
              };
              return {
                ...b,
                originalVehicleId: b.originalVehicleId ?? b.vehicleId,
                vehicleId: replacement.id,
                replacementHistory: [...(b.replacementHistory ?? []), repEntry],
                history: [...(b.history ?? []), histEntry],
              };
            })
          : prev.bookings,
      activities: prependActivity(
        prev,
        'vehicle',
        replacement ? 'Breakdown & replacement confirmed' : 'Breakdown reported',
        `${original?.name ?? 'Vehicle'}${replacement ? ` → ${replacement.name}` : ''} · ${issue}`,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: 'breakdown',
          title: 'Vehicle breakdown alert',
          message: `${original?.name ?? 'Vehicle'} flagged at ${location}.${replacement ? ` Replaced by ${replacement.name}.` : ''}`,
          timestamp: 'Just now',
          read: false,
          link: `/vehicles/${originalVehicleId}`,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: replacement ? `Lesson moved to ${replacement.name}` : 'Breakdown recorded',
      description: `${original?.name ?? 'Vehicle'} marked as Breakdown.`,
      tone: replacement ? 'success' : 'warning',
    });
    return { ok: true };
  };

  const requestReplacementEscalation: AppContextValue['requestReplacementEscalation'] = ({
    bookingId,
    vehicleId,
    message,
  }) => {
    const vehicle = state.vehicles.find((v) => v.id === vehicleId);
    const booking = bookingId ? state.bookings.find((b) => b.id === bookingId) : undefined;
    setState((prev) => ({
      ...prev,
      activities: prependActivity(
        prev,
        'vehicle',
        'Admin escalation requested',
        `${vehicle?.name ?? 'Vehicle'}${booking?.bookingCode ? ` · ${booking.bookingCode}` : ''} — ${message}`,
      ),
      notifications: [
        {
          id: `n-esc-${Date.now()}`,
          category: 'breakdown',
          title: 'Replacement vehicle needed',
          message: `${currentUser.name} requested owner/admin help: ${message}`,
          timestamp: 'Just now',
          read: false,
          link: '/vehicles/replace',
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: 'Owner / Admin notified',
      description: 'Escalation logged in alerts so dispatch can arrange a backup vehicle or reschedule.',
      tone: 'info',
    });
  };

  const addPayment: AppContextValue['addPayment'] = (input) => {
    const invoiceNumber = generateInvoiceNumber(state.payments);
    const shouldIssueReceipt = input.status === 'Paid' || input.status === 'Partially Paid';
    const receiptNumber = shouldIssueReceipt ? generateReceiptNumber(state.payments) : undefined;
    const actor = ROLE_USERS[state.role];
    const payment: Payment = {
      ...input,
      id: `pay-${Date.now()}`,
      invoiceNumber,
      receiptNumber: input.receiptNumber ?? receiptNumber,
      recordedBy: input.recordedBy ?? actor.name,
      updatedAt: TODAY_ISO,
      isDemoMockRecord: true,
    };
    const learner = state.learners.find((l) => l.id === input.learnerId);
    setState((prev) => ({
      ...prev,
      payments: [payment, ...prev.payments],
      activities: prependActivity(
        prev,
        'payment',
        `Payment recorded (${input.status})`,
        `${formatCurrency(input.amount)} via ${input.method} · ${learner?.name ?? 'Learner'} (demo record)`,
      ),
      notifications: [
        {
          id: `n-pay-${Date.now()}`,
          category: 'payment',
          eventType:
            input.status === 'Paid'
              ? 'Payment Received'
              : input.status === 'Overdue'
                ? 'Payment Overdue'
                : 'Payment Pending',
          title:
            input.status === 'Paid'
              ? 'Payment received'
              : input.status === 'Overdue'
                ? 'Payment overdue'
                : 'Payment pending',
          message: `${formatCurrency(input.amount)} (${invoiceNumber}) for ${learner?.name ?? 'Learner'}${receiptNumber ? ` · Receipt ${receiptNumber}` : ''}.`,
          timestamp: 'Just now',
          createdAtIso: new Date().toISOString(),
          read: false,
          link: '/payments',
          targetRoles: ['owner', 'staff', 'learner'],
          targetUserIds: ['u-owner', 'u-staff', input.learnerId],
          entityId: payment.id,
          priority: input.status === 'Overdue' ? 'high' : 'low',
          deletable: true,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: `Invoice ${invoiceNumber} saved`,
      description: 'Recorded as a manual/demo payment entry.',
      tone: 'success',
    });
    return payment;
  };

  const recordPayment: AppContextValue['recordPayment'] = (input) => {
    if (!canActorRecordPayment(state.role)) {
      const error = 'Only the Owner or authorized Staff can record payments.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return { ok: false, error: 'Payment amount must be greater than ₹0.' };
    }
    if (!state.learners.some((l) => l.id === input.learnerId)) {
      return { ok: false, error: 'Select a valid learner enrollment.' };
    }
    const created = addPayment({ ...input, amount: roundMoney(input.amount) });
    return { ok: true, payment: created };
  };

  const markPaymentPaid = (id: string) => {
    if (!canActorRecordPayment(state.role)) {
      pushToast({ title: 'Permission denied', description: 'Only Owner or Staff can settle payments.', tone: 'danger' });
      return;
    }
    const receiptNumber = generateReceiptNumber(state.payments);
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === id
          ? {
              ...p,
              status: 'Paid' as PaymentStatus,
              receiptNumber: p.receiptNumber ?? receiptNumber,
              updatedAt: TODAY_ISO,
              recordedBy: p.recordedBy ?? ROLE_USERS[prev.role].name,
            }
          : p,
      ),
      paymentReminders: prev.paymentReminders.map((r) =>
        r.paymentId === id ? { ...r, status: 'Resolved' as PaymentReminderStatus } : r,
      ),
    }));
    pushToast({ title: 'Payment marked as Paid (demo record)', tone: 'success' });
  };

  const refundPayment: AppContextValue['refundPayment'] = (id, payload) => {
    if (!canActorRefundPayment(state.role)) {
      const error = 'Only the Owner can record a refund.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const existing = state.payments.find((p) => p.id === id);
    if (!existing) return { ok: false, error: 'Payment record not found.' };
    if (existing.status !== 'Paid' && existing.status !== 'Partially Paid') {
      return { ok: false, error: 'Only Paid or Partially Paid records can be refunded.' };
    }
    const maxRefund = existing.amount - (existing.refundedAmount ?? 0);
    if (!Number.isFinite(payload.refundAmount) || payload.refundAmount <= 0 || payload.refundAmount > maxRefund) {
      return { ok: false, error: `Refund amount must be between ₹1 and ${formatCurrency(maxRefund)}.` };
    }
    if (!payload.reason.trim()) {
      return { ok: false, error: 'Please provide a refund reason.' };
    }
    const totalRefunded = roundMoney((existing.refundedAmount ?? 0) + payload.refundAmount);
    const fullRefund = totalRefunded >= existing.amount;
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === id
          ? {
              ...p,
              refundedAmount: totalRefunded,
              refundedAt: TODAY_ISO,
              refundReason: payload.reason.trim(),
              status: fullRefund ? 'Refunded' : p.status,
              updatedAt: TODAY_ISO,
            }
          : p,
      ),
      activities: prependActivity(
        prev,
        'payment',
        fullRefund ? 'Payment refunded (demo)' : 'Partial refund logged (demo)',
        `${existing.invoiceNumber} · ${formatCurrency(payload.refundAmount)} · ${payload.reason.trim()}`,
      ),
    }));
    pushToast({
      title: fullRefund ? 'Refund recorded' : 'Partial refund recorded',
      description: `${formatCurrency(payload.refundAmount)} marked refunded (demo ledger).`,
      tone: 'warning',
    });
    return { ok: true };
  };

  const createPaymentReminder: AppContextValue['createPaymentReminder'] = (payload) => {
    if (!canActorManagePayments(state.role)) {
      const error = 'Only Owner or Staff can create payment reminders.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const reminder: PaymentReminder = {
      id: `rem-${Date.now()}`,
      learnerId: payload.learnerId,
      paymentId: payload.paymentId,
      outstandingBalance: roundMoney(Math.max(0, payload.outstandingBalance)),
      dueDate: payload.dueDate,
      channel: payload.channel,
      status: payload.status ?? 'Logged (Mock Sent)',
      messagePreview: payload.messagePreview.trim(),
      createdAt: TODAY_ISO,
      createdBy: ROLE_USERS[state.role].name,
      lastReminderDate: TODAY_ISO,
      notes: payload.notes?.trim() || 'Frontend mock reminder preview — no SMS/WhatsApp/email sent.',
      isMockReminder: true,
    };
    const learner = state.learners.find((l) => l.id === payload.learnerId);
    setState((prev) => ({
      ...prev,
      paymentReminders: [reminder, ...prev.paymentReminders],
      activities: prependActivity(
        prev,
        'payment',
        'Fee reminder preview logged',
        `${learner?.name ?? 'Learner'} · ${formatCurrency(reminder.outstandingBalance)} (${reminder.channel})`,
      ),
    }));
    pushToast({
      title: 'Reminder preview logged',
      description: 'Mock record saved locally — no external SMS/WhatsApp/email was sent.',
      tone: 'info',
    });
    return { ok: true, reminder };
  };

  const updatePaymentReminderStatus: AppContextValue['updatePaymentReminderStatus'] = (
    id,
    status,
    notes,
  ) => {
    if (!canActorManagePayments(state.role)) {
      const error = 'Only Owner or Staff can update payment reminders.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    setState((prev) => ({
      ...prev,
      paymentReminders: prev.paymentReminders.map((r) =>
        r.id === id
          ? { ...r, status, lastReminderDate: TODAY_ISO, ...(notes !== undefined ? { notes } : {}) }
          : r,
      ),
    }));
    pushToast({ title: `Reminder marked ${status}`, tone: 'info' });
    return { ok: true };
  };

  const updateFreezePolicy: AppContextValue['updateFreezePolicy'] = (policy) => {
    if (!canActorApproveFreeze(state.role)) {
      const error = 'Only the Owner can modify school freeze policies.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    if (policy.maxFreezeDays < 1) {
      return { ok: false, error: 'Maximum freeze duration must be at least 1 day.' };
    }
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, freezePolicy: policy },
    }));
    pushToast({ title: 'Course freeze policy updated', tone: 'success' });
    return { ok: true };
  };

  const updateInvoiceTaxSettings: AppContextValue['updateInvoiceTaxSettings'] = (tax) => {
    if (!canActorApproveFreeze(state.role)) {
      const error = 'Only the Owner can modify invoice tax settings.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    if (tax.taxRatePercent < 0 || tax.taxRatePercent > 100) {
      return { ok: false, error: 'Tax rate must be between 0% and 100%.' };
    }
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, invoiceTax: tax },
    }));
    pushToast({ title: 'Invoice & tax settings updated', tone: 'success' });
    return { ok: true };
  };

  const addExpense: AppContextValue['addExpense'] = (input) => {
    const actor = ROLE_USERS[state.role].name;
    const ts = formatAuditTimestamp();
    const auditEntry: ExpenseAuditEntry = {
      id: `ea-${Date.now()}`,
      action: 'Created',
      timestamp: ts,
      actor,
      note: `Recorded ${formatCurrency(input.amount)} under ${input.category}.`,
    };
    const created: Expense = {
      ...input,
      id: `exp-${Date.now()}`,
      title: input.title?.trim() || input.description.slice(0, 60),
      recordedBy: input.recordedBy ?? actor,
      status: 'Active',
      updatedAt: TODAY_ISO,
      history: [auditEntry],
    };
    setState((prev) => ({
      ...prev,
      expenses: [created, ...prev.expenses],
      activities: prependActivity(
        prev,
        'payment',
        'Expense recorded',
        `${created.title} (${formatCurrency(created.amount)}) logged under ${created.category}.`,
      ),
    }));
    pushToast({ title: `Expense logged (${formatCurrency(input.amount)})`, tone: 'success' });
    return created;
  };

  const updateExpense: AppContextValue['updateExpense'] = (id, patch, note) => {
    if (state.role !== 'owner' && state.role !== 'staff') {
      const error = 'Only Owner or authorized Staff can edit expense records.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const existing = state.expenses.find((e) => e.id === id);
    if (!existing) return { ok: false, error: 'Expense record not found.' };
    if (existing.status === 'Voided') {
      return { ok: false, error: 'Voided expenses are locked for audit integrity.' };
    }
    const actor = ROLE_USERS[state.role].name;
    const ts = formatAuditTimestamp();
    const entry: ExpenseAuditEntry = {
      id: `ea-${Date.now()}`,
      action: 'Updated',
      timestamp: ts,
      actor,
      note: note?.trim() || `Updated expense details (${patch.category ?? existing.category}, ${formatCurrency(patch.amount ?? existing.amount)}).`,
    };
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) =>
        e.id === id
          ? {
              ...e,
              ...patch,
              title: patch.title?.trim() || e.title || patch.description || e.description,
              updatedAt: TODAY_ISO,
              history: [...(e.history ?? []), entry],
            }
          : e,
      ),
    }));
    pushToast({ title: 'Expense updated', description: 'Change saved to audit history.', tone: 'success' });
    return { ok: true };
  };

  const voidExpense: AppContextValue['voidExpense'] = (id, reason) => {
    if (state.role !== 'owner') {
      const error = 'Only the School Owner can void an expense record.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    const existing = state.expenses.find((e) => e.id === id);
    if (!existing) return { ok: false, error: 'Expense record not found.' };
    if (existing.status === 'Voided') return { ok: false, error: 'This expense is already voided.' };
    const cleanReason = reason.trim();
    if (!cleanReason) return { ok: false, error: 'Please provide a reason for voiding this expense.' };
    const actor = ROLE_USERS[state.role].name;
    const ts = formatAuditTimestamp();
    const entry: ExpenseAuditEntry = {
      id: `ea-${Date.now()}`,
      action: 'Voided',
      timestamp: ts,
      actor,
      note: `Voided: ${cleanReason}`,
    };
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) =>
        e.id === id
          ? {
              ...e,
              status: 'Voided',
              voidReason: cleanReason,
              voidedBy: actor,
              voidedAt: ts,
              updatedAt: TODAY_ISO,
              history: [...(e.history ?? []), entry],
            }
          : e,
      ),
      activities: prependActivity(
        prev,
        'payment',
        'Expense voided',
        `${existing.title ?? existing.description} (${formatCurrency(existing.amount)}) voided — retained in audit trail.`,
      ),
    }));
    pushToast({
      title: 'Expense voided',
      description: 'Excluded from P&L totals and retained permanently in audit history.',
      tone: 'warning',
    });
    return { ok: true };
  };

  const reviewFraudAlert = (id: string, status: FraudReviewStatus, note?: string) => {
    const ts = formatAuditTimestamp();
    const actor = ROLE_USERS[state.role].name;
    const cleanNote = note?.trim() || `Review status updated to ${status}.`;
    setState((prev) => ({
      ...prev,
      fraudAlerts: prev.fraudAlerts.map((a) => {
        if (a.id !== id) return a;
        const historyItem: FraudReviewHistoryEntry = {
          id: `frh-${Date.now()}`,
          action: `Marked ${status}`,
          previousStatus: a.reviewStatus,
          newStatus: status,
          timestamp: ts,
          actor,
          note: cleanNote,
        };
        return {
          ...a,
          reviewStatus: status,
          reviewNote: cleanNote,
          reviewHistory: [...(a.reviewHistory ?? []), historyItem],
        };
      }),
      activities: prependActivity(
        prev,
        'fraud',
        `Review alert marked ${status}`,
        `${id} · ${cleanNote}`,
      ),
    }));
    if (getStoredToken()) {
      void backendMutations.reviewFraudAlert(id, status)
        .catch((err: Error) => pushToast({ title: 'Backend sync failed', description: err.message, tone: 'danger' }));
    }
    pushToast({ title: `Alert updated to ${status}`, tone: 'info' });
  };

  const runFraudDetectionScan: AppContextValue['runFraudDetectionScan'] = () => {
    const detected = evaluateSuspiciousActivities({
      bookings: state.bookings,
      learners: state.learners,
      instructors: state.instructors,
      existingAlerts: state.fraudAlerts,
      rules: state.fraudRuleConfig,
      referenceDateIso: TODAY_ISO,
    });
    if (detected.length > 0) {
      setState((prev) => ({
        ...prev,
        fraudAlerts: [...detected, ...prev.fraudAlerts],
        activities: prependActivity(
          prev,
          'fraud',
          'Rule scan completed',
          `${detected.length} new suspicious activity alert(s) queued for review.`,
        ),
        notifications: [
          {
            id: `n-scan-${Date.now()}`,
            category: 'fraud',
            eventType: detected.some((a) => a.severity === 'High')
              ? 'High Priority Review Required'
              : 'Suspicious Activity Detected',
            title: `${detected.length} new review alert${detected.length > 1 ? 's' : ''}`,
            message: detected[0].description,
            timestamp: 'Just now',
            createdAtIso: new Date().toISOString(),
            read: false,
            link: '/fraud-alerts',
            targetRoles: ['owner'],
            entityId: detected[0].id,
            priority: detected.some((a) => a.severity === 'High') ? 'high' : 'medium',
            deletable: false,
          },
          ...prev.notifications,
        ],
      }));
      pushToast({
        title: `${detected.length} new alert${detected.length > 1 ? 's' : ''} queued for review`,
        description: 'Review details in the monitoring queue. No accounts were restricted.',
        tone: 'warning',
      });
    } else {
      pushToast({
        title: 'Scan complete — no new anomalies',
        description: 'All existing events are already accounted for.',
        tone: 'success',
      });
    }
    return { newAlertsCount: detected.length, newAlerts: detected };
  };

  const updateFraudRuleConfig: AppContextValue['updateFraudRuleConfig'] = (patch) => {
    if (state.role !== 'owner') {
      const error = 'Only the Owner/Admin can modify detection rule thresholds.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    setState((prev) => ({
      ...prev,
      fraudRuleConfig: { ...prev.fraudRuleConfig, ...patch },
    }));
    pushToast({ title: 'Detection rules updated', tone: 'success' });
    return { ok: true };
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    const actor = ROLE_USERS[state.role];
    setState((prev) => {
      const visibleIds = new Set(
        filterNotificationsForUser(prev.notifications, prev.role, actor.id).map((n) => n.id),
      );
      return {
        ...prev,
        notifications: prev.notifications.map((n) =>
          visibleIds.has(n.id) ? { ...n, read: true } : n,
        ),
      };
    });
    pushToast({ title: 'All visible notifications marked read', tone: 'info' });
  };

  const deleteNotification: AppContextValue['deleteNotification'] = (id) => {
    const target = state.notifications.find((n) => n.id === id);
    if (!target) return { ok: false, error: 'Notification not found.' };
    if (!canDeleteNotification(state.role, target)) {
      const error = 'This notification is retained for audit history and cannot be deleted.';
      pushToast({ title: 'Cannot delete notification', description: error, tone: 'warning' });
      return { ok: false, error };
    }
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== id),
    }));
    pushToast({ title: 'Notification removed', tone: 'info' });
    return { ok: true };
  };

  const updateSettings = (patch: Partial<SchoolSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        notifications: patch.notifications
          ? { ...prev.settings.notifications, ...patch.notifications }
          : prev.settings.notifications,
      },
    }));
    pushToast({ title: 'Settings saved', tone: 'success' });
  };

  const sendChatQuery = (query: string) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `cm-u-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: nowTime,
    };
    const reply = generatePhase12ChatReply(
      query,
      state.role,
      ROLE_USERS[state.role].id,
      {
        learners: state.learners,
        courses: state.courses,
        instructors: state.instructors,
        vehicles: state.vehicles,
        bookings: state.bookings,
        payments: state.payments,
        expenses: state.expenses,
        fraudAlerts: state.fraudAlerts,
      },
      TODAY_ISO,
    );
    const assistantMsg: ChatMessage = {
      id: `cm-a-${Date.now() + 1}`,
      role: 'assistant',
      content: reply.text,
      timestamp: nowTime,
      sourceMode: reply.sourceMode,
      blocked: reply.blocked,
      card: reply.card,
      table: reply.table,
      chartPreview: reply.chartPreview,
      links: reply.links,
    };
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, userMsg, assistantMsg],
    }));
    if (getStoredToken()) {
      void backendChatQuery(query)
        .then((answer) => {
          setState((prev) => ({
            ...prev,
            chatMessages: prev.chatMessages.map((m) =>
              m.id === assistantMsg.id ? { ...m, content: answer } : m,
            ),
          }));
        })
        .catch(() => {
          // Keep local fallback reply if backend chat endpoint denies role or is offline
        });
    }
  };

  const clearChat = () => {
    setState((prev) => ({ ...prev, chatMessages: INITIAL_CHAT_MESSAGES }));
  };

  /* ---------- Phase 9: Driving Licence & RTO Management Actions ---------- */

  const requireLicenceAdmin = (): { ok: true } | { ok: false; error: string } => {
    if (!canActorManageLicences(state.role)) {
      const error = 'Only the Owner or authorized Staff can modify licence, RTO, or document records.';
      pushToast({ title: 'Permission denied', description: error, tone: 'danger' });
      return { ok: false, error };
    }
    return { ok: true };
  };

  const addRtoOffice: AppContextValue['addRtoOffice'] = (office) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const code = office.code.trim().toUpperCase();
    if (!code || !office.name.trim()) {
      return { ok: false, error: 'RTO Name and Code are required.' };
    }
    if (state.rtos.some((r) => r.code.toUpperCase() === code)) {
      return { ok: false, error: `An RTO with code "${code}" already exists.` };
    }
    if (office.supportedClasses.length === 0) {
      return { ok: false, error: 'Select at least one supported vehicle class.' };
    }
    const created: RtoOffice = {
      ...office,
      code,
      id: `rto-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      rtos: [...prev.rtos, created],
      activities: prependActivity(prev, 'licence', 'RTO office added', `${created.code} — ${created.name}`),
    }));
    pushToast({ title: `${created.code} added`, description: created.name, tone: 'success' });
    return { ok: true, rto: created };
  };

  const updateRtoOffice: AppContextValue['updateRtoOffice'] = (id, patch) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const existing = state.rtos.find((r) => r.id === id);
    if (!existing) return { ok: false, error: 'RTO office not found.' };
    if (patch.supportedClasses && patch.supportedClasses.length === 0) {
      return { ok: false, error: 'An RTO must support at least one vehicle class.' };
    }
    if (patch.code) {
      const normalized = patch.code.trim().toUpperCase();
      if (state.rtos.some((r) => r.id !== id && r.code.toUpperCase() === normalized)) {
        return { ok: false, error: `RTO code "${normalized}" is already in use.` };
      }
    }
    setState((prev) => ({
      ...prev,
      rtos: prev.rtos.map((r) =>
        r.id === id ? { ...r, ...patch, code: patch.code ? patch.code.trim().toUpperCase() : r.code } : r,
      ),
      activities: prependActivity(prev, 'licence', 'RTO office updated', `${existing.code} details updated.`),
    }));
    pushToast({ title: `${existing.code} updated`, tone: 'success' });
    return { ok: true };
  };

  const createLicenceApplication: AppContextValue['createLicenceApplication'] = (payload) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;

    const learner = state.learners.find((l) => l.id === payload.learnerId);
    if (!learner) {
      return { ok: false, error: 'Applications must be linked to an existing learner profile.' };
    }
    const appNo = payload.applicationNumber.trim().toUpperCase();
    if (!appNo) {
      return { ok: false, error: 'Application number is required.' };
    }
    if (isDuplicateApplicationNumber(appNo, state.licenceApplications)) {
      return { ok: false, error: `Application number "${appNo}" already exists.` };
    }
    if (payload.vehicleClasses.length === 0) {
      return { ok: false, error: 'Select at least one vehicle class.' };
    }
    const rto = state.rtos.find((r) => r.id === payload.rtoId);
    if (!rto) {
      return { ok: false, error: 'Select a valid RTO office.' };
    }
    const classCheck = doesRtoSupportClasses(rto, payload.vehicleClasses);
    if (!classCheck.supported) {
      return {
        ok: false,
        error: `${rto.code} does not support: ${classCheck.unsupportedClasses.join(', ')}. Choose a compatible RTO or adjust vehicle classes.`,
      };
    }

    const initialStatus: LicenceApplicationStatus = payload.status ?? 'Documents Pending';
    const created: LicenceApplication = {
      id: `la-${Date.now()}`,
      applicationNumber: appNo,
      learnerId: learner.id,
      licenceType: payload.licenceType,
      vehicleClasses: payload.vehicleClasses,
      rtoId: rto.id,
      applicationDate: payload.applicationDate || TODAY_ISO,
      status: initialStatus,
      linkedLlNumber: payload.linkedLlNumber?.trim() || (payload.licenceType === 'DL' ? learner.licence.licenceNumber : undefined),
      testResult: 'Not Scheduled',
      notes: payload.notes?.trim() || undefined,
      createdBy: currentUser.name,
      updatedAt: TODAY_ISO,
      statusHistory: [
        {
          id: `sh-${Date.now()}`,
          status: initialStatus,
          changedAt: TODAY_ISO,
          changedBy: currentUser.name,
          note: payload.notes?.trim() || `${payload.licenceType} application created.`,
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      licenceApplications: [created, ...prev.licenceApplications],
      learners: prev.learners.map((l) =>
        l.id === learner.id
          ? {
              ...l,
              licence: {
                ...l.licence,
                rtoId: rto.id,
                rtoCenter: `${rto.code} ${rto.name}`,
                vehicleClasses: Array.from(new Set([...(l.licence.vehicleClasses ?? []), ...payload.vehicleClasses])),
                ...(payload.licenceType === 'LL'
                  ? {
                      llApplicationNumber: appNo,
                      llApplicationDate: created.applicationDate,
                      llApplicationStatus: initialStatus,
                    }
                  : {
                      dlApplicationNumber: appNo,
                      dlApplicationDate: created.applicationDate,
                      dlApplicationStatus: initialStatus,
                    }),
              },
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'licence',
        `${payload.licenceType} application created`,
        `${appNo} for ${learner.name} at ${rto.code}.`,
      ),
    }));
    pushToast({ title: `${payload.licenceType} application ${appNo} created`, tone: 'success' });
    return { ok: true, application: created };
  };

  const updateLicenceApplicationStatus: AppContextValue['updateLicenceApplicationStatus'] = (
    applicationId,
    status,
    note,
  ) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const app = state.licenceApplications.find((a) => a.id === applicationId);
    if (!app) return { ok: false, error: 'Licence application not found.' };

    const check = canTransitionApplicationStatus(app.status, status, {
      testResult: app.testResult,
      hasPassedTest: app.testResult === 'Passed',
      hasLicenceNumber: Boolean(app.issuedLicenceNumber),
    });
    if (!check.allowed) {
      return { ok: false, error: check.reason };
    }

    const learner = state.learners.find((l) => l.id === app.learnerId);
    setState((prev) => ({
      ...prev,
      licenceApplications: prev.licenceApplications.map((a) =>
        a.id === applicationId
          ? {
              ...a,
              status,
              updatedAt: TODAY_ISO,
              statusHistory: [
                ...a.statusHistory,
                {
                  id: `sh-${Date.now()}`,
                  status,
                  changedAt: TODAY_ISO,
                  changedBy: currentUser.name,
                  note: note?.trim() || undefined,
                },
              ],
            }
          : a,
      ),
      learners: prev.learners.map((l) =>
        l.id === app.learnerId
          ? {
              ...l,
              licence: {
                ...l.licence,
                ...(app.licenceType === 'LL'
                  ? { llApplicationStatus: status }
                  : { dlApplicationStatus: status }),
              },
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'licence',
        `Application moved to ${status}`,
        `${app.applicationNumber} (${learner?.name ?? 'Learner'}).`,
      ),
    }));
    pushToast({ title: `Status updated to ${status}`, description: app.applicationNumber, tone: 'success' });
    return { ok: true };
  };

  const issueLicenceFromApplication: AppContextValue['issueLicenceFromApplication'] = (
    applicationId,
    payload,
  ) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const app = state.licenceApplications.find((a) => a.id === applicationId);
    if (!app) return { ok: false, error: 'Application not found.' };
    if (app.testResult === 'Failed') {
      return { ok: false, error: 'Cannot issue a licence because the RTO test result is Failed.' };
    }
    if (app.licenceType === 'DL' && app.testResult !== 'Passed') {
      return { ok: false, error: 'A passed RTO driving test is required before issuing a permanent DL.' };
    }
    if (app.status !== 'Approved') {
      return { ok: false, error: 'Application must be Approved before issuing the licence.' };
    }
    const licenceNo = payload.issuedLicenceNumber.trim().toUpperCase();
    if (!licenceNo) {
      return { ok: false, error: 'Official licence number is required.' };
    }
    const dateCheck = validateLicenceDates(payload.issueDate, payload.expiryDate);
    if (!dateCheck.valid) {
      return { ok: false, error: dateCheck.reason };
    }

    const learner = state.learners.find((l) => l.id === app.learnerId);
    setState((prev) => ({
      ...prev,
      licenceApplications: prev.licenceApplications.map((a) =>
        a.id === applicationId
          ? {
              ...a,
              status: 'Licence Issued',
              issuedLicenceNumber: licenceNo,
              issueDate: payload.issueDate,
              expiryDate: payload.expiryDate,
              updatedAt: TODAY_ISO,
              statusHistory: [
                ...a.statusHistory,
                {
                  id: `sh-${Date.now()}`,
                  status: 'Licence Issued',
                  changedAt: TODAY_ISO,
                  changedBy: currentUser.name,
                  note: payload.note?.trim() || `${app.licenceType} ${licenceNo} issued (valid ${payload.issueDate} to ${payload.expiryDate}).`,
                },
              ],
            }
          : a,
      ),
      learners: prev.learners.map((l) =>
        l.id === app.learnerId
          ? {
              ...l,
              licence: {
                ...l.licence,
                ...(app.licenceType === 'LL'
                  ? {
                      licenceNumber: licenceNo,
                      issueDate: payload.issueDate,
                      expiryDate: payload.expiryDate,
                      llApplicationStatus: 'Licence Issued',
                    }
                  : {
                      dlNumber: licenceNo,
                      dlIssueDate: payload.issueDate,
                      dlExpiryDate: payload.expiryDate,
                      dlApplicationStatus: 'Licence Issued',
                      renewalStatus: 'Not Required',
                    }),
              },
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'licence',
        `${app.licenceType} issued`,
        `${licenceNo} issued to ${learner?.name ?? 'Learner'}.`,
      ),
    }));
    pushToast({ title: `${app.licenceType} ${licenceNo} issued`, tone: 'success' });
    return { ok: true };
  };

  const scheduleRtoAppointment: AppContextValue['scheduleRtoAppointment'] = (payload) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;

    const learner = state.learners.find((l) => l.id === payload.learnerId);
    const app = state.licenceApplications.find((a) => a.id === payload.applicationId);
    const rto = state.rtos.find((r) => r.id === payload.rtoId);
    if (!learner || !app || !rto) {
      return { ok: false, error: 'Select a valid learner, application, and RTO office.' };
    }
    if (!payload.testDate || !payload.appointmentTime) {
      return { ok: false, error: 'Test date and appointment time are required.' };
    }
    const classCheck = doesRtoSupportClasses(rto, payload.vehicleClasses);
    if (!classCheck.supported) {
      return {
        ok: false,
        error: `${rto.code} does not support: ${classCheck.unsupportedClasses.join(', ')}.`,
      };
    }

    const nowStamp = `${TODAY_ISO} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}`;
    const appointment: RtoAppointment = {
      id: `ra-${Date.now()}`,
      learnerId: learner.id,
      applicationId: app.id,
      rtoId: rto.id,
      testDate: payload.testDate,
      appointmentTime: payload.appointmentTime,
      licenceType: payload.licenceType,
      vehicleClasses: payload.vehicleClasses,
      status: 'Scheduled',
      notes: payload.notes?.trim() || undefined,
      createdAt: TODAY_ISO,
      updatedAt: TODAY_ISO,
      history: [
        {
          id: `rah-${Date.now()}`,
          action: 'Scheduled',
          newDate: payload.testDate,
          newTime: payload.appointmentTime,
          status: 'Scheduled',
          timestamp: nowStamp,
          actor: currentUser.name,
          note: payload.notes?.trim() || `Booked at ${rto.code}.`,
        },
      ],
    };

    const shouldAdvanceStatus =
      app.status === 'Application Under Review' ||
      app.status === 'Test Completed' ||
      app.status === 'Rejected';

    setState((prev) => ({
      ...prev,
      rtoAppointments: [appointment, ...prev.rtoAppointments],
      licenceApplications: prev.licenceApplications.map((a) =>
        a.id === app.id
          ? {
              ...a,
              testDate: payload.testDate,
              testResult: 'Pending',
              status: shouldAdvanceStatus ? 'Test Scheduled' : a.status,
              updatedAt: TODAY_ISO,
              statusHistory: shouldAdvanceStatus
                ? [
                    ...a.statusHistory,
                    {
                      id: `sh-${Date.now()}`,
                      status: 'Test Scheduled',
                      changedAt: TODAY_ISO,
                      changedBy: currentUser.name,
                      note: `RTO test scheduled for ${payload.testDate} at ${payload.appointmentTime}.`,
                    },
                  ]
                : a.statusHistory,
            }
          : a,
      ),
      learners: prev.learners.map((l) =>
        l.id === learner.id
          ? {
              ...l,
              licence: {
                ...l.licence,
                rtoTestDate: payload.testDate,
                rtoCenter: `${rto.code} ${rto.name}`,
                rtoResult: 'Pending',
                ...(app.licenceType === 'DL'
                  ? {
                      dlTestDate: payload.testDate,
                      dlTestResult: 'Pending',
                      ...(shouldAdvanceStatus ? { dlApplicationStatus: 'Test Scheduled' } : {}),
                    }
                  : shouldAdvanceStatus
                    ? { llApplicationStatus: 'Test Scheduled' }
                    : {}),
              },
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'licence',
        'RTO appointment scheduled',
        `${learner.name} · ${rto.code} on ${payload.testDate} at ${payload.appointmentTime}.`,
      ),
    }));
    pushToast({ title: 'RTO appointment scheduled', description: `${rto.code} · ${payload.testDate}`, tone: 'success' });
    return { ok: true, appointment };
  };

  const rescheduleRtoAppointment: AppContextValue['rescheduleRtoAppointment'] = (
    appointmentId,
    payload,
  ) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const existing = state.rtoAppointments.find((a) => a.id === appointmentId);
    if (!existing) return { ok: false, error: 'Appointment not found.' };
    if (!payload.testDate || !payload.appointmentTime) {
      return { ok: false, error: 'New date and time are required.' };
    }
    const nowStamp = `${TODAY_ISO} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}`;

    setState((prev) => ({
      ...prev,
      rtoAppointments: prev.rtoAppointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              testDate: payload.testDate,
              appointmentTime: payload.appointmentTime,
              status: 'Rescheduled',
              updatedAt: TODAY_ISO,
              history: [
                ...a.history,
                {
                  id: `rah-${Date.now()}`,
                  action: 'Rescheduled',
                  previousDate: a.testDate,
                  previousTime: a.appointmentTime,
                  newDate: payload.testDate,
                  newTime: payload.appointmentTime,
                  status: 'Rescheduled',
                  timestamp: nowStamp,
                  actor: currentUser.name,
                  note: payload.reason.trim() || 'Appointment rescheduled.',
                },
              ],
            }
          : a,
      ),
      licenceApplications: prev.licenceApplications.map((app) =>
        app.id === existing.applicationId ? { ...app, testDate: payload.testDate, updatedAt: TODAY_ISO } : app,
      ),
      learners: prev.learners.map((l) =>
        l.id === existing.learnerId
          ? {
              ...l,
              licence: {
                ...l.licence,
                rtoTestDate: payload.testDate,
                ...(existing.licenceType === 'DL' ? { dlTestDate: payload.testDate } : {}),
              },
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'licence',
        'RTO appointment rescheduled',
        `Moved from ${existing.testDate} to ${payload.testDate} (${payload.appointmentTime}).`,
      ),
    }));
    pushToast({ title: 'Appointment rescheduled', description: payload.testDate, tone: 'info' });
    return { ok: true };
  };

  const cancelRtoAppointment: AppContextValue['cancelRtoAppointment'] = (appointmentId, reason) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const existing = state.rtoAppointments.find((a) => a.id === appointmentId);
    if (!existing) return { ok: false, error: 'Appointment not found.' };
    const nowStamp = `${TODAY_ISO} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}`;

    setState((prev) => ({
      ...prev,
      rtoAppointments: prev.rtoAppointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: 'Cancelled',
              updatedAt: TODAY_ISO,
              history: [
                ...a.history,
                {
                  id: `rah-${Date.now()}`,
                  action: 'Cancelled',
                  previousDate: a.testDate,
                  previousTime: a.appointmentTime,
                  status: 'Cancelled',
                  timestamp: nowStamp,
                  actor: currentUser.name,
                  note: reason.trim() || 'Cancelled by staff.',
                },
              ],
            }
          : a,
      ),
      activities: prependActivity(
        prev,
        'licence',
        'RTO appointment cancelled',
        `${existing.testDate} slot cancelled. Reason: ${reason.trim() || 'Not specified'}.`,
      ),
    }));
    pushToast({ title: 'Appointment cancelled', tone: 'warning' });
    return { ok: true };
  };

  const recordRtoTestResult: AppContextValue['recordRtoTestResult'] = (appointmentId, payload) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const existing = state.rtoAppointments.find((a) => a.id === appointmentId);
    if (!existing) return { ok: false, error: 'Appointment not found.' };
    if (existing.status === 'Cancelled') {
      return { ok: false, error: 'Cannot record a test result on a cancelled appointment.' };
    }
    const nowStamp = `${TODAY_ISO} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}`;
    const app = state.licenceApplications.find((a) => a.id === existing.applicationId);

    // Note: Recording a test result NEVER auto-approves or auto-issues a licence.
    setState((prev) => ({
      ...prev,
      rtoAppointments: prev.rtoAppointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: payload.result,
              examinerNote: payload.examinerNote.trim() || undefined,
              updatedAt: TODAY_ISO,
              history: [
                ...a.history,
                {
                  id: `rah-${Date.now()}`,
                  action: 'Result Recorded',
                  newDate: a.testDate,
                  newTime: a.appointmentTime,
                  status: payload.result,
                  timestamp: nowStamp,
                  actor: currentUser.name,
                  note: payload.examinerNote.trim() || `Marked ${payload.result}.`,
                },
              ],
            }
          : a,
      ),
      licenceApplications: prev.licenceApplications.map((a) =>
        a.id === existing.applicationId
          ? {
              ...a,
              testResult: payload.result,
              status: a.status === 'Test Scheduled' ? 'Test Completed' : a.status,
              updatedAt: TODAY_ISO,
              statusHistory:
                a.status === 'Test Scheduled'
                  ? [
                      ...a.statusHistory,
                      {
                        id: `sh-${Date.now()}`,
                        status: 'Test Completed',
                        changedAt: TODAY_ISO,
                        changedBy: currentUser.name,
                        note: `RTO test result recorded: ${payload.result}. Manual approval still required before issuing licence.`,
                      },
                    ]
                  : a.statusHistory,
            }
          : a,
      ),
      learners: prev.learners.map((l) =>
        l.id === existing.learnerId
          ? {
              ...l,
              licence: {
                ...l.licence,
                rtoResult: payload.result,
                ...(existing.licenceType === 'DL'
                  ? {
                      dlTestResult: payload.result,
                      dlApplicationStatus:
                        app?.status === 'Test Scheduled' ? 'Test Completed' : l.licence.dlApplicationStatus,
                    }
                  : app?.status === 'Test Scheduled'
                    ? { llApplicationStatus: 'Test Completed' }
                    : {}),
              },
            }
          : l,
      ),
      activities: prependActivity(
        prev,
        'licence',
        `RTO test marked ${payload.result}`,
        `${existing.licenceType} test on ${existing.testDate}. Manual approval required before issuance.`,
      ),
    }));
    pushToast({
      title: `Test result saved: ${payload.result}`,
      description:
        payload.result === 'Passed'
          ? 'Application moved to Test Completed. Approve and issue the licence when ready.'
          : 'Issuance is blocked until a retest is passed.',
      tone: payload.result === 'Passed' ? 'success' : 'warning',
    });
    return { ok: true };
  };

  const recordLicenceRenewal: AppContextValue['recordLicenceRenewal'] = (learnerId, payload) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const learner = state.learners.find((l) => l.id === learnerId);
    if (!learner) return { ok: false, error: 'Learner not found.' };
    if (!payload.renewalApplicationNumber.trim()) {
      return { ok: false, error: 'Renewal application number is required.' };
    }
    if (payload.renewalStatus === 'Renewed') {
      if (!payload.updatedLicenceNumber?.trim()) {
        return { ok: false, error: 'Enter the renewed licence number to mark status as Renewed.' };
      }
      const dateCheck = validateLicenceDates(
        payload.updatedIssueDate ?? '',
        payload.updatedExpiryDate ?? '',
      );
      if (!dateCheck.valid) {
        return { ok: false, error: dateCheck.reason };
      }
    }

    const rto = state.rtos.find((r) => r.id === payload.rtoId);
    const prevNumber =
      payload.licenceType === 'DL'
        ? learner.licence.dlNumber || learner.licence.licenceNumber
        : learner.licence.licenceNumber;
    const prevIssue =
      payload.licenceType === 'DL'
        ? learner.licence.dlIssueDate || learner.licence.issueDate
        : learner.licence.issueDate;
    const prevExpiry =
      payload.licenceType === 'DL'
        ? learner.licence.dlExpiryDate || learner.licence.expiryDate
        : learner.licence.expiryDate;

    const record: LicenceRenewalRecord = {
      id: `ren-${Date.now()}`,
      licenceType: payload.licenceType,
      previousLicenceNumber: prevNumber,
      previousIssueDate: prevIssue,
      previousExpiryDate: prevExpiry,
      renewalApplicationNumber: payload.renewalApplicationNumber.trim().toUpperCase(),
      renewalApplicationDate: payload.renewalApplicationDate || TODAY_ISO,
      renewalStatus: payload.renewalStatus,
      updatedLicenceNumber: payload.updatedLicenceNumber?.trim().toUpperCase() || undefined,
      updatedIssueDate: payload.updatedIssueDate || undefined,
      updatedExpiryDate: payload.updatedExpiryDate || undefined,
      rtoId: rto?.id,
      rtoName: rto ? `${rto.code} ${rto.name}` : undefined,
      notes: payload.notes?.trim() || undefined,
      recordedBy: currentUser.name,
      recordedAt: TODAY_ISO,
    };

    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) => {
        if (l.id !== learnerId) return l;
        const history = [record, ...(l.licence.renewalHistory ?? [])];
        const nextLicence = {
          ...l.licence,
          renewalStatus: payload.renewalStatus,
          renewalHistory: history,
          ...(payload.renewalStatus === 'Renewed' &&
          payload.updatedLicenceNumber &&
          payload.updatedIssueDate &&
          payload.updatedExpiryDate
            ? payload.licenceType === 'DL'
              ? {
                  dlNumber: payload.updatedLicenceNumber.trim().toUpperCase(),
                  dlIssueDate: payload.updatedIssueDate,
                  dlExpiryDate: payload.updatedExpiryDate,
                }
              : {
                  licenceNumber: payload.updatedLicenceNumber.trim().toUpperCase(),
                  issueDate: payload.updatedIssueDate,
                  expiryDate: payload.updatedExpiryDate,
                }
            : {}),
        };
        return { ...l, licence: nextLicence };
      }),
      activities: prependActivity(
        prev,
        'licence',
        `${payload.licenceType} renewal (${payload.renewalStatus})`,
        `${learner.name} · ${record.renewalApplicationNumber} (prior record preserved).`,
      ),
    }));
    pushToast({
      title: `Renewal saved (${payload.renewalStatus})`,
      description: 'Previous licence details preserved in renewal history.',
      tone: 'success',
    });
    return { ok: true, record };
  };

  const verifyLearnerDocument: AppContextValue['verifyLearnerDocument'] = (
    learnerId,
    docId,
    status,
    remarks,
  ) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    const learner = state.learners.find((l) => l.id === learnerId);
    const doc = learner?.documents.find((d) => d.id === docId);
    if (!learner || !doc) return { ok: false, error: 'Document not found.' };
    if (status === 'Rejected' && !remarks?.trim()) {
      return { ok: false, error: 'Provide rejection remarks so the learner knows what to re-upload.' };
    }

    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id !== learnerId
          ? l
          : {
              ...l,
              documents: l.documents.map((d) =>
                d.id !== docId
                  ? d
                  : {
                      ...d,
                      status,
                      remarks: remarks?.trim() || d.remarks,
                      verifiedBy: currentUser.name,
                      verifiedAt: TODAY_ISO,
                    },
              ),
            },
      ),
      activities: prependActivity(
        prev,
        'licence',
        `Document marked ${status}`,
        `${doc.name} (${learner.name}).`,
      ),
    }));
    pushToast({
      title: `${doc.name} → ${status}`,
      tone: status === 'Verified' ? 'success' : status === 'Rejected' ? 'danger' : 'warning',
    });
    return { ok: true };
  };

  const updateExpiryThresholds: AppContextValue['updateExpiryThresholds'] = (thresholds) => {
    const auth = requireLicenceAdmin();
    if (!auth.ok) return auth;
    if (
      thresholds.firstReminderDays < thresholds.secondReminderDays ||
      thresholds.secondReminderDays < thresholds.criticalReminderDays ||
      thresholds.criticalReminderDays < 1
    ) {
      return {
        ok: false,
        error: 'Thresholds must follow: First ≥ Second ≥ Critical ≥ 1 day.',
      };
    }
    setState((prev) => ({ ...prev, expiryThresholds: thresholds }));
    pushToast({
      title: 'Expiry reminder thresholds updated',
      description: `${thresholds.firstReminderDays}d / ${thresholds.secondReminderDays}d / ${thresholds.criticalReminderDays}d`,
      tone: 'success',
    });
    return { ok: true };
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        currentUser,
        toasts,
        quickBookingOpen,
        setQuickBookingOpen,
        pushToast,
        dismissToast,
        setRole,
        login,
        loginWithCredentials,
        refreshFromBackend,
        logout,
        resetDemoData,
        addBooking,
        updateBooking,
        confirmBooking,
        cancelBooking,
        rescheduleBooking,
        completeLesson,
        recordLessonAttendance,
        submitLessonReport,
        correctLessonReport,
        addLearner,
        updateLearner,
        updateLearnerSkill,
        updateLearnerSkillAssessment,
        addPracticeTest,
        addLearnerDocument,
        updateLearnerDocumentStatus,
        deleteLearnerDocument,
        requestCourseFreeze,
        decideCourseFreeze,
        requestCourseResume,
        decideCourseResume,
        resumeLearnerCourse,
        updateShareConfig,
        generateShareLink,
        revokeShareLink,
        updateSharePermissions,
        recordShareLinkView,
        addEnquiry,
        updateEnquiry,
        updateEnquiryStatus,
        addEnquiryFollowUp,
        scheduleEnquiryTrial,
        convertEnquiryToLearner,
        addCourse,
        updateCourse,
        toggleCourseStatus,
        deleteCourse,
        addInstructor,
        updateInstructor,
        toggleInstructorStatus,
        addInstructorQualification,
        removeInstructorQualification,
        updateInstructorHours,
        addBlockedSlot,
        removeBlockedSlot,
        updateLeaveStatus,
        addLeaveRequest,
        addVehicle,
        updateVehicle,
        updateVehicleStatus,
        deleteVehicle,
        addVehicleDocument,
        removeVehicleDocument,
        addMaintenanceRecord,
        updateMaintenanceStatus,
        addVehicleBlockedSlot,
        removeVehicleBlockedSlot,
        resolveBreakdown,
        reportBreakdownAndReplace,
        replaceBookingVehicle,
        requestReplacementEscalation,
        addPayment,
        recordPayment,
        markPaymentPaid,
        refundPayment,
        createPaymentReminder,
        updatePaymentReminderStatus,
        updateFreezePolicy,
        updateInvoiceTaxSettings,
        addExpense,
        updateExpense,
        voidExpense,
        reviewFraudAlert,
        runFraudDetectionScan,
        updateFraudRuleConfig,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        updateSettings,
        sendChatQuery,
        clearChat,
        addRtoOffice,
        updateRtoOffice,
        createLicenceApplication,
        updateLicenceApplicationStatus,
        issueLicenceFromApplication,
        scheduleRtoAppointment,
        rescheduleRtoAppointment,
        cancelRtoAppointment,
        recordRtoTestResult,
        recordLicenceRenewal,
        verifyLearnerDocument,
        updateExpiryThresholds,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
