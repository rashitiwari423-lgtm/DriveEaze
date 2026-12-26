import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMinutesToTime,
  canActorApproveFreeze,
  canActorCorrectLessonReport,
  canActorManageLicences,
  canActorManagePayments,
  canActorModifyLesson,
  canActorRefundPayment,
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
  canViewLearnerLogbook,
  checkCourseVehicleCompatibility,
  checkInstructorVehicleQualification,
  computeConfigurableExpiryState,
  computeCourseEffectiveFee,
  computeCourseWiseRevenue,
  computeLearnerFinance,
  computeLearnerLogbookStats,
  computeLicenceDashboardMetrics,
  computeLicenceExpiryState,
  computeOverallSkillProgress,
  computePaymentDashboardMetrics,
  computePaymentMethodBreakdown,
  computeRevenueSummary,
  computeSkillProficiencySummary,
  computeVehicleExpensesSummary,
  DEFAULT_EXPIRY_THRESHOLDS,
  DEFAULT_FREEZE_POLICY,
  DEFAULT_INVOICE_TAX,
  doesRtoSupportClasses,
  findConflictingBookingsForLeave,
  findDuplicatePhoneRecord,
  formatCourseFee,
  formatCurrency,
  generateBookingCode,
  generateInstructorCode,
  generateLearnerCode,
  evaluateReplacementCandidates,
  generateVehicleCode,
  getAccessibleLearners,
  getAccessibleLicenceApplications,
  getAccessiblePaymentReminders,
  getAccessiblePayments,
  getAccessibleRtoAppointments,
  getAffectedUpcomingBookings,
  getBookingReplacementHistory,
  getCompatibleReplacements,
  getCourseEnrollmentBreakdown,
  getFollowUpUrgency,
  getLearnerLessonTimeline,
  getUpcomingBookingsDuringFreeze,
  getVehicleDocumentAlerts,
  hasAvailabilitySlotOverlap,
  hasBookingConflict,
  hasPendingMaintenance,
  isCourseActive,
  isDuplicateApplicationNumber,
  isInstructorAvailableForSlot,
  isPendingLessonReport,
  isValidPhone,
  isVehicleAvailableForSlot,
  isVehicleBookable,
  maskSensitiveIdentifier,
  normalizeLearnerSkills,
  normalizePhone,
  validateComprehensiveBooking,
  validateInstructorBookingAssignment,
  validateLicenceDates,
  validateVehicleBookingAssignment,
  validateVehicleReplacement,
  validateWeeklyAvailability,
} from './domain';
import type {
  Booking,
  Course,
  Expense,
  Instructor,
  Learner,
  LeaveRequest,
  LicenceApplication,
  Payment,
  RtoAppointment,
  SkillScore,
  Vehicle,
} from '../types';

const sampleBooking: Booking = {
  id: 'b1',
  learnerId: 'l1',
  instructorId: 'i1',
  vehicleId: 'v1',
  date: '2026-12-28',
  startTime: '09:00',
  endTime: '10:30',
  lessonType: 'Driving Lesson',
  status: 'Confirmed',
  attendance: 'Pending',
  pickupLocation: 'Main Branch',
};

test('hasBookingConflict detects instructor overlap', () => {
  const result = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '10:00',
    endTime: '11:00',
    instructorId: 'i1',
    vehicleId: 'v2',
  });
  assert.equal(result.hasConflict, true);
  assert.match(result.reason ?? '', /Instructor/);
});

test('hasBookingConflict detects vehicle overlap', () => {
  const result = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '09:30',
    endTime: '10:00',
    instructorId: 'i2',
    vehicleId: 'v1',
  });
  assert.equal(result.hasConflict, true);
  assert.match(result.reason ?? '', /Vehicle/);
});

test('hasBookingConflict allows adjacent non-overlapping slots and ignores cancelled bookings', () => {
  const adjacent = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '10:30',
    endTime: '11:30',
    instructorId: 'i1',
    vehicleId: 'v1',
  });
  assert.equal(adjacent.hasConflict, false);

  const cancelled: Booking = { ...sampleBooking, status: 'Cancelled' };
  const overlapWithCancelled = hasBookingConflict([cancelled], {
    date: '2026-12-28',
    startTime: '09:00',
    endTime: '10:30',
    instructorId: 'i1',
    vehicleId: 'v1',
  });
  assert.equal(overlapWithCancelled.hasConflict, false);
});

test('computeLicenceExpiryState classifies expired, critical, warning, and valid', () => {
  assert.equal(computeLicenceExpiryState('2026-12-20', '2026-12-25').status, 'expired');
  assert.equal(computeLicenceExpiryState('2026-12-30', '2026-12-25').status, 'critical');
  assert.equal(computeLicenceExpiryState('2027-01-15', '2026-12-25').status, 'warning');
  assert.equal(computeLicenceExpiryState('2027-06-01', '2026-12-25').status, 'valid');
});

test('computeLearnerFinance computes paid, pending, and balance', () => {
  const payments: Payment[] = [
    { id: 'p1', invoiceNumber: 'INV-1', learnerId: 'l1', courseId: 'c1', amount: 400, date: '2026-12-01', method: 'UPI', status: 'Paid', reference: 'REF1' },
    { id: 'p2', invoiceNumber: 'INV-2', learnerId: 'l1', courseId: 'c1', amount: 200, date: '2026-12-10', dueDate: '2027-01-10', method: 'Card', status: 'Pending', reference: 'REF2' },
    { id: 'p3', invoiceNumber: 'INV-3', learnerId: 'l1', courseId: 'c1', amount: 100, date: '2026-12-11', method: 'Cash', status: 'Refunded', reference: 'REF3' },
  ];
  const fin = computeLearnerFinance(payments, 'l1', 800, { referenceDateIso: '2026-12-25' });
  assert.equal(fin.paid, 400);
  assert.equal(fin.pending, 200);
  assert.equal(fin.balance, 400);
  assert.equal(fin.status, 'Partially Paid');
});

test('getCompatibleReplacements prioritizes exact transmission match and excludes unavailable vehicles', () => {
  const baseVehicle = (overrides: Partial<Vehicle>): Vehicle => ({
    id: 'v0',
    name: 'Test',
    make: 'Toyota',
    model: 'Corolla',
    year: 2024,
    registrationNumber: 'ABC-123',
    transmission: 'Automatic',
    fuelType: 'Hybrid',
    mileageKm: 10000,
    status: 'Available',
    insuranceExpiry: '2027-05-01',
    nextServiceDue: '2027-02-01',
    lastServiceKm: 8000,
    dualControls: true,
    documents: [],
    maintenanceHistory: [],
    breakdownHistory: [],
    ...overrides,
  });

  const original = baseVehicle({ id: 'v1', transmission: 'Automatic', status: 'Breakdown' });
  const manualAvail = baseVehicle({ id: 'v2', transmission: 'Manual', status: 'Available' });
  const autoAvail = baseVehicle({ id: 'v3', transmission: 'Automatic', status: 'Available' });
  const maint = baseVehicle({ id: 'v4', transmission: 'Automatic', status: 'Maintenance' });

  const candidates = getCompatibleReplacements([original, manualAvail, autoAvail, maint], original);
  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].vehicle.id, 'v3');
  assert.equal(candidates[0].compatibility, 'Exact Match');
  assert.equal(candidates[1].vehicle.id, 'v2');
  assert.equal(candidates[1].compatibility, 'Compatible');
});

test('computeOverallSkillProgress and computeRevenueSummary calculate accurately', () => {
  const skills: SkillScore[] = [
    { skill: 'Steering', score: 80, notes: '', updatedAt: '2026-12-20' },
    { skill: 'Braking', score: 60, notes: '', updatedAt: '2026-12-20' },
  ];
  assert.equal(computeOverallSkillProgress(skills), 70);

  const payments: Payment[] = [
    { id: 'p1', invoiceNumber: 'INV-1', learnerId: 'l1', courseId: 'c1', amount: 1200, date: '2026-12-01', method: 'Card', status: 'Paid', reference: 'R1' },
    { id: 'p2', invoiceNumber: 'INV-2', learnerId: 'l2', courseId: 'c1', amount: 300, date: '2026-12-02', method: 'UPI', status: 'Pending', reference: 'R2' },
  ];
  const expenses: Expense[] = [
    { id: 'e1', date: '2026-12-05', category: 'Fuel', description: 'Fuel refill', amount: 250, paymentMethod: 'Card', vendor: 'Shell' },
  ];
  const rev = computeRevenueSummary(payments, expenses);
  assert.equal(rev.totalRevenue, 1200);
  assert.equal(rev.pendingPayments, 300);
  assert.equal(rev.totalExpenses, 250);
  assert.equal(rev.netProfit, 950);
});

test('normalizePhone and isValidPhone handle formatted numbers', () => {
  assert.equal(normalizePhone('+1 (555) 812-3044'), '15558123044');
  assert.equal(isValidPhone('+1 (555) 812-3044'), true);
  assert.equal(isValidPhone('12345'), false);
});

