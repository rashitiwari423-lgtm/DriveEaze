import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  Car,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Plus,
  RefreshCw,
  Share2,
  ShieldAlert,
  Snowflake,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeLicenceExpiryState,
  computeOverallSkillProgress,
  computeRevenueSummary,
  formatCurrency,
  formatShortDate,
  formatTime12h,
  shiftIsoDate,
} from '../../utils/domain';
import { MONTHLY_REVENUE_SERIES, TODAY_ISO, WEEKLY_REVENUE_BARS } from '../../services/mockData';
import type { ActivityItem, PaymentMethod, SkillName } from '../../types';
import { animateScrollSections, animateStaggerIn } from '../../utils/motion';
import {
  Button,
  Card,
  EmptyState,
  ProgressRing,
  SkeletonRows,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { WeeklyTimetable } from './WeeklyTimetable';

const WEEKLY_BAR_COLORS = ['#3D9877', '#5D91B7', '#3D9877', '#5D91B7', '#3D9877', '#49365F', '#E8B94F'];

const ACTIVITY_META: Record<
  ActivityItem['type'],
  { icon: React.ComponentType<{ className?: string }>; bg: string; fg: string; label: string }
> = {
  booking: { icon: CalendarClock, bg: 'bg-[#DFECF6]', fg: 'text-[#2C5B7D]', label: 'Bookings' },
  payment: { icon: Wallet, bg: 'bg-[#DFF2EB]', fg: 'text-[#22664E]', label: 'Payments' },
  vehicle: { icon: Car, bg: 'bg-[#EDE6F5]', fg: 'text-[#49365F]', label: 'Fleet' },
  learner: { icon: Users, bg: 'bg-[#F8EBC7]', fg: 'text-[#8F5B0F]', label: 'Learners' },
  licence: { icon: AlertTriangle, bg: 'bg-[#FCECD2]', fg: 'text-[#8F5B0F]', label: 'Licences' },
  freeze: { icon: Snowflake, bg: 'bg-[#DFECF6]', fg: 'text-[#2C5B7D]', label: 'Freeze' },
  share: { icon: Share2, bg: 'bg-[#EDE6F5]', fg: 'text-[#49365F]', label: 'Sharing' },
  fraud: { icon: ShieldAlert, bg: 'bg-[#FAE2E0]', fg: 'text-[#9C3B36]', label: 'Fraud' },
};

const SKILL_TARGETS: SkillName[] = [
  'Steering',
  'Braking',
  'Traffic awareness',
  'Reverse parking',
  'Road signs',
];

export const OwnerDashboard: React.FC = () => {
  const {
    learners,
    courses,
    bookings,
    payments,
    expenses,
    instructors,
    vehicles,
    activities,
    markPaymentPaid,
    setQuickBookingOpen,
    pushToast,
  } = useApp();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const refreshTimerRef = useRef<number | null>(null);

  // Dashboard status for refresh / skeleton / error recovery
  const [status, setStatus] = useState<'ready' | 'loading' | 'error'>('ready');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('Just now');

  // Interactive section filters & view switches
  const [revenuePeriod, setRevenuePeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [progressCourseId, setProgressCourseId] = useState<string>('all');
  const [vehicleFilter, setVehicleFilter] = useState<'all' | 'alerts' | 'available'>('all');
  const [upcomingWindow, setUpcomingWindow] = useState<'all' | 'today' | 'week'>('all');
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [licenceFilter, setLicenceFilter] = useState<'all' | 'expired' | 'critical' | 'warning'>('all');

  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx1 = animateStaggerIn(rootRef.current, '[data-fg-reveal]', {
      stagger: 0.045,
      duration: 0.45,
      y: 10,
      ease: 'power2.out',
    });
    const ctx2 = animateScrollSections(rootRef.current);
    return () => {
      ctx1?.revert();
      ctx2?.revert();
      if (refreshTimerRef.current) window.clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const handleRefresh = useCallback(() => {
    if (refreshTimerRef.current) window.clearTimeout(refreshTimerRef.current);
    setStatus('loading');
    refreshTimerRef.current = window.setTimeout(() => {
      setStatus('ready');
      setLastSyncedAt(
        new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      );
      pushToast({
        title: 'Dashboard synced',
        description: 'All metrics reflect your latest local schedule and ledger.',
        tone: 'info',
      });
    }, 450);
  }, [pushToast]);

  // Core computed metrics
  const revenueSummary = useMemo(
    () => computeRevenueSummary(payments, expenses),
    [payments, expenses],
  );

  const monthlySeries = useMemo(
    () =>
      MONTHLY_REVENUE_SERIES.map((item, idx) =>
        idx === MONTHLY_REVENUE_SERIES.length - 1
          ? {
              ...item,
              revenue: revenueSummary.totalRevenue,
              expenses: revenueSummary.totalExpenses,
            }
          : item,
      ),
    [revenueSummary.totalRevenue, revenueSummary.totalExpenses],
  );

  const momDeltaPct = useMemo(() => {
    const prev = monthlySeries[monthlySeries.length - 2]?.revenue ?? 0;
    const curr = monthlySeries[monthlySeries.length - 1]?.revenue ?? 0;
    if (prev === 0) return 0;
    return Math.round(((curr - prev) / prev) * 100);
  }, [monthlySeries]);

  const weeklyTotal = useMemo(
    () => WEEKLY_REVENUE_BARS.reduce((sum, entry) => sum + entry.amount, 0),
    [],
  );

  const collectionRate = useMemo(() => {
    const total = revenueSummary.totalRevenue + revenueSummary.pendingPayments;
    if (total === 0) return 100;
    return Math.round((revenueSummary.totalRevenue / total) * 100);
  }, [revenueSummary]);

  const activeLearners = useMemo(
    () => learners.filter((l) => l.courseStatus === 'Active'),
    [learners],
  );
  const frozenCount = useMemo(
    () => learners.filter((l) => l.courseStatus === 'Frozen' || l.courseStatus === 'Freeze Requested').length,
    [learners],
  );
  const todayLessons = useMemo(
    () => bookings.filter((b) => b.date === TODAY_ISO && b.status !== 'Cancelled'),
    [bookings],
  );
  const activeInstructors = useMemo(
    () => instructors.filter((i) => i.status === 'Active'),
    [instructors],
  );
  const avgInstructorRating = useMemo(() => {
    if (activeInstructors.length === 0) return '0.0';
    const avg = activeInstructors.reduce((sum, i) => sum + i.rating, 0) / activeInstructors.length;
    return avg.toFixed(1);
  }, [activeInstructors]);

  const allPendingPayments = useMemo(
    () => payments.filter((p) => p.status === 'Pending' || p.status === 'Overdue'),
    [payments],
  );

  const pendingFreezeRequests = useMemo(
    () =>
      learners.flatMap((l) =>
        l.freezeHistory
          .filter((f) => f.status === 'Pending' || f.status === 'Resume Requested')
          .map((f) => ({ learner: l, entry: f })),
      ),
    [learners],
  );

  const frozenEnrollments = useMemo(
    () => learners.filter((l) => l.courseStatus === 'Frozen'),
    [learners],
  );

  const recentCollections = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'Paid' || p.status === 'Partially Paid')
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 3),
    [payments],
  );

  const peakWeeklyBar = useMemo(
    () => WEEKLY_REVENUE_BARS.reduce((best, row) => (row.amount > best.amount ? row : best), WEEKLY_REVENUE_BARS[0]),
    [],
  );

  const filteredPendingPayments = useMemo(
    () =>
      allPendingPayments
        .filter((p) => (paymentMethodFilter === 'all' ? true : p.method === paymentMethodFilter))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [allPendingPayments, paymentMethodFilter],
  );

  // Learner progress filtered by course
  const filteredProgressLearners = useMemo(
    () =>
      learners.filter((l) =>
        progressCourseId === 'all' ? true : l.courseId === progressCourseId,
      ),
    [learners, progressCourseId],
  );

  const progressStats = useMemo(() => {
    const pool = filteredProgressLearners;
    const avg =
      pool.length === 0
        ? 0
        : Math.round(
            pool.reduce((sum, l) => sum + computeOverallSkillProgress(l.skills), 0) / pool.length,
          );
    const skills = SKILL_TARGETS.map((skill) => {
      const vals = pool.map((l) => l.skills.find((s) => s.skill === skill)?.score ?? 0);
      const skillAvg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
      return { skill, avg: skillAvg };
    });
    const attention = [...pool]
      .filter((l) => l.courseStatus !== 'Completed')
      .map((l) => ({
        learner: l,
        progress: computeOverallSkillProgress(l.skills),
      }))
      .sort((a, b) => {
        const aFlag = a.learner.courseStatus === 'Freeze Requested' ? -1 : 0;
        const bFlag = b.learner.courseStatus === 'Freeze Requested' ? -1 : 0;
        if (aFlag !== bFlag) return aFlag - bFlag;
        return a.progress - b.progress;
      })
      .slice(0, 3);
    return { count: pool.length, avg, skills, attention };
  }, [filteredProgressLearners]);

  // Dynamic vehicle alert computation (zero hardcoded vehicle IDs)
  const annotatedVehicles = useMemo(
    () =>
      vehicles
        .map((v) => {
          const serviceState = computeLicenceExpiryState(v.nextServiceDue, TODAY_ISO);
          const insuranceState = computeLicenceExpiryState(v.insuranceExpiry, TODAY_ISO);
          const isUnavailable = v.status === 'Breakdown' || v.status === 'Maintenance';
          const serviceUrgent = serviceState.status === 'expired' || serviceState.status === 'critical';
          const insuranceUrgent =
            insuranceState.status === 'expired' || insuranceState.status === 'critical';
          const serviceSoon = serviceState.status === 'warning';
          const hasAlert = isUnavailable || serviceUrgent || insuranceUrgent || serviceSoon;

          let alertLabel = v.status as string;
          let alertTone: 'success' | 'warning' | 'danger' | 'info' = 'success';
          let priority = 3;

          if (v.status === 'Breakdown') {
            alertLabel = 'Breakdown';
            alertTone = 'danger';
            priority = 0;
          } else if (v.status === 'Maintenance') {
            alertLabel = 'In Maintenance';
            alertTone = 'danger';
            priority = 1;
          } else if (serviceUrgent) {
            alertLabel =
              serviceState.daysRemaining < 0
                ? 'Service overdue'
                : `Service in ${serviceState.daysRemaining}d`;
            alertTone = 'warning';
            priority = 2;
          } else if (insuranceUrgent) {
            alertLabel =
              insuranceState.daysRemaining < 0
                ? 'Insurance expired'
                : `Ins. due in ${insuranceState.daysRemaining}d`;
            alertTone = 'warning';
            priority = 2;
          } else if (serviceSoon) {
            alertLabel = `Service in ${serviceState.daysRemaining}d`;
            alertTone = 'warning';
            priority = 2;
          } else if (v.status === 'Booked') {
            alertLabel = 'Booked';
            alertTone = 'info';
            priority = 3;
          }

          return { vehicle: v, hasAlert, alertLabel, alertTone, priority, serviceState };
        })
        .sort((a, b) => a.priority - b.priority || a.serviceState.daysRemaining - b.serviceState.daysRemaining),
    [vehicles],
  );

  const visibleVehicles = useMemo(() => {
    const filtered = annotatedVehicles.filter((item) => {
      if (vehicleFilter === 'alerts') return item.hasAlert;
      if (vehicleFilter === 'available') return item.vehicle.status === 'Available';
      return true;
    });
    return filtered.slice(0, 4);
  }, [annotatedVehicles, vehicleFilter]);

  const fleetCounts = useMemo(
    () => ({
      available: vehicles.filter((v) => v.status === 'Available').length,
      unavailable: vehicles.filter((v) => v.status === 'Maintenance' || v.status === 'Breakdown').length,
      alerts: annotatedVehicles.filter((v) => v.hasAlert).length,
    }),
    [vehicles, annotatedVehicles],
  );

  // Upcoming lessons with window filter
  const upcomingLessons = useMemo(() => {
    const weekEnd = shiftIsoDate(TODAY_ISO, 7);
    return bookings
      .filter((b) => b.date >= TODAY_ISO && b.status !== 'Cancelled' && b.status !== 'Completed')
      .filter((b) => {
        if (upcomingWindow === 'today') return b.date === TODAY_ISO;
        if (upcomingWindow === 'week') return b.date <= weekEnd;
        return true;
      })
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
      .slice(0, 5);
  }, [bookings, upcomingWindow]);

  // Activities with category filter
  const filteredActivities = useMemo(
    () =>
      activities
        .filter((a) => (activityFilter === 'all' ? true : a.type === activityFilter))
        .slice(0, 6),
    [activities, activityFilter],
  );

  // Licence expiry alerts with urgency filter
  const allExpiringLicences = useMemo(
    () =>
      learners
        .map((l) => ({
          learner: l,
          state: computeLicenceExpiryState(l.licence.expiryDate, TODAY_ISO),
        }))
        .filter((x) => x.state.status !== 'valid')
        .sort((a, b) => a.state.daysRemaining - b.state.daysRemaining),
    [learners],
  );

  const visibleLicences = useMemo(
    () =>
      allExpiringLicences.filter((x) =>
        licenceFilter === 'all' ? true : x.state.status === licenceFilter,
      ),
    [allExpiringLicences, licenceFilter],
  );

  if (status === 'error') {
    return (
      <Card className="my-6">
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5 text-[#D66B65]" />}
          title="Unable to load Owner Dashboard"
          description="Something interrupted loading the latest school metrics. Retry to restore your live workspace."
          action={
            <Button variant="primary" size="sm" onClick={handleRefresh}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div ref={rootRef} className="space-y-5">
      {/* Compact sub-header bar: Mobile quick actions + Desktop sync status */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-2 xl:hidden">
          <Button variant="primary" size="sm" onClick={() => setQuickBookingOpen(true)}>
            <Plus className="h-4 w-4" />
            New Booking
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/availability')}>
            Update Availability
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/reports')}>
            Reports
          </Button>
        </div>
        <div className="hidden xl:flex items-center gap-2 text-xs text-[#77717B]">
          <span>School overview · {formatShortDate(TODAY_ISO)}</span>
          <span className="text-[#CFC6B8]">·</span>
          <span>Synced {lastSyncedAt}</span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleRefresh}
          disabled={status === 'loading'}
          className="rounded-full"
          aria-label="Refresh dashboard data"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${status === 'loading' ? 'animate-spin' : ''}`} />
          {status === 'loading' ? 'Syncing...' : 'Refresh'}
        </Button>
      </div>

      {status === 'loading' ? (
        <div className="space-y-5" aria-busy="true" aria-label="Loading owner dashboard">
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="fg-skeleton h-[108px] rounded-2xl" />
            ))}
          </div>
          <Card>
            <SkeletonRows count={6} />
          </Card>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="fg-skeleton h-[290px] rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="fg-skeleton h-[240px] rounded-2xl" />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* 1. Statistics Cards (6 KPI Strip) */}
          <section aria-label="Key metrics" className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Total Learners"
              value={learners.length}
              delta={`${learners.filter((l) => l.courseStatus === 'Completed').length} graduated`}
              deltaTone="success"
              icon={<Users className="h-4 w-4" />}
            />
            <StatCard
              label="Active Learners"
              value={activeLearners.length}
              delta={`${frozenCount} frozen / requested`}
              deltaTone={frozenCount > 0 ? 'warning' : 'neutral'}
              icon={<Users className="h-4 w-4" />}
              accentBg="bg-[#DFF2EB]"
              accentColor="text-[#22664E]"
            />
            <StatCard
              label="Today's Lessons"
              value={todayLessons.length}
              delta={`${upcomingLessons.length} upcoming queued`}
              deltaTone="neutral"
              icon={<CalendarClock className="h-4 w-4" />}
              accentBg="bg-[#DFECF6]"
              accentColor="text-[#2C5B7D]"
            />
            <StatCard
              label="Monthly Revenue"
              value={revenueSummary.totalRevenue}
              format={(n) => formatCurrency(n)}
              delta={`${momDeltaPct >= 0 ? '+' : ''}${momDeltaPct}% vs Nov`}
              deltaTone={momDeltaPct >= 0 ? 'success' : 'danger'}
              icon={<DollarSign className="h-4 w-4" />}
              accentBg="bg-[#F8EBC7]"
              accentColor="text-[#8F5B0F]"
            />
            <StatCard
              label="Pending Payments"
              value={revenueSummary.pendingPayments}
              format={(n) => formatCurrency(n)}
              delta={`${allPendingPayments.length} ${allPendingPayments.length === 1 ? 'invoice' : 'invoices'} open`}
              deltaTone={allPendingPayments.length > 0 ? 'warning' : 'success'}
              icon={<CreditCard className="h-4 w-4" />}
              accentBg="bg-[#FCECD2]"
              accentColor="text-[#8F5B0F]"
            />
            <StatCard
              label="Active Instructors"
              value={activeInstructors.length}
              delta={`${avgInstructorRating} avg rating`}
              deltaTone="success"
              icon={<UserCheck className="h-4 w-4" />}
            />
          </section>

          {/* 2. Interactive Weekly Lesson Timetable */}
          <section data-fg-reveal>
            <WeeklyTimetable compact />
          </section>

          {/* 3. Signature 3-column Analytical Row: Revenue, Learner Progress, Vehicle Alerts */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3" data-fg-reveal>
            {/* Revenue Overview with Weekly / Monthly toggle */}
            <Card className="flex flex-col bg-[#FFFDF7]">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#29242F]">Revenue Overview</h2>
                    <p className="text-xs text-[#77717B]">
                      {revenuePeriod === 'weekly'
                        ? 'Daily collections for current week'
                        : '6-month revenue vs expenses'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/reports')}
                    className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Details
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-display text-[30px] leading-tight font-bold tracking-tight tabular-nums text-[#29242F]">
                      {revenuePeriod === 'weekly'
                        ? formatCurrency(weeklyTotal)
                        : formatCurrency(revenueSummary.totalRevenue)}
                    </div>
                    <div className="text-[11px] text-[#77717B] tabular-nums">
                      {revenuePeriod === 'weekly'
                        ? `${formatCurrency(Math.round(weeklyTotal / WEEKLY_REVENUE_BARS.length))} avg/day`
                        : `Net profit ${formatCurrency(revenueSummary.netProfit)}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ProgressRing value={collectionRate} size={50} strokeWidth={5} color="#3D9877" />
                    <div className="text-xs leading-tight">
                      <div className="font-bold text-[#22664E] tabular-nums">
                        {momDeltaPct >= 0 ? `+${momDeltaPct}%` : `${momDeltaPct}%`}
                      </div>
                      <div className="text-[11px] text-[#77717B]">vs last mo</div>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5">
                  <Tabs
                    tabs={[
                      { id: 'weekly', label: 'Weekly' },
                      { id: 'monthly', label: 'Monthly' },
                    ]}
                    active={revenuePeriod}
                    onChange={(id) => setRevenuePeriod(id as 'weekly' | 'monthly')}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-1 flex-col justify-end">
                <div className="h-[208px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {revenuePeriod === 'weekly' ? (
                      <BarChart data={WEEKLY_REVENUE_BARS} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1ECE2" />
                        <XAxis
                          dataKey="day"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#77717B' }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          ticks={[0, 5000, 10000, 15000]}
                          tick={{ fontSize: 10.5, fill: '#8E8694' }}
                          tickFormatter={(v) => (Number(v) === 0 ? '₹0' : `₹${Number(v) / 1000}k`)}
                        />
                        <Tooltip
                          formatter={(val: unknown) => [formatCurrency(Number(val)), 'Revenue']}
                          labelFormatter={(label, payload) =>
                            `${label} · ${(payload?.[0]?.payload as { label?: string } | undefined)?.label ?? ''}`
                          }
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #EAE5DC',
                            fontSize: 12,
                            background: '#FFFFFF',
                          }}
                        />
                        <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={28}>
                          {WEEKLY_REVENUE_BARS.map((entry, idx) => (
                            <Cell key={entry.day} fill={WEEKLY_BAR_COLORS[idx % WEEKLY_BAR_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    ) : (
                      <BarChart data={monthlySeries} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1ECE2" />
                        <XAxis
                          dataKey="month"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: '#77717B' }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          ticks={[0, 20000, 40000, 60000]}
                          tick={{ fontSize: 10.5, fill: '#8E8694' }}
                          tickFormatter={(v) => (Number(v) === 0 ? '₹0' : `₹${Number(v) / 1000}k`)}
                        />
                        <Tooltip
                          formatter={(val: unknown, name: unknown) => [
                            formatCurrency(Number(val)),
                            name === 'revenue' ? 'Revenue' : 'Expenses',
                          ]}
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #EAE5DC',
                            fontSize: 12,
                            background: '#FFFFFF',
                          }}
                        />
                        <Bar dataKey="revenue" fill="#49365F" radius={[5, 5, 0, 0]} maxBarSize={20} />
                        <Bar dataKey="expenses" fill="#E8B94F" radius={[5, 5, 0, 0]} maxBarSize={20} />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-[#F1ECE2] pt-2.5 text-[11px] text-[#77717B]">
                  {revenuePeriod === 'monthly' ? (
                    <>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#49365F]" />
                          Revenue
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#E8B94F]" />
                          Expenses
                        </span>
                      </div>
                      <span className="tabular-nums font-medium text-[#29242F]">
                        Collected {collectionRate}%
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="tabular-nums">
                        Peak day:{' '}
                        <strong className="font-semibold text-[#29242F]">
                          {peakWeeklyBar.day} ({formatCurrency(peakWeeklyBar.amount)})
                        </strong>
                      </span>
                      <span className="tabular-nums font-medium text-[#29242F]">
                        Collected {collectionRate}%
                      </span>
                    </>
                  )}
                </div>
              </div>
            </Card>

            {/* Learner Progress Overview with Course filter & Needs Attention */}
            <Card className="flex flex-col justify-between bg-[#FFFDF7]">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#29242F]">Learner Progress</h2>
                    <p className="text-xs text-[#77717B]">Skill readiness across enrolled courses</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/progress')}
                    className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    View All
                  </button>
                </div>

                <div className="mt-3">
                  <select
                    aria-label="Filter learner progress by course"
                    value={progressCourseId}
                    onChange={(e) => setProgressCourseId(e.target.value)}
                    className="h-8 w-full rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15 cursor-pointer"
                  >
                    <option value="all">All courses ({learners.length} learners)</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({learners.filter((l) => l.courseId === c.id).length})
                      </option>
                    ))}
                  </select>
                </div>

                {progressStats.count === 0 ? (
                  <div className="mt-4">
                    <EmptyState
                      icon={<Users className="h-5 w-5" />}
                      title="No learners in this course"
                      description="Select another course filter to review skill progress averages."
                    />
                  </div>
                ) : (
                  <>
                    <div className="mt-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-[30px] leading-tight font-bold tracking-tight tabular-nums text-[#29242F]">
                          {progressStats.count}
                        </span>
                        <span className="text-xs text-[#77717B]">
                          {progressCourseId === 'all' ? 'Total Learners' : 'Enrolled'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <ProgressRing value={progressStats.avg} size={50} strokeWidth={5} color="#3D9877" />
                        <div className="text-[11px] leading-tight text-[#77717B]">
                          Average{' '}
                          <br />
                          Progress
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 space-y-2">
                      {progressStats.skills.map((item) => (
                        <div key={item.skill} className="grid grid-cols-[112px_1fr_34px] items-center gap-2">
                          <span className="text-xs font-medium text-[#4B4552] truncate">{item.skill}</span>
                          <div className="h-2 overflow-hidden rounded-full bg-[#ECE7DA]">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${item.avg}%`,
                                backgroundColor:
                                  item.avg >= 75 ? '#3D9877' : item.avg >= 60 ? '#49365F' : '#E7A943',
                              }}
                            />
                          </div>
                          <span className="text-right text-xs font-semibold tabular-nums text-[#29242F]">
                            {item.avg}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {progressStats.attention.length > 0 && (
                <div className="mt-4 border-t border-[#F1ECE2] pt-3">
                  <div className="mb-2 text-[11px] font-semibold text-[#6E6774]">Needs Attention</div>
                  <div className="space-y-1.5">
                    {progressStats.attention.map(({ learner, progress }) => (
                      <button
                        key={learner.id}
                        type="button"
                        onClick={() => navigate(`/learners/${learner.id}`)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors hover:bg-[#FAF7ED] cursor-pointer"
                      >
                        <span className="font-medium text-[#29242F] truncate">{learner.name}</span>
                        <span className="flex items-center gap-2 shrink-0">
                          {learner.courseStatus === 'Freeze Requested' && (
                            <StatusLabel label="Freeze Req." tone="warning" />
                          )}
                          <span className="text-[11px] font-semibold tabular-nums text-[#705987]">
                            {progress}%
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Vehicle Maintenance & Breakdown Alerts */}
            <Card className="flex flex-col justify-between bg-[#FFFDF7]">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#29242F]">Vehicle Alerts</h2>
                    <p className="text-xs text-[#77717B] tabular-nums">
                      {fleetCounts.available} available · {fleetCounts.unavailable} offline · {fleetCounts.alerts} alerts
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate('/vehicles')}
                    className="rounded-full"
                  >
                    View Fleet
                  </Button>
                </div>

                <div className="mt-3">
                  <Tabs
                    tabs={[
                      { id: 'all', label: 'All', count: vehicles.length },
                      { id: 'alerts', label: 'Alerts', count: fleetCounts.alerts },
                      { id: 'available', label: 'Ready', count: fleetCounts.available },
                    ]}
                    active={vehicleFilter}
                    onChange={(id) => setVehicleFilter(id as 'all' | 'alerts' | 'available')}
                  />
                </div>

                <div className="mt-3">
                  {visibleVehicles.length === 0 ? (
                    <EmptyState
                      icon={<Car className="h-5 w-5" />}
                      title="No vehicles match filter"
                      description="All vehicles in your fleet are currently operating smoothly."
                    />
                  ) : (
                    <div className="divide-y divide-[#F1ECE2]">
                      {visibleVehicles.map(({ vehicle: v, alertLabel, alertTone }) => {
                        const isIssue = v.status === 'Breakdown' || v.status === 'Maintenance';
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => navigate('/vehicles')}
                            className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#FAF7ED]/80 rounded-lg px-1.5 -mx-1.5 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                  isIssue
                                    ? 'bg-[#49365F] text-white'
                                    : alertTone === 'warning'
                                      ? 'bg-[#F8EBC7] text-[#8F5B0F]'
                                      : 'bg-[#2C6B6E] text-white'
                                }`}
                              >
                                <Car className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#29242F] truncate">
                                  {v.name}
                                </div>
                                <div className="text-[11px] text-[#77717B] tabular-nums truncate">
                                  {v.registrationNumber} · {v.mileageKm.toLocaleString()} km
                                </div>
                              </div>
                            </div>
                            <StatusLabel label={alertLabel} tone={alertTone} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/vehicles/replace')}
                className="mt-4 flex w-full items-center justify-between rounded-xl bg-[#FAF7ED] border border-[#EAE5DC] px-3.5 py-2.5 text-xs font-semibold text-[#49365F] hover:bg-[#F3EFE2] transition-colors cursor-pointer"
              >
                <span>Open breakdown replacement workflow</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </Card>
          </section>

          {/* 4. Balanced 2×2 Operational Row: Upcoming Lessons, Recent Activities, Pending Payments, Licence Expiry Alerts */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-fg-scroll>
            {/* Upcoming Lessons */}
            <Card className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#29242F]">Upcoming Lessons</h2>
                  <p className="text-xs text-[#77717B]">Next scheduled sessions requiring readiness</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter upcoming lessons by time range"
                    value={upcomingWindow}
                    onChange={(e) => setUpcomingWindow(e.target.value as 'all' | 'today' | 'week')}
                    className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none cursor-pointer"
                  >
                    <option value="all">All upcoming</option>
                    <option value="today">Today</option>
                    <option value="week">Next 7 days</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => navigate('/lessons')}
                    className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Manage
                  </button>
                </div>
              </div>

              {upcomingLessons.length === 0 ? (
                <EmptyState
                  icon={<CalendarCheck2 className="h-5 w-5" />}
                  title="No upcoming lessons"
                  description="There are no pending lessons in the selected date window."
                />
              ) : (
                <div className="space-y-2.5">
                  {upcomingLessons.map((lesson) => {
                    const learner = learners.find((l) => l.id === lesson.learnerId);
                    const instructor = instructors.find((i) => i.id === lesson.instructorId);
                    const shortDate = formatShortDate(lesson.date).replace(/, \d{4}$/, '');
                    return (
                      <div
                        key={lesson.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#F1ECE2] bg-[#FAF7ED] px-3.5 py-2.5 transition-colors hover:border-[#D7CFC1]"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#29242F] truncate">
                            {learner?.name ?? 'Learner'} · {lesson.lessonType}
                          </div>
                          <div className="text-[11px] text-[#77717B] tabular-nums truncate">
                            {lesson.date === TODAY_ISO ? 'Today' : shortDate} ·{' '}
                            {formatTime12h(lesson.startTime)} · {instructor?.name.split(' ')[0]} ·{' '}
                            {lesson.pickupLocation}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusLabel
                            label={lesson.status}
                            tone={lesson.status === 'Confirmed' ? 'info' : 'warning'}
                          />
                          <button
                            type="button"
                            title="View lesson & complete report"
                            aria-label={`View lesson details for ${learner?.name ?? 'learner'}`}
                            onClick={() => navigate(`/lessons/${lesson.id}`)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE5DC] bg-white text-[#22664E] hover:bg-[#DFF2EB] transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Recent Activities */}
            <Card className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#29242F]">Recent Activities</h2>
                  <p className="text-xs text-[#77717B]">Latest updates across bookings, billing & fleet</p>
                </div>
                <select
                  aria-label="Filter recent activities by category"
                  value={activityFilter}
                  onChange={(e) => setActivityFilter(e.target.value)}
                  className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none cursor-pointer"
                >
                  <option value="all">All activity</option>
                  <option value="booking">Bookings</option>
                  <option value="payment">Payments</option>
                  <option value="vehicle">Fleet</option>
                  <option value="licence">Licences</option>
                  <option value="freeze">Course Freeze</option>
                  <option value="fraud">Fraud Review</option>
                </select>
              </div>

              {filteredActivities.length === 0 ? (
                <EmptyState
                  icon={<Activity className="h-5 w-5" />}
                  title="No matching activity"
                  description="No recent events recorded under this category filter."
                />
              ) : (
                <div className="divide-y divide-[#F1ECE2]">
                  {filteredActivities.map((act) => {
                    const meta = ACTIVITY_META[act.type];
                    const Icon = meta.icon;
                    return (
                      <div
                        key={act.id}
                        className="flex items-start justify-between gap-3 py-2.5 first:pt-1 last:pb-1"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${meta.bg} ${meta.fg}`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#29242F] truncate">{act.title}</p>
                            <p className="text-[11px] text-[#77717B] truncate">
                              {act.detail} · <span className="text-[#5B5560]">{act.actor}</span>
                            </p>
                          </div>
                        </div>
                        <span className="text-[10.5px] text-[#8E8694] whitespace-nowrap shrink-0 tabular-nums">
                          {act.timestamp}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Pending Payments (Dedicated Card) */}
            <Card className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#29242F]">Pending Payments</h2>
                  <p className="text-xs text-[#77717B] tabular-nums">
                    {formatCurrency(revenueSummary.pendingPayments)} outstanding · {allPendingPayments.length}{' '}
                    open {allPendingPayments.length === 1 ? 'invoice' : 'invoices'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter pending payments by method"
                    value={paymentMethodFilter}
                    onChange={(e) => setPaymentMethodFilter(e.target.value as 'all' | PaymentMethod)}
                    className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none cursor-pointer"
                  >
                    <option value="all">All methods</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Other">Other</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => navigate('/payments')}
                    className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Ledger
                  </button>
                </div>
              </div>

              {filteredPendingPayments.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5 text-[#3D9877]" />}
                  title={
                    allPendingPayments.length === 0
                      ? 'All invoices settled'
                      : 'No pending invoices for this method'
                  }
                  description={
                    allPendingPayments.length === 0
                      ? 'Great work — there are no outstanding course balances waiting to be collected.'
                      : 'Try selecting All methods to inspect other open balances.'
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {filteredPendingPayments.map((p) => {
                    const learner = learners.find((l) => l.id === p.learnerId);
                    const course = courses.find((c) => c.id === p.courseId);
                    return (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F1ECE2] bg-[#FAF7ED] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#29242F] truncate">
                            {learner?.name ?? 'Learner'} · {p.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-[#77717B] tabular-nums truncate">
                            {course?.code ?? 'Course'} · {p.method} · Due {formatShortDate(p.date)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="font-display text-sm font-bold tabular-nums text-[#8F5B0F]">
                            {formatCurrency(p.amount)}
                          </span>
                          <Button
                            variant="soft"
                            size="sm"
                            onClick={() => markPaymentPaid(p.id)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            Mark Paid
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Licence Expiry Alerts (Dedicated Card) */}
            <Card className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#29242F]">Licence Expiry Alerts</h2>
                  <p className="text-xs text-[#77717B] tabular-nums">
                    {allExpiringLicences.length}{' '}
                    {allExpiringLicences.length === 1 ? 'permit needs' : 'permits need'} renewal or RTO booking
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter licence expiry alerts by urgency"
                    value={licenceFilter}
                    onChange={(e) =>
                      setLicenceFilter(e.target.value as 'all' | 'expired' | 'critical' | 'warning')
                    }
                    className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none cursor-pointer"
                  >
                    <option value="all">All alerts</option>
                    <option value="expired">Expired</option>
                    <option value="critical">≤ 7 days</option>
                    <option value="warning">≤ 30 days</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => navigate('/licences')}
                    className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    All Licences
                  </button>
                </div>
              </div>

              {visibleLicences.length === 0 ? (
                <EmptyState
                  icon={<ShieldAlert className="h-5 w-5 text-[#3D9877]" />}
                  title="No matching expiry alerts"
                  description="No learner permits fall inside the selected urgency threshold."
                />
              ) : (
                <div className="space-y-2.5">
                  {visibleLicences.map(({ learner, state }) => (
                    <button
                      key={learner.id}
                      type="button"
                      onClick={() => navigate(`/learners/${learner.id}`)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#F1ECE2] bg-[#FAF7ED] px-3.5 py-2.5 text-left transition-colors hover:border-[#D7CFC1] cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            state.status === 'expired' || state.status === 'critical'
                              ? 'bg-[#FAE2E0] text-[#9C3B36]'
                              : 'bg-[#FCECD2] text-[#8F5B0F]'
                          }`}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#29242F] truncate">
                            {learner.name}
                          </div>
                          <div className="text-[11px] text-[#77717B] tabular-nums truncate">
                            {learner.licence.licenceNumber} · Expires {formatShortDate(learner.licence.expiryDate)}
                          </div>
                        </div>
                      </div>
                      <StatusLabel
                        label={state.label}
                        tone={
                          state.status === 'expired' || state.status === 'critical'
                            ? 'danger'
                            : 'warning'
                        }
                      />
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </section>

          {/* Phase 10: Course Freeze & Recent Collections Snapshot */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-fg-reveal>
            <Card className="flex flex-col">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#29242F]">Course Freeze Snapshot</h2>
                  <p className="text-xs text-[#77717B] tabular-nums">
                    {pendingFreezeRequests.length} pending request{pendingFreezeRequests.length === 1 ? '' : 's'} · {frozenEnrollments.length} currently frozen
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/course-freezes')}
                  className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Manage Freezes
                </button>
              </div>
              {pendingFreezeRequests.length === 0 && frozenEnrollments.length === 0 ? (
                <p className="py-4 text-xs text-[#77717B]">No pending freeze requests or paused enrollments.</p>
              ) : (
                <div className="space-y-2">
                  {pendingFreezeRequests.slice(0, 3).map(({ learner, entry }) => (
                    <button
                      key={`${learner.id}-${entry.id}`}
                      type="button"
                      onClick={() => navigate('/course-freezes')}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#F1ECE2] bg-[#FAF7ED] px-3.5 py-2.5 text-left hover:border-[#D7CFC1] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#29242F] truncate">{learner.name}</div>
                        <div className="text-[11px] text-[#77717B] truncate">{entry.reason}</div>
                      </div>
                      <StatusLabel
                        label={entry.status}
                        tone={entry.status === 'Resume Requested' ? 'purple' : 'warning'}
                      />
                    </button>
                  ))}
                  {frozenEnrollments.slice(0, 2).map((learner) => (
                    <button
                      key={learner.id}
                      type="button"
                      onClick={() => navigate(`/learners/${learner.id}`)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#F1ECE2] bg-white px-3.5 py-2.5 text-left hover:border-[#D7CFC1] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#29242F] truncate">{learner.name}</div>
                        <div className="text-[11px] text-[#77717B] truncate">
                          {learner.enrolledCourseName ?? 'Course'} · {learner.completedLessons}/{learner.totalLessons} lessons preserved
                        </div>
                      </div>
                      <StatusLabel label="Frozen" tone="info" />
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="flex flex-col">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#29242F]">Recent Collections (INR)</h2>
                  <p className="text-xs text-[#77717B]">Latest recorded payments (demo/mock ledger)</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/payments')}
                  className="text-xs font-semibold text-[#49365F] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Open Payments
                </button>
              </div>
              {recentCollections.length === 0 ? (
                <p className="py-4 text-xs text-[#77717B]">No recorded payments yet.</p>
              ) : (
                <div className="space-y-2">
                  {recentCollections.map((p) => {
                    const lrn = learners.find((l) => l.id === p.learnerId);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#F1ECE2] bg-[#FAF7ED] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#29242F] truncate">
                            {lrn?.name ?? 'Learner'} · {p.invoiceNumber}
                          </div>
                          <div className="text-[11px] text-[#77717B] tabular-nums">
                            {formatShortDate(p.date)} · {p.method}
                          </div>
                        </div>
                        <span className="font-display text-sm font-bold tabular-nums text-[#22664E]">
                          {formatCurrency(p.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </section>
        </>
      )}
    </div>
  );
};

