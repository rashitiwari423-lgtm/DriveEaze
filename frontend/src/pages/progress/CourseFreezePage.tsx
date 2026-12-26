import { useState } from 'react';
import { Check, PauseCircle, PlayCircle, X } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  DatePicker,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/utils/formatters';

export function CourseFreezePage() {
  const { user } = useAuth();
  const { learners, freezeRequests, submitFreezeRequest, reviewFreezeRequest } = useAppData();
  const { pushToast } = useToast();

  const defaultLearner =
    user?.role === 'LEARNER' && user.learnerId ? user.learnerId : learners[0]?.id ?? '';
  const [learnerId, setLearnerId] = useState(defaultLearner);
  const [reasonCategory, setReasonCategory] = useState('Out-of-town travel');
  const [reasonNote, setReasonNote] = useState('');
  const [startDate, setStartDate] = useState('2026-12-28');
  const [expectedResumeDate, setExpectedResumeDate] = useState('2027-01-12');

  const canReview = user?.role === 'OWNER' || user?.role === 'STAFF';
  const visibleRequests =
    user?.role === 'LEARNER' && user.learnerId
      ? freezeRequests.filter((f) => f.learnerId === user.learnerId)
      : freezeRequests;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const combinedReason = reasonNote.trim() ? `${reasonCategory}: ${reasonNote.trim()}` : reasonCategory;
    const res = submitFreezeRequest(learnerId, startDate, expectedResumeDate, combinedReason);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Request failed', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Freeze request submitted',
      description: 'Remaining lesson credits and fee balances remain preserved.',
    });
    setReasonNote('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Course Freeze & Resume"
        subtitle="Temporarily pause an enrollment without forfeiting paid fees or remaining lesson credits."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader
            title="Submit Freeze Request"
            subtitle="Pauses future bookings while keeping fee balances intact"
            action={<PauseCircle className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
          />
          <form onSubmit={handleSubmit} className="space-y-4">
            {user?.role !== 'LEARNER' && (
              <Select
                label="Learner"
                value={learnerId}
                onChange={(e) => setLearnerId(e.target.value)}
                options={learners
                  .filter((l) => l.status === 'Active')
                  .map((l) => ({ label: `${l.name} (${l.courseName})`, value: l.id }))}
              />
            )}
            <Select
              label="Reason"
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value)}
              options={[
                { label: 'Out-of-town travel', value: 'Out-of-town travel' },
                { label: 'Academic / Exam schedule', value: 'Academic / Exam schedule' },
                { label: 'Personal / Family schedule', value: 'Personal / Family schedule' },
                { label: 'Health recovery', value: 'Health recovery' },
              ]}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <DatePicker label="Effective start date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              <DatePicker label="Expected resume date" value={expectedResumeDate} onChange={(e) => setExpectedResumeDate(e.target.value)} required />
            </div>
            <Textarea
              label="Additional context (optional)"
              value={reasonNote}
              onChange={(e) => setReasonNote(e.target.value)}
              placeholder="Optional note for scheduling desk..."
            />
            <Button type="submit" className="w-full">
              Submit Freeze Request
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader
            title="Freeze & Resume Queue"
            subtitle="Approving a freeze releases future scheduled slots without charging credits"
          />
          <div className="space-y-3">
            {visibleRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-panel border border-line bg-brand-cream-soft/65 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-ink-primary">
                      {req.learnerName} — {req.courseName}
                    </h3>
                    <p className="text-xs text-ink-secondary">{req.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={req.enrollmentStatus} />
                    <StatusBadge label={req.status} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary tabular-nums">
                  <span>Start: {formatDate(req.startDate)}</span>
                  <span>Expected Resume: {formatDate(req.expectedResumeDate)}</span>
                  <span className="font-semibold text-brand-purple">
                    {req.preservedCredits} credits preserved
                  </span>
                </div>

                {canReview && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    {req.status === 'Pending Approval' && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          onClick={() => {
                            reviewFreezeRequest(req.id, 'Approved', user?.name ?? 'Owner');
                            pushToast({
                              tone: 'success',
                              title: 'Freeze approved',
                              description: `${req.learnerName}'s course paused and future bookings released.`,
                            });
                          }}
                        >
                          Approve Freeze
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                          onClick={() => {
                            reviewFreezeRequest(req.id, 'Rejected', user?.name ?? 'Owner');
                            pushToast({ tone: 'info', title: 'Request rejected' });
                          }}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {req.enrollmentStatus === 'Frozen' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={<PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => {
                          reviewFreezeRequest(req.id, 'Resumed', user?.name ?? 'Owner');
                          pushToast({
                            tone: 'success',
                            title: 'Enrollment resumed',
                            description: `${req.learnerName} can book lessons again with ${req.preservedCredits} credits.`,
                          });
                        }}
                      >
                        Resume Course
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
