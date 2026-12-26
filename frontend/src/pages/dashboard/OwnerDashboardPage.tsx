import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarPlus,
  Clock,
  CreditCard,
  GraduationCap,
  IndianRupee,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Button,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { useGsapStagger } from '@/hooks/useGsapReveal';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { DashboardSkeleton } from './DashboardSkeleton';
import { WeeklyTimetable } from './WeeklyTimetable';
import { RevenueOverviewCard } from './RevenueOverviewCard';
import { LearnerProgressCard } from './LearnerProgressCard';
import {
  LicenceExpiryCard,
  PendingPaymentsCard,
  RecentActivitiesCard,
  UpcomingLessonsCard,
  VehicleAlertsCard,
} from './OwnerOperationalWidgets';
import type { Booking, Learner, PaymentMethod } from '@/types/domain';

type DashboardPeriod = 'today' | 'week' | 'month';

export function OwnerDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    learners,
    bookings,
    instructors,
    vehicles,
    licences,
    logbookEvents,
    recordPayment,
  } = useAppData();
  const { pushToast } = useToast();

  const [period, setPeriod] = useState<DashboardPeriod>('week');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  // Quick Fee Collection Modal State
  const [collectLearner, setCollectLearner] = useState<Learner | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('UPI');
  const [collectRef, setCollectRef] = useState('');

  const staggerRef = useGsapStagger<HTMLDivElement>({
    selector: '[data-animate-card]',
    deps: [isLoading, loadError],
  });

  const stats = useMemo(() => {
    const activeLearners = learners.filter((l) => l.status === 'Active').length;
    const todaysLessons = bookings.filter(
      (b) => b.date === '2026-12-26' && b.status !== 'Cancelled'
    ).length;
    const weekLessons = bookings.filter(
      (b) => b.date >= '2026-12-21' && b.date <= '2026-12-27' && b.status !== 'Cancelled'
    ).length;
    const pendingAmount = learners.reduce(
      (sum, l) => sum + Math.max(0, l.totalFee - l.amountPaid),
      0
    );
    const pendingAccounts = learners.filter((l) => l.totalFee - l.amountPaid > 0).length;
    const activeInstructors = instructors.filter((i) => i.status === 'Active').length;

    const revenueValue =
      period === 'today' ? 42800 : period === 'week' ? 304500 : 294500;
    const revenueDelta =
      period === 'today' ? '+11% vs avg' : period === 'week' ? '+8.4% WoW' : '+9.9% MoM';
    const lessonMetric =
      period === 'today' ? todaysLessons : period === 'week' ? weekLessons : bookings.length;

    return {
      totalLearners: learners.length,
      activeLearners,
      lessonMetric,
      lessonLabel:
        period === 'today'
          ? "Today's Lessons"
          : period === 'week'
            ? "This Week's Lessons"
            : 'Monthly Lessons',
      revenueValue,
      revenueLabel:
        period === 'today'
          ? "Today's Collections"
          : period === 'week'
            ? 'Weekly Revenue'
            : 'Monthly Revenue',
      revenueDelta,
      pendingAmount,
      pendingAccounts,
      activeInstructors,
    };
  }, [bookings, instructors, learners, period]);

  const handleRefresh = () => {
    setLoadError(null);
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      pushToast({
        tone: 'success',
        title: 'Dashboard synced',
        description: 'Latest bookings, payments, and fleet alerts refreshed.',
      });
    }, 450);
  };

  const handleOpenCollect = (learner: Learner) => {
    const due = Math.max(0, learner.totalFee - learner.amountPaid);
    setCollectLearner(learner);
    setCollectAmount(String(due));
    setCollectMethod('UPI');
    setCollectRef('');
  };

  const handleCollectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectLearner) return;
    const res = recordPayment(
      collectLearner.id,
      Number(collectAmount) || 0,
      collectMethod,
      collectRef.trim(),
      user?.name ?? 'Alex Deshmukh'
    );
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Payment error', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Payment recorded',
      description: `Receipt ${res.data?.invoiceNumber} posted for ${collectLearner.name}.`,
    });
    setCollectLearner(null);
  };

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (loadError) {
    return (
      <ErrorState
        title="Unable to load Owner Dashboard"
        message={loadError}
        onRetry={handleRefresh}
      />
    );
  }

  return (
    <div ref={staggerRef} className="space-y-6">
      {/* 1. Welcome Header with Quick Actions & Period Filter */}
      <PageHeader
        title="Welcome back, Alex!"
        subtitle="Here's what's happening this week across FirstGear Driving School."
        actions={
          <>
            <Select
              label="Dashboard period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as DashboardPeriod)}
              containerClassName="w-36"
              className="min-h-[42px] text-xs font-semibold"
              options={[
                { label: 'Today', value: 'today' },
                { label: 'This Week', value: 'week' },
                { label: 'This Month', value: 'month' },
              ]}
            />
            <Button
              variant="outline"
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={handleRefresh}
            >
              Refresh
            </Button>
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

      {/* 2. Statistics Cards */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6"
      >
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
          label={stats.lessonLabel}
          value={stats.lessonMetric}
          delta="1 interrupted"
          deltaTone="down"
          subtext="06:00–20:00 IST"
          icon={<CalendarPlus className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label={stats.revenueLabel}
          value={formatCurrency(stats.revenueValue)}
          delta={stats.revenueDelta}
          deltaTone="up"
          subtext={`vs ${formatCurrency(268000)} Nov`}
          icon={<IndianRupee className="h-5 w-5" />}
          accent="success"
        />
        <StatCard
          label="Pending Payments"
          value={formatCurrency(stats.pendingAmount)}
          delta={`${stats.pendingAccounts} accounts`}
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

      {/* 3. Interactive Weekly Lesson Timetable */}
      <WeeklyTimetable
        bookings={bookings}
        instructors={instructors}
        onSelectBooking={setSelectedBooking}
        onCreateBooking={() => navigate('/bookings?action=new')}
      />

      {/* 4. Revenue Overview + 5. Learner Progress Overview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <RevenueOverviewCard />
        </div>
        <div className="xl:col-span-5">
          <LearnerProgressCard learners={learners} />
        </div>
      </div>

      {/* 6. Vehicle Alerts + 7. Upcoming Lessons + 9. Pending Payments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <VehicleAlertsCard
          vehicles={vehicles}
          onAssignReplacement={() => navigate('/vehicle-replacement')}
        />
        <UpcomingLessonsCard bookings={bookings} onSelectBooking={setSelectedBooking} />
        <PendingPaymentsCard learners={learners} onCollectFee={handleOpenCollect} />
      </div>

      {/* 8. Recent Activities + 10. Licence Expiry Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <LicenceExpiryCard licences={licences} />
        <RecentActivitiesCard events={logbookEvents} />
      </div>

      {/* Booking Inspection Modal */}
      <Modal
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={
          selectedBooking
            ? `Lesson #${selectedBooking.lessonNumber} — ${selectedBooking.learnerName}`
            : ''
        }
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
                <dd className="mt-0.5 font-semibold text-ink-primary">
                  {selectedBooking.instructorName}
                </dd>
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
                <p className="mt-1 text-sm text-ink-primary">
                  {selectedBooking.instructorFeedback}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Quick Collect Payment Modal */}
      <Modal
        open={Boolean(collectLearner)}
        onClose={() => setCollectLearner(null)}
        title={collectLearner ? `Collect Fee — ${collectLearner.name}` : ''}
        subtitle={
          collectLearner
            ? `${collectLearner.courseName} • Remaining: ${formatCurrency(Math.max(0, collectLearner.totalFee - collectLearner.amountPaid))}`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCollectLearner(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="dashboard-collect-form"
              leftIcon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
            >
              Post Payment
            </Button>
          </>
        }
      >
        <form id="dashboard-collect-form" onSubmit={handleCollectSubmit} className="space-y-4">
          <Input
            label="Payment amount (₹)"
            type="number"
            min={100}
            required
            value={collectAmount}
            onChange={(e) => setCollectAmount(e.target.value)}
          />
          <Select
            label="Method"
            value={collectMethod}
            onChange={(e) => setCollectMethod(e.target.value as PaymentMethod)}
            options={[
              { label: 'UPI', value: 'UPI' },
              { label: 'Card', value: 'Card' },
              { label: 'Cash', value: 'Cash' },
            ]}
          />
          <Input
            label="Transaction reference"
            value={collectRef}
            onChange={(e) => setCollectRef(e.target.value)}
            placeholder="e.g., UPI-6362019283"
          />
        </form>
      </Modal>
    </div>
  );
}
