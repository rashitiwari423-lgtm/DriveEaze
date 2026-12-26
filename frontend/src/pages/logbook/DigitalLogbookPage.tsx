import { useMemo, useState } from 'react';
import { Printer, FileText } from 'lucide-react';
import { Button, Card, CardHeader, PageHeader, Select, StatusBadge, Tabs } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { useGsapScrollReveal } from '@/hooks/useGsapReveal';
import { formatCurrency, formatDate } from '@/utils/formatters';

export function DigitalLogbookPage() {
  const { user } = useAuth();
  const { learners, logbookEvents, licences, freezeRequests } = useAppData();

  const initialId = user?.role === 'LEARNER' && user.learnerId ? user.learnerId : learners[0]?.id ?? '';
  const [selectedLearnerId, setSelectedLearnerId] = useState(initialId);
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const learner = learners.find((l) => l.id === selectedLearnerId) ?? learners[0];
  const timelineRef = useGsapScrollReveal<HTMLDivElement>('[data-scroll-item]', [
    learner?.id,
    categoryFilter,
  ]);

  const events = useMemo(() => {
    if (!learner) return [];
    return logbookEvents.filter((ev) => {
      const matchLearner = ev.learnerId === learner.id;
      const matchCategory = categoryFilter === 'ALL' || ev.category === categoryFilter;
      return matchLearner && matchCategory;
    });
  }, [categoryFilter, learner, logbookEvents]);

  if (!learner) return null;

  const licence = licences.find((lc) => lc.learnerId === learner.id);
  const freezes = freezeRequests.filter((fr) => fr.learnerId === learner.id);

  return (
    <div ref={timelineRef} className="space-y-6">
      <PageHeader
        title="Digital Learner Logbook"
        subtitle="Chronological single-source training record combining sessions, skill checks, licence milestones, payments, and freezes."
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            {user?.role !== 'LEARNER' && (
              <Select
                label="Learner"
                value={learner.id}
                onChange={(e) => setSelectedLearnerId(e.target.value)}
                containerClassName="w-56"
                options={learners.map((l) => ({ label: l.name, value: l.id }))}
              />
            )}
            <Button
              variant="outline"
              leftIcon={<Printer className="h-4 w-4" aria-hidden="true" />}
              onClick={() => window.print()}
            >
              Print Logbook
            </Button>
          </div>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <span className="text-xs text-ink-secondary">Learner & Course</span>
          <p className="mt-1 font-display text-base font-bold text-ink-primary">{learner.name}</p>
          <p className="text-xs text-ink-secondary">
            {learner.courseName} • {learner.enrollmentCode}
          </p>
        </Card>
        <Card>
          <span className="text-xs text-ink-secondary">Lesson Credits</span>
          <p className="mt-1 font-display text-base font-bold tabular-nums">
            {learner.completedLessons} completed / {learner.purchasedCredits} total
          </p>
          <p className="text-xs text-ink-secondary tabular-nums">
            {learner.reservedCredits} reserved • {learner.forfeitedCredits} forfeited
          </p>
        </Card>
        <Card>
          <span className="text-xs text-ink-secondary">Licence & RTO</span>
          <div className="mt-1">
            <StatusBadge label={licence?.stage ?? learner.licenceStatus} />
          </div>
          <p className="mt-1 text-xs text-ink-secondary tabular-nums">
            {licence?.licenceNumber ?? 'Not yet issued'}
          </p>
        </Card>
        <Card>
          <span className="text-xs text-ink-secondary">Payment & Freeze Summary</span>
          <p className="mt-1 font-display text-base font-bold tabular-nums">
            {formatCurrency(learner.amountPaid)} / {formatCurrency(learner.totalFee)}
          </p>
          <p className="text-xs text-ink-secondary">
            {freezes.length} freeze record(s) • <StatusBadge label={learner.paymentStatus} />
          </p>
        </Card>
      </div>

      {/* Category Filter */}
      <Tabs
        activeTab={categoryFilter}
        onChange={setCategoryFilter}
        className="no-print"
        tabs={[
          { id: 'ALL', label: 'All Events' },
          { id: 'Lesson', label: 'Lessons' },
          { id: 'Assessment', label: 'Skills & Tests' },
          { id: 'Licence', label: 'Licence' },
          { id: 'Payment', label: 'Payments' },
          { id: 'Replacement', label: 'Replacements' },
        ]}
      />

      {/* Chronological Timeline */}
      <Card>
        <CardHeader
          title="Chronological History"
          subtitle={`${events.length} verified entries`}
          action={<FileText className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
        />
        {events.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-secondary">
            No logbook entries match this category for {learner.name}.
          </p>
        ) : (
          <ol className="relative ml-3 space-y-6 border-l-2 border-brand-purple/25 pl-6">
            {events.map((ev) => (
              <li key={ev.id} data-scroll-item className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-brand-purple bg-brand-surface"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-gold" />
                </span>
                <div className="rounded-panel border border-line bg-brand-cream-soft/65 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge label={ev.category} tone="purple" dot={false} />
                      <h3 className="font-display text-sm font-bold text-ink-primary">{ev.title}</h3>
                    </div>
                    <span className="text-xs text-ink-secondary tabular-nums">
                      {formatDate(ev.date)} • {ev.time} IST
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{ev.description}</p>
                  <p className="mt-2 text-xs font-medium text-brand-purple">
                    Recorded by {ev.actor}
                    {ev.meta ? ` • ${ev.meta}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