test('findDuplicatePhoneRecord matches formatted duplicates and respects excludeId', () => {
  const records = [
    { id: 'l-1', name: 'Emily White', phone: '+1 (555) 709-3312' },
    { id: 'l-2', name: 'James Peterson', phone: '+1 (555) 218-6490' },
  ];
  assert.equal(findDuplicatePhoneRecord('1-555-709-3312', records)?.id, 'l-1');
  assert.equal(findDuplicatePhoneRecord('1-555-709-3312', records, 'l-1'), null);
  assert.equal(findDuplicatePhoneRecord('1-555-999-8888', records), null);
});

test('canConvertEnquiry blocks already-converted, Enrolled, and duplicate-phone leads', () => {
  const learners = [
    { id: 'l-1', name: 'Emily White', phone: '+1 (555) 709-3312', sourceEnquiryId: 'enq-99' },
  ];

  // Already converted by ID
  const byId = canConvertEnquiry(
    { id: 'enq-1', phone: '+1 (555) 111-2222', status: 'Enrolled', convertedLearnerId: 'l-1' },
    learners,
  );
  assert.equal(byId.allowed, false);
  assert.equal(byId.existingLearnerId, 'l-1');

  // Linked via sourceEnquiryId
  const bySource = canConvertEnquiry(
    { id: 'enq-99', phone: '+1 (555) 111-2222', status: 'Contacted' },
    learners,
  );
  assert.equal(bySource.allowed, false);

  // Duplicate phone
  const dup = canConvertEnquiry(
    { id: 'enq-2', phone: '15557093312', status: 'Trial Completed' },
    learners,
  );
  assert.equal(dup.allowed, false);
  assert.equal(dup.existingLearnerId, 'l-1');

  // Valid new lead
  const ok = canConvertEnquiry(
    { id: 'enq-3', phone: '+1 (555) 493-1182', status: 'Trial Completed' },
    learners,
  );
  assert.equal(ok.allowed, true);
});

test('generateLearnerCode increments sequentially and getFollowUpUrgency classifies dates', () => {
  assert.equal(
    generateLearnerCode([{ learnerCode: 'LRN-1001' }, { learnerCode: 'LRN-1007' }]),
    'LRN-1008',
  );
  assert.equal(getFollowUpUrgency('2026-12-20', '2026-12-25'), 'overdue');
  assert.equal(getFollowUpUrgency('2026-12-25', '2026-12-25'), 'today');
  assert.equal(getFollowUpUrgency('2026-12-28', '2026-12-25'), 'upcoming');
  assert.equal(getFollowUpUrgency(undefined, '2026-12-25'), 'none');
});

test('formatCourseFee formats INR packages and per-lesson refresher rates', () => {
  assert.equal(formatCourseFee(3500, { currency: 'INR', pricingType: 'Package' }), '₹3,500');
  assert.equal(formatCourseFee(10500, { currency: 'INR', pricingType: 'Package' }), '₹10,500');
  assert.equal(formatCourseFee(700, { currency: 'INR', pricingType: 'Per Lesson' }), '₹700 / lesson');
});

test('canEnrollInCourse blocks inactive, paused, and archived courses', () => {
  assert.equal(isCourseActive({ status: 'Active' }), true);
  assert.equal(canEnrollInCourse({ name: 'Car Learner', status: 'Active' }).allowed, true);
  const blocked = canEnrollInCourse({ name: 'EV Dual-Control', status: 'Inactive' });
  assert.equal(blocked.allowed, false);
  assert.match(blocked.reason ?? '', /Inactive/);
});

test('canDeleteCourse prevents deletion when active or frozen enrollments exist', () => {
  const learners = [
    { courseId: 'c-car', courseStatus: 'Active' as const },
    { courseId: 'c-car', courseStatus: 'Completed' as const },
    { courseId: 'c-ref', courseStatus: 'Completed' as const },
    { courseId: 'c-frz', courseStatus: 'Frozen' as const },
  ];
  assert.deepEqual(getCourseEnrollmentBreakdown('c-car', learners), {
    total: 2,
    active: 1,
    completed: 1,
    frozen: 0,
  });
  assert.equal(canDeleteCourse('c-car', learners).allowed, false);
  assert.equal(canDeleteCourse('c-frz', learners).allowed, false);
  assert.equal(canDeleteCourse('c-ref', learners).allowed, true);
});

test('computeCourseEffectiveFee preserves learner agreed fee snapshot when course price changes', () => {
  const updatedCourse = { fee: 9000 };
  assert.equal(computeCourseEffectiveFee(updatedCourse, { agreedCourseFee: 7500 }), 7500);
  assert.equal(computeCourseEffectiveFee(updatedCourse, {}), 9000);
});

const sampleInstructor: Instructor = {
  id: 'i-test',
  instructorCode: 'INS-1004',
  name: 'Test Coach',
  email: 'coach@driveeaze.edu',
  phone: '+91 98765 43210',
  experienceYears: 6,
  rating: 4.8,
  vehicleSkills: ['Automatic', 'Two-Wheeler'],
  licenseId: 'INS-99100',
  status: 'Active',
  assignedVehicleId: 'v-auto',
  bio: 'Certified instructor',
  workingHours: [
    {
      day: 'Monday',
      enabled: true,
      start: '08:00',
      end: '18:00',
      slots: [
        { id: 's1', start: '08:00', end: '12:00' },
        { id: 's2', start: '14:00', end: '18:00' },
      ],
    },
    { day: 'Sunday', enabled: false, start: '09:00', end: '13:00' },
  ],
  blockedSlots: [
    { id: 'b1', date: '2026-12-28', startTime: '09:00', endTime: '10:00', reason: 'Doctor' },
  ],
};

test('generateInstructorCode increments sequentially', () => {
  assert.equal(generateInstructorCode([]), 'INS-1001');
  assert.equal(
    generateInstructorCode([{ instructorCode: 'INS-1002' }, { instructorCode: 'INS-1005' }]),
    'INS-1006',
  );
});

test('hasAvailabilitySlotOverlap and validateWeeklyAvailability reject overlapping shifts', () => {
  const slots = [
    { id: 's1', start: '08:00', end: '12:00' },
    { id: 's2', start: '14:00', end: '18:00' },
  ];
  assert.equal(hasAvailabilitySlotOverlap(slots, { start: '11:30', end: '13:00' }).hasOverlap, true);
  assert.equal(hasAvailabilitySlotOverlap(slots, { start: '12:00', end: '14:00' }).hasOverlap, false);
  const bad = validateWeeklyAvailability([
    {
      day: 'Monday',
      enabled: true,
      start: '08:00',
      end: '18:00',
      slots: [
        { id: 'a', start: '08:00', end: '13:00' },
        { id: 'b', start: '12:30', end: '16:00' },
      ],
    },
  ]);
  assert.equal(bad.valid, false);
  assert.match(bad.errors[0], /overlapping/i);
});

test('isInstructorAvailableForSlot enforces inactive status, leave, shifts, and blocked slots', () => {
  const approvedLeave: LeaveRequest[] = [
    {
      id: 'lv-t',
      instructorId: 'i-test',
      startDate: '2027-01-04',
      endDate: '2027-01-06',
      reason: 'Vacation',
      status: 'Approved',
    },
  ];
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2026-12-28', '10:00', '11:00', approvedLeave)
      .available,
    true,
  );
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2026-12-28', '09:30', '10:30', approvedLeave)
      .available,
    false,
  );
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2026-12-28', '12:30', '13:30', approvedLeave)
      .available,
    false,
  );
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2027-01-04', '10:00', '11:00', approvedLeave)
      .available,
    false,
  );
  assert.equal(
    isInstructorAvailableForSlot(
      { ...sampleInstructor, status: 'Inactive' },
      '2026-12-28',
      '10:00',
      '11:00',
      approvedLeave,
    ).available,
    false,
  );
});

test('checkInstructorVehicleQualification enforces transmission skills', () => {
  assert.equal(
    checkInstructorVehicleQualification(sampleInstructor, { name: 'Corolla', transmission: 'Automatic' })
      .qualified,
    true,
  );
  assert.equal(
    checkInstructorVehicleQualification(sampleInstructor, { name: 'Civic', transmission: 'Manual' })
      .qualified,
    false,
  );
});

test('findConflictingBookingsForLeave detects upcoming scheduled bookings and ignores cancelled/completed', () => {
  const list: Booking[] = [
    { ...sampleBooking, id: 'b1', instructorId: 'i-test', date: '2026-12-28', status: 'Confirmed' },
    { ...sampleBooking, id: 'b2', instructorId: 'i-test', date: '2026-12-29', status: 'Completed' },
    { ...sampleBooking, id: 'b3', instructorId: 'i-test', date: '2026-12-30', status: 'Cancelled' },
    { ...sampleBooking, id: 'b4', instructorId: 'i-other', date: '2026-12-28', status: 'Confirmed' },
  ];
  const conflicts = findConflictingBookingsForLeave(list, 'i-test', '2026-12-28', '2026-12-30');
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].id, 'b1');
});

