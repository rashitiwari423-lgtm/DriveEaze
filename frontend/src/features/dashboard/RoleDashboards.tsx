import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Car,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FileBadge2,
  Phone,
  Plus,
  RefreshCw,
  Share2,
  Snowflake,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import {
  computeLearnerFinance,
  computeLearnerLogbookStats,
  computeLicenceExpiryState,
  computeSkillProficiencySummary,
  formatCurrency,
  formatShortDate,
  formatTime12h,
  getAttendanceTone,
  isPendingLessonReport,
} from '../../utils/domain';
import { Avatar, Button, Card, ProgressRing, StatCard, StatusLabel } from '../../components/common/UI';
import { VehicleReplacementModal } from '../vehicles/VehicleReplacementModal';
import { CompleteLessonModal } from '../lessons/CompleteLessonModal';
import type { Booking } from '../../types';

/* ---------- Staff Dashboard ---------- */
export const StaffDashboard: React.FC = () => {
  const { enquiries, learners, bookings, payments, setQuickBookingOpen } = useApp();
  const navigate = useNavigate();
  const [replacingBooking, setReplacingBooking] = useState<Booking | null>(null);

  const openEnquiries = enquiries.filter((e) => e.status === 'New' || e.status === 'Contacted' || e.status === 'Trial Scheduled');
  const todayLessons = bookings.filter((b) => b.date === TODAY_ISO && b.status !== 'Cancelled');
  const pendingInvoices = payments.filter((p) => p.status === 'Pending' || p.status === 'Overdue');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard label="Open Enquiries" value={openEnquiries.length} icon={<UserPlus className="h-4 w-4" />} delta="Follow-ups due" deltaTone="warning" />
        <StatCard label="Today's Lessons" value={todayLessons.length} icon={<Calendar className="h-4 w-4" />} delta="Dec 25 schedule" accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
        <StatCard label="Registered Learners" value={learners.length} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
        <StatCard label="Pending Receipts" value={pendingInvoices.length} icon={<CreditCard className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
      </div>

      <div className="flex flex-wrap gap-2.5">
        <Button variant="primary" onClick={() => setQuickBookingOpen(true)}>
          <Plus className="h-4 w-4" /> New Booking
        </Button>
        <Button variant="purple" onClick={() => navigate('/enquiries')}>Manage Enquiries</Button>
        <Button variant="secondary" onClick={() => navigate('/learners')}>Register Learner</Button>
        <Button variant="secondary" onClick={() => navigate('/payments')}>Record Payment</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-[#29242F]">Enquiry Follow-Ups</h2>
            <button type="button" onClick={() => navigate('/enquiries')} className="text-xs font-semibold text-[#49365F] hover:underline cursor-pointer">
              Open Pipeline
            </button>
          </div>
          <div className="space-y-2.5">
            {openEnquiries.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#29242F] truncate">{e.name}</div>
                  <div className="flex items-center gap-2 text-xs text-[#77717B]">
                    <Phone className="h-3 w-3" /> {e.phone} · {e.source}
                  </div>
                </div>
                <StatusLabel label={e.status} tone={e.status === 'Trial Scheduled' ? 'success' : 'warning'} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-[#29242F]">Today&apos;s Front Desk Schedule</h2>
            <button type="button" onClick={() => navigate('/bookings')} className="text-xs font-semibold text-[#49365F] hover:underline cursor-pointer">
              Full Calendar
            </button>
          </div>
          <div className="space-y-2.5">
            {todayLessons.map((b) => {
              const l = learners.find((x) => x.id === b.learnerId);
              const canReplace = b.status !== 'Completed' && b.status !== 'Cancelled';
              return (
                <div key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#29242F] truncate">{l?.name} — {b.lessonType}</div>
                    <div className="text-xs text-[#77717B] tabular-nums">
                      {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} · {b.pickupLocation}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {canReplace && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setReplacingBooking(b)}
                      >
                        <RefreshCw className="h-3 w-3" /> Replace
                      </Button>
                    )}
                    <StatusLabel label={b.status} tone="info" />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <VehicleReplacementModal
        open={Boolean(replacingBooking)}
        booking={replacingBooking}
        onClose={() => setReplacingBooking(null)}
      />
    </div>
  );
};

/* ---------- Instructor Dashboard (Mobile-first quick actions) ---------- */
export const InstructorDashboard: React.FC = () => {
  const { currentUser, bookings, learners, vehicles } = useApp();
  const navigate = useNavigate();
  const [completingBooking, setCompletingBooking] = useState<Booking | null>(null);
  const [replacingBooking, setReplacingBooking] = useState<Booking | null>(null);

  const myLessons = useMemo(
    () =>
      bookings
        .filter((b) => b.instructorId === currentUser.id && b.status !== 'Cancelled')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [bookings, currentUser.id],
  );

  const todayLessons = myLessons.filter((b) => b.date === TODAY_ISO);
  const upcoming = myLessons.filter((b) => b.date > TODAY_ISO && b.status !== 'Completed');
  const pendingReports = myLessons.filter((b) => isPendingLessonReport(b, TODAY_ISO));
  const activeVehicle = vehicles.find((v) => v.id === 'v-corolla');

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatCard label="Today's Sessions" value={todayLessons.length} icon={<Calendar className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
        <StatCard label="Upcoming Lessons" value={upcoming.length} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
        <StatCard
          label="Pending Reports"
          value={pendingReports.length}
          icon={<ClipboardCheck className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
          delta={pendingReports.length > 0 ? 'Needs review' : 'All caught up'}
          deltaTone={pendingReports.length > 0 ? 'warning' : 'success'}
        />
        <StatCard label="Assigned Vehicle" value={1} format={() => activeVehicle?.name ?? 'Corolla'} icon={<Car className="h-4 w-4" />} delta={activeVehicle?.registrationNumber} deltaTone="neutral" />
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-bold text-[#29242F]">Today&apos;s Dispatch</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => navigate('/lessons')}>
              <Calendar className="h-3.5 w-3.5" /> View Full Schedule
            </Button>
            <Button variant="danger" size="sm" onClick={() => navigate('/vehicles/replace')}>
              <AlertTriangle className="h-3.5 w-3.5" /> Report Breakdown
            </Button>
          </div>
        </div>
        <div className="space-y-3">
          {todayLessons.length === 0 ? (
            <p className="text-xs text-[#77717B]">No lessons scheduled for today.</p>
          ) : (
            todayLessons.map((b) => {
              const learner = learners.find((l) => l.id === b.learnerId);
              const vehicle = vehicles.find((v) => v.id === b.vehicleId);
              const canComplete = b.status !== 'Completed' && b.attendance !== 'Absent';
              return (
                <div key={b.id} className="rounded-2xl border border-[#EAE5DC] bg-[#FAF7ED] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar src={learner?.avatarUrl} name={learner?.name ?? 'Learner'} size="md" />
                      <div>
                        <div className="text-sm font-bold text-[#29242F]">{learner?.name}</div>
                        <div className="text-xs text-[#77717B] tabular-nums">
                          {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} · {b.lessonType}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {b.attendance && b.attendance !== 'Pending' && (
                        <StatusLabel label={b.attendance} tone={getAttendanceTone(b.attendance)} />
                      )}
                      <StatusLabel label={b.status} tone={b.status === 'Completed' ? 'success' : 'info'} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-[#5B5560]">
                    <span>Pickup: {b.pickupLocation}</span>
                    <span>·</span>
                    <span>Car: {vehicle?.name} ({vehicle?.registrationNumber})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="purple"
                      size="sm"
                      className="min-h-[40px]"
                      onClick={() => navigate(`/lessons/${b.id}`)}
                    >
                      <ExternalLink className="h-4 w-4" /> View Lesson
                    </Button>
                    {canComplete && (
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1 sm:flex-none min-h-[40px]"
                        onClick={() => setCompletingBooking(b)}
                      >
                        <CheckCircle2 className="h-4 w-4" /> Complete &amp; Log Report
                      </Button>
                    )}
                    {b.status !== 'Completed' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="min-h-[40px]"
                        onClick={() => setReplacingBooking(b)}
                      >
                        <RefreshCw className="h-4 w-4" /> Replace Vehicle
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-h-[40px]"
                      onClick={() => navigate(`/logbook/${b.learnerId}`)}
                    >
                      <BookOpen className="h-4 w-4" /> Logbook
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <CompleteLessonModal
        open={Boolean(completingBooking)}
        booking={completingBooking}
        onClose={() => setCompletingBooking(null)}
      />

      <VehicleReplacementModal
        open={Boolean(replacingBooking)}
        booking={replacingBooking}
        onClose={() => setReplacingBooking(null)}
      />
    </div>
  );
};

/* ---------- Learner Dashboard ---------- */
export const LearnerDashboard: React.FC = () => {
  const { currentUser, learners, courses, instructors, vehicles, bookings, payments } = useApp();
  const navigate = useNavigate();
  const learner = learners.find((l) => l.id === currentUser.id) ?? learners[0];
  const course = courses.find((c) => c.id === learner.courseId);
  const instructor = instructors.find((i) => i.id === learner.instructorId);
  const vehicle = vehicles.find((v) => v.id === learner.vehicleId);
  const nextLesson = bookings.find(
    (b) => b.learnerId === learner.id && b.date >= TODAY_ISO && b.status !== 'Cancelled' && b.status !== 'Completed',
  );
  const latestFeedbackLesson = useMemo(
    () =>
      bookings
        .filter((b) => b.learnerId === learner.id && (b.lessonReport || b.feedback))
        .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`))[0],
    [bookings, learner.id],
  );
  const stats = computeLearnerLogbookStats(learner, bookings, course, TODAY_ISO);
  const skillSummary = computeSkillProficiencySummary(learner.skills);
  const fin = computeLearnerFinance(payments, learner.id, course?.fee ?? 0);
  const licenceState = computeLicenceExpiryState(learner.licence.expiryDate);

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 bg-white flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#705987]">Enrolled Course</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#29242F]">{course?.name}</h2>
              <p className="text-xs text-[#77717B] mt-1 tabular-nums">
                {stats.completedLessons} of {stats.totalCourseLessons} lessons completed ({stats.courseProgressPct}%) ·{' '}
                {stats.remainingLessons} remaining · {course?.vehicleType}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-center">
                <ProgressRing value={skillSummary.averageScore} size={66} strokeWidth={6} color="#3D9877" />
                <div className="mt-1 text-[10.5px] font-semibold text-[#77717B]">Skill Readiness</div>
              </div>
              <div className="text-center">
                <ProgressRing value={stats.courseProgressPct} size={66} strokeWidth={6} color="#49365F" />
                <div className="mt-1 text-[10.5px] font-semibold text-[#77717B]">Course Done</div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#77717B] tabular-nums">
              <span>
                Attendance: {stats.attendanceSummary.present} Present · {stats.attendanceSummary.late} Late ·{' '}
                {stats.attendanceSummary.absent} Absent
              </span>
              <span>
                {skillSummary.completed + skillSummary.proficient}/{skillSummary.total} skills proficient
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#ECE7DA]">
              <div
                className="h-full rounded-full bg-[#49365F]"
                style={{ width: `${stats.courseProgressPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => navigate('/logbook')}>
              <BookOpen className="h-4 w-4" /> Digital Logbook
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/progress')}>
              <CheckCircle2 className="h-4 w-4" /> Skill Progress
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/sharing')}>
              <Share2 className="h-4 w-4" /> Share Progress
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/course-freezes')}>
              <Snowflake className="h-4 w-4" /> Course Freeze
            </Button>
          </div>
        </Card>

        <Card className="space-y-3 bg-[#FFFDF7]">
          <div className="text-xs font-semibold text-[#77717B]">Upcoming Lesson</div>
          {nextLesson ? (
            <>
              <div className="font-display text-lg font-bold text-[#29242F]">{nextLesson.lessonType}</div>
              <div className="text-xs text-[#5B5560] tabular-nums">
                {formatShortDate(nextLesson.date)} · {formatTime12h(nextLesson.startTime)}–{formatTime12h(nextLesson.endTime)}
              </div>
              <div className="text-xs text-[#77717B]">Pickup: {nextLesson.pickupLocation}</div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusLabel label={nextLesson.status} tone="info" />
                <button
                  type="button"
                  onClick={() => navigate(`/lessons/${nextLesson.id}`)}
                  className="text-[11px] font-semibold text-[#49365F] hover:underline cursor-pointer"
                >
                  View Lesson
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-[#77717B]">No upcoming lessons scheduled yet.</p>
          )}
          <div className="border-t border-[#EAE5DC] pt-3 flex items-center gap-3">
            <Avatar src={instructor?.avatarUrl} name={instructor?.name ?? 'Instructor'} size="sm" />
            <div className="text-xs">
              <div className="font-semibold text-[#29242F]">{instructor?.name}</div>
              <div className="text-[#77717B]">{vehicle?.name} ({vehicle?.registrationNumber})</div>
            </div>
          </div>
        </Card>
      </div>

      {latestFeedbackLesson && (
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-[#FFFDF7]">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#705987]">Latest Instructor Feedback</div>
            <div className="mt-0.5 text-sm font-bold text-[#29242F]">
              {latestFeedbackLesson.lessonType} · {formatShortDate(latestFeedbackLesson.date)}
            </div>
            <p className="mt-1 text-xs text-[#5B5560] line-clamp-2">
              {latestFeedbackLesson.lessonReport?.overallFeedback ?? latestFeedbackLesson.feedback}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/lessons/${latestFeedbackLesson.id}`)}
            className="shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" /> View Report
          </Button>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#77717B]">Payment Status</span>
            <CreditCard className="h-4 w-4 text-[#705987]" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#29242F]">
            {formatCurrency(fin.balance)}
          </div>
          <p className="text-xs text-[#77717B] mt-1">Remaining of {formatCurrency(fin.totalFee)}</p>
          <div className="mt-3">
            <StatusLabel
              label={fin.status}
              tone={
                fin.status === 'Paid'
                  ? 'success'
                  : fin.status === 'Partially Paid'
                    ? 'warning'
                    : fin.status === 'Overdue'
                      ? 'danger'
                      : fin.status === 'Refunded'
                        ? 'purple'
                        : 'info'
              }
            />
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#77717B]">Learner Licence</span>
            <FileBadge2 className="h-4 w-4 text-[#705987]" />
          </div>
          <div className="mt-2 font-display text-base font-bold tabular-nums text-[#29242F]">
            {learner.licence.licenceNumber}
          </div>
          <p className="text-xs text-[#77717B] mt-1">RTO Test: {learner.licence.rtoTestDate ?? 'Not scheduled'}</p>
          <div className="mt-3">
            <StatusLabel
              label={licenceState.label}
              tone={licenceState.status === 'valid' ? 'success' : 'warning'}
            />
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#77717B]">Practice Tests</span>
            <CheckCircle2 className="h-4 w-4 text-[#3D9877]" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#29242F]">
            {learner.practiceTests.length}
          </div>
          <p className="text-xs text-[#77717B] mt-1">
            Latest: {learner.practiceTests[0]?.score}/{learner.practiceTests[0]?.maxScore} ({learner.practiceTests[0]?.status})
          </p>
        </Card>
      </div>
    </div>
  );
};
