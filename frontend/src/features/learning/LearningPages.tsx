import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  GraduationCap,
  History,
  MessageSquareText,
  Plus,
  Share2,
  ShieldAlert,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LicencesHubPage } from '../licences/LicencesHubPage';
import { ProgressShareHub } from './ProgressShareHub';
import { PublicProgressReport } from './PublicProgressReport';
import type { SkillName, SkillScore, SkillStatus } from '../../types';
import {
  canViewLearnerLogbook,
  computeLearnerLogbookStats,
  computeSkillProficiencySummary,
  defaultScoreForSkillStatus,
  formatShortDate,
  formatTime12h,
  getAccessibleLearners,
  getAttendanceTone,
  getBookingStatusTone,
  getLearnerLessonTimeline,
  getSkillLabel,
  getSkillStatusColor,
  getSkillStatusTone,
  normalizeLearnerSkills,
  SKILL_CATALOG,
} from '../../utils/domain';
import { animateStaggerIn, animateViewSwap } from '../../utils/motion';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  InputField,
  Modal,
  PageHeader,
  ProgressRing,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
  TextareaField,
} from '../../components/common/UI';
import { TODAY_ISO } from '../../services/mockData';
import { getPerformanceTone, SKILL_STATUS_OPTIONS } from '../lessons/lessonShared';