test('validateInstructorBookingAssignment rejects mismatched qualification cleanly', () => {
  const manualVehicle = {
    id: 'v-man',
    name: 'Civic',
    transmission: 'Manual',
  } as Vehicle;
  const res = validateInstructorBookingAssignment(
    sampleInstructor,
    manualVehicle,
    {
      date: '2026-12-28',
      startTime: '10:00',
      endTime: '11:00',
      instructorId: 'i-test',
      vehicleId: 'v-man',
    },
    [],
    [],
  );
  assert.equal(res.hasConflict, true);
  assert.match(res.reason ?? '', /not qualified/i);
});

const sampleVehicle = (overrides: Partial<Vehicle> = {}): Vehicle => ({
  id: 'v-test',
  vehicleCode: 'VEH-1001',
  name: 'Toyota Corolla',
  make: 'Toyota',
  model: 'Corolla',
  year: 2024,
  registrationNumber: 'KA 01 AB 1234',
  vehicleType: 'Sedan',
  vehicleCategory: 'Car',
  transmission: 'Automatic',
  fuelType: 'Hybrid',
  mileageKm: 20000,
  status: 'Available',
  insuranceExpiry: '2027-06-01',
  nextServiceDue: '2027-02-01',
  lastServiceKm: 16000,
  dualControls: true,
  blockedSlots: [],
  documents: [],
  maintenanceHistory: [],
  breakdownHistory: [],
  ...overrides,
});

test('generateVehicleCode increments sequentially', () => {
  assert.equal(generateVehicleCode([]), 'VEH-1001');
  assert.equal(
    generateVehicleCode([{ vehicleCode: 'VEH-1002' }, { vehicleCode: 'VEH-1009' }]),
    'VEH-1010',
  );
});

test('isVehicleBookable blocks Maintenance, Breakdown, and Inactive vehicles', () => {
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Available' })).bookable, true);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Booked' })).bookable, true);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Maintenance' })).bookable, false);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Breakdown' })).bookable, false);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Inactive' })).bookable, false);
});

test('getVehicleDocumentAlerts flags expired and expiring-soon documents and deduplicates insurance', () => {
  const v = sampleVehicle({
    insuranceExpiry: '2026-12-20',
    fitnessCertificateExpiry: '2027-01-05',
    documents: [
      { id: 'd1', name: 'Insurance', type: 'Insurance', expiryDate: '2026-12-20', status: 'Expired' },
      { id: 'd2', name: 'PUC', type: 'Pollution (PUC)', expiryDate: '2027-01-10', status: 'Expiring Soon' },
      { id: 'd3', name: 'RC', type: 'Registration', expiryDate: '2028-05-01', status: 'Valid' },
    ],
  });
  const alerts = getVehicleDocumentAlerts(v, '2026-12-25');
  assert.equal(alerts.expired, 1);
  assert.equal(alerts.expiringSoon, 2);
  assert.equal(alerts.total, 3);
});

test('canDeleteVehicle prevents deleting vehicles with bookings, maintenance, breakdowns, or expenses', () => {
  const empty = sampleVehicle({ id: 'v-empty' });
  assert.equal(canDeleteVehicle(empty, [], []).allowed, true);

  const withBooking = canDeleteVehicle(empty, [{ vehicleId: 'v-empty' }], []);
  assert.equal(withBooking.allowed, false);

  const withOriginalSwap = canDeleteVehicle(empty, [{ vehicleId: 'v-other', originalVehicleId: 'v-empty' }], []);
  assert.equal(withOriginalSwap.allowed, false);

  const withExpense = canDeleteVehicle(empty, [], [{ vehicleId: 'v-empty' }]);
  assert.equal(withExpense.allowed, false);

  const withMaint = canDeleteVehicle(
    sampleVehicle({
      id: 'v-m',
      maintenanceHistory: [
        { id: 'm1', date: '2026-12-01', type: 'Routine Service', cost: 200, odometerKm: 10000, vendor: 'City Auto', notes: '' },
      ],
    }),
    [],
    [],
  );
  assert.equal(withMaint.allowed, false);
});

test('computeVehicleExpensesSummary totals expenses accurately by category', () => {
  const v = sampleVehicle({ id: 'v-exp' });
  const expenses: Expense[] = [
    { id: 'e1', date: '2026-12-01', category: 'Fuel', description: 'Refill', vehicleId: 'v-exp', amount: 120, paymentMethod: 'Card', vendor: 'Shell' },
    { id: 'e2', date: '2026-12-02', category: 'Maintenance', description: 'Service', vehicleId: 'v-exp', amount: 240, paymentMethod: 'Card', vendor: 'AutoCare' },
    { id: 'e3', date: '2026-12-03', category: 'Repairs', description: 'Clutch', vehicleId: 'v-exp', amount: 300, paymentMethod: 'UPI', vendor: 'Apex' },
    { id: 'e4', date: '2026-12-04', category: 'Insurance', description: 'Renewal', vehicleId: 'v-exp', amount: 400, paymentMethod: 'Card', vendor: 'AXA' },
    { id: 'e5', date: '2026-12-05', category: 'Fuel', description: 'Other car', vehicleId: 'v-other', amount: 999, paymentMethod: 'Card', vendor: 'BP' },
  ];
  const summary = computeVehicleExpensesSummary(v, expenses);
  assert.equal(summary.total, 1060);
  assert.equal(summary.byCategory.Fuel, 120);
  assert.equal(summary.byCategory.Maintenance, 240);
  assert.equal(summary.byCategory.Repairs, 300);
  assert.equal(summary.byCategory.Insurance, 400);
  assert.equal(summary.entries.length, 4);
});

test('isVehicleAvailableForSlot and validateVehicleBookingAssignment block blocked slots, maintenance, and overlap', () => {
  const vBlocked = sampleVehicle({
    id: 'v-blk',
    blockedSlots: [
      { id: 'bs1', date: '2026-12-28', startTime: '11:00', endTime: '13:00', reason: 'Brake inspection' },
    ],
  });
  assert.equal(isVehicleAvailableForSlot(vBlocked, '2026-12-28', '10:00', '11:00', []).available, true);
  assert.equal(isVehicleAvailableForSlot(vBlocked, '2026-12-28', '11:30', '12:30', []).available, false);

  const maintCheck = validateVehicleBookingAssignment(
    sampleInstructor,
    sampleVehicle({ id: 'v-m', status: 'Maintenance' }),
    { date: '2026-12-28', startTime: '10:00', endTime: '11:00', instructorId: 'i-test', vehicleId: 'v-m' },
    [],
    [],
  );
  assert.equal(maintCheck.hasConflict, true);
  assert.match(maintCheck.reason ?? '', /Maintenance/);

  const breakdownCheck = validateVehicleBookingAssignment(
    sampleInstructor,
    sampleVehicle({ id: 'v-b', status: 'Breakdown' }),
    { date: '2026-12-28', startTime: '10:00', endTime: '11:00', instructorId: 'i-test', vehicleId: 'v-b' },
    [],
    [],
  );
  assert.equal(breakdownCheck.hasConflict, true);
  assert.match(breakdownCheck.reason ?? '', /Breakdown/);
});

test('generateBookingCode and addMinutesToTime compute correctly', () => {
  assert.equal(generateBookingCode([]), 'BKG-1001');
  assert.equal(
    generateBookingCode([{ bookingCode: 'BKG-1004' }, { bookingCode: 'BKG-1018' }]),
    'BKG-1019',
  );
  assert.equal(addMinutesToTime('09:30', 90), '11:00');
  assert.equal(addMinutesToTime('14:15', 45), '15:00');
});

test('hasBookingConflict detects learner overlap when learnerId is provided', () => {
  const result = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '09:30',
    endTime: '10:00',
    instructorId: 'i2',
    vehicleId: 'v2',
    learnerId: 'l1',
  });
  assert.equal(result.hasConflict, true);
  assert.match(result.reason ?? '', /Learner/);
});

test('checkCourseVehicleCompatibility enforces Two-Wheeler vs Car and transmission matching', () => {
  const autoCourse = { name: 'Car Learner', vehicleType: 'Automatic' as const };
  const twCourse = { name: 'Two-Wheeler', vehicleType: 'Two-Wheeler' as const };
  const scooter = { name: 'Activa', vehicleCategory: 'Two-Wheeler' as const, transmission: 'Automatic' as const };
  const autoCar = { name: 'Corolla', vehicleCategory: 'Car' as const, transmission: 'Automatic' as const };
  const manualCar = { name: 'Mazda 3', vehicleCategory: 'Car' as const, transmission: 'Manual' as const };

  assert.equal(checkCourseVehicleCompatibility(autoCourse, autoCar).compatible, true);
  assert.equal(checkCourseVehicleCompatibility(autoCourse, scooter).compatible, false);
  assert.equal(checkCourseVehicleCompatibility(autoCourse, manualCar).compatible, false);
  assert.equal(checkCourseVehicleCompatibility(twCourse, scooter).compatible, true);
  assert.equal(checkCourseVehicleCompatibility(twCourse, autoCar).compatible, false);
  assert.equal(checkCourseVehicleCompatibility(autoCourse, manualCar, 'Theory Class').compatible, true);
});

