import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  Booking,
  LessonAttendance,
  LessonSkillUpdate,
  PerformanceAssessment,
  SkillName,
  SkillStatus,
} from '../../types';
import {
  canActorModifyLesson,
  canCompleteLesson,
  defaultScoreForSkillStatus,
  formatShortDate,
  formatTime12h,
  getBookingDurationMinutes,
  getSkillLabel,
  getSkillStatusTone,
  normalizeLearnerSkills,
  SKILL_CATALOG,
} from '../../utils/domain';
import { animateViewSwap } from '../../utils/motion';
import {
  Avatar,
  Button,
  Modal,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';
import {
  ATTENDANCE_OPTIONS,
  getPerformanceTone,
  PERFORMANCE_ASSESSMENTS,
  SKILL_STATUS_OPTIONS,
} from './lessonShared';

interface SkillDraft {
  selected: boolean;
  status: SkillStatus;
  score: number;
  feedback: string;
  improvementArea: string;
  previousStatus: SkillStatus;
  previousNote: string;
}

export const CompleteLessonModal: React.FC<{
  open: boolean;
  booking: Booking | null;
  onClose: () => void;
  onCompleted?: () => void;
}> = ({ open, booking, onClose, onCompleted }) => {
  const {
    role,
    currentUser,
    learners,
    courses,
    instructors,
    vehicles,
    recordLessonAttendance,
    submitLessonReport,
  } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [attendance, setAttendance] = useState<Exclude<LessonAttendance, 'Pending'>>('Present');
  const [attendanceNote, setAttendanceNote] = useState('');
  const [skillDrafts, setSkillDrafts] = useState<Record<string, SkillDraft>>({});
  const [lessonNotes, setLessonNotes] = useState('');
  const [overallFeedback, setOverallFeedback] = useState('');
  const [strengths, setStrengths] = useState('');
  const [areasNeedingImprovement, setAreasNeedingImprovement] = useState('');
  const [recommendedPractice, setRecommendedPractice] = useState('');
  const [performanceAssessment, setPerformanceAssessment] =
    useState<PerformanceAssessment>('Good');
  const [rating, setRating] = useState(4);
  const [formError, setFormError] = useState<string | null>(null);

  const stepBodyRef = useRef<HTMLDivElement | null>(null);
  const prevStepRef = useRef<number>(1);

  const learner = booking ? learners.find((l) => l.id === booking.learnerId) : undefined;
  const course = booking
    ? courses.find((c) => c.id === (booking.courseId ?? learner?.courseId))
    : undefined;
  const instructor = booking ? instructors.find((i) => i.id === booking.instructorId) : undefined;
  const vehicle = booking ? vehicles.find((v) => v.id === booking.vehicleId) : undefined;

  useEffect(() => {
    if (!open || !booking) return;
    setStep(1);
    prevStepRef.current = 1;
    setAttendance(
      booking.attendance === 'Late'
        ? 'Late'
        : booking.attendance === 'Absent'
          ? 'Absent'
          : 'Present',
    );
    setAttendanceNote(booking.attendanceNote ?? '');
    setLessonNotes(booking.notes ?? '');
    setOverallFeedback(booking.feedback ?? '');
    setStrengths('');
    setAreasNeedingImprovement('');
    setRecommendedPractice('');
    setPerformanceAssessment('Good');
    setRating(booking.rating ?? 4);
    setFormError(null);

    const normalized = normalizeLearnerSkills(learner?.skills ?? []);
    const drafts: Record<string, SkillDraft> = {};
    for (const sk of normalized) {
      const preselected = Boolean(booking.skillsPracticed?.includes(sk.skill));
      drafts[sk.skill] = {
        selected: preselected,
        status: sk.status ?? 'Learning',
        score: sk.score,
        feedback: '',
        improvementArea: sk.improvementArea ?? '',
        previousStatus: sk.status ?? 'Not Started',
        previousNote: sk.notes,
      };
    }
    setSkillDrafts(drafts);
  }, [open, booking, learner?.id]);

  useEffect(() => {
    if (!open) return;
    if (prevStepRef.current === step) return;
    prevStepRef.current = step;
    const tw = animateViewSwap(stepBodyRef.current, { y: 8, duration: 0.24 });
    return () => {
      tw?.kill();
    };
  }, [step, open]);

  const authCheck = booking ? canActorModifyLesson(role, currentUser.id, booking) : { allowed: false };
  const completionGuard = booking ? canCompleteLesson(booking, attendance) : { allowed: false };

  const selectedSkillUpdates = useMemo<LessonSkillUpdate[]>(() => {
    return SKILL_CATALOG.filter((meta) => skillDrafts[meta.key]?.selected).map((meta) => {
      const d = skillDrafts[meta.key];
      return {
        skill: meta.key,
        status: d.status,
        score: d.score,
        feedback: d.feedback.trim() || d.previousNote,
        improvementArea: d.improvementArea.trim() || undefined,
      };
    });
  }, [skillDrafts]);

  if (!booking) return null;

  const durationMin =
    booking.durationMinutes ?? getBookingDurationMinutes(booking.startTime, booking.endTime);

  const toggleSkill = (skill: SkillName) => {
    setSkillDrafts((prev) => {
      const current = prev[skill];
      if (!current) return prev;
      return {
        ...prev,
        [skill]: {
          ...current,
          selected: !current.selected,
        },
      };
    });
  };

  const updateSkillField = (skill: SkillName, patch: Partial<SkillDraft>) => {
    setSkillDrafts((prev) => {
      const current = prev[skill];
      if (!current) return prev;
      return {
        ...prev,
        [skill]: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const handleSaveAbsentOnly = () => {
    setFormError(null);
    const res = recordLessonAttendance(booking.id, {
      attendance: 'Absent',
      attendanceNote: attendanceNote.trim() || 'Learner marked absent; excluded from completed lessons.',
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not record attendance.');
      return;
    }
    onCompleted?.();
    onClose();
  };

  const handleNext = () => {
    setFormError(null);
    if (step === 1) {
      if (attendance === 'Absent') {
        handleSaveAbsentOnly();
        return;
      }
      if (!completionGuard.allowed) {
        setFormError(completionGuard.reason ?? 'Lesson cannot be completed.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (selectedSkillUpdates.length === 0) {
        setFormError('Select at least one driving skill practiced during this lesson.');
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      if (overallFeedback.trim().length < 8) {
        setFormError('Please provide clear overall instructor feedback (at least 8 characters).');
        return;
      }
      setStep(4);
    }
  };

  const handleSubmitReport = () => {
    if (attendance === 'Absent') {
      handleSaveAbsentOnly();
      return;
    }
    setFormError(null);
    const res = submitLessonReport(booking.id, {
      attendance,
      attendanceNote: attendanceNote.trim() || undefined,
      lessonNotes: lessonNotes.trim() || 'Practical driving session completed as scheduled.',
      overallFeedback: overallFeedback.trim(),
      strengths: strengths.trim() || 'Steady focus and receptiveness to coaching.',
      areasNeedingImprovement:
        areasNeedingImprovement.trim() || 'Continue reinforcing syllabus items practiced today.',
      recommendedPractice:
        recommendedPractice.trim() || 'Review instructor notes before the next session.',
      performanceAssessment,
      rating,
      skillsPracticed: selectedSkillUpdates.map((u) => u.skill),
      skillAssessments: selectedSkillUpdates,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not submit lesson report.');
      return;
    }
    onCompleted?.();
    onClose();
  };

  const steps: { num: 1 | 2 | 3 | 4; label: string }[] = [
    { num: 1, label: 'Attendance' },
    { num: 2, label: 'Skills' },
    { num: 3, label: 'Feedback' },
    { num: 4, label: 'Review' },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Complete Lesson & Submit Report"
      subtitle={`${booking.bookingCode ?? booking.id} · ${learner?.name ?? 'Learner'} · ${formatShortDate(booking.date)}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Stepper */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {steps.map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                disabled={s.num > step}
                onClick={() => s.num < step && setStep(s.num)}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#49365F] text-white'
                    : done
                      ? 'bg-[#DFF2EB] text-[#22664E] cursor-pointer'
                      : 'bg-[#F3EFE6] text-[#77717B]'
                }`}
              >
                <span className="tabular-nums">{s.num}.</span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Permission or Duplicate Completion Warning */}
        {!authCheck.allowed ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#EBBFBB] bg-[#FAE2E0] p-3.5 text-xs text-[#8C2F2A]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{authCheck.reason}</span>
          </div>
        ) : booking.status === 'Completed' || booking.status === 'Cancelled' ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#E7A943]/40 bg-[#FCECD2] p-3.5 text-xs text-[#6B4408]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {booking.status === 'Completed'
                ? 'This lesson is already completed. Duplicate lesson completion is blocked — use the Report Correction workflow on the Lesson Details page to amend submitted feedback.'
                : 'Cancelled lessons cannot be marked completed.'}
            </span>
          </div>
        ) : null}

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs font-medium text-[#8C2F2A]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div ref={stepBodyRef} className="space-y-4">
          {/* Step 1: Review Details & Record Attendance */}
          {step === 1 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE5DC] bg-[#FAF7ED] p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={learner?.avatarUrl} name={learner?.name ?? 'Learner'} size="md" />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-[#29242F] truncate">
                      {learner?.name} · {booking.lessonType}
                    </div>
                    <div className="text-xs text-[#5B5560] truncate">
                      {course?.name ?? 'Standard Course'} · Instructor: {instructor?.name}
                    </div>
                    <div className="text-[11px] tabular-nums text-[#77717B]">
                      {formatShortDate(booking.date)} · {formatTime12h(booking.startTime)}–
                      {formatTime12h(booking.endTime)} ({durationMin} min) · {vehicle?.name}
                    </div>
                  </div>
                </div>
                <StatusLabel label={booking.status} tone="info" />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#29242F]">
                  <UserCheck className="h-4 w-4 text-[#49365F]" />
                  Record Lesson Attendance
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {ATTENDANCE_OPTIONS.map((opt) => {
                    const active = attendance === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setAttendance(opt.value);
                          setFormError(null);
                        }}
                        className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          active
                            ? opt.value === 'Absent'
                              ? 'border-[#D66B65] bg-[#FAE2E0]/60'
                              : opt.value === 'Late'
                                ? 'border-[#E7A943] bg-[#FCECD2]/60'
                                : 'border-[#3D9877] bg-[#DFF2EB]/60'
                            : 'border-[#EAE5DC] bg-white hover:bg-[#FAF7ED]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#29242F]">{opt.label}</div>
                        <p className="mt-1 text-[11px] text-[#5B5560] leading-snug">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <TextareaField
                label="Attendance Note (Optional)"
                placeholder="e.g. Arrived 10 minutes late due to transit delay, or reason for absence..."
                value={attendanceNote}
                onChange={(e) => setAttendanceNote(e.target.value)}
                rows={2}
              />
            </>
          )}

          {/* Step 2: Select Skills Practiced & Update Assessments */}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-[#29242F]">
                    Select Skills Practiced ({selectedSkillUpdates.length} selected)
                  </h3>
                  <p className="text-[11px] text-[#77717B]">
                    Skills are never automatically marked Completed just because a lesson finishes.
                  </p>
                </div>
              </div>

              <div className="max-h-[42vh] space-y-2.5 overflow-y-auto pr-1">
                {SKILL_CATALOG.map((meta) => {
                  const d = skillDrafts[meta.key];
                  if (!d) return null;
                  return (
                    <div
                      key={meta.key}
                      className={`rounded-xl border p-3 transition-colors ${
                        d.selected
                          ? 'border-[#49365F]/40 bg-[#F2EEF7]/45'
                          : 'border-[#EAE5DC] bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={d.selected}
                            onChange={() => toggleSkill(meta.key)}
                            className="h-4 w-4 accent-[#49365F]"
                          />
                          <div>
                            <div className="text-xs font-bold text-[#29242F]">{meta.label}</div>
                            <div className="text-[10.5px] text-[#77717B]">
                              {meta.category} · Prior: {d.previousStatus} ({d.score}%)
                            </div>
                          </div>
                        </label>
                        <StatusLabel
                          label={d.selected ? d.status : d.previousStatus}
                          tone={getSkillStatusTone(d.selected ? d.status : d.previousStatus)}
                        />
                      </div>

                      {d.selected && (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[#EAE5DC] pt-3 sm:grid-cols-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-semibold text-[#5B5560]">
                              Updated Skill Status
                            </label>
                            <select
                              value={d.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value as SkillStatus;
                                updateSkillField(meta.key, {
                                  status: nextStatus,
                                  score: defaultScoreForSkillStatus(nextStatus),
                                });
                              }}
                              className="h-9 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
                            >
                              {SKILL_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-semibold text-[#5B5560]">
                              Readiness Score ({d.score}%)
                            </label>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={d.score}
                              onChange={(e) =>
                                updateSkillField(meta.key, { score: Number(e.target.value) })
                              }
                              className="mt-2 w-full accent-[#49365F]"
                            />
                          </div>

                          <input
                            type="text"
                            value={d.feedback}
                            onChange={(e) =>
                              updateSkillField(meta.key, { feedback: e.target.value })
                            }
                            placeholder="Skill-specific remark for this lesson..."
                            className="h-9 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
                          />

                          <input
                            type="text"
                            value={d.improvementArea}
                            onChange={(e) =>
                              updateSkillField(meta.key, { improvementArea: e.target.value })
                            }
                            placeholder="Area needing improvement..."
                            className="h-9 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3: Notes, Feedback & Performance Assessment */}
          {step === 3 && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#29242F]">
                    Performance Assessment
                  </label>
                  <select
                    value={performanceAssessment}
                    onChange={(e) =>
                      setPerformanceAssessment(e.target.value as PerformanceAssessment)
                    }
                    className="h-10 rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-semibold text-[#29242F] focus:border-[#49365F] focus:outline-none"
                  >
                    {PERFORMANCE_ASSESSMENTS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#29242F]">
                    Session Rating ({rating} / 5)
                  </label>
                  <div className="flex items-center gap-1.5 h-10">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                          rating >= n
                            ? 'bg-[#E8B94F] text-[#29242F]'
                            : 'bg-[#FAF7ED] border border-[#EAE5DC] text-[#77717B]'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" fill={rating >= n ? '#29242F' : 'none'} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <TextareaField
                label="Lesson Notes"
                placeholder="Routes covered, traffic density, parking drills practiced..."
                value={lessonNotes}
                onChange={(e) => setLessonNotes(e.target.value)}
                rows={2}
              />

              <TextareaField
                label="Overall Instructor Feedback *"
                placeholder="Summarize learner progress and confidence during this lesson..."
                value={overallFeedback}
                onChange={(e) => setOverallFeedback(e.target.value)}
                rows={2}
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextareaField
                  label="Strengths"
                  placeholder="What did the learner do well?"
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  rows={2}
                />
                <TextareaField
                  label="Areas Needing Improvement"
                  placeholder="What should be corrected next?"
                  value={areasNeedingImprovement}
                  onChange={(e) => setAreasNeedingImprovement(e.target.value)}
                  rows={2}
                />
              </div>

              <TextareaField
                label="Recommended Practice"
                placeholder="Specific maneuvers or observation drills before the next lesson..."
                value={recommendedPractice}
                onChange={(e) => setRecommendedPractice(e.target.value)}
                rows={2}
              />
            </div>
          )}

          {/* Step 4: Review & Submit Report */}
          {step === 4 && (
            <div className="space-y-3 rounded-2xl border border-[#EAE5DC] bg-[#FAF7ED] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DC] pb-3">
                <div className="flex items-center gap-2 font-bold text-[#29242F]">
                  <ClipboardCheck className="h-4 w-4 text-[#3D9877]" />
                  Review Lesson Report Before Submitting
                </div>
                <div className="flex items-center gap-2">
                  <StatusLabel label={attendance} tone={attendance === 'Present' ? 'success' : 'warning'} />
                  <StatusLabel
                    label={performanceAssessment}
                    tone={getPerformanceTone(performanceAssessment)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <div className="text-[#77717B]">Learner</div>
                  <div className="font-semibold text-[#29242F]">{learner?.name}</div>
                </div>
                <div>
                  <div className="text-[#77717B]">Instructor</div>
                  <div className="font-semibold text-[#29242F]">{instructor?.name}</div>
                </div>
                <div>
                  <div className="text-[#77717B]">Date & Time</div>
                  <div className="font-semibold tabular-nums text-[#29242F]">
                    {formatShortDate(booking.date)} · {formatTime12h(booking.startTime)}
                  </div>
                </div>
                <div>
                  <div className="text-[#77717B]">Rating</div>
                  <div className="font-semibold tabular-nums text-[#29242F]">{rating} / 5</div>
                </div>
              </div>

              <div>
                <div className="text-[#77717B] mb-1">Skills Updated ({selectedSkillUpdates.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedSkillUpdates.map((u) => (
                    <span
                      key={u.skill}
                      className="rounded-md border border-[#EAE5DC] bg-white px-2 py-1 text-[11px] font-medium text-[#29242F]"
                    >
                      {getSkillLabel(u.skill)} · {u.status} ({u.score}%)
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-[#EAE5DC] pt-2.5">
                <div>
                  <strong className="text-[#29242F]">Overall Feedback: </strong>
                  <span className="text-[#4B4552]">{overallFeedback}</span>
                </div>
                {strengths && (
                  <div>
                    <strong className="text-[#29242F]">Strengths: </strong>
                    <span className="text-[#4B4552]">{strengths}</span>
                  </div>
                )}
                {areasNeedingImprovement && (
                  <div>
                    <strong className="text-[#29242F]">Needs Improvement: </strong>
                    <span className="text-[#4B4552]">{areasNeedingImprovement}</span>
                  </div>
                )}
                {recommendedPractice && (
                  <div>
                    <strong className="text-[#29242F]">Recommended Practice: </strong>
                    <span className="text-[#4B4552]">{recommendedPractice}</span>
                  </div>
                )}
              </div>

              <p className="rounded-xl bg-[#DFF2EB]/60 px-3 py-2 text-[11px] text-[#22664E]">
                Submitting completes this lesson once, appends the report to {learner?.name}&apos;s digital logbook, and preserves all prior skill assessment history.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE5DC] pt-3">
          <div>
            {step > 1 && (
              <Button variant="secondary" size="sm" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            {authCheck.allowed && booking.status !== 'Completed' && booking.status !== 'Cancelled' && (
              step < 4 ? (
                <Button
                  variant={step === 1 && attendance === 'Absent' ? 'danger' : 'primary'}
                  size="sm"
                  onClick={handleNext}
                >
                  {step === 1 && attendance === 'Absent' ? (
                    'Save Absent Attendance'
                  ) : (
                    <>
                      Continue <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={handleSubmitReport}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Submit Lesson Report
                </Button>
              )
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