/* ---------- Shared Skill Assessment Modal ---------- */
const SkillAssessmentModal: React.FC<{
  open: boolean;
  learnerId: string;
  skill: SkillScore | null;
  onClose: () => void;
}> = ({ open, learnerId, skill, onClose }) => {
  const { updateLearnerSkillAssessment } = useApp();
  const [status, setStatus] = useState<SkillStatus>('Learning');
  const [score, setScore] = useState(40);
  const [feedback, setFeedback] = useState('');
  const [improvementArea, setImprovementArea] = useState('');

  useEffect(() => {
    if (!open || !skill) return;
    const initialStatus = skill.status ?? 'Learning';
    setStatus(initialStatus);
    setScore(skill.score);
    setFeedback('');
    setImprovementArea(skill.improvementArea ?? '');
  }, [open, skill]);

  if (!skill) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Update Skill — ${getSkillLabel(skill.skill)}`}
      subtitle="Adds a new historical assessment record without overwriting prior evaluations."
    >
      <div className="space-y-3.5">
        <div className="rounded-xl bg-[#FAF7ED] p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#77717B]">Current Status</span>
            <StatusLabel
              label={skill.status ?? 'Not Started'}
              tone={getSkillStatusTone(skill.status ?? 'Not Started')}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#5B5560]">{skill.notes}</p>
        </div>

        <SelectField
          label="New Skill Status"
          value={status}
          onChange={(e) => {
            const next = e.target.value as SkillStatus;
            setStatus(next);
            setScore(defaultScoreForSkillStatus(next));
          }}
          options={SKILL_STATUS_OPTIONS.map((s) => ({ label: s, value: s }))}
        />

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[#29242F]">
            Readiness Score ({score}%)
          </label>
          <input
            type="range"
            min={0}
            max={100}
            value={score}
            onChange={(e) => setScore(Number(e.target.value))}
            className="w-full accent-[#49365F]"
          />
        </div>

        <TextareaField
          label="Instructor Feedback / Remarks *"
          placeholder="Record observed control, confidence, and traffic response..."
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          rows={2}
        />

        <TextareaField
          label="Area Needing Improvement"
          placeholder="What should the learner practice next?"
          value={improvementArea}
          onChange={(e) => setImprovementArea(e.target.value)}
          rows={2}
        />

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              const res = updateLearnerSkillAssessment(learnerId, {
                skill: skill.skill,
                status,
                score,
                feedback: feedback.trim() || skill.notes,
                improvementArea: improvementArea.trim() || undefined,
              });
              if (res.ok) onClose();
            }}
          >
            Save Assessment
          </Button>
        </div>
      </div>
    </Modal>
  );
};

/* ---------- Learner Progress & Course Freeze Page ---------- */
export const ProgressPage: React.FC = () => {
  const {
    learners,
    bookings,
    courses,
    addPracticeTest,
    requestCourseFreeze,
    decideCourseFreeze,
    resumeLearnerCourse,
    role,
    currentUser,
  } = useApp();
  const navigate = useNavigate();

  const accessibleLearners = useMemo(
    () => getAccessibleLearners(role, currentUser.id, learners, bookings),
    [role, currentUser.id, learners, bookings],
  );

  const [selectedId, setSelectedId] = useState(accessibleLearners[0]?.id ?? '');
  const learner =
    accessibleLearners.find((l) => l.id === selectedId) ?? accessibleLearners[0];

  const [assessTarget, setAssessTarget] = useState<SkillScore | null>(null);
  const [expandedSkill, setExpandedSkill] = useState<SkillName | null>(null);
  const [testOpen, setTestOpen] = useState(false);
  const [testForm, setTestForm] = useState({ title: '', date: TODAY_ISO, score: 80, maxScore: 100 });

  const [freezeOpen, setFreezeOpen] = useState(false);
  const [freezeForm, setFreezeForm] = useState({
    startDate: '2026-12-28',
    expectedResumeDate: '2027-01-15',
    reason: 'Exam schedule',
  });

  if (!learner) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="No accessible learners"
        description="You currently have no assigned learners to review."
      />
    );
  }

  const normalizedSkills = normalizeLearnerSkills(learner.skills, TODAY_ISO);
  const proficiency = computeSkillProficiencySummary(normalizedSkills);
  const course = courses.find((c) => c.id === learner.courseId);
  const stats = computeLearnerLogbookStats(learner, bookings, course, TODAY_ISO);
  const canAssess = role === 'owner' || role === 'instructor';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Learner Progress"
        subtitle="Track all 12 core driving skills, historical assessments, practice tests, and course freeze requests."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {role !== 'learner' && accessibleLearners.length > 1 && (
              <SelectField
                label=""
                aria-label="Choose learner"
                value={learner.id}
                onChange={(e) => setSelectedId(e.target.value)}
                options={accessibleLearners.map((l) => ({ label: l.name, value: l.id }))}
              />
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate(`/logbook/${learner.id}`)}
            >
              <BookOpen className="h-3.5 w-3.5" /> Digital Logbook
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setFreezeOpen(true)}>
              <Snowflake className="h-3.5 w-3.5" /> Freeze Request
            </Button>
            {canAssess && (
              <Button size="sm" variant="primary" onClick={() => setTestOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Log Practice Test
              </Button>
            )}
          </div>
        }
      />

      {/* Separate Course Progress vs Skill Proficiency KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex items-center gap-4">
          <ProgressRing value={proficiency.averageScore} size={62} strokeWidth={6} color="#3D9877" />
          <div>
            <div className="text-xs text-[#77717B]">Skill Proficiency</div>
            <div className="font-display text-base font-bold text-[#29242F]">
              {proficiency.label}
            </div>
            <div className="text-[11px] tabular-nums text-[#5B5560]">
              {proficiency.completed + proficiency.proficient} / 12 proficient+
            </div>
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[#77717B]">Course Completion</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#29242F]">
            {stats.courseProgressPct}%
          </div>
          <div className="text-[11px] tabular-nums text-[#5B5560]">
            {stats.completedLessons} / {stats.totalCourseLessons} valid lessons
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[#77717B]">Remaining Lessons</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#49365F]">
            {stats.remainingLessons}
          </div>
          <div className="text-[11px] tabular-nums text-[#5B5560]">
            {stats.cancelledLessons} cancelled excluded
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[#77717B]">Enrollment Status</div>
          <div className="mt-2 flex items-center gap-2">
            <StatusLabel
              label={learner.courseStatus}
              tone={
                learner.courseStatus === 'Active'
                  ? 'success'
                  : learner.courseStatus === 'Frozen'
                    ? 'purple'
                    : learner.courseStatus === 'Completed'
                      ? 'info'
                      : 'warning'
              }
            />
            {learner.courseStatus === 'Frozen' && role !== 'learner' && (
              <Button size="sm" variant="soft" onClick={() => resumeLearnerCourse(learner.id)}>
                Resume
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* 12 Driving Skills Grid */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#29242F]">
              Driving Skill Progress (12 Core Skills)
            </h2>
            <p className="text-xs text-[#77717B]">
              Skill mastery is tracked independently from lesson completion count.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5B5560] tabular-nums">
            <span>{proficiency.completed} Completed</span>
            <span>·</span>
            <span>{proficiency.proficient} Proficient</span>
            <span>·</span>
            <span>{proficiency.improving} Improving</span>
            <span>·</span>
            <span>{proficiency.learning} Learning</span>
            <span>·</span>
            <span>{proficiency.notStarted} Not Started</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {normalizedSkills.map((s) => {
            const st = s.status ?? 'Not Started';
            const isExpanded = expandedSkill === s.skill;
            const meta = SKILL_CATALOG.find((item) => item.key === s.skill);
            return (
              <div
                key={s.skill}
                className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#29242F]">
                      {getSkillLabel(s.skill)}
                    </div>
                    <div className="text-[10.5px] text-[#77717B]">
                      {meta?.category} · Updated {formatShortDate(s.updatedAt)}
                    </div>
                  </div>
                  <StatusLabel label={st} tone={getSkillStatusTone(st)} />
                </div>

                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-[#E6E0D1] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${s.score}%`,
                        backgroundColor: getSkillStatusColor(st),
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] tabular-nums text-[#5B5560]">
                    <span>Readiness</span>
                    <span className="font-bold text-[#29242F]">{s.score}%</span>
                  </div>
                </div>

                <p className="text-[11px] text-[#4B4552]">{s.notes}</p>
                {s.improvementArea && (
                  <p className="text-[10.5px] text-[#8F5B0F]">Focus: {s.improvementArea}</p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EAE5DC]">
                  <button
                    type="button"
                    onClick={() => setExpandedSkill(isExpanded ? null : s.skill)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#49365F] hover:underline cursor-pointer"
                  >
                    <History className="h-3 w-3" />
                    History ({s.history?.length ?? 0})
                    {isExpanded ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                  {canAssess && (
                    <Button size="sm" variant="secondary" onClick={() => setAssessTarget(s)}>
                      Assess
                    </Button>
                  )}
                </div>

                {isExpanded && (
                  <div className="space-y-1.5 rounded-lg bg-white border border-[#EAE5DC] p-2.5">
                    {!s.history || s.history.length === 0 ? (
                      <p className="text-[11px] text-[#77717B]">No past assessments recorded.</p>
                    ) : (
                      [...s.history].reverse().map((h) => (
                        <div key={h.id} className="text-[10.5px] border-b border-[#F1ECE2] last:border-0 pb-1.5 last:pb-0">
                          <div className="flex justify-between font-semibold text-[#29242F]">
                            <span>{h.status} ({h.score}%)</span>
                            <span className="tabular-nums text-[#77717B]">{h.assessedAt}</span>
                          </div>
                          <div className="text-[#5B5560]">{h.feedback}</div>
                          <div className="text-[#77717B]">By {h.assessedBy}</div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#29242F]">Practice Test Scores</h2>
          {learner.practiceTests.length === 0 ? (
            <p className="text-xs text-[#77717B]">No practice tests logged yet.</p>
          ) : (
            learner.practiceTests.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl bg-[#FAF7ED] p-3 text-xs">
                <div>
                  <div className="font-semibold text-[#29242F]">{t.title}</div>
                  <div className="text-[#77717B] tabular-nums">{t.date}</div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-bold tabular-nums">{t.score}/{t.maxScore}</span>
                  <StatusLabel label={t.status} tone={t.status === 'Passed' ? 'success' : 'warning'} />
                </div>
              </div>
            ))
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#29242F]">Course Freeze History</h2>
          {learner.freezeHistory.length === 0 ? (
            <p className="text-xs text-[#77717B]">No freeze requests submitted for {learner.name}.</p>
          ) : (
            learner.freezeHistory.map((fr) => (
              <div key={fr.id} className="rounded-xl bg-[#FAF7ED] p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-[#29242F]">{fr.reason}</strong>
                  <StatusLabel
                    label={fr.status}
                    tone={
                      fr.status === 'Pending'
                        ? 'warning'
                        : fr.status === 'Approved'
                          ? 'info'
                          : fr.status === 'Resume Requested'
                            ? 'purple'
                            : fr.status === 'Rejected'
                              ? 'danger'
                              : 'success'
                    }
                  />
                </div>
                <div className="text-[#77717B] tabular-nums">{fr.startDate} → {fr.expectedResumeDate}</div>
                {fr.status === 'Pending' && role === 'owner' && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="primary" onClick={() => decideCourseFreeze(learner.id, fr.id, 'Approved', 'Approved via Progress panel')}>Approve</Button>
                    <Button size="sm" variant="secondary" onClick={() => decideCourseFreeze(learner.id, fr.id, 'Rejected', 'Rejected via Progress panel')}>Reject</Button>
                  </div>
                )}
              </div>
            ))
          )}
        </Card>
      </div>

      <SkillAssessmentModal
        open={Boolean(assessTarget)}
        learnerId={learner.id}
        skill={assessTarget}
        onClose={() => setAssessTarget(null)}
      />

      <Modal open={testOpen} onClose={() => setTestOpen(false)} title="Record Practice Test">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!testForm.title.trim()) return;
            addPracticeTest(learner.id, testForm);
            setTestOpen(false);
          }}
          className="space-y-3"
        >
          <InputField label="Test Title" required placeholder="e.g. Reverse Parking Drill" value={testForm.title} onChange={(e) => setTestForm({ ...testForm, title: e.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <InputField label="Date" type="date" value={testForm.date} onChange={(e) => setTestForm({ ...testForm, date: e.target.value })} />
            <InputField label="Score" type="number" value={testForm.score} onChange={(e) => setTestForm({ ...testForm, score: Number(e.target.value) })} />
            <InputField label="Max" type="number" value={testForm.maxScore} onChange={(e) => setTestForm({ ...testForm, maxScore: Number(e.target.value) })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTestOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Score</Button>
          </div>
        </form>
      </Modal>

      <Modal open={freezeOpen} onClose={() => setFreezeOpen(false)} title="Request Course Freeze">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestCourseFreeze(learner.id, freezeForm);
            setFreezeOpen(false);
          }}
          className="space-y-3"
        >
          <SelectField
            label="Reason"
            value={freezeForm.reason}
            onChange={(e) => setFreezeForm({ ...freezeForm, reason: e.target.value })}
            options={['Exam schedule', 'Medical recovery', 'Travel out of city', 'Work shift conflict', 'Other'].map((r) => ({ label: r, value: r }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Start Date" type="date" value={freezeForm.startDate} onChange={(e) => setFreezeForm({ ...freezeForm, startDate: e.target.value })} />
            <InputField label="Expected Resume" type="date" value={freezeForm.expectedResumeDate} onChange={(e) => setFreezeForm({ ...freezeForm, expectedResumeDate: e.target.value })} />
          </div>
          <TextareaField label="Additional Note (optional)" value={freezeForm.reason} onChange={(e) => setFreezeForm({ ...freezeForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFreezeOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

/* ---------- Complete Digital Learner Logbook ---------- */
export const LogbookPage: React.FC = () => {
  const { learnerId: paramLearnerId } = useParams<{ learnerId?: string }>();
  const navigate = useNavigate();
  const { learners, courses, instructors, vehicles, bookings, role, currentUser } = useApp();

  const accessibleLearners = useMemo(
    () => getAccessibleLearners(role, currentUser.id, learners, bookings),
    [role, currentUser.id, learners, bookings],
  );

  const [selectedId, setSelectedId] = useState(
    paramLearnerId ?? accessibleLearners[0]?.id ?? '',
  );
  const [sectionTab, setSectionTab] = useState<'timeline' | 'skills' | 'feedback' | 'course'>(
    'timeline',
  );
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'completed' | 'upcoming' | 'absent'>(
    'all',
  );
  const [expandedSkill, setExpandedSkill] = useState<SkillName | null>(null);
  const [assessTarget, setAssessTarget] = useState<SkillScore | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (paramLearnerId) {
      setSelectedId(paramLearnerId);
    } else if (accessibleLearners.length > 0 && !accessibleLearners.some((l) => l.id === selectedId)) {
      setSelectedId(accessibleLearners[0].id);
    }
  }, [paramLearnerId, accessibleLearners, selectedId]);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(rootRef.current, '[data-fg-reveal]', { y: 10, stagger: 0.045 });
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) return;
    const tw = animateViewSwap(sectionRef.current, { y: 8, duration: 0.24 });
    return () => {
      tw?.kill();
    };
  }, [sectionTab]);

  // Explicit access check when navigating directly to /logbook/:learnerId
  const explicitTarget = paramLearnerId ? learners.find((l) => l.id === paramLearnerId) : undefined;
  if (
    paramLearnerId &&
    explicitTarget &&
    !canViewLearnerLogbook(role, currentUser.id, explicitTarget, bookings)
  ) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Access Restricted"
        description="You can only access your own digital learner logbook."
        action={
          <Button variant="primary" onClick={() => navigate('/logbook')}>
            Open My Logbook
          </Button>
        }
      />
    );
  }

  const learner =
    accessibleLearners.find((l) => l.id === selectedId) ?? accessibleLearners[0];
  if (!learner) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title="No learner logbook available"
        description="Enroll a learner or ask an administrator to assign learners to your account."
      />
    );
  }

  const course = courses.find((c) => c.id === learner.courseId);
  const inst = instructors.find((i) => i.id === learner.instructorId);
  const stats = computeLearnerLogbookStats(learner, bookings, course, TODAY_ISO);
  const normalizedSkills = normalizeLearnerSkills(learner.skills, TODAY_ISO);
  const proficiency = computeSkillProficiencySummary(normalizedSkills);
  const timeline = getLearnerLessonTimeline(learner.id, bookings);
  const filteredTimeline = [...timeline].reverse().filter(({ booking }) => {
    if (timelineFilter === 'completed') return booking.status === 'Completed';
    if (timelineFilter === 'upcoming')
      return booking.status !== 'Completed' && booking.status !== 'Cancelled' && booking.status !== 'No Show';
    if (timelineFilter === 'absent')
      return booking.attendance === 'Absent' || booking.status === 'Cancelled' || booking.status === 'No Show';
    return true;
  });

  const submittedReports = [...timeline]
    .reverse()
    .map((e) => e.booking)
    .filter((b) => Boolean(b.lessonReport));
  const latestReportBooking = submittedReports[0];
  const canAssess = role === 'owner' || role === 'instructor';

  return (
    <div ref={rootRef} className="space-y-5 max-w-6xl">
      <div data-fg-reveal>
        <PageHeader
          title="Digital Learner Logbook"
          subtitle="Complete chronological training record, lesson statistics, driving skills, and instructor feedback."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {role !== 'learner' && accessibleLearners.length > 0 && (
                <SelectField
                  label=""
                  aria-label="Select learner logbook"
                  value={learner.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedId(nextId);
                    navigate(`/logbook/${nextId}`);
                  }}
                  options={accessibleLearners.map((l) => ({
                    label: `${l.name} (${l.learnerCode ?? 'LRN'})`,
                    value: l.id,
                  }))}
                />
              )}
              {(role === 'owner' || role === 'staff' || role === 'learner') && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/sharing?learnerId=${learner.id}`)}
                >
                  <Share2 className="h-3.5 w-3.5" /> Share Progress
                </Button>
              )}
              {role !== 'learner' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/learners/${learner.id}`)}
                >
                  Learner Profile
                </Button>
              )}
            </div>
          }
        />
      </div>

      {/* A. Learner Overview Hero */}
      <Card data-fg-reveal className="bg-[#FFFDF7] flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start sm:items-center gap-4">
          <Avatar src={learner.avatarUrl} name={learner.name} size="xl" />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-[#29242F]">{learner.name}</h2>
              <span className="font-mono text-xs font-semibold text-[#49365F] bg-[#EDE6F5] px-2 py-0.5 rounded-md">
                {learner.learnerCode ?? learner.id}
              </span>
              <StatusLabel
                label={learner.courseStatus}
                tone={
                  learner.courseStatus === 'Active'
                    ? 'success'
                    : learner.courseStatus === 'Completed'
                      ? 'info'
                      : learner.courseStatus === 'Frozen'
                        ? 'purple'
                        : 'warning'
                }
              />
            </div>
            <p className="text-xs text-[#5B5560]">
              {course?.name ?? 'Standard Course'} · Enrolled{' '}
              <span className="tabular-nums">{formatShortDate(learner.enrollmentDate)}</span> ·
              Instructor: <strong className="text-[#29242F]">{inst?.name ?? '—'}</strong>
            </p>
            <p className="text-[11.5px] text-[#77717B] tabular-nums">
              Licence: {learner.licence.licenceNumber} · Valid through {formatShortDate(learner.licence.expiryDate)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-5 shrink-0">
          <div className="flex items-center gap-3">
            <ProgressRing value={stats.courseProgressPct} size={64} strokeWidth={6} color="#49365F" />
            <div className="text-xs">
              <div className="font-bold text-[#29242F]">Course Progress</div>
              <div className="text-[11px] tabular-nums text-[#77717B]">
                {stats.completedLessons} / {stats.totalCourseLessons} lessons
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 border-l border-[#EAE5DC] pl-5">
            <ProgressRing value={proficiency.averageScore} size={64} strokeWidth={6} color="#3D9877" />
            <div className="text-xs">
              <div className="font-bold text-[#29242F]">Skill Proficiency</div>
              <div className="text-[11px] text-[#77717B]">{proficiency.label}</div>
            </div>
          </div>
        </div>
      </Card>

      {/* B. Lesson Statistics Row */}
      <div data-fg-reveal className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="Scheduled"
          value={stats.totalScheduled}
          icon={<BookOpen className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Completed"
          value={stats.completedLessons}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="Remaining"
          value={stats.remainingLessons}
          icon={<GraduationCap className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="Cancelled"
          value={stats.cancelledLessons}
          icon={<AlertTriangle className="h-4 w-4" />}
          accentBg="bg-[#FAE2E0]"
          accentColor="text-[#9C3B36]"
        />
        <div className="col-span-2 sm:col-span-1">
          <Card padding="sm" className="h-full flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-[#77717B]">Attendance Summary</div>
            <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[11px] tabular-nums">
              <div className="rounded-lg bg-[#DFF2EB] py-1 text-[#22664E]">
                <div className="font-bold">{stats.attendanceSummary.present}</div>
                <div className="text-[9.5px]">Present</div>
              </div>
              <div className="rounded-lg bg-[#FCECD2] py-1 text-[#8F5B0F]">
                <div className="font-bold">{stats.attendanceSummary.late}</div>
                <div className="text-[9.5px]">Late</div>
              </div>
              <div className="rounded-lg bg-[#FAE2E0] py-1 text-[#9C3B36]">
                <div className="font-bold">{stats.attendanceSummary.absent}</div>
                <div className="text-[9.5px]">Absent</div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Section Tabs */}
      <div data-fg-reveal>
        <Tabs
          active={sectionTab}
          onChange={(v) => setSectionTab(v as typeof sectionTab)}
          tabs={[
            { id: 'timeline', label: 'Lesson History', count: timeline.length },
            { id: 'skills', label: 'Skill Progress', count: normalizedSkills.length },
            { id: 'feedback', label: 'Instructor Feedback', count: submittedReports.length },
            { id: 'course', label: 'Course Progress' },
          ]}
        />
      </div>

      <div ref={sectionRef}>
        {/* C. Chronological Lesson History Timeline */}
        {sectionTab === 'timeline' && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#49365F]" />
                <h3 className="font-display text-base font-bold text-[#29242F]">
                  Lesson History Timeline
                </h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'completed', 'upcoming', 'absent'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTimelineFilter(f)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
                      timelineFilter === f
                        ? 'bg-[#49365F] text-white'
                        : 'bg-[#FAF7ED] text-[#5B5560] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {f === 'absent' ? 'Absent / Cancelled' : f}
                  </button>
                ))}
              </div>
            </div>

            {filteredTimeline.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#77717B]">
                No lesson records match this filter.
              </p>
            ) : (
              <div className="relative border-l-2 border-[#EAE5DC] pl-6 space-y-4 ml-2">
                {filteredTimeline.map(({ lessonNumber, booking }) => {
                  const rowInst = instructors.find((i) => i.id === booking.instructorId);
                  const rowVeh = vehicles.find((v) => v.id === booking.vehicleId);
                  return (
                    <div key={booking.id} className="relative">
                      <span
                        className={`absolute -left-[31px] top-2 h-3.5 w-3.5 rounded-full ring-4 ring-white ${
                          booking.status === 'Completed'
                            ? 'bg-[#3D9877]'
                            : booking.attendance === 'Absent' || booking.status === 'Cancelled'
                              ? 'bg-[#D66B65]'
                              : 'bg-[#E8B94F]'
                        }`}
                      />
                      <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-4 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold text-[#49365F]">
                                Lesson #{lessonNumber}
                              </span>
                              <span className="font-display text-sm font-bold text-[#29242F]">
                                {booking.lessonType}
                              </span>
                              <StatusLabel
                                label={booking.status}
                                tone={getBookingStatusTone(booking.status)}
                              />
                              <StatusLabel
                                label={booking.attendance}
                                tone={getAttendanceTone(booking.attendance)}
                              />
                            </div>
                            <p className="mt-1 text-[11.5px] tabular-nums text-[#5B5560]">
                              {formatShortDate(booking.date)} · {formatTime12h(booking.startTime)}–
                              {formatTime12h(booking.endTime)} · {rowInst?.name ?? '—'} ·{' '}
                              {rowVeh?.name ?? '—'}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/lessons/${booking.id}`)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {booking.lessonReport ? 'View Report' : 'View Lesson'}
                          </Button>
                        </div>

                        {booking.skillsPracticed && booking.skillsPracticed.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {booking.skillsPracticed.map((sk) => (
                              <span
                                key={sk}
                                className="rounded-md bg-white border border-[#EAE5DC] px-2 py-0.5 text-[10.5px] font-medium text-[#29242F]"
                              >
                                {getSkillLabel(sk)}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="text-xs text-[#4B4552]">
                          {booking.lessonReport?.overallFeedback ??
                            booking.feedback ??
                            `Scheduled pickup at ${booking.pickupLocation}.`}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div className="relative">
                  <span className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full bg-[#49365F] ring-4 ring-white" />
                  <div className="text-xs text-[#5B5560]">
                    <strong className="text-[#29242F]">Enrolled in {course?.name}</strong> ·{' '}
                    <span className="tabular-nums">{formatShortDate(learner.enrollmentDate)}</span>
                  </div>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* D. Skill Progress Overview */}
        {sectionTab === 'skills' && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#3D9877]" />
                <h3 className="font-display text-base font-bold text-[#29242F]">
                  Skill Progress Overview (12 Driving Skills)
                </h3>
              </div>
              <span className="text-xs text-[#77717B]">
                Evaluations preserved separately from lesson completion count
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {normalizedSkills.map((s) => {
                const st = s.status ?? 'Not Started';
                const isExpanded = expandedSkill === s.skill;
                return (
                  <div
                    key={s.skill}
                    className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#29242F]">
                          {getSkillLabel(s.skill)}
                        </div>
                        <div className="text-[10.5px] tabular-nums text-[#77717B]">
                          Last assessed {formatShortDate(s.updatedAt)}
                        </div>
                      </div>
                      <StatusLabel label={st} tone={getSkillStatusTone(st)} />
                    </div>
                    <div className="h-2 rounded-full bg-[#E6E0D1] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${s.score}%`, backgroundColor: getSkillStatusColor(st) }}
                      />
                    </div>
                    <p className="text-[11px] text-[#4B4552]">{s.notes}</p>
                    <div className="flex items-center justify-between pt-1 border-t border-[#EAE5DC]">
                      <button
                        type="button"
                        onClick={() => setExpandedSkill(isExpanded ? null : s.skill)}
                        className="text-[11px] font-semibold text-[#49365F] hover:underline cursor-pointer"
                      >
                        History ({s.history?.length ?? 0})
                      </button>
                      {canAssess && (
                        <Button size="sm" variant="secondary" onClick={() => setAssessTarget(s)}>
                          Update
                        </Button>
                      )}
                    </div>
                    {isExpanded && (
                      <div className="rounded-lg bg-white border border-[#EAE5DC] p-2.5 space-y-1.5">
                        {!s.history || s.history.length === 0 ? (
                          <p className="text-[10.5px] text-[#77717B]">No history recorded.</p>
                        ) : (
                          [...s.history].reverse().map((h) => (
                            <div key={h.id} className="text-[10.5px] border-b border-[#F1ECE2] last:border-0 pb-1 last:pb-0">
                              <div className="flex justify-between font-semibold text-[#29242F]">
                                <span>{h.status} ({h.score}%)</span>
                                <span className="tabular-nums text-[#77717B]">{h.assessedAt}</span>
                              </div>
                              <div className="text-[#5B5560]">{h.feedback}</div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* E. Instructor Feedback Summary */}
        {sectionTab === 'feedback' && (
          <div className="space-y-4">
            {latestReportBooking?.lessonReport ? (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquareText className="h-4 w-4 text-[#49365F]" />
                    <h3 className="font-display text-base font-bold text-[#29242F]">
                      Latest Instructor Feedback
                    </h3>
                  </div>
                  <StatusLabel
                    label={latestReportBooking.lessonReport.performanceAssessment}
                    tone={getPerformanceTone(latestReportBooking.lessonReport.performanceAssessment)}
                  />
                </div>
                <p className="text-[11.5px] text-[#77717B] tabular-nums">
                  {latestReportBooking.lessonReport.submittedBy} ·{' '}
                  {formatShortDate(latestReportBooking.date)} ({latestReportBooking.lessonType})
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                  <div className="rounded-xl bg-[#FAF7ED] p-3.5 md:col-span-2">
                    <div className="font-semibold text-[#29242F] mb-1">Overall Feedback</div>
                    <p className="text-[#4B4552]">{latestReportBooking.lessonReport.overallFeedback}</p>
                  </div>
                  <div className="rounded-xl bg-[#DFF2EB]/45 p-3.5">
                    <div className="font-semibold text-[#22664E] mb-1">Strengths</div>
                    <p className="text-[#29242F]">{latestReportBooking.lessonReport.strengths}</p>
                  </div>
                  <div className="rounded-xl bg-[#FCECD2]/45 p-3.5">
                    <div className="font-semibold text-[#8F5B0F] mb-1">Areas Needing Improvement</div>
                    <p className="text-[#29242F]">{latestReportBooking.lessonReport.areasNeedingImprovement}</p>
                  </div>
                  <div className="rounded-xl bg-[#EDE6F5]/45 p-3.5 md:col-span-2">
                    <div className="font-semibold text-[#49365F] mb-1">Recommended Practice</div>
                    <p className="text-[#29242F]">{latestReportBooking.lessonReport.recommendedPractice}</p>
                  </div>
                </div>
              </Card>
            ) : (
              <EmptyState
                icon={<MessageSquareText className="h-5 w-5" />}
                title="No instructor feedback reports yet"
                description="Completed lesson reports submitted by the assigned instructor will appear here."
              />
            )}

            {submittedReports.length > 1 && (
              <Card className="space-y-3">
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  Earlier Submitted Feedback ({submittedReports.length - 1})
                </h3>
                <div className="space-y-2.5">
                  {submittedReports.slice(1).map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3.5 text-xs"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <div className="font-semibold text-[#29242F]">
                          {b.lessonType} · {formatShortDate(b.date)} · {b.lessonReport?.submittedBy}
                        </div>
                        <p className="text-[#4B4552]">{b.lessonReport?.overallFeedback}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/lessons/${b.id}`)}
                      >
                        Open Report
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}

        {/* F. Course Progress (Explicitly separate from Skill Proficiency) */}
        {sectionTab === 'course' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#49365F]" />
                <h3 className="font-display text-base font-bold text-[#29242F]">
                  Course Completion Summary
                </h3>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#77717B]">Course Name</span>
                  <strong className="text-[#29242F]">{course?.name ?? '—'}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77717B]">Total Enrolled Lessons</span>
                  <strong className="tabular-nums text-[#29242F]">{stats.totalCourseLessons}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77717B]">Completed (Valid Attendance)</span>
                  <strong className="tabular-nums text-[#22664E]">{stats.completedLessons}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77717B]">Remaining Lessons</span>
                  <strong className="tabular-nums text-[#49365F]">{stats.remainingLessons}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77717B]">Cancelled (Excluded)</span>
                  <strong className="tabular-nums text-[#9C3B36]">{stats.cancelledLessons}</strong>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-[#EAE5DC]">
                  <span className="text-[#77717B]">Training Status</span>
                  <StatusLabel
                    label={stats.trainingStatus}
                    tone={stats.trainingStatus === 'Active' ? 'success' : stats.trainingStatus === 'Completed' ? 'info' : 'warning'}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>Course Progress</span>
                  <span className="tabular-nums text-[#49365F]">{stats.courseProgressPct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#ECE7DA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#49365F]"
                    style={{ width: `${stats.courseProgressPct}%` }}
                  />
                </div>
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#3D9877]" />
                <h3 className="font-display text-base font-bold text-[#29242F]">
                  Driving Skill Proficiency (Separate Metric)
                </h3>
              </div>
              <p className="text-xs text-[#5B5560]">
                Finishing all scheduled lessons does not automatically mark every driving skill as Completed. Proficiency requires instructor assessment across all 12 competencies.
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                <div className="rounded-xl bg-[#DFF2EB]/60 p-3">
                  <div className="text-[#22664E] font-bold text-lg">{proficiency.completed}</div>
                  <div className="text-[#22664E]">Completed Skills</div>
                </div>
                <div className="rounded-xl bg-[#EDE6F5]/70 p-3">
                  <div className="text-[#49365F] font-bold text-lg">{proficiency.proficient}</div>
                  <div className="text-[#49365F]">Proficient Skills</div>
                </div>
                <div className="rounded-xl bg-[#FCECD2]/70 p-3">
                  <div className="text-[#8F5B0F] font-bold text-lg">{proficiency.improving}</div>
                  <div className="text-[#8F5B0F]">Improving</div>
                </div>
                <div className="rounded-xl bg-[#DFECF6]/70 p-3">
                  <div className="text-[#2C5B7D] font-bold text-lg">
                    {proficiency.learning + proficiency.notStarted}
                  </div>
                  <div className="text-[#2C5B7D]">Learning / Not Started</div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      <SkillAssessmentModal
        open={Boolean(assessTarget)}
        learnerId={learner.id}
        skill={assessTarget}
        onClose={() => setAssessTarget(null)}
      />
    </div>
  );
};

/* ---------- Licence & RTO Management ---------- */
export const LicencesPage: React.FC = () => <LicencesHubPage />;

/* ---------- Progress Sharing Controls ---------- */
export const ProgressSharePage: React.FC = () => <ProgressShareHub />;

/* ---------- Public Read-Only Progress Page ---------- */
export const PublicProgressPage: React.FC = () => <PublicProgressReport />;