test('validateComprehensiveBooking checks active enrollment, leave, vehicle status, compatibility, and overlaps', () => {
  const learner: Learner = {
    id: 'l-ok',
    name: 'Active Learner',
    email: 'a@b.com',
    phone: '9999999999',
    address: 'Main St',
    dateOfBirth: '2000-01-01',
    courseId: 'c-auto',
    instructorId: 'i-test',
    vehicleId: 'v-auto',
    enrollmentDate: '2026-12-01',
    completedLessons: 2,
    totalLessons: 20,
    courseStatus: 'Active',
    skills: [],
    practiceTests: [],
    documents: [],
    licence: {
      licenceNumber: 'LL-1',
      category: 'LMV',
      issueDate: '2026-12-01',
      expiryDate: '2027-06-01',
      testEligible: false,
    },
    freezeHistory: [],
    shareConfig: { enabled: false, token: 't', expiresAt: '2027-01-01', views: 0 },
    notes: '',
  };
  const course: Course = {
    id: 'c-auto',
    name: 'Car Learner',
    code: 'CAR-A',
    durationWeeks: 6,
    totalLessons: 20,
    lessonMinutes: 60,
    fee: 7500,
    vehicleType: 'Automatic',
    status: 'Active',
    description: '',
    enrolledCount: 1,
  };
  const autoVehicle = sampleVehicle({ id: 'v-auto', transmission: 'Automatic', status: 'Available' });

  // Valid booking
  const ok = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [learner],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
    },
  );
  assert.equal(ok.valid, true);

  // Frozen learner blocked
  const frozenRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [{ ...learner, courseStatus: 'Frozen' }],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
    },
  );
  assert.equal(frozenRes.valid, false);
  assert.match(frozenRes.firstError ?? '', /Frozen/);

  // Learner overlap blocked
  const overlapRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [learner],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [
        {
          ...sampleBooking,
          id: 'b-lrn',
          learnerId: 'l-ok',
          instructorId: 'i-other',
          vehicleId: 'v-other',
          date: '2026-12-28',
          startTime: '10:00',
          endTime: '11:00',
        },
      ],
      leaveRequests: [],
    },
  );
  assert.equal(overlapRes.valid, false);
  assert.match(overlapRes.firstError ?? '', /already has a/i);

  // Outside working hours (lunch break 12:00-14:00) blocked
  const shiftRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '12:00',
      endTime: '13:00',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [learner],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
    },
  );
  assert.equal(shiftRes.valid, false);
  assert.match(shiftRes.firstError ?? '', /outside/i);

  // Past date blocked for new bookings
  const pastRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-20',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [learner],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
      referenceDateIso: '2026-12-25',
    },
  );
  assert.equal(pastRes.valid, false);
  assert.match(pastRes.firstError ?? '', /Past date/i);

  // Exhausted fixed lesson allowance blocked for new bookings
  const exhaustedRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [{ ...learner, completedLessons: 20, totalLessons: 20 }],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
      referenceDateIso: '2026-12-25',
    },
  );
  assert.equal(exhaustedRes.valid, false);
  assert.match(exhaustedRes.firstError ?? '', /completed all/i);
});

test('Phase 7: evaluateReplacementCandidates & validateVehicleReplacement enforce status, compatibility, and overlap rules', () => {
  const orig = sampleVehicle({ id: 'v-orig', name: 'Honda Civic', transmission: 'Manual', status: 'Breakdown' });
  const exactOk = sampleVehicle({ id: 'v-mazda', name: 'Mazda 3', transmission: 'Manual', status: 'Available' });
  const autoIncompatible = sampleVehicle({ id: 'v-corolla', name: 'Toyota Corolla', transmission: 'Automatic', status: 'Available' });
  const maintBlocked = sampleVehicle({ id: 'v-maint', name: 'Golf', transmission: 'Manual', status: 'Maintenance' });
  const brokenBlocked = sampleVehicle({ id: 'v-brk', name: 'Elantra', transmission: 'Manual', status: 'Breakdown' });
  const inactiveBlocked = sampleVehicle({ id: 'v-inact', name: 'Polo', transmission: 'Manual', status: 'Inactive' });
  const overlapBlocked = sampleVehicle({ id: 'v-busy', name: 'Focus', transmission: 'Manual', status: 'Available' });

  const booking: Booking = {
    id: 'b-rep-1',
    learnerId: 'l1',
    instructorId: 'i-test',
    vehicleId: 'v-orig',
    date: '2026-12-28',
    startTime: '10:00',
    endTime: '11:00',
    lessonType: 'Driving Lesson',
    status: 'Confirmed',
    attendance: 'Pending',
    pickupLocation: 'Main Branch',
  };

  const conflicting: Booking = {
    ...booking,
    id: 'b-conflict',
    learnerId: 'l2',
    instructorId: 'i2',
    vehicleId: 'v-busy',
    startTime: '10:30',
    endTime: '11:30',
  };

  const results = evaluateReplacementCandidates(
    [orig, exactOk, autoIncompatible, maintBlocked, brokenBlocked, inactiveBlocked, overlapBlocked],
    {
      booking,
      originalVehicle: orig,
      course: { name: 'Manual Course', vehicleType: 'Manual' },
      instructor: { ...sampleInstructor, vehicleSkills: ['Manual', 'Automatic'] },
      bookings: [booking, conflicting],
    },
  );

  // Original excluded from candidate list
  assert.equal(results.some((r) => r.vehicle.id === 'v-orig'), false);

  const byId = new Map(results.map((r) => [r.vehicle.id, r]));
  assert.equal(byId.get('v-mazda')?.eligible, true);
  assert.equal(byId.get('v-mazda')?.compatibility, 'Exact Match');

  assert.equal(byId.get('v-corolla')?.eligible, false);
  assert.equal(byId.get('v-maint')?.eligible, false);
  assert.equal(byId.get('v-brk')?.eligible, false);
  assert.equal(byId.get('v-inact')?.eligible, false);
  assert.equal(byId.get('v-busy')?.eligible, false);

  // Direct validator rejects same vehicle, maintenance, breakdown, inactive, incompatible, overlap
  assert.equal(
    validateVehicleReplacement(exactOk, {
      booking,
      originalVehicle: orig,
      course: { name: 'Manual Course', vehicleType: 'Manual' },
      bookings: [booking, conflicting],
    }).valid,
    true,
  );
  assert.equal(
    validateVehicleReplacement(inactiveBlocked, {
      booking,
      originalVehicle: orig,
      bookings: [booking, conflicting],
    }).valid,
    false,
  );
  assert.equal(
    validateVehicleReplacement(overlapBlocked, {
      booking,
      originalVehicle: orig,
      bookings: [booking, conflicting],
    }).valid,
    false,
  );
});

test('Phase 7: hasPendingMaintenance, getAffectedUpcomingBookings, and getBookingReplacementHistory preserve records', () => {
  const withScheduled = sampleVehicle({
    maintenanceHistory: [
      { id: 'm1', date: '2026-12-27', type: 'Routine Service', status: 'Scheduled', cost: 200, odometerKm: 10000, vendor: 'City Auto', notes: '' },
    ],
  });
  assert.equal(hasPendingMaintenance(withScheduled).hasPending, true);
  assert.equal(hasPendingMaintenance(withScheduled).hasInProgress, false);

  const clean = sampleVehicle({
    maintenanceHistory: [
      { id: 'm2', date: '2026-12-01', type: 'Brakes', status: 'Completed', cost: 300, odometerKm: 9500, vendor: 'City Auto', notes: '' },
    ],
  });
  assert.equal(hasPendingMaintenance(clean).hasPending, false);

  const affected = getAffectedUpcomingBookings(
    [
      { ...sampleBooking, id: 'b-past', vehicleId: 'v-x', date: '2026-12-20', status: 'Scheduled' },
      { ...sampleBooking, id: 'b-up', vehicleId: 'v-x', date: '2026-12-26', status: 'Confirmed' },
      { ...sampleBooking, id: 'b-can', vehicleId: 'v-x', date: '2026-12-27', status: 'Cancelled' },
    ],
    'v-x',
    '2026-12-25',
  );
  assert.deepEqual(affected.map((b) => b.id), ['b-up']);

  const history = getBookingReplacementHistory({
    id: 'b-hist',
    vehicleId: 'v-c',
    originalVehicleId: 'v-a',
    date: '2026-12-25',
    startTime: '09:00',
    replacementHistory: [
      {
        id: 'r1',
        previousVehicleId: 'v-a',
        replacementVehicleId: 'v-b',
        reason: 'Vehicle Breakdown',
        replacedDate: '2026-12-25',
        replacedTime: '08:00',
        changedBy: 'Alex',
      },
      {
        id: 'r2',
        previousVehicleId: 'v-b',
        replacementVehicleId: 'v-c',
        reason: 'Technical Problem',
        replacedDate: '2026-12-25',
        replacedTime: '08:30',
        changedBy: 'Priya',
      },
    ],
  });
  assert.equal(history.length, 2);
  assert.equal(history[0].id, 'r2');
  assert.equal(history[1].id, 'r1');

  // Legacy booking fallback without replacementHistory array
  const legacy = getBookingReplacementHistory({
    id: 'b-leg',
    vehicleId: 'v-new',
    originalVehicleId: 'v-old',
    date: '2026-12-21',
    startTime: '09:00',
  });
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0].previousVehicleId, 'v-old');
  assert.equal(legacy[0].replacementVehicleId, 'v-new');
});

