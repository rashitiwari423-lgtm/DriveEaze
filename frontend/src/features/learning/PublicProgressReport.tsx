import React, { useEffect, useMemo, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  GraduationCap,
  Lock,
  MessageSquareText,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Card, ProgressRing, StatusLabel } from '../../components/common/UI';
import { TODAY_ISO } from '../../services/mockData';
import {
  formatShortDate,
  getSkillLabel,
  getSkillStatusColor,
  getSkillStatusTone,
} from '../../utils/domain';
import { buildPublicProgressSnapshot, validateShareLinkAccess } from '../../utils/phase11';
import { animateStaggerIn } from '../../utils/motion';

export const PublicProgressReport: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { learners, courses, bookings, instructors, recordShareLinkView } = useApp();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const viewedTokenRef = useRef<string | null>(null);
  const hasAnimatedRef = useRef(false);

  const validation = useMemo(
    () => validateShareLinkAccess(learners, token, TODAY_ISO),
    [learners, token],
  );

  // Record a view exactly once per valid token load
  useEffect(() => {
    if (!validation.valid) return;
    if (!token || viewedTokenRef.current === token) return;
    viewedTokenRef.current = token;
    recordShareLinkView(validation.learner.id);
  }, [validation, token, recordShareLinkView]);

  useEffect(() => {
    if (hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;
    const ctx = animateStaggerIn(rootRef.current, '[data-fg-reveal]', {
      y: 10,
      stagger: 0.05,
    });
    return () => {
      ctx?.revert();
    };
  }, []);

  const snapshot = useMemo(() => {
    if (!validation.valid) return null;
    const { learner } = validation;
    const course = courses.find((c) => c.id === learner.courseId);
    const instructor = instructors.find((i) => i.id === learner.instructorId);
    return buildPublicProgressSnapshot(learner, course, bookings, instructor, TODAY_ISO);
  }, [validation, courses, bookings, instructors]);

  const unavailableIcon = !validation.valid
    ? validation.reason === 'revoked'
      ? <Ban className="h-6 w-6 text-[#9C3B36]" />
      : validation.reason === 'expired'
        ? <CalendarClock className="h-6 w-6 text-[#8F5B0F]" />
        : <ShieldAlert className="h-6 w-6 text-[#49365F]" />
    : null;

  const unavailableTitle = !validation.valid
    ? validation.reason === 'revoked'
      ? 'Progress Link Revoked'
      : validation.reason === 'expired'
        ? 'Progress Link Expired'
        : validation.reason === 'disabled'
          ? 'Sharing Currently Disabled'
          : 'Progress Link Unavailable'
    : '';

  return (
    <div className="min-h-screen bg-[#FAF7ED] px-4 py-8 sm:py-10">
      <div ref={rootRef} className="mx-auto max-w-4xl space-y-5">
        {/* Standalone DriveEaze Public Header (no admin sidebar or navigation) */}
        <header
          data-fg-reveal
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE5DC] bg-white px-5 py-3.5 shadow-[0_2px_10px_rgba(41,36,47,0.03)]"
        >
          <BrandLogo darkText />
          <div className="flex flex-wrap items-center gap-2">
            <StatusLabel label="Read-Only Report" tone="purple" />
            <Link
              to="/login"
              className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap"
            >
              DriveEaze Sign In
            </Link>
          </div>
        </header>

        {!validation.valid || !snapshot ? (
          <Card data-fg-reveal className="py-12 px-6 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7ED] border border-[#EAE5DC]">
              {unavailableIcon}
            </div>
            <h1 className="font-display text-xl font-bold text-[#29242F]">{unavailableTitle}</h1>
            <p className="mx-auto max-w-md text-sm text-[#77717B]">
              {!validation.valid ? validation.message : 'Unable to load this progress snapshot.'}
            </p>
            <p className="text-[11px] text-[#8D8593]">
              Private student records and internal school dashboards remain protected.
            </p>
          </Card>
        ) : (
          <>
            {snapshot.isMockDemoToken && (
              <div
                data-fg-reveal
                className="rounded-xl border border-[#E7A943]/40 bg-[#FCECD2]/55 px-4 py-2.5 text-xs text-[#8F5B0F] flex items-start gap-2"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Demo preview snapshot using a mock share token. Production deployments validate
                  signed backend tokens and permissions on every server request.
                </span>
              </div>
            )}

            {/* Hero Snapshot Card */}
            <Card
              data-fg-reveal
              className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#49365F]">
                    <Lock className="h-3 w-3" /> Read-Only Progress Report
                  </span>
                  {snapshot.courseStatus && (
                    <StatusLabel
                      label={snapshot.courseStatus}
                      tone={
                        snapshot.courseStatus === 'Active'
                          ? 'success'
                          : snapshot.courseStatus === 'Completed'
                            ? 'info'
                            : snapshot.courseStatus === 'Frozen'
                              ? 'purple'
                              : 'warning'
                      }
                    />
                  )}
                </div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#29242F]">
                  {snapshot.learnerFirstName
                    ? `${snapshot.learnerFirstName}'s Driving Progress`
                    : 'Driving Training Progress'}
                </h1>
                {snapshot.permissions.courseInfo && (
                  <p className="text-xs text-[#5B5560]">
                    {snapshot.courseName}
                    {snapshot.instructorFirstName
                      ? ` · Instructor: ${snapshot.instructorFirstName}`
                      : ''}
                  </p>
                )}
                <p className="text-[11px] text-[#77717B] tabular-nums">
                  Last Updated: {formatShortDate(snapshot.lastUpdated)}
                  {snapshot.expiresAt
                    ? ` · Valid Through: ${formatShortDate(snapshot.expiresAt)}`
                    : ''}
                </p>
              </div>
              {snapshot.permissions.overallProgress &&
                snapshot.courseProgressPct !== undefined && (
                  <div className="flex items-center gap-3 shrink-0">
                    <ProgressRing
                      value={snapshot.courseProgressPct}
                      size={80}
                      strokeWidth={7}
                      color="#3D9877"
                    />
                    <div className="text-xs">
                      <div className="font-display font-bold text-[#29242F]">Overall</div>
                      <div className="text-[#77717B]">Course Completion</div>
                    </div>
                  </div>
                )}
            </Card>

            {/* Permitted Lesson Counters */}
            {(snapshot.permissions.completedLessons ||
              snapshot.permissions.remainingLessons ||
              snapshot.permissions.overallProgress) && (
              <div data-fg-reveal className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {snapshot.permissions.completedLessons &&
                  snapshot.completedLessons !== undefined && (
                    <Card padding="sm" className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-[#77717B]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#3D9877]" />
                        Completed Lessons
                      </div>
                      <div className="font-display text-2xl font-bold tabular-nums text-[#22664E]">
                        {snapshot.completedLessons}
                      </div>
                    </Card>
                  )}
                {snapshot.permissions.remainingLessons &&
                  snapshot.remainingLessons !== undefined && (
                    <Card padding="sm" className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-[#77717B]">
                        <GraduationCap className="h-3.5 w-3.5 text-[#49365F]" />
                        Remaining Lessons
                      </div>
                      <div className="font-display text-2xl font-bold tabular-nums text-[#49365F]">
                        {snapshot.remainingLessons}
                      </div>
                    </Card>
                  )}
                {snapshot.totalLessons !== undefined && (
                  <Card padding="sm" className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs text-[#77717B]">
                      <TrendingUp className="h-3.5 w-3.5 text-[#5D91B7]" />
                      Course Total
                    </div>
                    <div className="font-display text-2xl font-bold tabular-nums text-[#29242F]">
                      {snapshot.totalLessons}
                    </div>
                  </Card>
                )}
              </div>
            )}

            {/* Driving Skill Progress */}
            {snapshot.permissions.drivingSkills && snapshot.skills && (
              <Card data-fg-reveal className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#29242F]">
                      Driving Skill Progress
                    </h2>
                    <p className="text-xs text-[#77717B]">
                      Skill proficiency reflects instructor evaluations across core competencies.
                    </p>
                  </div>
                  {snapshot.skillProficiencyLabel && (
                    <StatusLabel
                      label={`${snapshot.skillProficiencyLabel} (${snapshot.skillAverageScore ?? 0}%)`}
                      tone="success"
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {snapshot.skills.map((s) => {
                    const status = s.status ?? 'Not Started';
                    return (
                      <div
                        key={s.skill}
                        className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#29242F]">
                            {getSkillLabel(s.skill)}
                          </span>
                          <StatusLabel label={status} tone={getSkillStatusTone(status)} />
                        </div>
                        <div className="h-2 rounded-full bg-[#E6E0D1] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${s.score}%`,
                              backgroundColor: getSkillStatusColor(status),
                            }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] tabular-nums text-[#77717B]">
                          <span>Updated {formatShortDate(s.updatedAt)}</span>
                          <span className="font-bold text-[#29242F]">{s.score}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Approved Instructor Feedback */}
            {snapshot.permissions.instructorFeedback && snapshot.feedbackItems && (
              <Card data-fg-reveal className="space-y-4">
                <div className="flex items-center gap-2">
                  <MessageSquareText className="h-4 w-4 text-[#49365F]" />
                  <h2 className="font-display text-base font-bold text-[#29242F]">
                    Approved Instructor Feedback
                  </h2>
                </div>
                {snapshot.feedbackItems.length === 0 ? (
                  <p className="text-xs text-[#77717B]">
                    No submitted lesson feedback reports are available yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {snapshot.feedbackItems.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#29242F]">
                            {item.lessonType} · {formatShortDate(item.date)}
                          </span>
                          <StatusLabel label={item.performanceAssessment} tone="info" />
                        </div>
                        <p className="text-[#4B4552]">{item.overallFeedback}</p>
                        {item.strengths && (
                          <p className="text-[11.5px] text-[#22664E]">
                            <strong>Strengths:</strong> {item.strengths}
                          </p>
                        )}
                        {item.recommendedPractice && (
                          <p className="text-[11.5px] text-[#49365F]">
                            <strong>Recommended Practice:</strong> {item.recommendedPractice}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            <footer
              data-fg-reveal
              className="rounded-xl border border-[#EAE5DC] bg-white/80 px-4 py-3 text-center text-[11px] text-[#77717B]"
            >
              Shared via DriveEaze Driving School · Read-Only Snapshot · Payments, identity
              documents, licence scans, private contact details, and internal administrative notes
              are excluded from this report.
            </footer>
          </>
        )}
      </div>
    </div>
  );
};
