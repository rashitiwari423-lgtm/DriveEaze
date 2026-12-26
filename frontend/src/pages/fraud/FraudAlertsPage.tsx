import { useMemo, useState } from 'react';
import { CheckCircle2, Flag, Info, SearchCheck, ShieldAlert } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import type { FraudAlert, FraudReviewStatus } from '@/types/domain';
import { formatDate } from '@/utils/formatters';

export function FraudAlertsPage() {
  const { user } = useAuth();
  const { fraudAlerts, updateFraudAlert } = useAppData();
  const { pushToast } = useToast();

  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [selected, setSelected] = useState<FraudAlert | null>(null);
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    return fraudAlerts.filter((a) => severityFilter === 'ALL' || a.severity === severityFilter);
  }, [fraudAlerts, severityFilter]);

  const applyAction = (alert: FraudAlert, status: FraudReviewStatus, customNote?: string) => {
    updateFraudAlert(
      alert.id,
      status,
      customNote ?? alert.reviewerNote ?? `Status changed to ${status}.`,
      user?.name ?? 'Alex Deshmukh'
    );
    pushToast({
      tone: status === 'Flagged' ? 'warning' : 'success',
      title: `Alert ${status}`,
      description: `${alert.ruleName} updated for ${alert.learnerName}.`,
    });
    setSelected(null);
    setNote('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fraud & Anomaly Alerts"
        subtitle="Explainable rule-based audit signals for manual review. Alerts never imply guilt or impose automatic penalties."
        actions={
          <Select
            label="Filter severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            containerClassName="w-44"
            options={[
              { label: 'All Severities', value: 'ALL' },
              { label: 'High', value: 'High' },
              { label: 'Medium', value: 'Medium' },
              { label: 'Low', value: 'Low' },
            ]}
          />
        }
      />

      <div className="flex items-start gap-3 rounded-panel border border-status-info/35 bg-status-info-bg/60 p-4 text-xs text-ink-primary">
        <Info className="h-4 w-4 shrink-0 text-status-info mt-0.5" aria-hidden="true" />
        <p>
          <strong>Review policy:</strong> High-frequency completions or interrupted durations may stem
          from legitimate intensive batches or breakdown logs. Review context before flagging or resolving.
        </p>
      </div>

      <div className="space-y-4">
        {filtered.map((alert) => (
          <Card key={alert.id}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-ink-primary">
                    {alert.ruleName}
                  </h2>
                  <StatusBadge label={alert.severity} />
                  <StatusBadge label={alert.reviewStatus} />
                </div>
                <p className="text-sm text-ink-primary">{alert.description}</p>
                <p className="text-xs text-ink-secondary tabular-nums">
                  Learner: <strong className="text-ink-primary">{alert.learnerName}</strong>
                  {alert.relatedLessonId ? ` • Lesson Ref: ${alert.relatedLessonId}` : ''} • Detected{' '}
                  {formatDate(alert.date)}
                </p>
                {alert.reviewerNote && (
                  <p className="mt-1 rounded-control bg-brand-cream-soft px-3 py-2 text-xs text-ink-secondary">
                    Reviewer note ({alert.reviewedBy}): {alert.reviewerNote}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<SearchCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => {
                    setSelected(alert);
                    setNote(alert.reviewerNote ?? '');
                  }}
                >
                  Review
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => applyAction(alert, 'Marked Valid', 'Verified legitimate operation.')}
                >
                  Mark Valid
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Flag className="h-3.5 w-3.5 text-status-danger" aria-hidden="true" />}
                  onClick={() => applyAction(alert, 'Flagged', 'Escalated for audit verification.')}
                >
                  Flag
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => applyAction(alert, 'Resolved', 'Resolved with documented adjustment.')}
                >
                  Resolve
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Review Alert: ${selected.ruleName}` : ''}
        subtitle={selected ? `${selected.learnerName} • Severity: ${selected.severity}` : undefined}
        footer={
          selected && (
            <>
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close
              </Button>
              <Button variant="outline" onClick={() => applyAction(selected, 'Marked Valid', note)}>
                Mark Valid
              </Button>
              <Button variant="danger" onClick={() => applyAction(selected, 'Flagged', note)}>
                Flag Issue
              </Button>
              <Button onClick={() => applyAction(selected, 'Resolved', note)}>Resolve</Button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4">
            <Card tone="cream" padding="sm">
              <CardHeader title="Signal Details" />
              <p className="text-sm text-ink-primary">{selected.description}</p>
            </Card>
            <Textarea
              label="Audit / Reviewer note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Document verification outcome or corrective action..."
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