test('Phase 8: normalizeLearnerSkills expands legacy skills to all 12 with statuses preserved', () => {
  const legacy: SkillScore[] = [
    { skill: 'Steering', score: 92, notes: 'Steady', updatedAt: '2026-12-10' },
    { skill: 'Turning', score: 85, notes: 'Smooth corners', updatedAt: '2026-12-10' },
    {
      skill: 'Braking',
      score: 40,
      status: 'Learning',
      notes: 'Early braking',
      updatedAt: '2026-12-11',
      history: [
        {
          id: 'h-1',
          skill: 'Braking',
          status: 'Learning',
          score: 40,
          feedback: 'Needs practice',
          assessedBy: 'Sarah Johnson',
          assessedById: 'i-sarah',
          assessedAt: '2026-12-11',
        },
      ],
    },
  ];
  const normalized = normalizeLearnerSkills(legacy);
  assert.equal(normalized.length, 12);

  const steering = normalized.find((s) => s.skill === 'Steering');
  assert.equal(steering?.status, 'Completed');
  assert.equal(steering?.score, 92);

  const turning = normalized.find((s) => s.skill === 'Turning');
  assert.equal(turning?.status, 'Proficient');
  assert.equal(turning?.score, 85);

  const braking = normalized.find((s) => s.skill === 'Braking');
  assert.equal(braking?.status, 'Learning');
  assert.equal(braking?.history?.length, 1);

  const parallel = normalized.find((s) => s.skill === 'Parallel parking');
  assert.equal(parallel?.status, 'Not Started');
  assert.equal(parallel?.score, 10);
});

test('Phase 8: canCompleteLesson blocks Cancelled, duplicate Completed, Absent, and Pending attendance', () => {
  assert.equal(canCompleteLesson({ ...sampleBooking, status: 'Cancelled' }, 'Present').allowed, false);
  assert.equal(canCompleteLesson({ ...sampleBooking, status: 'Completed' }, 'Present').allowed, false);
  assert.equal(canCompleteLesson({ ...sampleBooking, status: 'Confirmed' }, 'Absent').allowed, false);
  assert.equal(canCompleteLesson({ ...sampleBooking, status: 'Confirmed' }, 'Pending').allowed, false);
  assert.equal(canCompleteLesson({ ...sampleBooking, status: 'Confirmed', attendance: 'Absent' }).allowed, false);

  assert.equal(canCompleteLesson({ ...sampleBooking, status: 'Confirmed' }, 'Present').allowed, true);
  assert.equal(canCompleteLesson({ ...sampleBooking, status: 'In Progress' }, 'Late').allowed, true);
});

test('Phase 8: RBAC enforces owner/assigned-instructor write access and strict learner privacy', () => {
  const bSarah: Booking = { ...sampleBooking, id: 'b-sarah', learnerId: 'l-emily', instructorId: 'i-sarah' };
  const bSarahCompleted: Booking = {
    ...bSarah,
    id: 'b-sarah-done',
    status: 'Completed',
    attendance: 'Present',
    lessonReport: {
      submittedAt: '2026-12-20 11:00',
      submittedBy: 'Sarah Johnson',
      submittedById: 'i-sarah',
      attendance: 'Present',
      lessonNotes: 'City loop',
      overallFeedback: 'Steady control',
      strengths: 'Observation',
      areasNeedingImprovement: 'Merging',
      recommendedPractice: 'Lane changes',
      performanceAssessment: 'Good',
      rating: 4,
      skillsPracticed: ['Steering'],
      skillAssessments: [],
    },
  };
  const bDavid: Booking = { ...sampleBooking, id: 'b-david', learnerId: 'l-james', instructorId: 'i-david' };

  assert.equal(canActorModifyLesson('owner', 'u-owner', bSarah).allowed, true);
  assert.equal(canActorModifyLesson('instructor', 'i-sarah', bSarah).allowed, true);
  assert.equal(canActorModifyLesson('instructor', 'i-sarah', bDavid).allowed, false);
  assert.equal(canActorModifyLesson('staff', 'u-staff', bSarah).allowed, false);
  assert.equal(canActorModifyLesson('learner', 'l-emily', bSarah).allowed, false);

  assert.equal(canActorCorrectLessonReport('owner', 'u-owner', bSarah).allowed, false);
  assert.equal(canActorCorrectLessonReport('owner', 'u-owner', bSarahCompleted).allowed, true);
  assert.equal(canActorCorrectLessonReport('instructor', 'i-sarah', bSarahCompleted).allowed, true);
  assert.equal(canActorCorrectLessonReport('instructor', 'i-david', bSarahCompleted).allowed, false);
  assert.equal(canActorCorrectLessonReport('staff', 'u-staff', bSarahCompleted).allowed, false);

  const makeLearner = (id: string, instructorId: string): Learner => ({
    id,
    name: id,
    email: `${id}@example.com`,
    phone: '9999999999',
    address: 'Main St',
    dateOfBirth: '2000-01-01',
    courseId: 'c1',
    instructorId,
    vehicleId: 'v1',
    enrollmentDate: '2026-12-01',
    completedLessons: 0,
    totalLessons: 10,
    courseStatus: 'Active',
    skills: [],
    practiceTests: [],
    documents: [],
    licence: { licenceNumber: 'LL-1', category: 'LMV', issueDate: '2026-12-01', expiryDate: '2027-06-01', testEligible: false },
    freezeHistory: [],
    shareConfig: { enabled: false, token: `tok-${id}`, expiresAt: '2027-01-01', views: 0 },
    notes: '',
  });

  const lEmily = makeLearner('l-emily', 'i-sarah');
  const lJames = makeLearner('l-james', 'i-david');
  const lMixed = makeLearner('l-mixed', 'i-david');
  const bMixed: Booking = { ...sampleBooking, id: 'b-mixed', learnerId: 'l-mixed', instructorId: 'i-sarah' };

  assert.equal(canViewLearnerLogbook('owner', 'u-owner', lJames, [bSarah, bDavid]), true);
  assert.equal(canViewLearnerLogbook('staff', 'u-staff', lJames, [bSarah, bDavid]), true);
  assert.equal(canViewLearnerLogbook('learner', 'l-emily', lEmily, [bSarah, bDavid]), true);
  assert.equal(canViewLearnerLogbook('learner', 'l-emily', lJames, [bSarah, bDavid]), false);
  assert.equal(canViewLearnerLogbook('instructor', 'i-sarah', lEmily, [bSarah, bDavid]), true);
  assert.equal(canViewLearnerLogbook('instructor', 'i-sarah', lJames, [bSarah, bDavid]), false);
  assert.equal(canViewLearnerLogbook('instructor', 'i-sarah', lMixed, [bSarah, bDavid, bMixed]), true);

  assert.deepEqual(
    getAccessibleLearners('learner', 'l-emily', [lEmily, lJames, lMixed], [bSarah, bDavid, bMixed]).map((l) => l.id),
    ['l-emily'],
  );
  assert.deepEqual(
    getAccessibleLearners('instructor', 'i-sarah', [lEmily, lJames, lMixed], [bSarah, bDavid, bMixed]).map((l) => l.id),
    ['l-emily', 'l-mixed'],
  );
});

