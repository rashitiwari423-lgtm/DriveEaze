import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  History,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Star,
  User,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { LessonAttendance, PerformanceAssessment } from '../../types';
import {
  canActorCorrectLessonReport,
  canActorModifyLesson,
  canViewLearnerLogbook,
  formatShortDate,
  formatTime12h,
  getAttendanceTone,
  getBookingDurationMinutes,
  getBookingStatusTone,
  getLearnerLessonTimeline,
  getSkillLabel,
  getSkillStatusTone,
} from '../../utils/domain';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Modal,
  SelectField,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';
import { VehicleReplacementModal } from '../vehicles/VehicleReplacementModal';
import { CompleteLessonModal } from './CompleteLessonModal';
import {
  ATTENDANCE_OPTIONS,
  getPerformanceTone,
  PERFORMANCE_ASSESSMENTS,
} from './lessonShared';

export const LessonDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    role,
    currentUser,
    bookings,
    learners,
    courses,
    instructors,
    vehicles,
    recordLessonAttendance,
    correctLessonReport,
  } = useApp();

  const booking = bookings.find((b) => b.id === id);
  const learner = booking ? learners.find((l) => l.id === booking.learnerId) : undefined;
  const course = booking
    ? courses.find((c) => c.id === (booking.courseId ?? learner?.courseId))
    : undefined;
  const instructor = booking ? instructors.find((i) => i.id === booking.instructorId) : undefined;
  const vehicle = booking ? vehicles.find((v) => v.id === booking.vehicleId) : undefined;

  const [completeOpen, setCompleteOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [attDraft, setAttDraft] = useState<Exclude<LessonAttendance, 'Pending'>>('Present');
  const [attNote, setAttNote] = useState('');

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrReason, setCorrReason] = useState('');
  const [corrFeedback, setCorrFeedback] = useState('');
  const [corrStrengths, setCorrStrengths] = useState('');
  const [corrImprovements, setCorrImprovements] = useState('');
  const [corrPractice, setCorrPractice] = useState('');
  const [corrAssessment, setCorrAssessment] = useState<PerformanceAssessment>('Good');
  const [corrRating, setCorrRating] = useState(4);
  const [corrError, setCorrError] = useState<string | null>(null);

  const previousLessons = useMemo(() => {
    if (!booking || !learner) return [];
    return getLearnerLessonTimeline(learner.id, bookings)
      .filter((entry) => entry.booking.id !== booking.id && entry.booking.date <= booking.date)
      .reverse()
      .slice(0, 6);
  }, [booking, learner, bookings]);

  if (!booking || !learner) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/lessons')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Lessons
        </button>
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Lesson not found"
          description="This lesson record does not exist or may have been removed."
          action={
            <Button variant="primary" onClick={() => navigate('/lessons')}>
              Return to Lessons
            </Button>
          }
        />
      </div>
    );
  }

  const canView = canViewLearnerLogbook(role, currentUser.id, learner, bookings);
  if (!canView) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/lessons')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Lessons
        </button>
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" />}
          title="Access Restricted"
          description="You can only view lessons and reports assigned to your account."
          action={
            <Button variant="primary" onClick={() => navigate('/lessons')}>
              Return to My Lessons
            </Button>
          }
        />
      </div>
    );
  }

  const durationMin =
    booking.durationMinutes ?? getBookingDurationMinutes(booking.startTime, booking.endTime);
  const modifyAuth = canActorModifyLesson(role, currentUser.id, booking);
  const correctAuth = canActorCorrectLessonReport(role, currentUser.id, booking);
  const isFinalized = booking.status === 'Completed' || booking.status === 'Cancelled';

  const openAttendanceModal = () => {
    setAttDraft(
      booking.attendance === 'Late'
        ? 'Late'
        : booking.attendance === 'Absent'
          ? 'Absent'
          : 'Present',
    );
    setAttNote(booking.attendanceNote ?? '');
    setAttendanceModalOpen(true);
  };

  const openCorrectionModal = () => {
    if (!booking.lessonReport) return;
    setCorrReason('');
    setCorrFeedback(booking.lessonReport.overallFeedback);
    setCorrStrengths(booking.lessonReport.strengths);
    setCorrImprovements(booking.lessonReport.areasNeedingImprovement);
    setCorrPractice(booking.lessonReport.recommendedPractice);
    setCorrAssessment(booking.lessonReport.performanceAssessment);
    setCorrRating(booking.lessonReport.rating);
    setCorrError(null);
    setCorrectionOpen(true);
  };

  const handleSaveCorrection = () => {
    setCorrError(null);
    const res = correctLessonReport(booking.id, {
      reason: corrReason,
      overallFeedback: corrFeedback,
      strengths: corrStrengths,
      areasNeedingImprovement: corrImprovements,
      recommendedPractice: corrPractice,
      performanceAssessment: corrAssessment,
      rating: corrRating,
    });
    if (!res.ok) {
      setCorrError(res.error ?? 'Could not save report correction.');
      return;
    }
    setCorrectionOpen(false);
  };

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/lessons')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Lessons
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(`/logbook/${learner.id}`)}
          >
            <BookOpen className="h-3.5 w-3.5" /> Open Learner Logbook
          </Button>
          {modifyAuth.allowed && !isFinalized && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setReplaceOpen(true)}>
                <RefreshCw className="h-3.5 w-3.5" /> Replace Vehicle
              </Button>
              <Button size="sm" variant="secondary" onClick={openAttendanceModal}>
                <UserCheck className="h-3.5 w-3.5" /> Record Attendance
              </Button>
              <Button size="sm" variant="primary" onClick={() => setCompleteOpen(true)}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete & Submit Report
              </Button>
            </>
          )}
          {correctAuth.allowed && (
            <Button size="sm" variant="purple" onClick={openCorrectionModal}>
              <Pencil className="h-3.5 w-3.5" /> Correct Report
            </Button>
          )}
        </div>
      </div>

      {/* Hero summary */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#49365F] bg-[#EDE6F5] px-2 py-0.5 rounded-md">
                {booking.bookingCode ?? booking.id}
              </span>
              <StatusLabel label={booking.status} tone={getBookingStatusTone(booking.status)} />
              <StatusLabel
                label={`Attendance: ${booking.attendance}`}
                tone={getAttendanceTone(booking.attendance)}
              />
              {booking.originalVehicleId && <StatusLabel label="Vehicle Replaced" tone="warning" />}
            </div>
            <h1 className="mt-2 font-display text-2xl font-bold text-[#29242F]">
              {booking.lessonType} — {learner.name}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5B5560] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#705987]" />
                {formatShortDate(booking.date)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#705987]" />
                {formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)} ({durationMin} min)
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#705987]" />
                {booking.pickupLocation}
              </span>
            </p>
          </div>
          {booking.attendanceNote && (
            <div className="max-w-xs rounded-xl bg-[#FAF7ED] border border-[#EAE5DC] px-3 py-2 text-[11.5px] text-[#5B5560]">
              <strong className="text-[#29242F]">Attendance Note:</strong> {booking.attendanceNote}
            </div>
          )}
        </div>

        {!modifyAuth.allowed && role !== 'learner' && (
          <div className="rounded-xl bg-[#F3EFE6] px-3.5 py-2.5 text-xs text-[#5B5560]">
            Read-only view: {modifyAuth.reason}
          </div>
        )}
      </Card>

      {/* 4 Entity Info Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="sm" className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#77717B]">
            <span>Learner</span>
            <User className="h-3.5 w-3.5 text-[#705987]" />
          </div>
          <div className="flex items-center gap-2.5">
            <Avatar src={learner.avatarUrl} name={learner.name} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#29242F] truncate">{learner.name}</div>
              <div className="text-[11px] font-mono text-[#77717B]">{learner.learnerCode}</div>
            </div>
          </div>
          {role !== 'learner' && (
            <button
              type="button"
              onClick={() => navigate(`/learners/${learner.id}`)}
              className="text-[11px] font-semibold text-[#49365F] hover:underline cursor-pointer"
            >
              View Profile
            </button>
          )}
        </Card>

        <Card padding="sm" className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#77717B]">
            <span>Instructor</span>
            <UserCheck className="h-3.5 w-3.5 text-[#3D9877]" />
          </div>
          <div className="flex items-center gap-2.5">
            <Avatar src={instructor?.avatarUrl} name={instructor?.name ?? 'Instructor'} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#29242F] truncate">{instructor?.name}</div>
              <div className="text-[11px] text-[#77717B] truncate">
                {instructor?.vehicleSkills.join(' · ')}
              </div>
            </div>
          </div>
        </Card>

        <Card padding="sm" className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#77717B]">
            <span>Course</span>
            <GraduationCap className="h-3.5 w-3.5 text-[#E7A943]" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#29242F]">{course?.name ?? 'Standard Course'}</div>
            <div className="text-[11px] text-[#77717B] tabular-nums">
              {learner.completedLessons} / {learner.totalLessons} lessons done
            </div>
          </div>
        </Card>

        <Card padding="sm" className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#77717B]">
            <span>Assigned Vehicle</span>
            <Car className="h-3.5 w-3.5 text-[#5D91B7]" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#29242F]">{vehicle?.name ?? '—'}</div>
            <div className="text-[11px] text-[#77717B]">
              {vehicle?.registrationNumber} · {vehicle?.transmission}
            </div>
          </div>
        </Card>
      </div>

      {/* Submitted Lesson Report OR Pending Prompt */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {booking.lessonReport ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DC] pb-3">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-[#3D9877]" />
                  <h2 className="font-display text-base font-bold text-[#29242F]">
                    Submitted Lesson Report
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusLabel
                    label={booking.lessonReport.performanceAssessment}
                    tone={getPerformanceTone(booking.lessonReport.performanceAssessment)}
                  />
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FCECD2] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#6B4408]">
                    <Star className="h-3 w-3" fill="#6B4408" />
                    {booking.lessonReport.rating} / 5
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-[#77717B] tabular-nums">
                Submitted by <strong className="text-[#29242F]">{booking.lessonReport.submittedBy}</strong>{' '}
                on {booking.lessonReport.submittedAt}
              </div>

              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-[#FAF7ED] p-3.5">
                  <div className="font-semibold text-[#29242F] mb-1">Overall Feedback</div>
                  <p className="text-[#4B4552] leading-relaxed">
                    {booking.lessonReport.overallFeedback}
                  </p>
                </div>

                {booking.lessonReport.lessonNotes && (
                  <div className="rounded-xl border border-[#EAE5DC] p-3.5">
                    <div className="font-semibold text-[#29242F] mb-1">Lesson Notes</div>
                    <p className="text-[#4B4552]">{booking.lessonReport.lessonNotes}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-[#DFF2EB]/45 p-3.5">
                    <div className="font-semibold text-[#22664E] mb-1">Strengths</div>
                    <p className="text-[#29242F]">
                      {booking.lessonReport.strengths || '—'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FCECD2]/45 p-3.5">
                    <div className="font-semibold text-[#8F5B0F] mb-1">
                      Areas Needing Improvement
                    </div>
                    <p className="text-[#29242F]">
                      {booking.lessonReport.areasNeedingImprovement || '—'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#EDE6F5]/45 p-3.5">
                  <div className="font-semibold text-[#49365F] mb-1">Recommended Practice</div>
                  <p className="text-[#29242F]">
                    {booking.lessonReport.recommendedPractice || '—'}
                  </p>
                </div>
              </div>

              {/* Skills Practiced in this Lesson */}
              <div className="space-y-2 border-t border-[#EAE5DC] pt-3">
                <h3 className="text-xs font-bold text-[#29242F]">
                  Skills Assessed in This Lesson
                </h3>
                {booking.lessonReport.skillAssessments.length === 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {(booking.lessonReport.skillsPracticed ?? []).map((sk) => (
                      <span
                        key={sk}
                        className="rounded-md bg-[#FAF7ED] border border-[#EAE5DC] px-2.5 py-1 text-xs font-medium text-[#29242F]"
                      >
                        {getSkillLabel(sk)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {booking.lessonReport.skillAssessments.map((sa) => (
                      <div
                        key={sa.skill}
                        className="rounded-xl border border-[#EAE5DC] bg-white p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#29242F]">
                            {getSkillLabel(sa.skill)}
                          </span>
                          <StatusLabel
                            label={sa.status}
                            tone={getSkillStatusTone(sa.status)}
                          />
                        </div>
                        <p className="text-[11.5px] text-[#5B5560]">{sa.feedback}</p>
                        {sa.improvementArea && (
                          <p className="text-[11px] text-[#8F5B0F]">
                            Focus: {sa.improvementArea}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Authorized Correction Audit Trail */}
              {booking.lessonReport.corrections && booking.lessonReport.corrections.length > 0 && (
                <div className="space-y-2 border-t border-[#EAE5DC] pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#49365F]">
                    <History className="h-3.5 w-3.5" />
                    Report Correction Log ({booking.lessonReport.corrections.length})
                  </div>
                  <div className="space-y-2">
                    {[...booking.lessonReport.corrections].reverse().map((cor) => (
                      <div
                        key={cor.id}
                        className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3 text-[11.5px] space-y-1"
                      >
                        <div className="flex flex-wrap justify-between gap-2 font-semibold text-[#29242F]">
                          <span>Amended by {cor.correctedBy}</span>
                          <span className="tabular-nums text-[#77717B]">{cor.correctedAt}</span>
                        </div>
                        <div className="text-[#49365F]">Reason: {cor.reason}</div>
                        <div className="text-[#77717B] line-through">
                          Prior: {cor.previousFeedback}
                        </div>
                        <div className="text-[#22664E]">
                          Updated: {cor.updatedFeedback}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#E7A943]" />
                <h2 className="font-display text-base font-bold text-[#29242F]">
                  Lesson Report Pending
                </h2>
              </div>
              <p className="text-xs text-[#5B5560]">
                {booking.status === 'Cancelled'
                  ? 'This lesson was cancelled and does not require a completion report.'
                  : booking.attendance === 'Absent'
                    ? 'Learner was marked Absent (No Show). Absent lessons cannot be counted as completed.'
                    : 'Record attendance, select skills practiced, add instructor feedback, and submit the lesson report to add it to the learner\'s digital logbook.'}
              </p>
              {booking.notes && (
                <div className="rounded-xl bg-[#FAF7ED] p-3 text-xs text-[#5B5560]">
                  <strong className="text-[#29242F]">Session Brief: </strong>
                  {booking.notes}
                </div>
              )}
              {modifyAuth.allowed && !isFinalized && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="primary" size="sm" onClick={() => setCompleteOpen(true)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Start Complete Lesson Workflow
                  </Button>
                  <Button variant="secondary" size="sm" onClick={openAttendanceModal}>
                    <UserCheck className="h-3.5 w-3.5" /> Record Attendance Only
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* Right column: Previous Lesson History & Audit */}
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#49365F]" />
                <h2 className="font-display text-sm font-bold text-[#29242F]">
                  Previous Lesson History
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/logbook/${learner.id}`)}
                className="text-[11px] font-semibold text-[#49365F] hover:underline cursor-pointer"
              >
                Full Logbook
              </button>
            </div>
            {previousLessons.length === 0 ? (
              <p className="text-xs text-[#77717B]">
                This is {learner.name}&apos;s first recorded lesson.
              </p>
            ) : (
              <div className="space-y-2.5">
                {previousLessons.map((entry) => (
                  <button
                    key={entry.booking.id}
                    type="button"
                    onClick={() => navigate(`/lessons/${entry.booking.id}`)}
                    className="w-full rounded-xl bg-[#FAF7ED] p-3 text-left text-xs hover:bg-[#F3EFE6] transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#29242F]">
                        Lesson #{entry.lessonNumber} · {entry.booking.lessonType}
                      </span>
                      <StatusLabel
                        label={entry.booking.status}
                        tone={getBookingStatusTone(entry.booking.status)}
                      />
                    </div>
                    <div className="text-[11px] tabular-nums text-[#77717B]">
                      {formatShortDate(entry.booking.date)} · {entry.booking.attendance}
                    </div>
                    {entry.booking.feedback && (
                      <p className="text-[11px] text-[#5B5560] line-clamp-2">
                        {entry.booking.feedback}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {booking.history && booking.history.length > 0 && (
            <Card className="space-y-3">
              <h2 className="font-display text-sm font-bold text-[#29242F]">Activity Trail</h2>
              <ol className="space-y-2 border-l border-[#EAE5DC] pl-3 text-[11.5px]">
                {[...booking.history].reverse().slice(0, 8).map((h) => (
                  <li key={h.id}>
                    <div className="font-semibold text-[#29242F]">{h.action}</div>
                    <div className="text-[#5B5560]">{h.summary}</div>
                    <div className="text-[10.5px] tabular-nums text-[#77717B]">
                      {h.timestamp} · {h.actor}
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      </div>

      {/* Attendance Modal */}
      <Modal
        open={attendanceModalOpen}
        onClose={() => setAttendanceModalOpen(false)}
        title="Record Lesson Attendance"
        subtitle={`${learner.name} · ${formatShortDate(booking.date)}`}
      >
        <div className="space-y-3.5">
          <div className="space-y-2">
            {ATTENDANCE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAttDraft(opt.value)}
                className={`w-full rounded-xl border p-3 text-left text-xs cursor-pointer transition-colors ${
                  attDraft === opt.value
                    ? opt.value === 'Absent'
                      ? 'border-[#D66B65] bg-[#FAE2E0]/60'
                      : 'border-[#3D9877] bg-[#DFF2EB]/60'
                    : 'border-[#EAE5DC] bg-white hover:bg-[#FAF7ED]'
                }`}
              >
                <div className="font-bold text-[#29242F]">{opt.label}</div>
                <div className="text-[11px] text-[#5B5560] mt-0.5">{opt.description}</div>
              </button>
            ))}
          </div>
          <TextareaField
            label="Attendance Note (Optional)"
            value={attNote}
            onChange={(e) => setAttNote(e.target.value)}
            placeholder="Optional arrival time or absence reason..."
            rows={2}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAttendanceModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={attDraft === 'Absent' ? 'danger' : 'primary'}
              size="sm"
              onClick={() => {
                const res = recordLessonAttendance(booking.id, {
                  attendance: attDraft,
                  attendanceNote: attNote,
                });
                if (res.ok) setAttendanceModalOpen(false);
              }}
            >
              Save Attendance
            </Button>
          </div>
        </div>
      </Modal>

      {/* Authorized Report Correction Modal */}
      <Modal
        open={correctionOpen}
        onClose={() => setCorrectionOpen(false)}
        title="Submit Authorized Report Correction"
        subtitle="Prior feedback and assessment values are preserved in the correction log."
        maxWidth="max-w-xl"
      >
        <div className="space-y-3.5">
          {corrError && (
            <div className="rounded-xl bg-[#FAE2E0] p-3 text-xs text-[#8C2F2A]">{corrError}</div>
          )}
          <TextareaField
            label="Correction Reason *"
            value={corrReason}
            onChange={(e) => setCorrReason(e.target.value)}
            placeholder="Explain why this submitted lesson report is being amended..."
            rows={2}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Performance Assessment"
              value={corrAssessment}
              onChange={(e) => setCorrAssessment(e.target.value as PerformanceAssessment)}
              options={PERFORMANCE_ASSESSMENTS.map((p) => ({ label: p, value: p }))}
            />
            <SelectField
              label="Rating"
              value={String(corrRating)}
              onChange={(e) => setCorrRating(Number(e.target.value))}
              options={[5, 4, 3, 2, 1].map((n) => ({ label: `${n} / 5`, value: String(n) }))}
            />
          </div>
          <TextareaField
            label="Updated Overall Feedback *"
            value={corrFeedback}
            onChange={(e) => setCorrFeedback(e.target.value)}
            rows={2}
          />
          <TextareaField
            label="Updated Strengths"
            value={corrStrengths}
            onChange={(e) => setCorrStrengths(e.target.value)}
            rows={2}
          />
          <TextareaField
            label="Updated Areas Needing Improvement"
            value={corrImprovements}
            onChange={(e) => setCorrImprovements(e.target.value)}
            rows={2}
          />
          <TextareaField
            label="Updated Recommended Practice"
            value={corrPractice}
            onChange={(e) => setCorrPractice(e.target.value)}
            rows={2}
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" size="sm" onClick={() => setCorrectionOpen(false)}>
              Cancel
            </Button>
            <Button variant="purple" size="sm" onClick={handleSaveCorrection}>
              Log Correction
            </Button>
          </div>
        </div>
      </Modal>

      <CompleteLessonModal
        open={completeOpen}
        booking={booking}
        onClose={() => setCompleteOpen(false)}
      />

      <VehicleReplacementModal
        open={replaceOpen}
        booking={booking}
        onClose={() => setReplaceOpen(false)}
      />
    </div>
  );
};
