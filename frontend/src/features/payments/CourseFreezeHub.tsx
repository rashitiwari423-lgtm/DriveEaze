import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Info,
  Play,
  Plus,
  Snowflake,
  XCircle,
} from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  StatCard,
  StatusLabel,
} from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { FreezeHistoryEntry, Learner } from '../../types';
import {
  DEFAULT_FREEZE_POLICY,
  canActorApproveFreeze,
  canActorRequestResume,
  canActorSubmitFreeze,
  canRequestCourseFreeze,
  canRequestCourseResume,
  computeFreezeDurationDays,
  formatShortDate,
  getUpcomingBookingsDuringFreeze,
} from '../../utils/domain';
import { FreezeRequestModal } from './FreezeRequestModal';
import { FreezeDecisionModal } from './FreezeDecisionModal';
import { getFreezeStatusTone } from './paymentShared';

interface FlattenedFreezeRow {
  id: string;
  learner: Learner;
  entry: FreezeHistoryEntry;
  durationDays: number;
  overlappingCount: number;
}

export const CourseFreezeHub: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { role, currentUser, learners, bookings, settings, requestCourseResume } = useApp();
  const policy = settings.freezePolicy ?? DEFAULT_FREEZE_POLICY;
  const isOwner = canActorApproveFreeze(role);

  const [requestOpen, setRequestOpen] = useState(false);
  const [defaultLearnerForReq, setDefaultLearnerForReq] = useState<string | undefined>(undefined);
  const [decisionState, setDecisionState] = useState<{
    learner: Learner;
    entry: FreezeHistoryEntry;
    mode: 'freeze' | 'resume';
    initialDecision: 'Approved' | 'Rejected';
  } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'Approved' | 'Pending' | 'Resume Requested' | 'Rejected' | 'Resumed'>('all');

  const scopedLearners = useMemo(() => {
    if (role === 'learner') return learners.filter((l) => l.id === currentUser.id);
    return learners;
  }, [learners, role, currentUser.id]);

  const allRows: FlattenedFreezeRow[] = useMemo(() => {
    const out: FlattenedFreezeRow[] = [];
    for (const l of scopedLearners) {
      for (const entry of l.freezeHistory) {
        out.push({
          id: `${l.id}-${entry.id}`,
          learner: l,
          entry,
          durationDays: computeFreezeDurationDays(entry.startDate, entry.expectedResumeDate),
          overlappingCount: getUpcomingBookingsDuringFreeze(l.id, bookings, entry.startDate, entry.expectedResumeDate).length,
        });
      }
    }
    return out.sort((a, b) => b.entry.requestedAt.localeCompare(a.entry.requestedAt));
  }, [scopedLearners, bookings]);

  const pendingFreezeRows = allRows.filter((r) => r.entry.status === 'Pending');
  const pendingResumeRows = allRows.filter((r) => r.entry.status === 'Resume Requested');
  const activeFrozenRows = allRows.filter((r) => r.entry.status === 'Approved' && r.learner.courseStatus === 'Frozen');
  const historyRows =
    historyFilter === 'all' ? allRows : allRows.filter((r) => r.entry.status === historyFilter);

  const ownLearner = role === 'learner' ? scopedLearners[0] : undefined;
  const canLearnerSubmit =
    ownLearner &&
    canActorSubmitFreeze(role, currentUser.id, ownLearner.id, policy) &&
    canRequestCourseFreeze(ownLearner, undefined, policy).allowed;

  const canAnySubmit = role === 'owner' || role === 'staff' || Boolean(canLearnerSubmit);

  return (
    <div className="space-y-5">
      {/* Header action strip when not wrapped in PageHeader */}
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#29242F]">
              Course Freeze &amp; Resume Management
            </h2>
            <p className="text-xs text-[#77717B]">
              Pause active enrollments while preserving completed lessons, payment history, and agreed fee snapshots.
            </p>
          </div>
          {canAnySubmit && (
            <Button
              variant="purple"
              size="sm"
              onClick={() => {
                setDefaultLearnerForReq(role === 'learner' ? currentUser.id : undefined);
                setRequestOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Request Course Freeze
            </Button>
          )}
        </div>
      )}

      {embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#5B5560]">
            Frozen enrollments block new lesson bookings without deleting completed progress or payment history.
          </div>
          {canAnySubmit && (
            <Button
              variant="purple"
              size="sm"
              onClick={() => {
                setDefaultLearnerForReq(role === 'learner' ? currentUser.id : undefined);
                setRequestOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Request Course Freeze
            </Button>
          )}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="Pending Freeze"
          value={pendingFreezeRows.length}
          delta={isOwner ? 'Awaiting approval' : 'Under review'}
          deltaTone={pendingFreezeRows.length > 0 ? 'warning' : 'neutral'}
          icon={<Snowflake className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="Pending Resume"
          value={pendingResumeRows.length}
          delta="Ready for reactivation"
          deltaTone={pendingResumeRows.length > 0 ? 'neutral' : 'neutral'}
          icon={<Play className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Currently Frozen"
          value={activeFrozenRows.length}
          delta="New bookings blocked"
          deltaTone={activeFrozenRows.length > 0 ? 'neutral' : 'success'}
          icon={<Snowflake className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="Total Records"
          value={allRows.length}
          delta="Including resumed & rejected"
          deltaTone="neutral"
          icon={<History className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
      </div>

      {/* School policy summary */}
      <Card padding="sm" className="bg-[#FAF7ED]">
        <div className="flex flex-wrap items-start justify-between gap-3 text-xs">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[#49365F] flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0" />
              Active Course Freeze Policy
            </p>
            <p className="mt-1 text-[#5B5560]">{policy.policySummaryNote}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
            <StatusLabel label={`Max ${policy.maxFreezeDays} days`} tone="purple" />
            <StatusLabel
              label={policy.autoRefundOnFreeze ? 'Auto-refund ON' : 'No Auto-refund'}
              tone={policy.autoRefundOnFreeze ? 'warning' : 'neutral'}
            />
            <StatusLabel
              label={policy.waivePendingFeesOnFreeze ? 'Fee Waiver ON' : 'Fees Preserved'}
              tone={policy.waivePendingFeesOnFreeze ? 'warning' : 'neutral'}
            />
            <StatusLabel
              label={policy.autoExtendValidityOnFreeze ? 'Auto-extend ON' : 'Manual Validity'}
              tone={policy.autoExtendValidityOnFreeze ? 'info' : 'neutral'}
            />
          </div>
        </div>
      </Card>

      {/* Pending Freeze Requests Queue */}
      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#29242F]">
              Pending Freeze Requests
            </h3>
            <p className="text-[11px] text-[#77717B]">
              Upcoming bookings are flagged for review and are never auto-cancelled.
            </p>
          </div>
          <StatusLabel
            label={`${pendingFreezeRows.length} pending`}
            tone={pendingFreezeRows.length > 0 ? 'warning' : 'neutral'}
          />
        </div>

        {pendingFreezeRows.length === 0 ? (
          <EmptyState
            icon={<Snowflake className="h-5 w-5" />}
            title="No pending freeze requests"
            description="All submitted freeze requests have been reviewed."
          />
        ) : (
          <div className="space-y-3">
            {pendingFreezeRows.map(({ id, learner, entry, durationDays, overlappingCount }) => (
              <div
                key={id}
                className="flex flex-col gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Avatar src={learner.avatarUrl} name={learner.name} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#29242F]">{learner.name}</p>
                      <StatusLabel label={entry.reasonCategory ?? 'General'} tone="purple" />
                      <StatusLabel label="Pending" tone="warning" />
                    </div>
                    <p className="mt-0.5 text-xs text-[#5B5560]">
                      {learner.enrolledCourseName ?? 'Driving Course'} · {formatShortDate(entry.startDate)} → {formatShortDate(entry.expectedResumeDate)} ({durationDays} days)
                    </p>
                    <p className="mt-1 text-xs text-[#29242F]">{entry.reason}</p>
                    {overlappingCount > 0 && (
                      <p className="mt-1 text-[11px] font-medium text-[#8F5B0F]">
                        {overlappingCount} upcoming booking{overlappingCount > 1 ? 's' : ''} inside this window (requires manual reschedule/review).
                      </p>
                    )}
                    {entry.supportingDocumentName && (
                      <p className="mt-0.5 text-[11px] text-[#49365F]">
                        Doc metadata: {entry.supportingDocumentName}
                      </p>
                    )}
                  </div>
                </div>

                {isOwner && (
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        setDecisionState({ learner, entry, mode: 'freeze', initialDecision: 'Approved' })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setDecisionState({ learner, entry, mode: 'freeze', initialDecision: 'Rejected' })
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Active Frozen & Resume Queue */}
      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#29242F]">
              Frozen Enrollments &amp; Resume Requests
            </h3>
            <p className="text-[11px] text-[#77717B]">
              Resuming restores Active status &amp; booking eligibility without resetting lesson or payment history.
            </p>
          </div>
          <StatusLabel
            label={`${activeFrozenRows.length + pendingResumeRows.length} active`}
            tone={activeFrozenRows.length + pendingResumeRows.length > 0 ? 'info' : 'neutral'}
          />
        </div>

        {activeFrozenRows.length === 0 && pendingResumeRows.length === 0 ? (
          <EmptyState
            icon={<Play className="h-5 w-5" />}
            title="No frozen enrollments"
            description="No learners currently have a paused course enrollment."
          />
        ) : (
          <div className="space-y-3">
            {[...pendingResumeRows, ...activeFrozenRows].map(({ id, learner, entry, durationDays }) => {
              const resumeAllowed =
                canActorRequestResume(role, currentUser.id, learner.id, policy) &&
                canRequestCourseResume(learner).allowed;
              return (
                <div
                  key={id}
                  className="flex flex-col gap-3 rounded-xl border border-[#EAE5DC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Avatar src={learner.avatarUrl} name={learner.name} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#29242F]">{learner.name}</p>
                        <StatusLabel label={entry.status} tone={getFreezeStatusTone(entry.status)} />
                      </div>
                      <p className="mt-0.5 text-xs text-[#5B5560]">
                        Frozen from {formatShortDate(entry.actualStartDate ?? entry.startDate)} · Expected resume {formatShortDate(entry.expectedResumeDate)} ({durationDays}d)
                      </p>
                      <p className="mt-1 text-xs text-[#77717B]">{entry.reason}</p>
                      <p className="mt-1 text-[11px] text-[#22664E] font-medium">
                        Completed lessons preserved: {learner.completedLessons}/{learner.totalLessons}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {resumeAllowed && entry.status === 'Approved' && (
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => requestCourseResume(learner.id, 'Requested course continuation.')}
                      >
                        Request Resume
                      </Button>
                    )}
                    {isOwner && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setDecisionState({ learner, entry, mode: 'resume', initialDecision: 'Approved' })
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                        {entry.status === 'Resume Requested' ? 'Review Resume' : 'Resume Now'}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Complete Freeze History & Audit Trail */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#29242F]">
              Complete Freeze &amp; Resume History
            </h3>
            <p className="text-[11px] text-[#77717B]">
              Includes approved, pending, resume requested, rejected, and resumed periods with audit remarks.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'Pending', 'Approved', 'Resume Requested', 'Resumed', 'Rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setHistoryFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                  historyFilter === st
                    ? 'bg-[#49365F] text-white'
                    : 'bg-[#F0EBDD] text-[#5B5560] hover:text-[#29242F]'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        {historyRows.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No freeze records"
            description="No course freeze records match the selected status filter."
          />
        ) : (
          <div className="divide-y divide-[#F1ECE2] rounded-xl border border-[#EAE5DC] bg-white overflow-hidden">
            {historyRows.map(({ id, learner, entry, durationDays }) => {
              const isOpen = expandedId === id;
              return (
                <div key={id} className="p-3.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={learner.avatarUrl} name={learner.name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#29242F]">{learner.name}</span>
                          <StatusLabel label={entry.status} tone={getFreezeStatusTone(entry.status)} />
                          <span className="text-[11px] text-[#77717B]">
                            {entry.reasonCategory ?? 'General'} · {durationDays}d
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5B5560]">
                          {formatShortDate(entry.startDate)} → {formatShortDate(entry.actualResumeDate ?? entry.expectedResumeDate)}
                          {' · '}
                          {entry.reason}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : id)}
                      className="inline-flex items-center gap-1 self-start sm:self-center text-[11px] font-semibold text-[#49365F] hover:underline cursor-pointer"
                    >
                      Audit Log {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="mt-3 rounded-xl bg-[#FAF7ED] p-3 text-[11px] text-[#5B5560] space-y-2">
                      <div className="flex flex-wrap gap-4">
                        <span>Requested: {formatShortDate(entry.requestedAt)}</span>
                        {entry.reviewedBy && <span>Reviewed By: {entry.reviewedBy}</span>}
                        {entry.actualStartDate && <span>Actual Start: {formatShortDate(entry.actualStartDate)}</span>}
                        {entry.actualResumeDate && <span>Actual Resume: {formatShortDate(entry.actualResumeDate)}</span>}
                      </div>
                      {entry.decisionNote && (
                        <p>
                          <strong className="text-[#29242F]">Remarks:</strong> {entry.decisionNote}
                        </p>
                      )}
                      {entry.supportingDocumentName && (
                        <p>
                          <strong className="text-[#29242F]">Attachment Metadata:</strong> {entry.supportingDocumentName}
                        </p>
                      )}
                      {entry.approvalHistory && entry.approvalHistory.length > 0 && (
                        <div className="border-t border-[#EAE5DC] pt-2 space-y-1">
                          <p className="font-semibold text-[#49365F]">Timeline</p>
                          {entry.approvalHistory.map((h) => (
                            <p key={h.id}>
                              • <strong className="text-[#29242F]">{h.action}</strong> by {h.actor} ({h.actorRole}) on {formatShortDate(h.timestamp)}
                              {h.note ? ` — ${h.note}` : ''}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <FreezeRequestModal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        defaultLearnerId={defaultLearnerForReq}
      />

      <FreezeDecisionModal
        open={Boolean(decisionState)}
        learner={decisionState?.learner ?? null}
        entry={decisionState?.entry ?? null}
        mode={decisionState?.mode ?? 'freeze'}
        initialDecision={decisionState?.initialDecision}
        onClose={() => setDecisionState(null)}
      />
    </div>
  );
};
