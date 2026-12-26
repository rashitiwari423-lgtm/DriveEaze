import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  CalendarPlus,
  Car,
  Clock,
  CreditCard,
  GraduationCap,
  IndianRupee,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { Button, Card, CardHeader, Modal, PageHeader, StatCard, StatusBadge } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useGsapStagger } from '@/hooks/useGsapReveal';
import { daysUntil, formatCurrency, formatDate } from '@/utils/formatters';
import { WeeklyTimetable } from './WeeklyTimetable';
import { RevenueOverviewCard } from './RevenueOverviewCard';
import type { Booking } from '@/types/domain';

export function OwnerDashboardPage() {
  const navigate = useNavigate();
  const { learners, bookings, instructors, vehicles, licences, logbookEvents } =
    useAppData();
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const staggerRef = useGsapStagger<HTMLDivElement>({ selector: '[data-animate-card]', deps: [] });

  const stats = useMemo(() => {
    const activeLearners = learners.filter((l) => l.status === 'Active').length;
    const todaysLessons = bookings.filter((b) => b.date === '2026-12-26' && b.status !== 'Cancelled').length;
    const pendingAmount = learners.reduce(
      (sum, l) => sum + Math.max(0, l.totalFee - l.amountPaid),
      0
    );
    const activeInstructors = instructors.filter((i) => i.status === 'Active').length;
    const avgProgress = Math.round(
      learners.reduce((sum, l) => sum + l.progressPercent, 0) / Math.max(1, learners.length)
    );
    return {
      totalLearners: learners.length,
      activeLearners,
      todaysLessons,
      pendingAmount,
      activeInstructors,
      avgProgress,
    };
  }, [bookings, instructors, learners]);

  const skillAverages = useMemo(() => {
    const targetSkills = ['Steering', 'Clutch', 'Reverse parking', 'Hill start', 'Traffic awareness'] as const;
    return targetSkills.map((skillName) => {
      const scores = learners
        .map((l) => l.skills.find((s) => s.skill === skillName)?.score ?? 0)
        .filter((s) => s > 0);
      const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      return { name: skillName, avg };
    });
  }, [learners]);

  const attentionLearners = useMemo(
    () =>
      learners.filter(
        (l) =>
          l.status === 'Frozen' ||
          l.paymentStatus === 'Unpaid' ||
          l.skills.some((s) => s.rating === 'Needs Practice')
      ),
    [learners]
  );

  const vehicleAlerts = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          v.status === 'Breakdown' ||
          v.status === 'Maintenance' ||
          daysUntil(v.insuranceExpiry) <= 30 ||
          daysUntil(v.nextServiceDue) <= 7
      ),
    [vehicles]
  );

  const upcomingLessons = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'Scheduled' || b.status === 'Breakdown Interrupted')
        .slice(0, 5),
    [bookings]
  );

  const pendingPayments = useMemo(
    () => learners.filter((l) => l.totalFee - l.amountPaid > 0),
    [learners]
  );

  const expiringLicences = useMemo(
    () =>
      licences.filter((lc) => {
        if (!lc.expiryDate) return false;
        return daysUntil(lc.expiryDate) <= 30;
      }),
    [licences]
  );

  return (
    <div ref={staggerRef} className="space-y-6">
      <PageHeader
        title="Welcome back, Alex!"
        subtitle="Here's what's happening this week across FirstGear Driving School."
        actions={
          <>
            <Button
              variant="outline"
              leftIcon={<Clock className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/availability')}
            >
              Update Availability
            </Button>
            <Button
              variant="secondary"
              leftIcon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/reports')}
            >
              View Reports
            </Button>
            <Button
              variant="primary"
              leftIcon={<CalendarPlus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/bookings?action=new')}
            >
              New Booking
            </Button>
          </>
        }
      />

      {/* 6 KPI Stat Cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="Total Learners"
          value={stats.totalLearners}
          delta="+14% mo"
          deltaTone="up"
          subtext="128 active cohort"
          icon={<Users className="h-5 w-5" />}
          accent="purple"
        />
        <StatCard
          label="Active Learners"
          value={stats.activeLearners}
          delta="1 frozen"
          deltaTone="neutral"
          subtext="Enrolled & bookable"
          icon={<UserCheck className="h-5 w-5" />}
          accent="success"
        />
        <StatCard
          label="Today's Lessons"
          value={stats.todaysLessons}
          delta="1 interrupted"
          deltaTone="down"
          subtext="06:00–20:00 IST"
          icon={<CalendarPlus className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label="Monthly Revenue"
          value={formatCurrency(294500)}
          delta="+9.9%"
          deltaTone="up"
          subtext={`vs ${formatCurrency(268000)} Nov`}
          icon={<IndianRupee className="h-5 w-5" />}
          accent="success"
        />
        <StatCard
          label="Pending Payments"
          value={formatCurrency(stats.pendingAmount)}
          delta={`${pendingPayments.length} accounts`}
          deltaTone="neutral"
          subtext="Due before DL test"
          icon={<CreditCard className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label="Active Instructors"
          value={`${stats.activeInstructors} / ${instructors.length}`}
          delta="81% util"
          deltaTone="up"
          subtext="1 on approved leave"
          icon={<GraduationCap className="h-5 w-5" />}
          accent="info"
        />
      </section>

      {/* Weekly Lesson Timetable */}
      <WeeklyTimetable bookings={bookings} onSelectBooking={setSelectedBooking} />

      {/* Revenue + Learner Progress + Vehicle Alerts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <RevenueOverviewCard />
        </div>

        <Card padding="md" className="xl:col-span-5" data-animate-card>
          <CardHeader
            title="Learner Progress"
            subtitle={`${stats.activeLearners} active • ${stats.avgProgress}% average syllabus completion`}
            action={
              <Link to="/progress" className="text-xs font-semibold text-brand-purple hover:underline">
                Full tracker
              </Link>
            }
          />
          <div className="space-y-3">
            {skillAverages.map((skill) => (
              <div key={skill.name}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-ink-primary">{skill.name}</span>
                  <span className="font-semibold text-ink-secondary tabular-nums">{skill.avg}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-pill bg-brand-cream">
                  <div
                    className="h-full rounded-pill bg-brand-purple transition-all"
                    style={{ width: `${skill.avg}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <h3 className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
              Learners Requiring Attention
            </h3>
            <ul className="mt-2.5 space-y-2">
              {attentionLearners.slice(0, 3).map((l) => (
                <li
                  key={l.id}
                  className="flex items-center justify-between gap-2 rounded-control border border-line bg-brand-cream-soft/70 px-3 py-2"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/learners/${l.id}`}
                      className="block truncate text-xs font-semibold text-ink-primary hover:text-brand-purple"
                    >
                      {l.name}
                    </Link>
                    <span className="block truncate text-[11px] text-ink-secondary">
                      {l.status === 'Frozen'
                        ? 'Course currently frozen'
                        : l.paymentStatus === 'Unpaid'
                          ? 'Activation deposit pending'
                          : 'Needs practice: Hill start / Reverse parking'}
                    </span>
                  </div>
                  <StatusBadge label={l.status} />
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      {/* Vehicle Alerts + Operational Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {/* Vehicle Alerts */}
        <Card padding="md" data-animate-card>
          <CardHeader
            title="Vehicle Alerts"
            subtitle="Breakdowns, maintenance & renewals"
            action={
              <Link to="/vehicles" className="text-xs font-semibold text-brand-purple hover:underline">
                Manage fleet
              </Link>
            }
          />
          <div className="space-y-2.5">
            {vehicleAlerts.map((v) => (
              <div
                key={v.id}
                className="rounded-panel border border-line bg-brand-cream-soft/60 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink-primary">{v.name}</p>
                    <p className="text-xs text-ink-secondary tabular-nums">{v.registrationNumber}</p>
                  </div>
                  <StatusBadge label={v.status} />
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-ink-secondary tabular-nums">
                  <span>Insurance: {formatDate(v.insuranceExpiry)}</span>
                  <span>Service due: {formatDate(v.nextServiceDue)}</span>
                </div>
                {v.status === 'Breakdown' && (
                  <div className="mt-2.5">
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => navigate('/vehicle-replacement')}
                    >
                      Assign Replacement Vehicle
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Upcoming Lessons & Pending Payments */}
        <Card padding="md" data-animate-card>
          <CardHeader
            title="Upcoming & Interrupted Lessons"
            subtitle="Next sessions on today's roster"
            action={
              <Link to="/lessons" className="text-xs font-semibold text-brand-purple hover:underline">
                All lessons
              </Link>
            }
          />
          <ul className="divide-y divide-line">
            {upcomingLessons.map((bkg) => (
              <li key={bkg.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-primary">{bkg.learnerName}</span>
                  <StatusBadge label={bkg.status} />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-ink-secondary">
                  <span className="tabular-nums">
                    {bkg.startTime}–{bkg.endTime} • {bkg.instructorName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Car className="h-3 w-3" aria-hidden="true" />
                    {bkg.vehicleName.split(' ').slice(0, 2).join(' ')}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-line pt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
                Pending Fee Balances
              </h3>
              <Link to="/payments" className="text-xs font-semibold text-brand-purple hover:underline">
                Collect
              </Link>
            </div>
            <ul className="space-y-2">
              {pendingPayments.map((l) => (
                <li key={l.id} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-primary">{l.name}</span>
                  <span className="font-semibold text-status-danger tabular-nums">
                    {formatCurrency(l.totalFee - l.amountPaid)} due
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        {/* Upcoming Licence Expiries & Recent Activities */}
        <Card padding="md" data-animate-card>
          <CardHeader
            title="Licence Deadlines & Activity"
            subtitle="RTO expiry watch and recent logbook updates"
            action={
              <Link to="/licences" className="text-xs font-semibold text-brand-purple hover:underline">
                Licence desk
              </Link>
            }
          />
          <div className="space-y-2">
            {expiringLicences.map((lc) => {
              const days = daysUntil(lc.expiryDate!);
              return (
                <div
                  key={lc.id}
                  className="flex items-center justify-between gap-2 rounded-control border border-line bg-brand-cream-soft/75 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink-primary">{lc.learnerName}</p>
                    <p className="text-[11px] text-ink-secondary tabular-nums">{lc.licenceNumber}</p>
                  </div>
                  <StatusBadge
                    label={
                      days < 0 ? 'Expired' : days <= 7 ? `${days}d remaining` : `${days}d remaining`
                    }
                    tone={days < 0 ? 'danger' : days <= 7 ? 'danger' : 'warning'}
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-4 border-t border-line pt-4">
            <h3 className="text-xs font-semibold text-ink-secondary uppercase tracking-wide mb-2.5">
              Recent Activity
            </h3>
            <ul className="space-y-2.5">
              {logbookEvents.slice(0, 4).map((ev) => (
                <li key={ev.id} className="flex items-start gap-2.5 text-xs">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-purple-tint text-brand-purple">
                    {ev.category === 'Licence' ? (
                      <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-ink-primary">{ev.title}</p>
                    <p className="text-[11px] text-ink-secondary">
                      {ev.actor} • {formatDate(ev.date)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      {/* Booking Inspection Modal */}
      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={selectedBooking ? `Lesson #${selectedBooking.lessonNumber} — ${selectedBooking.learnerName}` : ''}
        subtitle={
          selectedBooking
            ? `${formatDate(selectedBooking.date)} • ${selectedBooking.startTime}–${selectedBooking.endTime} IST`
            : undefined
        }
        footer={
          selectedBooking && (
            <>
              <Button variant="outline" onClick={() => setSelectedBooking(null)}>
                Close
              </Button>
              {selectedBooking.status === 'Breakdown Interrupted' ? (
                <Button
                  variant="primary"
                  onClick={() => {
                    setSelectedBooking(null);
                    navigate('/vehicle-replacement');
                  }}
                >
                  Open Vehicle Replacement
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => {
                    setSelectedBooking(null);
                    navigate('/bookings');
                  }}
                >
                  Manage in Bookings
                </Button>
              )}
            </>
          )
        }
      >
        {selectedBooking && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-panel border border-line bg-brand-cream-soft p-3">
              <span className="text-ink-secondary">Booking Status</span>
              <StatusBadge label={selectedBooking.status} />
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Course & Type</dt>
                <dd className="mt-0.5 font-semibold text-ink-primary">
                  {selectedBooking.courseName} ({selectedBooking.lessonType})
                </dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Instructor</dt>
                <dd className="mt-0.5 font-semibold text-ink-primary">{selectedBooking.instructorName}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Assigned Vehicle</dt>
                <dd className="mt-0.5 font-semibold text-ink-primary">
                  {selectedBooking.vehicleName} ({selectedBooking.vehicleReg})
                </dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Attendance</dt>
                <dd className="mt-0.5 font-semibold text-ink-primary">
                  {selectedBooking.attendance ?? 'Pending'}
                </dd>
              </div>
            </dl>
            {selectedBooking.instructorFeedback && (
              <div className="rounded-control border border-line bg-brand-cream-soft/60 p-3">
                <p className="text-xs font-semibold text-ink-secondary">Instructor Note</p>
                <p className="mt-1 text-sm text-ink-primary">{selectedBooking.instructorFeedback}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