test('Phase 8: logbook stats exclude cancelled/absent from completed and separate skill proficiency', () => {
  const learner: Learner = {
    id: 'l-stats',
    name: 'Test Learner',
    email: 't@example.com',
    phone: '9999999999',
    address: 'Main St',
    dateOfBirth: '2000-01-01',
    courseId: 'c1',
    instructorId: 'i-sarah',
    vehicleId: 'v1',
    enrollmentDate: '2026-12-01',
    completedLessons: 1,
    totalLessons: 10,
    courseStatus: 'Active',
    skills: [
      { skill: 'Steering', score: 90, status: 'Completed', notes: '', updatedAt: '2026-12-20' },
      { skill: 'Braking', score: 75, status: 'Proficient', notes: '', updatedAt: '2026-12-20' },
    ],
    practiceTests: [],
    documents: [],
    licence: { licenceNumber: 'LL-1', category: 'LMV', issueDate: '2026-12-01', expiryDate: '2027-06-01', testEligible: false },
    freezeHistory: [],
    shareConfig: { enabled: false, token: 'tok', expiresAt: '2027-01-01', views: 0 },
    notes: '',
  };

  const history: Booking[] = [
    { ...sampleBooking, id: 'b1', learnerId: 'l-stats', date: '2026-12-10', status: 'Completed', attendance: 'Present' },
    { ...sampleBooking, id: 'b2', learnerId: 'l-stats', date: '2026-12-12', status: 'Completed', attendance: 'Late' },
    { ...sampleBooking, id: 'b3', learnerId: 'l-stats', date: '2026-12-15', status: 'Cancelled', attendance: 'Pending' },
    { ...sampleBooking, id: 'b4', learnerId: 'l-stats', date: '2026-12-18', status: 'Completed', attendance: 'Absent' },
    { ...sampleBooking, id: 'b5', learnerId: 'l-stats', date: '2026-12-24', status: 'Confirmed', attendance: 'Pending' },
    { ...sampleBooking, id: 'b6', learnerId: 'l-stats', date: '2026-12-28', status: 'Scheduled', attendance: 'Pending' },
  ];

  const stats = computeLearnerLogbookStats(learner, history, undefined, '2026-12-25');
  assert.equal(stats.completedLessons, 2);
  assert.equal(stats.remainingLessons, 8);
  assert.equal(stats.cancelledLessons, 1);
  assert.equal(stats.attendanceSummary.absent, 1);
  assert.equal(stats.attendanceSummary.present, 1);
  assert.equal(stats.attendanceSummary.late, 1);
  assert.equal(stats.courseProgressPct, 20);
  // b1 (no report), b2 (no report), b5 (past confirmed pending)
  assert.equal(stats.pendingReportCount, 3);

  const skillSummary = computeSkillProficiencySummary(learner.skills);
  assert.equal(skillSummary.total, 12);
  assert.equal(skillSummary.completed, 1);
  assert.equal(skillSummary.proficient, 1);
  assert.equal(skillSummary.notStarted, 10);

  assert.equal(isPendingLessonReport(history[4], '2026-12-25'), true);
  assert.equal(isPendingLessonReport(history[5], '2026-12-25'), false);
  assert.equal(isPendingLessonReport(history[2], '2026-12-25'), false);

  const timeline = getLearnerLessonTimeline('l-stats', history);
  assert.equal(timeline[0].booking.id, 'b1');
  assert.equal(timeline[0].lessonNumber, 1);
  assert.equal(timeline[timeline.length - 1].booking.id, 'b6');
  assert.equal(timeline[timeline.length - 1].lessonNumber, 6);
});

/* ---------- Phase 9: Driving Licence & RTO Management Tests ---------- */

test('Phase 9: duplicate application numbers, date validation, and RTO vehicle class support', () => {
  const existingApps = [
    { id: 'la-1', applicationNumber: 'APP-DL-2026-2041' },
    { id: 'la-2', applicationNumber: 'APP-LL-2026-1011' },
  ];
  assert.equal(isDuplicateApplicationNumber('app-dl-2026-2041', existingApps), true);
  assert.equal(isDuplicateApplicationNumber('APP-DL-2026-2041', existingApps, 'la-1'), false);
  assert.equal(isDuplicateApplicationNumber('APP-DL-2026-9999', existingApps), false);

  assert.equal(validateLicenceDates('2026-07-01', '2027-01-01').valid, true);
  assert.equal(validateLicenceDates('2027-01-01', '2026-07-01').valid, false);
  assert.equal(validateLicenceDates('2027-01-01', '2027-01-01').valid, false);
  assert.equal(validateLicenceDates('', '2027-01-01').valid, false);

  const rto = { supportedClasses: ['MCWOG', 'MCWG', 'LMV-NT'] as ('MCWOG' | 'MCWG' | 'LMV-NT')[] };
  assert.equal(doesRtoSupportClasses(rto, ['LMV-NT', 'MCWG']).supported, true);
  const badClass = doesRtoSupportClasses(rto, ['LMV-NT', 'HMV']);
  assert.equal(badClass.supported, false);
  assert.deepEqual(badClass.unsupportedClasses, ['HMV']);
});

test('Phase 9: workflow transitions enforce ordering and block approving/issuing after failed test', () => {
  assert.equal(canTransitionApplicationStatus('Not Started', 'Licence Issued').allowed, false);
  assert.equal(canTransitionApplicationStatus('Documents Pending', 'Application Submitted').allowed, true);
  assert.equal(canTransitionApplicationStatus('Test Completed', 'Approved', { testResult: 'Failed' }).allowed, false);
  assert.equal(canTransitionApplicationStatus('Approved', 'Licence Issued', { testResult: 'Failed' }).allowed, false);
  assert.equal(canTransitionApplicationStatus('Approved', 'Licence Issued', { hasPassedTest: false }).allowed, false);
  assert.equal(canTransitionApplicationStatus('Approved', 'Licence Issued', { hasPassedTest: true, hasLicenceNumber: false }).allowed, false);
  assert.equal(canTransitionApplicationStatus('Approved', 'Licence Issued', { hasPassedTest: true, hasLicenceNumber: true, testResult: 'Passed' }).allowed, true);
  assert.equal(canTransitionApplicationStatus('Licence Issued', 'Rejected').allowed, false);
});

test('Phase 9: configurable expiry thresholds and independent LL/DL dashboard metrics', () => {
  const ref = '2026-12-25';
  assert.equal(computeConfigurableExpiryState('2026-12-20', DEFAULT_EXPIRY_THRESHOLDS, ref).status, 'Expired');
  assert.equal(computeConfigurableExpiryState('2026-12-30', DEFAULT_EXPIRY_THRESHOLDS, ref).tier, 'critical');
  assert.equal(computeConfigurableExpiryState('2027-01-15', DEFAULT_EXPIRY_THRESHOLDS, ref).tier, 'second');
  assert.equal(computeConfigurableExpiryState('2027-03-01', DEFAULT_EXPIRY_THRESHOLDS, ref).tier, 'first');
  assert.equal(computeConfigurableExpiryState('2027-10-01', DEFAULT_EXPIRY_THRESHOLDS, ref).status, 'Valid');
  assert.equal(
    computeConfigurableExpiryState('2026-12-30', DEFAULT_EXPIRY_THRESHOLDS, ref, 'Renewal Pending').status,
    'Renewal Pending',
  );

  // Custom thresholds respected
  const custom = { firstReminderDays: 45, secondReminderDays: 14, criticalReminderDays: 3 };
  assert.equal(computeConfigurableExpiryState('2027-02-20', custom, ref).status, 'Valid');

  const sampleLearners: Learner[] = [
    {
      id: 'l-a',
      name: 'A',
      email: 'a@example.com',
      phone: '1',
      address: '',
      dateOfBirth: '2000-01-01',
      courseId: 'c1',
      instructorId: 'i1',
      vehicleId: 'v1',
      enrollmentDate: '2026-01-01',
      completedLessons: 1,
      totalLessons: 10,
      courseStatus: 'Active',
      skills: [],
      practiceTests: [],
      documents: [{ id: 'd1', name: 'ID.pdf', type: 'ID Proof', uploadedAt: '2026-12-01', status: 'Pending', fileSize: '100 KB' }],
      licence: {
        licenceNumber: 'LL-1',
        category: 'LMV-NT',
        issueDate: '2026-06-01',
        expiryDate: '2026-12-20', // Expired LL
        testEligible: true,
        dlNumber: 'DL-1',
        dlIssueDate: '2026-12-21',
        dlExpiryDate: '2036-12-21', // Valid DL
      },
      freezeHistory: [],
      shareConfig: { enabled: false, token: 't1', expiresAt: '2027-01-01', views: 0 },
      notes: '',
    },
  ];
  const apps: LicenceApplication[] = [
    {
      id: 'la-1',
      applicationNumber: 'APP-LL-1',
      learnerId: 'l-a',
      licenceType: 'LL',
      vehicleClasses: ['LMV-NT'],
      rtoId: 'r1',
      applicationDate: '2026-06-01',
      status: 'Licence Issued',
      statusHistory: [],
      createdBy: 'Owner',
      updatedAt: '2026-06-01',
    },
    {
      id: 'la-2',
      applicationNumber: 'APP-DL-1',
      learnerId: 'l-a',
      licenceType: 'DL',
      vehicleClasses: ['LMV-NT'],
      rtoId: 'r1',
      applicationDate: '2026-12-01',
      status: 'Test Scheduled',
      statusHistory: [],
      createdBy: 'Owner',
      updatedAt: '2026-12-01',
    },
  ];
  const appts: RtoAppointment[] = [
    {
      id: 'ra-1',
      learnerId: 'l-a',
      applicationId: 'la-2',
      rtoId: 'r1',
      testDate: '2026-12-29',
      appointmentTime: '10:00',
      licenceType: 'DL',
      vehicleClasses: ['LMV-NT'],
      status: 'Confirmed',
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
      history: [],
    },
  ];

  const metrics = computeLicenceDashboardMetrics(sampleLearners, apps, appts, DEFAULT_EXPIRY_THRESHOLDS, ref);
  assert.equal(metrics.totalLearnersWithLicences, 1);
  assert.equal(metrics.llApplications, 1);
  assert.equal(metrics.dlApplications, 1);
  assert.equal(metrics.pendingApplications, 1);
  assert.equal(metrics.upcomingRtoTests, 1);
  assert.equal(metrics.expiredLicences, 1);
  assert.equal(metrics.expiringSoon, 0);
  assert.equal(metrics.pendingDocVerifications, 1);
});

