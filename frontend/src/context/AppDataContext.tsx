import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  coursesApi,
  enquiriesApi,
  enrollmentsApi,
  learnersApi,
} from '@/services/api/firstGearServices';
import { isLiveApiEnabled, normalizeApiError } from '@/services/api/httpClient';
import {
  mapBackendCourse,
  mapBackendEnquiry,
  mapBackendLearner,
  toBackendEnquirySource,
  toBackendEnquiryStatus,
  toBackendVehicleType,
  type BackendConvertEnquiryPayload,
  type BackendCoursePayload,
  type BackendEnquiryPayload,
  type BackendEnrollmentPayload,
  type BackendEnrollmentResponse,
  type BackendLearnerPayload,
} from '@/services/api/phase2Adapters';
import { useAuth } from '@/context/AuthContext';
import {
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
} from '@/services/api/mockData';
import type {
  Booking,
  BookingStatus,
  Course,
  Enquiry,
  EnquiryStatus,
  Expense,
  FraudAlert,
  FraudReviewStatus,
  FreezeRequest,
  Instructor,
  Learner,
  LearnerDocument,
  LicenceCase,
  LogbookEvent,
  NotificationItem,
  Payment,
  ShareLink,
  SkillProgress,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from '@/types/domain';
import { hasTimeOverlap, normalizePhone } from '@/utils/formatters';

export interface CreateBookingInput {
  date: string;
  startTime: string;
  endTime: string;
  learnerId: string;
  instructorId: string;
  vehicleId: string;
  lessonType: Booking['lessonType'];
}

export interface BookTrialInput {
  date: string;
  slot: string; // e.g. '10:30 – 11:00'
  instructorId: string;
  vehicleId: string;
  note?: string;
}

export interface ConvertEnquiryInput {
  courseId?: string;
  instructorId: string;
  vehiclePreference?: VehicleCategory;
  initialPayment?: number;
  dateOfBirth?: string;
  address?: string;
  pickupAddress?: string;
  emergencyContact?: string;
  allowDuplicatePhone?: boolean;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppDataContextValue {
  learners: Learner[];
  enquiries: Enquiry[];
  courses: Course[];
  instructors: Instructor[];
  vehicles: Vehicle[];
  bookings: Booking[];
  licences: LicenceCase[];
  freezeRequests: FreezeRequest[];
  payments: Payment[];
  expenses: Expense[];
  shareLinks: ShareLink[];
  fraudAlerts: FraudAlert[];
  logbookEvents: LogbookEvent[];
  notifications: NotificationItem[];
  enrollments: BackendEnrollmentResponse[];
  phase2Loading: boolean;
  phase2Error: string | null;
  refreshPhase2Data: () => Promise<void>;

  createEnquiryLive: (payload: BackendEnquiryPayload) => Promise<ActionResult<Enquiry>>;
  updateEnquiryLive: (id: string, payload: BackendEnquiryPayload) => Promise<ActionResult<Enquiry>>;
  updateEnquiryStatusLive: (id: string, status: EnquiryStatus) => Promise<ActionResult<Enquiry>>;
  deleteEnquiryLive: (id: string) => Promise<ActionResult>;
  convertEnquiryLive: (
    id: string,
    payload: BackendConvertEnquiryPayload
  ) => Promise<ActionResult<Learner>>;
  createLearnerLive: (payload: BackendLearnerPayload) => Promise<ActionResult<Learner>>;
  updateLearnerLive: (id: string, payload: BackendLearnerPayload) => Promise<ActionResult<Learner>>;
  updateLearnerStatusLive: (id: string, active: boolean) => Promise<ActionResult>;
  createCourseLive: (payload: BackendCoursePayload) => Promise<ActionResult<Course>>;
  updateCourseLive: (id: string, payload: BackendCoursePayload) => Promise<ActionResult<Course>>;
  updateCourseStatusLive: (id: string, active: boolean) => Promise<ActionResult>;
  createEnrollmentLive: (
    payload: BackendEnrollmentPayload
  ) => Promise<ActionResult<BackendEnrollmentResponse>>;
  cancelEnrollmentLive: (id: string) => Promise<ActionResult<BackendEnrollmentResponse>>;

  addLearner: (learner: Omit<Learner, 'id' | 'enrollmentCode' | 'skills' | 'documents' | 'practiceTests'> & { documents?: LearnerDocument[] }) => Learner;
  updateLearner: (id: string, patch: Partial<Learner>) => void;
  addLearnerDocument: (learnerId: string, doc: Omit<LearnerDocument, 'id' | 'uploadedAt'>) => void;
  updateLearnerDocumentStatus: (learnerId: string, docId: string, status: LearnerDocument['status']) => void;
  updateLearnerSkill: (learnerId: string, skillName: SkillProgress['skill'], rating: SkillProgress['rating'], score: number, note?: string) => void;

  addEnquiry: (enquiry: Omit<Enquiry, 'id' | 'createdAt' | 'followUps'>) => Enquiry;
  updateEnquiry: (id: string, patch: Partial<Enquiry>) => void;
  updateEnquiryStatus: (id: string, status: EnquiryStatus, note?: string, nextFollowUp?: string) => void;
  bookEnquiryTrial: (enquiryId: string, input: BookTrialInput) => ActionResult<Enquiry>;
  convertEnquiryToLearner: (enquiryId: string, instructorIdOrInput: string | ConvertEnquiryInput, initialPayment?: number) => ActionResult<Learner>;

  addCourse: (course: Omit<Course, 'id' | 'enrolledCount'>) => Course;
  updateCourse: (id: string, patch: Partial<Course>) => void;

  addInstructor: (instructor: Omit<Instructor, 'id' | 'assignedLearnersCount' | 'rating' | 'utilizationPercent' | 'leaves'>) => Instructor;
  updateInstructorAvailability: (instructorId: string, availability: Instructor['weeklyAvailability']) => void;
  addInstructorLeave: (instructorId: string, startDate: string, endDate: string, reason: string) => void;

  addVehicle: (vehicle: Omit<Vehicle, 'id' | 'monthlyExpense' | 'utilizationPercent' | 'maintenanceHistory' | 'breakdownHistory'>) => Vehicle;
  updateVehicleStatus: (vehicleId: string, status: VehicleStatus) => void;
  reportVehicleBreakdown: (vehicleId: string, bookingId: string | undefined, issue: string) => void;

  createBooking: (input: CreateBookingInput) => ActionResult<Booking>;
  updateBookingStatus: (bookingId: string, status: BookingStatus, feedback?: string, deliveredMinutes?: number) => void;
  rescheduleBooking: (bookingId: string, date: string, startTime: string, endTime: string) => ActionResult;
  replaceBookingVehicle: (bookingId: string, replacementVehicleId: string, reason: string) => ActionResult;

  updateLicenceCase: (id: string, patch: Partial<LicenceCase>) => void;

  submitFreezeRequest: (learnerId: string, startDate: string, expectedResumeDate: string, reason: string) => ActionResult<FreezeRequest>;
  reviewFreezeRequest: (requestId: string, decision: 'Approved' | 'Rejected' | 'Resumed', reviewer: string) => void;

  recordPayment: (learnerId: string, amount: number, method: Payment['method'], referenceId: string, collectedBy: string) => ActionResult<Payment>;
  addExpense: (expense: Omit<Expense, 'id'>) => Expense;

  generateShareLink: (learnerId: string, expiryDays: number, includeSkills: boolean, includePracticeTests: boolean) => ShareLink;
  toggleShareLink: (id: string, active: boolean) => void;
  regenerateShareLink: (id: string) => ShareLink | undefined;

  updateFraudAlert: (id: string, status: FraudReviewStatus, note: string, reviewer: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [learners, setLearners] = useState<Learner[]>(INITIAL_LEARNERS);
  const [enquiries, setEnquiries] = useState<Enquiry[]>(INITIAL_ENQUIRIES);
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [instructors, setInstructors] = useState<Instructor[]>(INITIAL_INSTRUCTORS);
  const [vehicles, setVehicles] = useState<Vehicle[]>(INITIAL_VEHICLES);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [licences, setLicences] = useState<LicenceCase[]>(INITIAL_LICENCE_CASES);
  const [freezeRequests, setFreezeRequests] = useState<FreezeRequest[]>(INITIAL_FREEZE_REQUESTS);
  const [payments, setPayments] = useState<Payment[]>(INITIAL_PAYMENTS);
  const [expenses, setExpenses] = useState<Expense[]>(INITIAL_EXPENSES);
  const [shareLinks, setShareLinks] = useState<ShareLink[]>(INITIAL_SHARE_LINKS);
  const [fraudAlerts, setFraudAlerts] = useState<FraudAlert[]>(INITIAL_FRAUD_ALERTS);
  const [logbookEvents, setLogbookEvents] = useState<LogbookEvent[]>(INITIAL_LOGBOOK_EVENTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [enrollments, setEnrollments] = useState<BackendEnrollmentResponse[]>([]);
  const [phase2Loading, setPhase2Loading] = useState(false);
  const [phase2Error, setPhase2Error] = useState<string | null>(null);

  const refreshPhase2Data = useCallback(async () => {
    if (!isLiveApiEnabled() || !isAuthenticated || !user) {
      return;
    }
    setPhase2Loading(true);
    setPhase2Error(null);
    try {
      if (user.role === 'OWNER' || user.role === 'STAFF') {
        const [rawCourses, rawEnquiries, rawLearners, rawEnrollments] = await Promise.all([
          coursesApi.listLive(),
          enquiriesApi.listLive(),
          learnersApi.listLive(),
          enrollmentsApi.listLive(),
        ]);
        const enrolledCounts = new Map<number, number>();
        for (const enr of rawEnrollments) {
          if (enr.status === 'ACTIVE' || enr.status === 'COMPLETED') {
            enrolledCounts.set(enr.courseId, (enrolledCounts.get(enr.courseId) ?? 0) + 1);
          }
        }
        const mappedCourses = rawCourses.map((c) =>
          mapBackendCourse(c, enrolledCounts.get(c.id) ?? 0)
        );
        const mappedEnquiries = rawEnquiries.map((e) => mapBackendEnquiry(e, mappedCourses));
        const mappedLearners = rawLearners.map((l) =>
          mapBackendLearner(l, rawEnrollments, mappedCourses)
        );
        setCourses(mappedCourses);
        setEnquiries(mappedEnquiries);
        setLearners(mappedLearners);
        setEnrollments(rawEnrollments);
      } else if (user.role === 'LEARNER') {
        const [myLearner, myEnrollments] = await Promise.all([
          learnersApi.meLive(),
          enrollmentsApi.listMineLive(),
        ]);
        setEnrollments(myEnrollments);
        setLearners([mapBackendLearner(myLearner, myEnrollments, [])]);
      }
    } catch (err) {
      const apiErr = normalizeApiError(err);
      setPhase2Error(apiErr.message);
    } finally {
      setPhase2Loading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    void refreshPhase2Data();
  }, [refreshPhase2Data]);

  const createEnquiryLive: AppDataContextValue['createEnquiryLive'] = useCallback(
    async (payload) => {
      try {
        const created = await enquiriesApi.createLive(payload);
        await refreshPhase2Data();
        return { ok: true, data: mapBackendEnquiry(created, courses) };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [courses, refreshPhase2Data]
  );

  const updateEnquiryLive: AppDataContextValue['updateEnquiryLive'] = useCallback(
    async (id, payload) => {
      try {
        const updated = await enquiriesApi.updateLive(id, payload);
        await refreshPhase2Data();
        return { ok: true, data: mapBackendEnquiry(updated, courses) };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [courses, refreshPhase2Data]
  );

  const updateEnquiryStatusLive: AppDataContextValue['updateEnquiryStatusLive'] = useCallback(
    async (id, status) => {
      try {
        const updated = await enquiriesApi.updateStatusLive(id, toBackendEnquiryStatus(status));
        await refreshPhase2Data();
        return { ok: true, data: mapBackendEnquiry(updated, courses) };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [courses, refreshPhase2Data]
  );

  const deleteEnquiryLive: AppDataContextValue['deleteEnquiryLive'] = useCallback(
    async (id) => {
      try {
        await enquiriesApi.deleteLive(id);
        await refreshPhase2Data();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [refreshPhase2Data]
  );

  const convertEnquiryLive: AppDataContextValue['convertEnquiryLive'] = useCallback(
    async (id, payload) => {
      try {
        const result = await enquiriesApi.convertLive(id, payload);
        await refreshPhase2Data();
        return {
          ok: true,
          data: mapBackendLearner(result.learner, [result.enrollment], courses),
        };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [courses, refreshPhase2Data]
  );

  const createLearnerLive: AppDataContextValue['createLearnerLive'] = useCallback(
    async (payload) => {
      try {
        const created = await learnersApi.createLive(payload);
        await refreshPhase2Data();
        return { ok: true, data: mapBackendLearner(created, [], courses) };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [courses, refreshPhase2Data]
  );

  const updateLearnerLive: AppDataContextValue['updateLearnerLive'] = useCallback(
    async (id, payload) => {
      try {
        const updated = await learnersApi.updateLive(id, payload);
        await refreshPhase2Data();
        return { ok: true, data: mapBackendLearner(updated, enrollments, courses) };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [courses, enrollments, refreshPhase2Data]
  );

  const updateLearnerStatusLive: AppDataContextValue['updateLearnerStatusLive'] = useCallback(
    async (id, active) => {
      try {
        await learnersApi.updateStatusLive(id, active);
        await refreshPhase2Data();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [refreshPhase2Data]
  );

  const createCourseLive: AppDataContextValue['createCourseLive'] = useCallback(
    async (payload) => {
      try {
        const created = await coursesApi.createLive(payload);
        await refreshPhase2Data();
        return { ok: true, data: mapBackendCourse(created) };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [refreshPhase2Data]
  );

  const updateCourseLive: AppDataContextValue['updateCourseLive'] = useCallback(
    async (id, payload) => {
      try {
        const updated = await coursesApi.updateLive(id, payload);
        await refreshPhase2Data();
        return { ok: true, data: mapBackendCourse(updated) };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [refreshPhase2Data]
  );

  const updateCourseStatusLive: AppDataContextValue['updateCourseStatusLive'] = useCallback(
    async (id, active) => {
      try {
        await coursesApi.updateStatusLive(id, active);
        await refreshPhase2Data();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [refreshPhase2Data]
  );

  const createEnrollmentLive: AppDataContextValue['createEnrollmentLive'] = useCallback(
    async (payload) => {
      try {
        const created = await enrollmentsApi.createLive(payload);
        await refreshPhase2Data();
        return { ok: true, data: created };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [refreshPhase2Data]
  );

  const cancelEnrollmentLive: AppDataContextValue['cancelEnrollmentLive'] = useCallback(
    async (id) => {
      try {
        const updated = await enrollmentsApi.cancelLive(id);
        await refreshPhase2Data();
        return { ok: true, data: updated };
      } catch (err) {
        return { ok: false, error: normalizeApiError(err).message };
      }
    },
    [refreshPhase2Data]
  );

  // Keep unused adapter exports referenced cleanly for downstream callers
  void toBackendEnquirySource;
  void toBackendVehicleType;

  const addLearner: AppDataContextValue['addLearner'] = useCallback((payload) => {
    const newLearner: Learner = {
      ...payload,
      id: `lrn-${Date.now()}`,
      enrollmentCode: `FG-26${Math.floor(110 + Math.random() * 880)}`,
      skills: [
        { skill: 'Steering', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Braking', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Clutch', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Gear shifting', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Turning', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Reverse parking', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Hill start', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Traffic awareness', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
        { skill: 'Road signs', rating: 'Not Assessed', score: 0, lastUpdated: payload.enrollmentDate },
      ],
      documents: payload.documents ?? [],
      practiceTests: [],
    };
    setLearners((prev) => [newLearner, ...prev]);
    return newLearner;
  }, []);

  const updateLearner = useCallback((id: string, patch: Partial<Learner>) => {
    setLearners((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }, []);

  const addLearnerDocument: AppDataContextValue['addLearnerDocument'] = useCallback(
    (learnerId, doc) => {
      const nextDoc: LearnerDocument = {
        ...doc,
        id: `doc-${Date.now()}`,
        uploadedAt: '2026-12-26',
      };
      setLearners((prev) =>
        prev.map((l) => (l.id === learnerId ? { ...l, documents: [nextDoc, ...l.documents] } : l))
      );
    },
    []
  );

  const updateLearnerDocumentStatus: AppDataContextValue['updateLearnerDocumentStatus'] = useCallback(
    (learnerId, docId, status) => {
      setLearners((prev) =>
        prev.map((l) =>
          l.id === learnerId
            ? {
                ...l,
                documents: l.documents.map((d) => (d.id === docId ? { ...d, status } : d)),
              }
            : l
        )
      );
    },
    []
  );

  const updateLearnerSkill: AppDataContextValue['updateLearnerSkill'] = useCallback(
    (learnerId, skillName, rating, score, note) => {
      setLearners((prev) =>
        prev.map((l) => {
          if (l.id !== learnerId) return l;
          return {
            ...l,
            skills: l.skills.map((s) =>
              s.skill === skillName
                ? { ...s, rating, score, lastUpdated: '2026-12-26', instructorNote: note ?? s.instructorNote }
                : s
            ),
          };
        })
      );
      setLogbookEvents((prev) => [
        {
          id: `log-${Date.now()}`,
          learnerId,
          date: '2026-12-26',
          time: '13:15',
          category: 'Assessment',
          title: `Skill Assessed: ${skillName}`,
          description: `${skillName} rated "${rating}" (${score}/100). ${note ?? ''}`.trim(),
          actor: 'Instructor',
        },
        ...prev,
      ]);
    },
    []
  );

  const addEnquiry: AppDataContextValue['addEnquiry'] = useCallback((payload) => {
    const newEnq: Enquiry = {
      ...payload,
      id: `enq-${Date.now()}`,
      createdAt: '2026-12-26',
      followUps: [
        {
          id: `fu-${Date.now()}`,
          date: '2026-12-26',
          note: `Enquiry captured via ${payload.source}.`,
          by: payload.assignedStaff,
        },
      ],
    };
    setEnquiries((prev) => [newEnq, ...prev]);
    return newEnq;
  }, []);

  const updateEnquiry = useCallback((id: string, patch: Partial<Enquiry>) => {
    setEnquiries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);

  const updateEnquiryStatus = useCallback(
    (id: string, status: EnquiryStatus, note?: string, nextFollowUp?: string) => {
      setEnquiries((prev) =>
        prev.map((e) => {
          if (e.id !== id) return e;
          const followUps = note
            ? [
                { id: `fu-${Date.now()}`, date: '2026-12-26', note, by: e.assignedStaff },
                ...e.followUps,
              ]
            : e.followUps;
          return {
            ...e,
            status,
            nextFollowUp: nextFollowUp ?? e.nextFollowUp,
            followUps,
          };
        })
      );
    },
    []
  );

  const bookEnquiryTrial: AppDataContextValue['bookEnquiryTrial'] = useCallback(
    (enquiryId, input) => {
      const enq = enquiries.find((e) => e.id === enquiryId);
      const inst = instructors.find((i) => i.id === input.instructorId);
      const veh = vehicles.find((v) => v.id === input.vehicleId);
      if (!enq || !inst || !veh) {
        return { ok: false, error: 'Select a valid instructor and vehicle for the trial.' };
      }
      if (veh.status === 'Breakdown' || veh.status === 'Maintenance' || veh.status === 'Inactive') {
        return { ok: false, error: `${veh.name} is currently ${veh.status} and cannot be used for trials.` };
      }
      const [rawStart, rawEnd] = input.slot.split(/[–-]/).map((s) => s.trim());
      if (rawStart && rawEnd) {
        const conflict = bookings.find(
          (b) =>
            b.date === input.date &&
            b.status !== 'Cancelled' &&
            (b.instructorId === inst.id || b.vehicleId === veh.id) &&
            hasTimeOverlap(b.startTime, b.endTime, rawStart, rawEnd)
        );
        if (conflict) {
          return {
            ok: false,
            error: `Resource conflict: ${conflict.instructorName} / ${conflict.vehicleName} already booked ${conflict.startTime}–${conflict.endTime}.`,
          };
        }
      }

      let updatedEnq: Enquiry | undefined;
      setEnquiries((prev) =>
        prev.map((e) => {
          if (e.id !== enquiryId) return e;
          updatedEnq = {
            ...e,
            status: 'Trial Scheduled',
            trialBookingDate: input.date,
            trialSlot: input.slot,
            trialInstructorId: inst.id,
            trialInstructorName: inst.name,
            trialVehicleId: veh.id,
            trialVehicleName: veh.name,
            nextFollowUp: input.date,
            followUps: [
              {
                id: `fu-${Date.now()}`,
                date: '2026-12-26',
                note: `Trial booked on ${input.date} (${input.slot}) with ${inst.name} on ${veh.name}.${input.note ? ` ${input.note}` : ''}`,
                by: e.assignedStaff,
              },
              ...e.followUps,
            ],
          };
          return updatedEnq;
        })
      );

      return { ok: true, data: updatedEnq };
    },
    [bookings, enquiries, instructors, vehicles]
  );

  const convertEnquiryToLearner: AppDataContextValue['convertEnquiryToLearner'] = useCallback(
    (enquiryId, instructorIdOrInput, initialPaymentArg = 0) => {
      const enq = enquiries.find((e) => e.id === enquiryId);
      if (!enq) return { ok: false, error: 'Enquiry not found.' };
      if (enq.status === 'Enrolled' || enq.convertedLearnerId || learners.some((l) => l.convertedFromEnquiryId === enquiryId)) {
        return { ok: false, error: 'This enquiry has already been converted into a learner record.' };
      }

      const opts: ConvertEnquiryInput =
        typeof instructorIdOrInput === 'string'
          ? { instructorId: instructorIdOrInput, initialPayment: initialPaymentArg }
          : instructorIdOrInput;

      const duplicatePhoneMatch = learners.find(
        (l) => normalizePhone(l.phone) === normalizePhone(enq.phone)
      );
      if (duplicatePhoneMatch && !opts.allowDuplicatePhone) {
        return {
          ok: false,
          error: `A learner (${duplicatePhoneMatch.name}, ${duplicatePhoneMatch.enrollmentCode}) already uses phone ${enq.phone}. Confirm shared/family phone to proceed.`,
        };
      }

      const course = courses.find((c) => c.id === (opts.courseId ?? enq.desiredCourseId)) ?? courses[0];
      const instructor = instructors.find((i) => i.id === opts.instructorId) ?? instructors[0];
      const paid = Math.min(course.fee, Math.max(0, opts.initialPayment ?? 0));

      const created = addLearner({
        name: enq.name,
        dateOfBirth: opts.dateOfBirth || '2002-01-01',
        phone: enq.phone,
        email: enq.email,
        address: opts.address || enq.address,
        pickupAddress: opts.pickupAddress || enq.pickupArea,
        emergencyContact: opts.emergencyContact || enq.phone,
        courseId: course.id,
        courseName: course.name,
        enrollmentDate: '2026-12-26',
        purchasedCredits: course.totalLessons,
        reservedCredits: 0,
        completedLessons: 0,
        forfeitedCredits: 0,
        totalLessons: course.totalLessons,
        progressPercent: 0,
        totalFee: course.fee,
        amountPaid: paid,
        paymentStatus: paid >= course.fee ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid',
        status: paid > 0 ? 'Active' : 'Awaiting Activation',
        assignedInstructorId: instructor.id,
        assignedInstructorName: instructor.name,
        preferredVehicleType: opts.vehiclePreference ?? enq.preferredVehicle ?? course.vehicleType,
        femaleInstructorPreferred: enq.femaleInstructorPreferred,
        licenceStatus: enq.hasLearnersLicence ? 'LL Issued' : 'Documents Pending',
        convertedFromEnquiryId: enq.id,
      });

      setEnquiries((prev) =>
        prev.map((e) =>
          e.id === enquiryId
            ? {
                ...e,
                status: 'Enrolled',
                convertedLearnerId: created.id,
                followUps: [
                  {
                    id: `fu-${Date.now()}`,
                    date: '2026-12-26',
                    note: `Converted to learner ${created.enrollmentCode} (${course.name}).`,
                    by: e.assignedStaff,
                  },
                  ...e.followUps,
                ],
              }
            : e
        )
      );

      if (paid > 0) {
        setPayments((prev) => [
          {
            id: `pay-${Date.now()}`,
            invoiceNumber: `INV-2026-${Math.floor(1070 + Math.random() * 900)}`,
            learnerId: created.id,
            learnerName: created.name,
            courseName: created.courseName,
            totalFee: course.fee,
            amountPaid: paid,
            paymentAmount: paid,
            remainingBalance: course.fee - paid,
            method: 'UPI',
            referenceId: `UPI-${Date.now().toString().slice(-8)}`,
            date: '2026-12-26',
            status: paid >= course.fee ? 'Paid' : 'Partially Paid',
            collectedBy: enq.assignedStaff,
          },
          ...prev,
        ]);
      }

      return { ok: true, data: created };
    },
    [addLearner, courses, enquiries, instructors, learners]
  );

  const addCourse: AppDataContextValue['addCourse'] = useCallback((payload) => {
    const newCourse: Course = { ...payload, id: `crs-${Date.now()}`, enrolledCount: 0 };
    setCourses((prev) => [newCourse, ...prev]);
    return newCourse;
  }, []);

  const updateCourse = useCallback((id: string, patch: Partial<Course>) => {
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const addInstructor: AppDataContextValue['addInstructor'] = useCallback((payload) => {
    const inst: Instructor = {
      ...payload,
      id: `inst-${Date.now()}`,
      assignedLearnersCount: 0,
      rating: 4.8,
      utilizationPercent: 0,
      leaves: [],
    };
    setInstructors((prev) => [inst, ...prev]);
    return inst;
  }, []);

  const updateInstructorAvailability = useCallback(
    (instructorId: string, availability: Instructor['weeklyAvailability']) => {
      setInstructors((prev) =>
        prev.map((inst) => (inst.id === instructorId ? { ...inst, weeklyAvailability: availability } : inst))
      );
    },
    []
  );

  const addInstructorLeave = useCallback(
    (instructorId: string, startDate: string, endDate: string, reason: string) => {
      setInstructors((prev) =>
        prev.map((inst) =>
          inst.id === instructorId
            ? {
                ...inst,
                leaves: [
                  { id: `lv-${Date.now()}`, startDate, endDate, reason, status: 'Approved' },
                  ...inst.leaves,
                ],
              }
            : inst
        )
      );
    },
    []
  );

  const addVehicle: AppDataContextValue['addVehicle'] = useCallback((payload) => {
    const veh: Vehicle = {
      ...payload,
      id: `veh-${Date.now()}`,
      monthlyExpense: 0,
      utilizationPercent: 0,
      maintenanceHistory: [],
      breakdownHistory: [],
    };
    setVehicles((prev) => [veh, ...prev]);
    return veh;
  }, []);

  const updateVehicleStatus = useCallback((vehicleId: string, status: VehicleStatus) => {
    setVehicles((prev) => prev.map((v) => (v.id === vehicleId ? { ...v, status } : v)));
  }, []);

  const reportVehicleBreakdown = useCallback(
    (vehicleId: string, bookingId: string | undefined, issue: string) => {
      setVehicles((prev) =>
        prev.map((v) =>
          v.id === vehicleId
            ? {
                ...v,
                status: 'Breakdown',
                breakdownHistory: [
                  {
                    id: `bd-${Date.now()}`,
                    date: '2026-12-26',
                    time: '13:15',
                    issue,
                    affectedLessonId: bookingId,
                    resolved: false,
                    downtimeHours: 0,
                  },
                  ...v.breakdownHistory,
                ],
              }
            : v
        )
      );
      if (bookingId) {
        setBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId
              ? { ...b, status: 'Breakdown Interrupted', instructorFeedback: issue }
              : b
          )
        );
      }
      setNotifications((prev) => [
        {
          id: `ntf-${Date.now()}`,
          title: 'Breakdown Alert Logged',
          message: `Vehicle marked Breakdown: ${issue}`,
          category: 'Breakdown',
          timestamp: 'Just now',
          read: false,
          targetRoute: '/vehicle-replacement',
        },
        ...prev,
      ]);
    },
    []
  );

  const createBooking: AppDataContextValue['createBooking'] = useCallback(
    (input) => {
      const learner = learners.find((l) => l.id === input.learnerId);
      const instructor = instructors.find((i) => i.id === input.instructorId);
      const vehicle = vehicles.find((v) => v.id === input.vehicleId);

      if (!learner || !instructor || !vehicle) {
        return { ok: false, error: 'Selected learner, instructor, or vehicle is invalid.' };
      }
      if (learner.status === 'Frozen') {
        return { ok: false, error: `${learner.name}'s enrollment is Frozen. Resume course before booking.` };
      }
      const availableCredits =
        learner.purchasedCredits - learner.completedLessons - learner.reservedCredits - learner.forfeitedCredits;
      if (availableCredits <= 0 && input.lessonType === 'Practical') {
        return { ok: false, error: `${learner.name} has 0 remaining practical lesson credits.` };
      }
      if (vehicle.status === 'Breakdown' || vehicle.status === 'Maintenance' || vehicle.status === 'Inactive') {
        return { ok: false, error: `${vehicle.name} is currently marked ${vehicle.status} and cannot be booked.` };
      }
      if (instructor.status !== 'Active') {
        return { ok: false, error: `${instructor.name} is currently ${instructor.status}.` };
      }

      const activeSameDay = bookings.filter(
        (b) => b.date === input.date && b.status !== 'Cancelled'
      );
      const instructorConflict = activeSameDay.find(
        (b) =>
          b.instructorId === input.instructorId &&
          hasTimeOverlap(b.startTime, b.endTime, input.startTime, input.endTime)
      );
      if (instructorConflict) {
        return {
          ok: false,
          error: `Conflict: ${instructor.name} already has a lesson (${instructorConflict.startTime}–${instructorConflict.endTime}).`,
        };
      }
      const vehicleConflict = activeSameDay.find(
        (b) =>
          b.vehicleId === input.vehicleId &&
          hasTimeOverlap(b.startTime, b.endTime, input.startTime, input.endTime)
      );
      if (vehicleConflict) {
        return {
          ok: false,
          error: `Conflict: ${vehicle.name} is already booked (${vehicleConflict.startTime}–${vehicleConflict.endTime}).`,
        };
      }
      const learnerConflict = activeSameDay.find(
        (b) =>
          b.learnerId === input.learnerId &&
          hasTimeOverlap(b.startTime, b.endTime, input.startTime, input.endTime)
      );
      if (learnerConflict) {
        return {
          ok: false,
          error: `Conflict: ${learner.name} already has a session at ${learnerConflict.startTime}–${learnerConflict.endTime}.`,
        };
      }

      const newBooking: Booking = {
        id: `bkg-${Date.now()}`,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        learnerId: learner.id,
        learnerName: learner.name,
        instructorId: instructor.id,
        instructorName: instructor.name,
        vehicleId: vehicle.id,
        vehicleName: vehicle.name,
        vehicleReg: vehicle.registrationNumber,
        courseName: learner.courseName,
        lessonType: input.lessonType,
        lessonNumber: learner.completedLessons + learner.reservedCredits + 1,
        status: 'Scheduled',
        attendance: 'Pending',
      };

      setBookings((prev) => [newBooking, ...prev]);
      setLearners((prev) =>
        prev.map((l) =>
          l.id === learner.id ? { ...l, reservedCredits: l.reservedCredits + 1 } : l
        )
      );
      return { ok: true, data: newBooking };
    },
    [bookings, instructors, learners, vehicles]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, status: BookingStatus, feedback?: string, deliveredMinutes?: number) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status,
                attendance: status === 'Completed' ? 'Present' : status === 'Cancelled' ? 'Absent' : b.attendance,
                instructorFeedback: feedback ?? b.instructorFeedback,
                deliveredMinutes: deliveredMinutes ?? b.deliveredMinutes ?? (status === 'Completed' ? 45 : undefined),
              }
            : b
        )
      );

      if (status === 'Completed' && target.status !== 'Completed') {
        setLearners((prev) =>
          prev.map((l) => {
            if (l.id !== target.learnerId) return l;
            const nextCompleted = Math.min(l.totalLessons, l.completedLessons + 1);
            const nextReserved = Math.max(0, l.reservedCredits - 1);
            return {
              ...l,
              completedLessons: nextCompleted,
              reservedCredits: nextReserved,
              progressPercent: Math.round((nextCompleted / l.totalLessons) * 100),
            };
          })
        );
        setLogbookEvents((prev) => [
          {
            id: `log-${Date.now()}`,
            learnerId: target.learnerId,
            date: target.date,
            time: target.endTime,
            category: 'Lesson',
            title: `Lesson #${target.lessonNumber} Completed`,
            description: feedback || `Completed on ${target.vehicleName}.`,
            actor: target.instructorName,
            meta: '1 credit consumed',
          },
          ...prev,
        ]);
      } else if (status === 'Cancelled' && target.status === 'Scheduled') {
        setLearners((prev) =>
          prev.map((l) =>
            l.id === target.learnerId
              ? { ...l, reservedCredits: Math.max(0, l.reservedCredits - 1) }
              : l
          )
        );
      }
    },
    [bookings]
  );

  const rescheduleBooking: AppDataContextValue['rescheduleBooking'] = useCallback(
    (bookingId, date, startTime, endTime) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return { ok: false, error: 'Booking not found.' };
      const conflict = bookings.find(
        (b) =>
          b.id !== bookingId &&
          b.date === date &&
          b.status !== 'Cancelled' &&
          (b.instructorId === target.instructorId || b.vehicleId === target.vehicleId) &&
          hasTimeOverlap(b.startTime, b.endTime, startTime, endTime)
      );
      if (conflict) {
        return {
          ok: false,
          error: `Overlap with ${conflict.learnerName} (${conflict.startTime}–${conflict.endTime}).`,
        };
      }
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, date, startTime, endTime } : b))
      );
      return { ok: true };
    },
    [bookings]
  );

  const replaceBookingVehicle: AppDataContextValue['replaceBookingVehicle'] = useCallback(
    (bookingId, replacementVehicleId, reason) => {
      const booking = bookings.find((b) => b.id === bookingId);
      const replacement = vehicles.find((v) => v.id === replacementVehicleId);
      if (!booking || !replacement) return { ok: false, error: 'Invalid booking or replacement vehicle.' };
      if (replacement.status === 'Breakdown' || replacement.status === 'Maintenance') {
        return { ok: false, error: `${replacement.name} is not roadworthy (${replacement.status}).` };
      }
      const conflict = bookings.find(
        (b) =>
          b.id !== bookingId &&
          b.date === booking.date &&
          b.status !== 'Cancelled' &&
          b.vehicleId === replacementVehicleId &&
          hasTimeOverlap(b.startTime, b.endTime, booking.startTime, booking.endTime)
      );
      if (conflict) {
        return {
          ok: false,
          error: `${replacement.name} is already assigned during ${booking.startTime}–${booking.endTime}.`,
        };
      }

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                replacedFromVehicleId: b.vehicleId,
                replacedFromVehicleName: b.vehicleName,
                vehicleId: replacement.id,
                vehicleName: replacement.name,
                vehicleReg: replacement.registrationNumber,
                replacementReason: reason,
                status: 'Scheduled',
              }
            : b
        )
      );
      setVehicles((prev) =>
        prev.map((v) => {
          if (v.id === replacement.id) return { ...v, status: 'Booked' };
          if (v.id === booking.vehicleId) {
            return {
              ...v,
              breakdownHistory: v.breakdownHistory.map((bd) =>
                bd.affectedLessonId === bookingId
                  ? { ...bd, replacementVehicleId: replacement.id, resolved: true }
                  : bd
              ),
            };
          }
          return v;
        })
      );
      setLogbookEvents((prev) => [
        {
          id: `log-${Date.now()}`,
          learnerId: booking.learnerId,
          date: booking.date,
          time: booking.startTime,
          category: 'Replacement',
          title: 'Vehicle Replaced Without Extra Charge',
          description: `Swapped from ${booking.vehicleName} to ${replacement.name}. Reason: ${reason}. Same lesson credit preserved.`,
          actor: 'Operations Desk',
        },
        ...prev,
      ]);
      return { ok: true };
    },
    [bookings, vehicles]
  );

  const updateLicenceCase = useCallback((id: string, patch: Partial<LicenceCase>) => {
    setLicences((prev) => prev.map((lc) => (lc.id === id ? { ...lc, ...patch } : lc)));
  }, []);

  const submitFreezeRequest: AppDataContextValue['submitFreezeRequest'] = useCallback(
    (learnerId, startDate, expectedResumeDate, reason) => {
      const learner = learners.find((l) => l.id === learnerId);
      if (!learner) return { ok: false, error: 'Learner not found.' };
      const preservedCredits = Math.max(
        0,
        learner.purchasedCredits - learner.completedLessons - learner.forfeitedCredits
      );
      const req: FreezeRequest = {
        id: `frz-${Date.now()}`,
        learnerId,
        learnerName: learner.name,
        courseName: learner.courseName,
        reason,
        startDate,
        expectedResumeDate,
        status: 'Pending Approval',
        enrollmentStatus: 'Freeze Requested',
        preservedCredits,
        requestedAt: '2026-12-26',
      };
      setFreezeRequests((prev) => [req, ...prev]);
      return { ok: true, data: req };
    },
    [learners]
  );

  const reviewFreezeRequest = useCallback(
    (requestId: string, decision: 'Approved' | 'Rejected' | 'Resumed', reviewer: string) => {
      const target = freezeRequests.find((f) => f.id === requestId);
      if (!target) return;

      setFreezeRequests((prev) =>
        prev.map((f) => {
          if (f.id !== requestId) return f;
          if (decision === 'Approved') {
            return { ...f, status: 'Approved', enrollmentStatus: 'Frozen', reviewedBy: reviewer };
          }
          if (decision === 'Resumed') {
            return {
              ...f,
              status: 'Resumed',
              enrollmentStatus: 'Active',
              actualResumeDate: '2026-12-26',
              reviewedBy: reviewer,
            };
          }
          return { ...f, status: 'Rejected', enrollmentStatus: 'Active', reviewedBy: reviewer };
        })
      );

      if (decision === 'Approved') {
        setLearners((prev) =>
          prev.map((l) =>
            l.id === target.learnerId ? { ...l, status: 'Frozen', reservedCredits: 0 } : l
          )
        );
        // Release future bookings when approved
        setBookings((prev) =>
          prev.map((b) =>
            b.learnerId === target.learnerId && b.status === 'Scheduled'
              ? { ...b, status: 'Cancelled', instructorFeedback: 'Released due to approved course freeze.' }
              : b
          )
        );
      } else if (decision === 'Resumed') {
        setLearners((prev) =>
          prev.map((l) => (l.id === target.learnerId ? { ...l, status: 'Active' } : l))
        );
      }
    },
    [freezeRequests]
  );

  const recordPayment: AppDataContextValue['recordPayment'] = useCallback(
    (learnerId, amount, method, referenceId, collectedBy) => {
      const learner = learners.find((l) => l.id === learnerId);
      if (!learner) return { ok: false, error: 'Learner not found.' };
      if (amount <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };

      const nextPaid = Math.min(learner.totalFee, learner.amountPaid + amount);
      const remaining = Math.max(0, learner.totalFee - nextPaid);
      const nextStatus = remaining === 0 ? 'Paid' : 'Partially Paid';

      const payment: Payment = {
        id: `pay-${Date.now()}`,
        invoiceNumber: `INV-2026-${Math.floor(1070 + Math.random() * 900)}`,
        learnerId,
        learnerName: learner.name,
        courseName: learner.courseName,
        totalFee: learner.totalFee,
        amountPaid: nextPaid,
        paymentAmount: amount,
        remainingBalance: remaining,
        method,
        referenceId: referenceId || `${method.toUpperCase()}-${Date.now().toString().slice(-6)}`,
        date: '2026-12-26',
        status: nextStatus,
        collectedBy,
      };

      setPayments((prev) => [payment, ...prev]);
      setLearners((prev) =>
        prev.map((l) =>
          l.id === learnerId
            ? {
                ...l,
                amountPaid: nextPaid,
                paymentStatus: nextStatus,
                status: l.status === 'Awaiting Activation' ? 'Active' : l.status,
              }
            : l
        )
      );
      return { ok: true, data: payment };
    },
    [learners]
  );

  const addExpense: AppDataContextValue['addExpense'] = useCallback((payload) => {
    const exp: Expense = { ...payload, id: `exp-${Date.now()}` };
    setExpenses((prev) => [exp, ...prev]);
    return exp;
  }, []);

  const generateShareLink: AppDataContextValue['generateShareLink'] = useCallback(
    (learnerId, expiryDays, includeSkills, includePracticeTests) => {
      const learner = learners.find((l) => l.id === learnerId) ?? learners[0];
      const exp = new Date('2026-12-26');
      exp.setDate(exp.getDate() + expiryDays);
      const link: ShareLink = {
        id: `shr-${Date.now()}`,
        learnerId: learner.id,
        learnerName: learner.name,
        courseName: learner.courseName,
        token: `fg_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36).slice(-4)}`,
        createdAt: '2026-12-26',
        expiresAt: exp.toISOString().slice(0, 10),
        active: true,
        includeSkills,
        includePracticeTests,
        viewCount: 0,
      };
      setShareLinks((prev) => [link, ...prev]);
      return link;
    },
    [learners]
  );

  const toggleShareLink = useCallback((id: string, active: boolean) => {
    setShareLinks((prev) => prev.map((s) => (s.id === id ? { ...s, active } : s)));
  }, []);

  const regenerateShareLink = useCallback(
    (id: string) => {
      let updated: ShareLink | undefined;
      setShareLinks((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          updated = {
            ...s,
            token: `fg_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36).slice(-4)}`,
            createdAt: '2026-12-26',
            active: true,
          };
          return updated;
        })
      );
      return updated;
    },
    []
  );

  const updateFraudAlert = useCallback(
    (id: string, status: FraudReviewStatus, note: string, reviewer: string) => {
      setFraudAlerts((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, reviewStatus: status, reviewerNote: note, reviewedBy: reviewer } : a
        )
      );
    },
    []
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  return (
    <AppDataContext.Provider
      value={{
        learners,
        enquiries,
        courses,
        instructors,
        vehicles,
        bookings,
        licences,
        freezeRequests,
        payments,
        expenses,
        shareLinks,
        fraudAlerts,
        logbookEvents,
        notifications,
        enrollments,
        phase2Loading,
        phase2Error,
        refreshPhase2Data,
        createEnquiryLive,
        updateEnquiryLive,
        updateEnquiryStatusLive,
        deleteEnquiryLive,
        convertEnquiryLive,
        createLearnerLive,
        updateLearnerLive,
        updateLearnerStatusLive,
        createCourseLive,
        updateCourseLive,
        updateCourseStatusLive,
        createEnrollmentLive,
        cancelEnrollmentLive,
        addLearner,
        updateLearner,
        addLearnerDocument,
        updateLearnerDocumentStatus,
        updateLearnerSkill,
        addEnquiry,
        updateEnquiry,
        updateEnquiryStatus,
        bookEnquiryTrial,
        convertEnquiryToLearner,
        addCourse,
        updateCourse,
        addInstructor,
        updateInstructorAvailability,
        addInstructorLeave,
        addVehicle,
        updateVehicleStatus,
        reportVehicleBreakdown,
        createBooking,
        updateBookingStatus,
        rescheduleBooking,
        replaceBookingVehicle,
        updateLicenceCase,
        submitFreezeRequest,
        reviewFreezeRequest,
        recordPayment,
        addExpense,
        generateShareLink,
        toggleShareLink,
        regenerateShareLink,
        updateFraudAlert,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used within AppDataProvider');
  }
  return ctx;
}
