import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { Button, Card, CardHeader, EmptyState, Select, StatusBadge } from '@/components';
import type { Booking, Learner, LicenceCase, LogbookEvent, Vehicle } from '@/types/domain';
import { daysUntil, formatCurrency, formatDate, formatShortDate } from '@/utils/formatters';

/* 1. Vehicle Maintenance & Breakdown Alerts */
export function VehicleAlertsCard({
  vehicles,
  onAssignReplacement,
}: {
  vehicles: Vehicle[];
  onAssignReplacement: () => void;
}) {
  const [filter, setFilter] = useState<'ALL' | 'BREAKDOWN' | 'SERVICE'>('ALL');

  const alerts = useMemo(() => {
    const candidates = vehicles.filter(
      (v) =>
        v.status === 'Breakdown' ||
        v.status === 'Maintenance' ||
        daysUntil(v.insuranceExpiry) <= 30 ||
        daysUntil(v.nextServiceDue) <= 14
    );
    if (filter === 'BREAKDOWN') return candidates.filter((v) => v.status === 'Breakdown');
    if (filter === 'SERVICE') {
      return candidates.filter((v) => v.status !== 'Breakdown');
    }
    return candidates;
  }, [filter, vehicles]);

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Vehicle Alerts"
        subtitle="Breakdowns, maintenance & compliance"
        action={
          <div className="flex items-center gap-2">
            <Select
              label="Filter vehicle alerts"
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
              containerClassName="w-32"
              className="min-h-[32px] py-1 text-xs"
              options={[
                { label: 'All Alerts', value: 'ALL' },
                { label: 'Breakdowns', value: 'BREAKDOWN' },
                { label: 'Service & Docs', value: 'SERVICE' },
              ]}
            />
            <Link to="/vehicles" className="text-xs font-semibold text-brand-purple hover:underline">
              Fleet
            </Link>
          </div>
        }
      />

      {alerts.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-5 w-5" />}
          title="No fleet alerts"
          description="All matching vehicles are roadworthy and up to date."
          className="py-8"
        />
      ) : (
        <div className="space-y-2.5">
          {alerts.map((v) => (
            <div
              key={v.id}
              className="rounded-panel border border-line bg-brand-cream-soft/65 p-3 hover:border-line-strong transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-primary">{v.name}</p>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {v.code} • {v.registrationNumber}
                  </p>
                </div>
                <StatusBadge label={v.status} />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-ink-secondary tabular-nums">
                <span>Insurance: {formatDate(v.insuranceExpiry)}</span>
                <span>Service due: {formatDate(v.nextServiceDue)}</span>
              </div>
              {v.status === 'Breakdown' && (
                <div className="mt-2.5">
                  <Button
                    size="sm"
                    variant="primary"
                    leftIcon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={onAssignReplacement}
                  >
                    Assign Replacement Vehicle
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* 2. Upcoming Lessons Card */
export function UpcomingLessonsCard({
  bookings,
  onSelectBooking,
}: {
  bookings: Booking[];
  onSelectBooking: (booking: Booking) => void;
}) {
  const [scope, setScope] = useState<'TODAY' | 'WEEK'>('TODAY');

  const items = useMemo(() => {
    const active = bookings
      .filter((b) => b.status === 'Scheduled' || b.status === 'In Progress' || b.status === 'Breakdown Interrupted')
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
    if (scope === 'TODAY') return active.filter((b) => b.date === '2026-12-26');
    return active.slice(0, 6);
  }, [bookings, scope]);

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Upcoming Lessons"
        subtitle={scope === 'TODAY' ? "Today's active roster (26 Dec)" : 'Next scheduled sessions'}
        action={
          <div className="flex items-center gap-2">
            <Select
              label="Lesson scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as typeof scope)}
              containerClassName="w-28"
              className="min-h-[32px] py-1 text-xs"
              options={[
                { label: 'Today', value: 'TODAY' },
                { label: 'This Week', value: 'WEEK' },
              ]}
            />
            <Link to="/lessons" className="text-xs font-semibold text-brand-purple hover:underline">
              All
            </Link>
          </div>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-5 w-5" />}
          title="No upcoming sessions"
          description="Schedule a lesson from Bookings to populate today's roster."
          className="py-8"
        />
      ) : (
        <ul className="divide-y divide-line">
          {items.map((bkg) => (
            <li key={bkg.id} className="py-2.5 first:pt-0 last:pb-0">
              <button
                type="button"
                onClick={() => onSelectBooking(bkg)}
                className="w-full text-left rounded-control px-2 py-1 -mx-2 hover:bg-brand-cream-soft transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-primary">{bkg.learnerName}</span>
                  <StatusBadge label={bkg.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                  <span className="tabular-nums">
                    {formatShortDate(bkg.date)} • {bkg.startTime}–{bkg.endTime} • {bkg.instructorName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Car className="h-3 w-3" aria-hidden="true" />
                    {bkg.vehicleName.split(' ').slice(0, 2).join(' ')}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* 3. Pending Payments Card */
export function PendingPaymentsCard({
  learners,
  onCollectFee,
}: {
  learners: Learner[];
  onCollectFee: (learner: Learner) => void;
}) {
  const pending = useMemo(
    () =>
      learners
        .filter((l) => l.totalFee - l.amountPaid > 0)
        .sort((a, b) => b.totalFee - b.amountPaid - (a.totalFee - a.amountPaid)),
    [learners]
  );

  const totalPending = pending.reduce((sum, l) => sum + (l.totalFee - l.amountPaid), 0);

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Pending Payments"
        subtitle={`${pending.length} accounts • ${formatCurrency(totalPending)} receivable`}
        action={
          <Link to="/payments" className="text-xs font-semibold text-brand-purple hover:underline">
            Invoices
          </Link>
        }
      />

      {pending.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title="All fees collected"
          description="No outstanding learner balances right now."
          className="py-8"
        />
      ) : (
        <ul className="space-y-2.5">
          {pending.map((l) => {
            const balance = l.totalFee - l.amountPaid;
            return (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-line bg-brand-cream-soft/65 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/learners/${l.id}`}
                      className="truncate text-xs font-semibold text-ink-primary hover:text-brand-purple"
                    >
                      {l.name}
                    </Link>
                    <StatusBadge label={l.paymentStatus} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-ink-secondary tabular-nums">
                    {l.courseName} • Paid {formatCurrency(l.amountPaid)} of {formatCurrency(l.totalFee)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-status-danger tabular-nums">
                    {formatCurrency(balance)}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<CreditCard className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => onCollectFee(l)}
                  >
                    Collect
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* 4. Licence Expiry Alerts Card */
export function LicenceExpiryCard({ licences }: { licences: LicenceCase[] }) {
  const [filter, setFilter] = useState<'ALL' | 'URGENT' | 'EXPIRED'>('ALL');

  const items = useMemo(() => {
    const withExpiry = licences.filter((lc) => Boolean(lc.expiryDate) && daysUntil(lc.expiryDate!) <= 45);
    if (filter === 'EXPIRED') return withExpiry.filter((lc) => daysUntil(lc.expiryDate!) < 0);
    if (filter === 'URGENT') {
      return withExpiry.filter((lc) => {
        const d = daysUntil(lc.expiryDate!);
        return d >= 0 && d <= 7;
      });
    }
    return withExpiry;
  }, [filter, licences]);

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Licence Expiry Alerts"
        subtitle="30-day, 7-day & expired LL/DL reminders"
        action={
          <div className="flex items-center gap-2">
            <Select
              label="Filter licence alerts"
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
              containerClassName="w-32"
              className="min-h-[32px] py-1 text-xs"
              options={[
                { label: 'All Deadlines', value: 'ALL' },
                { label: '≤ 7 Days', value: 'URGENT' },
                { label: 'Expired', value: 'EXPIRED' },
              ]}
            />
            <Link to="/licences" className="text-xs font-semibold text-brand-purple hover:underline">
              Desk
            </Link>
          </div>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<BadgeCheck className="h-5 w-5" />}
          title="No matching expiries"
          description="No learner licences fall under the selected deadline threshold."
          className="py-8"
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((lc) => {
            const days = daysUntil(lc.expiryDate!);
            return (
              <div
                key={lc.id}
                className="flex items-center justify-between gap-2 rounded-panel border border-line bg-brand-cream-soft/75 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink-primary">{lc.learnerName}</p>
                  <p className="text-[11px] text-ink-secondary tabular-nums">
                    {lc.licenceNumber} • {lc.stage}
                  </p>
                </div>
                <StatusBadge
                  label={days < 0 ? 'Expired' : `${days}d remaining`}
                  tone={days < 0 || days <= 7 ? 'danger' : 'warning'}
                />
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* 5. Recent Activities Card */
export function RecentActivitiesCard({ events }: { events: LogbookEvent[] }) {
  const [category, setCategory] = useState('ALL');

  const filtered = useMemo(() => {
    const list = category === 'ALL' ? events : events.filter((e) => e.category === category);
    return list.slice(0, 5);
  }, [category, events]);

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Recent Activities"
        subtitle="Audit trail across lessons, fees & fleet"
        action={
          <div className="flex items-center gap-2">
            <Select
              label="Activity category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              containerClassName="w-32"
              className="min-h-[32px] py-1 text-xs"
              options={[
                { label: 'All Events', value: 'ALL' },
                { label: 'Lessons', value: 'Lesson' },
                { label: 'Payments', value: 'Payment' },
                { label: 'Licence', value: 'Licence' },
                { label: 'Assessments', value: 'Assessment' },
                { label: 'Replacements', value: 'Replacement' },
              ]}
            />
            <Link to="/logbook" className="text-xs font-semibold text-brand-purple hover:underline">
              Logbook
            </Link>
          </div>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No activities in this category"
          description="Select All Events to view recent school updates."
          className="py-8"
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((ev) => (
            <li key={ev.id} className="flex items-start gap-2.5 text-xs">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-purple-tint text-brand-purple">
                {ev.category === 'Licence' ? (
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : ev.category === 'Payment' ? (
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                ) : ev.category === 'Replacement' ? (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-primary">{ev.title}</p>
                <p className="mt-0.5 text-[11px] text-ink-secondary line-clamp-2">{ev.description}</p>
                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  {ev.actor} • {formatDate(ev.date)} {ev.time}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