test('Phase 9: RBAC helpers and sensitive ID masking', () => {
  assert.equal(canActorManageLicences('owner'), true);
  assert.equal(canActorManageLicences('staff'), true);
  assert.equal(canActorManageLicences('instructor'), false);
  assert.equal(canActorManageLicences('learner'), false);

  assert.equal(maskSensitiveIdentifier('KA01-2021-0040911', false), '••••••••0911');
  assert.equal(maskSensitiveIdentifier('KA01-2021-0040911', true), 'KA01-2021-0040911');

  const learners: Learner[] = [
    {
      id: 'l-1',
      name: 'One',
      email: '1@e.com',
      phone: '1',
      address: '',
      dateOfBirth: '2000-01-01',
      courseId: 'c1',
      instructorId: 'i-a',
      vehicleId: 'v1',
      enrollmentDate: '2026-01-01',
      completedLessons: 0,
      totalLessons: 10,
      courseStatus: 'Active',
      skills: [],
      practiceTests: [],
      documents: [],
      licence: { licenceNumber: 'LL-1', category: 'LMV', issueDate: '2026-01-01', expiryDate: '2027-01-01', testEligible: false },
      freezeHistory: [],
      shareConfig: { enabled: false, token: 't1', expiresAt: '2027-01-01', views: 0 },
      notes: '',
    },
    {
      id: 'l-2',
      name: 'Two',
      email: '2@e.com',
      phone: '2',
      address: '',
      dateOfBirth: '2000-01-01',
      courseId: 'c1',
      instructorId: 'i-b',
      vehicleId: 'v1',
      enrollmentDate: '2026-01-01',
      completedLessons: 0,
      totalLessons: 10,
      courseStatus: 'Active',
      skills: [],
      practiceTests: [],
      documents: [],
      licence: { licenceNumber: 'LL-2', category: 'LMV', issueDate: '2026-01-01', expiryDate: '2027-01-01', testEligible: false },
      freezeHistory: [],
      shareConfig: { enabled: false, token: 't2', expiresAt: '2027-01-01', views: 0 },
      notes: '',
    },
  ];
  const apps: LicenceApplication[] = [
    { id: 'a1', applicationNumber: 'APP-1', learnerId: 'l-1', licenceType: 'LL', vehicleClasses: ['LMV-NT'], rtoId: 'r1', applicationDate: '2026-01-01', status: 'Documents Pending', statusHistory: [], createdBy: 'O', updatedAt: '2026-01-01' },
    { id: 'a2', applicationNumber: 'APP-2', learnerId: 'l-2', licenceType: 'LL', vehicleClasses: ['LMV-NT'], rtoId: 'r1', applicationDate: '2026-01-01', status: 'Documents Pending', statusHistory: [], createdBy: 'O', updatedAt: '2026-01-01' },
  ];
  const appts: RtoAppointment[] = [
    { id: 'r1', learnerId: 'l-1', applicationId: 'a1', rtoId: 'r1', testDate: '2026-12-30', appointmentTime: '10:00', licenceType: 'LL', vehicleClasses: ['LMV-NT'], status: 'Scheduled', createdAt: '2026-01-01', updatedAt: '2026-01-01', history: [] },
    { id: 'r2', learnerId: 'l-2', applicationId: 'a2', rtoId: 'r1', testDate: '2026-12-30', appointmentTime: '11:00', licenceType: 'LL', vehicleClasses: ['LMV-NT'], status: 'Scheduled', createdAt: '2026-01-01', updatedAt: '2026-01-01', history: [] },
  ];

  assert.equal(getAccessibleLicenceApplications('learner', 'l-1', apps, learners, []).length, 1);
  assert.equal(getAccessibleLicenceApplications('instructor', 'i-a', apps, learners, []).length, 1);
  assert.equal(getAccessibleLicenceApplications('owner', 'o-1', apps, learners, []).length, 2);

  assert.equal(getAccessibleRtoAppointments('learner', 'l-2', appts, learners, []).length, 1);
  assert.equal(getAccessibleRtoAppointments('staff', 's-1', appts, learners, []).length, 2);
});

/* ---------- Phase 10: Payment Management & Course Freeze System Tests ---------- */

test('Phase 10: INR currency formatting and learner finance with discount, optional tax, overdue, and refunds', () => {
  const formatted = formatCurrency(7500);
  assert.match(formatted, /₹/);
  assert.match(formatted, /7,500/);

  const payments: Payment[] = [
    {
      id: 'p1',
      invoiceNumber: 'FG-2026-1001',
      learnerId: 'l-inr',
      courseId: 'c1',
      amount: 4500,
      date: '2026-12-01',
      method: 'UPI',
      status: 'Paid',
      reference: 'UPI-1',
      refundedAmount: 500,
    },
    {
      id: 'p2',
      invoiceNumber: 'FG-2026-1002',
      learnerId: 'l-inr',
      courseId: 'c1',
      amount: 2500,
      date: '2026-12-10',
      dueDate: '2026-12-18',
      method: 'Card',
      status: 'Pending',
      reference: 'CARD-1',
    },
  ];

  // With discount ₹500 and tax disabled: final payable = ₹7,000, net paid = ₹4,000, overdue = ₹2,500, balance = ₹3,000
  const finNoTax = computeLearnerFinance(payments, 'l-inr', 7500, {
    discount: 500,
    taxEnabled: false,
    referenceDateIso: '2026-12-25',
  });
  assert.equal(finNoTax.agreedCourseFee, 7500);
  assert.equal(finNoTax.discount, 500);
  assert.equal(finNoTax.taxAmount, 0);
  assert.equal(finNoTax.finalPayable, 7000);
  assert.equal(finNoTax.paid, 4000);
  assert.equal(finNoTax.overdue, 2500);
  assert.equal(finNoTax.refunded, 500);
  assert.equal(finNoTax.balance, 3000);
  assert.equal(finNoTax.status, 'Overdue');

  // With optional 10% tax enabled: taxable = ₹7,000 -> tax = ₹700 -> final payable = ₹7,700
  const finWithTax = computeLearnerFinance(payments, 'l-inr', 7500, {
    discount: 500,
    taxEnabled: true,
    taxRatePercent: 10,
    referenceDateIso: '2026-12-25',
  });
  assert.equal(finWithTax.taxAmount, 700);
  assert.equal(finWithTax.finalPayable, 7700);
  assert.equal(finWithTax.balance, 3700);
});

test('Phase 10: dashboard metrics, method breakdown, and course-wise revenue reconciliation', () => {
  const courses: Course[] = [
    {
      id: 'c1',
      code: 'CRS-1',
      name: 'Beginner Auto',
      description: '',
      durationWeeks: 4,
      totalLessons: 10,
      fee: 7500,
      lessonMinutes: 60,
      vehicleType: 'Automatic',
      status: 'Active',
      enrolledCount: 1,
    },
    {
      id: 'c2',
      code: 'CRS-2',
      name: 'Manual Pro',
      description: '',
      durationWeeks: 6,
      totalLessons: 15,
      fee: 10000,
      lessonMinutes: 60,
      vehicleType: 'Manual',
      status: 'Active',
      enrolledCount: 1,
    },
  ];
  const learners: Learner[] = [
    {
      id: 'l1',
      name: 'A',
      email: 'a@example.com',
      phone: '1',
      address: '',
      dateOfBirth: '2000-01-01',
      courseId: 'c1',
      agreedCourseFee: 7500,
      courseDiscount: 500,
      instructorId: 'i1',
      vehicleId: 'v1',
      enrollmentDate: '2026-12-01',
      completedLessons: 2,
      totalLessons: 10,
      courseStatus: 'Active',
      skills: [],
      practiceTests: [],
      documents: [],
      licence: { licenceNumber: 'LL-1', category: 'LMV', issueDate: '2026-12-01', expiryDate: '2027-06-01', testEligible: false },
      freezeHistory: [],
      shareConfig: { enabled: false, token: 't1', expiresAt: '2027-01-01', views: 0 },
      notes: '',
    },
    {
      id: 'l2',
      name: 'B',
      email: 'b@example.com',
      phone: '2',
      address: '',
      dateOfBirth: '2000-01-01',
      courseId: 'c2',
      agreedCourseFee: 10000,
      instructorId: 'i1',
      vehicleId: 'v1',
      enrollmentDate: '2026-12-01',
      completedLessons: 1,
      totalLessons: 15,
      courseStatus: 'Active',
      skills: [],
      practiceTests: [],
      documents: [],
      licence: { licenceNumber: 'LL-2', category: 'LMV', issueDate: '2026-12-01', expiryDate: '2027-06-01', testEligible: false },
      freezeHistory: [],
      shareConfig: { enabled: false, token: 't2', expiresAt: '2027-01-01', views: 0 },
      notes: '',
    },
  ];
  const payments: Payment[] = [
    { id: 'p1', invoiceNumber: 'INV-1', learnerId: 'l1', courseId: 'c1', amount: 4000, date: '2026-12-01', method: 'UPI', status: 'Paid', reference: 'U1' },
    { id: 'p2', invoiceNumber: 'INV-2', learnerId: 'l1', courseId: 'c1', amount: 3000, date: '2026-12-05', dueDate: '2026-12-18', method: 'Bank Transfer', status: 'Pending', reference: 'B1' },
    { id: 'p3', invoiceNumber: 'INV-3', learnerId: 'l2', courseId: 'c2', amount: 5000, date: '2026-12-12', method: 'Card', status: 'Partially Paid', reference: 'C1' },
    { id: 'p4', invoiceNumber: 'INV-4', learnerId: 'l2', courseId: 'c2', amount: 1000, date: '2026-12-14', method: 'Cash', status: 'Refunded', reference: 'CA1', refundedAmount: 1000 },
  ];

  const metrics = computePaymentDashboardMetrics(payments, learners, courses, DEFAULT_INVOICE_TAX, '2026-12-25');
  assert.equal(metrics.totalRevenue, 17000);
  assert.equal(metrics.totalCollected, 9000);
  assert.equal(metrics.overduePayments, 3000);
  assert.equal(metrics.partialPaymentsAmount, 5000);
  assert.equal(metrics.refundsTotal, 1000);

  const methods = computePaymentMethodBreakdown(payments);
  assert.equal(methods.length, 2);
  assert.equal(methods[0].method, 'UPI');
  assert.equal(methods[1].method, 'Card');

  const byCourse = computeCourseWiseRevenue(payments, courses, learners);
  assert.equal(byCourse[0].courseId, 'c2');
  assert.equal(byCourse[0].collected, 5000);
  assert.equal(byCourse[1].pending, 3000);
});

test('Phase 10: course freeze/resume rules, policy limits, booking warning, and frozen booking block', () => {
  const activeLearner: Learner = {
    id: 'l-frz',
    name: 'Freeze Test',
    email: 'f@example.com',
    phone: '999',
    address: '',
    dateOfBirth: '2000-01-01',
    courseId: 'c-auto',
    instructorId: 'i-test',
    vehicleId: 'v-auto',
    enrollmentDate: '2026-12-01',
    completedLessons: 5,
    totalLessons: 20,
    courseStatus: 'Active',
    skills: [],
    practiceTests: [],
    documents: [],
    licence: { licenceNumber: 'LL-F', category: 'LMV', issueDate: '2026-12-01', expiryDate: '2027-06-01', testEligible: false },
    freezeHistory: [],
    shareConfig: { enabled: false, token: 'tf', expiresAt: '2027-01-01', views: 0 },
    notes: '',
  };

  // Eligible request
  assert.equal(
    canRequestCourseFreeze(activeLearner, { startDate: '2026-12-28', expectedResumeDate: '2027-01-12', reasonCategory: 'Personal' }, DEFAULT_FREEZE_POLICY).allowed,
    true,
  );
  // Invalid date range blocked
  assert.equal(
    canRequestCourseFreeze(activeLearner, { startDate: '2027-01-12', expectedResumeDate: '2026-12-28' }, DEFAULT_FREEZE_POLICY).allowed,
    false,
  );
  // Exceeds maxFreezeDays
  assert.equal(
    canRequestCourseFreeze(activeLearner, { startDate: '2026-12-26', expectedResumeDate: '2027-06-01' }, { ...DEFAULT_FREEZE_POLICY, maxFreezeDays: 30 }).allowed,
    false,
  );
  // Medical doc rule respected when enabled
  assert.equal(
    canRequestCourseFreeze(activeLearner, { startDate: '2026-12-28', expectedResumeDate: '2027-01-05', reasonCategory: 'Medical' }, { ...DEFAULT_FREEZE_POLICY, requireSupportingDocumentForMedical: true }).allowed,
    false,
  );
  assert.equal(
    canRequestCourseFreeze(activeLearner, { startDate: '2026-12-28', expectedResumeDate: '2027-01-05', reasonCategory: 'Medical', supportingDocumentName: 'med-note.pdf' }, { ...DEFAULT_FREEZE_POLICY, requireSupportingDocumentForMedical: true }).allowed,
    true,
  );

  // Duplicate active request blocked
  const withPending: Learner = {
    ...activeLearner,
    freezeHistory: [
      { id: 'fr-1', requestedAt: '2026-12-25', startDate: '2026-12-28', expectedResumeDate: '2027-01-10', reason: 'Travel', status: 'Pending' },
    ],
  };
  assert.equal(canRequestCourseFreeze(withPending).allowed, false);
  assert.equal(canApproveOrRejectFreeze(withPending, 'fr-1').allowed, true);

  // Frozen enrollment supports resume request & owner approval, blocks new booking
  const frozenLearner: Learner = {
    ...activeLearner,
    courseStatus: 'Frozen',
    freezeHistory: [
      { id: 'fr-2', requestedAt: '2026-12-20', startDate: '2026-12-22', expectedResumeDate: '2027-01-15', reason: 'Recovery', status: 'Approved' },
    ],
  };
  assert.equal(canRequestCourseResume(frozenLearner).allowed, true);
  assert.equal(canApproveOrRejectResume(frozenLearner, 'fr-2').allowed, true);

  const upcomingBookings: Booking[] = [
    { ...sampleBooking, id: 'b-in', learnerId: 'l-frz', date: '2026-12-30', status: 'Confirmed' },
    { ...sampleBooking, id: 'b-out', learnerId: 'l-frz', date: '2027-02-01', status: 'Confirmed' },
    { ...sampleBooking, id: 'b-can', learnerId: 'l-frz', date: '2026-12-31', status: 'Cancelled' },
  ];
  const flagged = getUpcomingBookingsDuringFreeze('l-frz', upcomingBookings, '2026-12-28', '2027-01-12');
  assert.deepEqual(flagged.map((b) => b.id), ['b-in']);

  const bookingBlocked = validateComprehensiveBooking(
    {
      learnerId: 'l-frz',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [frozenLearner],
      courses: [{ id: 'c-auto', code: 'C1', name: 'Auto', description: '', durationWeeks: 4, totalLessons: 20, lessonMinutes: 60, fee: 7500, vehicleType: 'Automatic', status: 'Active', enrolledCount: 1 }],
      instructors: [sampleInstructor],
      vehicles: [sampleVehicle({ id: 'v-auto', transmission: 'Automatic', status: 'Available' })],
      bookings: [],
      leaveRequests: [],
      referenceDateIso: '2026-12-25',
    },
  );
  assert.equal(bookingBlocked.valid, false);
  assert.match(bookingBlocked.firstError ?? '', /Frozen/i);
});

test('Phase 10: RBAC enforces owner-only refunds/freeze approvals and strict learner payment/reminder privacy', () => {
  assert.equal(canActorManagePayments('owner'), true);
  assert.equal(canActorManagePayments('staff'), true);
  assert.equal(canActorManagePayments('learner'), false);
  assert.equal(canActorRefundPayment('owner'), true);
  assert.equal(canActorRefundPayment('staff'), false);
  assert.equal(canActorApproveFreeze('owner'), true);
  assert.equal(canActorApproveFreeze('staff'), false);
  assert.equal(canActorSubmitFreeze('learner', 'l-1', 'l-1', DEFAULT_FREEZE_POLICY), true);
  assert.equal(canActorSubmitFreeze('learner', 'l-1', 'l-2', DEFAULT_FREEZE_POLICY), false);

  const payments: Payment[] = [
    { id: 'p1', invoiceNumber: 'INV-1', learnerId: 'l-1', courseId: 'c1', amount: 1000, date: '2026-12-01', method: 'UPI', status: 'Paid', reference: 'R1' },
    { id: 'p2', invoiceNumber: 'INV-2', learnerId: 'l-2', courseId: 'c1', amount: 2000, date: '2026-12-01', method: 'Card', status: 'Paid', reference: 'R2' },
  ];
  assert.equal(getAccessiblePayments('learner', 'l-1', payments).length, 1);
  assert.equal(getAccessiblePayments('learner', 'l-1', payments)[0].id, 'p1');
  assert.equal(getAccessiblePayments('staff', 's-1', payments).length, 2);
  assert.equal(getAccessiblePayments('instructor', 'i-1', payments).length, 0);

  const reminders = [
    { id: 'r1', learnerId: 'l-1', outstandingBalance: 1000, channel: 'WhatsApp Preview' as const, status: 'Draft' as const, messagePreview: 'Hi', createdAt: '2026-12-25', createdBy: 'Staff', lastReminderDate: '2026-12-25', isMockReminder: true },
    { id: 'r2', learnerId: 'l-2', outstandingBalance: 2000, channel: 'SMS Preview' as const, status: 'Draft' as const, messagePreview: 'Hi', createdAt: '2026-12-25', createdBy: 'Staff', lastReminderDate: '2026-12-25', isMockReminder: true },
  ];
  assert.equal(getAccessiblePaymentReminders('learner', 'l-2', reminders).length, 1);
  assert.equal(getAccessiblePaymentReminders('learner', 'l-2', reminders)[0].id, 'r2');
  assert.equal(getAccessiblePaymentReminders('owner', 'o-1', reminders).length, 2);
});
