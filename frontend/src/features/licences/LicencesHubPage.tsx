import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  FileBadge2,
  FileCheck2,
  FileText,
  History,
  List,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  InputField,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import type { LicenceApplication, RtoAppointment, RtoOffice } from '../../types';
import {
  LICENCE_WORKFLOW_STAGES,
  canActorManageLicences,
  computeConfigurableExpiryState,
  computeLicenceDashboardMetrics,
  formatShortDate,
  formatTime12h,
  getAccessibleLearners,
  getAccessibleLicenceApplications,
  getAccessibleRtoAppointments,
  getLicenceStageTone,
  getRenewalStatusTone,
  getRtoTestStatusTone,
  maskSensitiveIdentifier,
} from '../../utils/domain';
import { animateStaggerIn, animateViewSwap } from '../../utils/motion';
import {
  AppointmentHistoryModal,
  CancelAppointmentModal,
  RecordTestResultModal,
  RescheduleAppointmentModal,
  ScheduleAppointmentModal,
} from './AppointmentModal';
import { DocumentManagerPanel } from './DocumentManagerPanel';
import {
  ApplicationTimelineModal,
  IssueLicenceModal,
  LicenceApplicationModal,
} from './LicenceApplicationModal';
import { RenewalModal } from './RenewalModal';
import { RtoOfficeModal } from './RtoOfficeModal';

type HubTab = 'overview' | 'applications' | 'rtos' | 'appointments' | 'documents' | 'renewals';

export const LicencesHubPage: React.FC = () => {
  const {
    role,
    currentUser,
    learners,
    bookings,
    rtos,
    licenceApplications,
    rtoAppointments,
    expiryThresholds,
    updateExpiryThresholds,
    pushToast,
  } = useApp();

  const canManage = canActorManageLicences(role);
  const canRevealSensitive = role === 'owner' || role === 'staff';

  const scopedLearners = useMemo(
    () => getAccessibleLearners(role, currentUser.id, learners, bookings),
    [role, currentUser.id, learners, bookings],
  );
  const scopedApplications = useMemo(
    () =>
      getAccessibleLicenceApplications(
        role,
        currentUser.id,
        licenceApplications,
        learners,
        bookings,
      ),
    [role, currentUser.id, licenceApplications, learners, bookings],
  );
  const scopedAppointments = useMemo(
    () =>
      getAccessibleRtoAppointments(
        role,
        currentUser.id,
        rtoAppointments,
        learners,
        bookings,
      ),
    [role, currentUser.id, rtoAppointments, learners, bookings],
  );

  const metrics = useMemo(
    () =>
      computeLicenceDashboardMetrics(
        scopedLearners,
        scopedApplications,
        scopedAppointments,
        expiryThresholds,
        TODAY_ISO,
      ),
    [scopedLearners, scopedApplications, scopedAppointments, expiryThresholds],
  );

  // Navigation & filters
  const [activeTab, setActiveTab] = useState<HubTab>('overview');
  const [appSearch, setAppSearch] = useState('');
  const [appTypeFilter, setAppTypeFilter] = useState('All');
  const [appStageFilter, setAppStageFilter] = useState('All');
  const [apptView, setApptView] = useState<'agenda' | 'calendar'>('agenda');
  const [apptStatusFilter, setApptStatusFilter] = useState('All');

  // Configurable thresholds form
  const [firstDays, setFirstDays] = useState(expiryThresholds.firstReminderDays);
  const [secondDays, setSecondDays] = useState(expiryThresholds.secondReminderDays);
  const [criticalDays, setCriticalDays] = useState(expiryThresholds.criticalReminderDays);
  const [thresholdError, setThresholdError] = useState('');

  useEffect(() => {
    setFirstDays(expiryThresholds.firstReminderDays);
    setSecondDays(expiryThresholds.secondReminderDays);
    setCriticalDays(expiryThresholds.criticalReminderDays);
  }, [expiryThresholds]);

  // Modals
  const [newAppOpen, setNewAppOpen] = useState(false);
  const [timelineApp, setTimelineApp] = useState<LicenceApplication | null>(null);
  const [issueApp, setIssueApp] = useState<LicenceApplication | null>(null);
  const [rtoModalOpen, setRtoModalOpen] = useState(false);
  const [editingRto, setEditingRto] = useState<RtoOffice | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleDefaultApp, setScheduleDefaultApp] = useState<LicenceApplication | null>(null);
  const [rescheduleAppt, setRescheduleAppt] = useState<RtoAppointment | null>(null);
  const [resultAppt, setResultAppt] = useState<RtoAppointment | null>(null);
  const [cancelAppt, setCancelAppt] = useState<RtoAppointment | null>(null);
  const [historyAppt, setHistoryAppt] = useState<RtoAppointment | null>(null);
  const [renewalLearnerId, setRenewalLearnerId] = useState<string | null>(null);

  // Guarded GSAP motion
  const pageRef = useRef<HTMLDivElement | null>(null);
  const tabContentRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(pageRef.current, '[data-fg-reveal]', { stagger: 0.045, y: 12 });
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) return;
    const tw = animateViewSwap(tabContentRef.current, { y: 8, duration: 0.24 });
    return () => {
      tw?.kill();
    };
  }, [activeTab]);

  const filteredApplications = useMemo(() => {
    return scopedApplications.filter((a) => {
      if (appTypeFilter !== 'All' && a.licenceType !== appTypeFilter) return false;
      if (appStageFilter !== 'All' && a.status !== appStageFilter) return false;
      if (appSearch.trim()) {
        const lrn = learners.find((l) => l.id === a.learnerId);
        const rto = rtos.find((r) => r.id === a.rtoId);
        const hay = `${a.applicationNumber} ${lrn?.name ?? ''} ${rto?.code ?? ''} ${a.vehicleClasses.join(' ')}`.toLowerCase();
        if (!hay.includes(appSearch.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [scopedApplications, appTypeFilter, appStageFilter, appSearch, learners, rtos]);

  const filteredAppointments = useMemo(() => {
    return scopedAppointments
      .filter((a) => apptStatusFilter === 'All' || a.status === apptStatusFilter)
      .sort((a, b) => `${a.testDate} ${a.appointmentTime}`.localeCompare(`${b.testDate} ${b.appointmentTime}`));
  }, [scopedAppointments, apptStatusFilter]);

  const groupedCalendarDates = useMemo(() => {
    const map = new Map<string, RtoAppointment[]>();
    for (const appt of filteredAppointments) {
      const list = map.get(appt.testDate) ?? [];
      list.push(appt);
      map.set(appt.testDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredAppointments]);

  const upcomingAppointments = useMemo(
    () =>
      scopedAppointments
        .filter(
          (a) =>
            (a.status === 'Scheduled' || a.status === 'Confirmed' || a.status === 'Rescheduled') &&
            a.testDate >= TODAY_ISO,
        )
        .sort((a, b) => `${a.testDate} ${a.appointmentTime}`.localeCompare(`${b.testDate} ${b.appointmentTime}`)),
    [scopedAppointments],
  );

  const pendingDocuments = useMemo(() => {
    const list: { learnerName: string; learnerId: string; docName: string; category: string; uploadedAt: string }[] = [];
    for (const l of scopedLearners) {
      for (const d of l.documents) {
        if (d.status === 'Pending' || d.status === 'Rejected') {
          list.push({
            learnerName: l.name,
            learnerId: l.id,
            docName: d.name,
            category: d.type,
            uploadedAt: d.uploadedAt,
          });
        }
      }
    }
    return list;
  }, [scopedLearners]);

  const expiryAlerts = useMemo(() => {
    const alerts: {
      id: string;
      learnerId: string;
      learnerName: string;
      kind: 'LL' | 'DL' | 'Document';
      label: string;
      identifier: string;
      expiryDate: string;
      state: ReturnType<typeof computeConfigurableExpiryState>;
    }[] = [];

    for (const l of scopedLearners) {
      if (l.licence.expiryDate) {
        const state = computeConfigurableExpiryState(
          l.licence.expiryDate,
          expiryThresholds,
          TODAY_ISO,
          l.licence.dlNumber ? undefined : l.licence.renewalStatus,
        );
        if (state.status !== 'Valid') {
          alerts.push({
            id: `${l.id}-ll`,
            learnerId: l.id,
            learnerName: l.name,
            kind: 'LL',
            label: 'Learner Licence (LL)',
            identifier: l.licence.licenceNumber,
            expiryDate: l.licence.expiryDate,
            state,
          });
        }
      }
      if (l.licence.dlExpiryDate) {
        const state = computeConfigurableExpiryState(
          l.licence.dlExpiryDate,
          expiryThresholds,
          TODAY_ISO,
          l.licence.renewalStatus,
        );
        if (state.status !== 'Valid') {
          alerts.push({
            id: `${l.id}-dl`,
            learnerId: l.id,
            learnerName: l.name,
            kind: 'DL',
            label: 'Permanent Licence (DL)',
            identifier: l.licence.dlNumber ?? l.licence.licenceNumber,
            expiryDate: l.licence.dlExpiryDate,
            state,
          });
        }
      }
      for (const doc of l.documents) {
        if (!doc.expiryDate) continue;
        const state = computeConfigurableExpiryState(doc.expiryDate, expiryThresholds, TODAY_ISO);
        if (state.status !== 'Valid') {
          alerts.push({
            id: `${l.id}-doc-${doc.id}`,
            learnerId: l.id,
            learnerName: l.name,
            kind: 'Document',
            label: doc.type,
            identifier: doc.name,
            expiryDate: doc.expiryDate,
            state,
          });
        }
      }
    }

    return alerts.sort((a, b) => a.state.daysRemaining - b.state.daysRemaining);
  }, [scopedLearners, expiryThresholds]);

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdError('');
    const res = updateExpiryThresholds({
      firstReminderDays: Number(firstDays),
      secondReminderDays: Number(secondDays),
      criticalReminderDays: Number(criticalDays),
    });
    if (!res.ok) {
      setThresholdError(res.error ?? 'Invalid reminder thresholds.');
    }
  };

  const renewalTargetLearner = scopedLearners.find((l) => l.id === renewalLearnerId) ?? null;

  return (
    <div ref={pageRef} className="space-y-6">
      <div data-fg-reveal>
        <PageHeader
          title="Driving Licence & RTO Management"
          subtitle={
            canManage
              ? 'Manage LL & DL applications, RTO offices, test appointments, document verification, and renewals.'
              : role === 'instructor'
                ? 'Read-only view of licence readiness and RTO schedules for your assigned learners.'
                : 'Track your Learner Licence, Permanent Driving Licence, RTO test slots, and uploaded documents.'
          }
          actions={
            canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setScheduleDefaultApp(null);
                    setScheduleOpen(true);
                  }}
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Schedule Test
                </Button>
                <Button variant="primary" size="sm" onClick={() => setNewAppOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Quick Add Licence
                </Button>
              </div>
            ) : undefined
          }
        />
      </div>

      {/* 7 KPI Cards */}
      <div
        data-fg-reveal
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
      >
        <StatCard
          label="Learners w/ Licences"
          value={metrics.totalLearnersWithLicences}
          icon={<FileBadge2 className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="LL Applications"
          value={metrics.llApplications}
          icon={<FileText className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="DL Applications"
          value={metrics.dlApplications}
          icon={<FileCheck2 className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Pending Applications"
          value={metrics.pendingApplications}
          icon={<Clock className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="Upcoming RTO Tests"
          value={metrics.upcomingRtoTests}
          icon={<Calendar className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="Expiring Soon"
          value={metrics.expiringSoon}
          icon={<AlertTriangle className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="Expired Licences"
          value={metrics.expiredLicences}
          icon={<ShieldAlert className="h-4 w-4" />}
          accentBg="bg-[#FAE2E0]"
          accentColor="text-[#9C3B36]"
        />
      </div>

      {/* Tabs */}
      <div data-fg-reveal>
        <Tabs
          active={activeTab}
          onChange={(id) => setActiveTab(id as HubTab)}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'applications', label: 'Applications', count: scopedApplications.length },
            { id: 'rtos', label: 'RTO Offices', count: rtos.length },
            { id: 'appointments', label: 'Appointments', count: scopedAppointments.length },
            { id: 'documents', label: 'Documents', count: metrics.pendingDocVerifications },
            { id: 'renewals', label: 'Renewals & Expiry', count: expiryAlerts.length },
          ]}
        />
      </div>

      {/* Tab content */}
      <div ref={tabContentRef}>
        {activeTab === 'overview' && (
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Recent Applications */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#29242F]">
                    Recent Licence Applications
                  </h3>
                  <p className="text-xs text-[#7D7784]">Latest LL and DL workflow updates</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab('applications')}>
                  View all
                </Button>
              </div>
              {scopedApplications.length === 0 ? (
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title="No licence applications"
                  description="Start an LL or DL application linked to an existing learner."
                />
              ) : (
                <div className="divide-y divide-[#F0ECE3]">
                  {scopedApplications.slice(0, 5).map((app) => {
                    const lrn = learners.find((l) => l.id === app.learnerId);
                    const rto = rtos.find((r) => r.id === app.rtoId);
                    return (
                      <div
                        key={app.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setTimelineApp(app)}
                            className="text-left text-sm font-semibold text-[#49365F] hover:underline cursor-pointer"
                          >
                            {app.applicationNumber}
                          </button>
                          <p className="text-xs text-[#5B5560]">
                            {lrn?.name ?? 'Learner'} · {app.licenceType} ({app.vehicleClasses.join(', ')}) ·{' '}
                            {rto?.code ?? 'RTO'}
                          </p>
                        </div>
                        <StatusLabel
                          label={app.status}
                          tone={getLicenceStageTone(app.status)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Upcoming RTO Appointments */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#29242F]">
                    Upcoming RTO Appointments
                  </h3>
                  <p className="text-xs text-[#7D7784]">Confirmed and scheduled track exams</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab('appointments')}>
                  View all
                </Button>
              </div>
              {upcomingAppointments.length === 0 ? (
                <EmptyState
                  icon={<Calendar className="h-5 w-5" />}
                  title="No upcoming tests"
                  description="Scheduled RTO appointments will appear here."
                />
              ) : (
                <div className="divide-y divide-[#F0ECE3]">
                  {upcomingAppointments.slice(0, 5).map((appt) => {
                    const lrn = learners.find((l) => l.id === appt.learnerId);
                    const rto = rtos.find((r) => r.id === appt.rtoId);
                    return (
                      <div
                        key={appt.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#29242F]">
                            {lrn?.name ?? 'Learner'} — {rto?.code ?? 'RTO'}
                          </p>
                          <p className="text-xs text-[#5B5560]">
                            {formatShortDate(appt.testDate)} · {formatTime12h(appt.appointmentTime)} ·{' '}
                            {appt.licenceType} ({appt.vehicleClasses.join(', ')})
                          </p>
                        </div>
                        <StatusLabel
                          label={appt.status}
                          tone={getRtoTestStatusTone(appt.status)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Pending Document Verifications */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#29242F]">
                    Pending Document Verifications
                  </h3>
                  <p className="text-xs text-[#7D7784]">Pending or rejected learner uploads</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab('documents')}>
                  Open vault
                </Button>
              </div>
              {pendingDocuments.length === 0 ? (
                <EmptyState
                  icon={<ShieldCheck className="h-5 w-5" />}
                  title="All documents verified"
                  description="No pending or rejected documents require attention."
                />
              ) : (
                <div className="divide-y divide-[#F0ECE3]">
                  {pendingDocuments.slice(0, 5).map((item, idx) => (
                    <div
                      key={`${item.learnerId}-${idx}`}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#29242F]">{item.docName}</p>
                        <p className="text-xs text-[#5B5560]">
                          {item.learnerName} · {item.category} · {formatShortDate(item.uploadedAt)}
                        </p>
                      </div>
                      <Link
                        to={`/learners/${item.learnerId}`}
                        className="text-xs font-semibold text-[#49365F] hover:underline"
                      >
                        Review
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Expiry Notifications Preview */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#29242F]">
                    Expiry Notification Preview
                  </h3>
                  <p className="text-xs text-[#7D7784]">
                    Active rules: {expiryThresholds.firstReminderDays}d / {expiryThresholds.secondReminderDays}d /{' '}
                    {expiryThresholds.criticalReminderDays}d (preview only — no SMS/email sent)
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab('renewals')}>
                  Configure
                </Button>
              </div>
              {expiryAlerts.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  title="All licences valid"
                  description="No LL, DL, or document records fall inside your alert windows."
                />
              ) : (
                <div className="divide-y divide-[#F0ECE3]">
                  {expiryAlerts.slice(0, 5).map((al) => (
                    <div
                      key={al.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#29242F]">
                          {al.learnerName} · {al.kind}
                        </p>
                        <p className="text-xs text-[#5B5560]">
                          {al.label} ({maskSensitiveIdentifier(al.identifier, canRevealSensitive)}) · Exp{' '}
                          {formatShortDate(al.expiryDate)}
                        </p>
                      </div>
                      <StatusLabel
                        label={al.state.label}
                        tone={
                          al.state.severity === 'danger'
                            ? 'danger'
                            : al.state.severity === 'warning'
                              ? 'warning'
                              : 'info'
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {activeTab === 'applications' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <InputField
                label="Search Applications"
                placeholder="App #, learner, RTO, or class..."
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
              />
              <SelectField
                label="Licence Type"
                value={appTypeFilter}
                onChange={(e) => setAppTypeFilter(e.target.value)}
                options={[
                  { label: 'All Types (LL & DL)', value: 'All' },
                  { label: 'Learner Licence (LL)', value: 'LL' },
                  { label: 'Permanent Licence (DL)', value: 'DL' },
                ]}
              />
              <SelectField
                label="Workflow Stage"
                value={appStageFilter}
                onChange={(e) => setAppStageFilter(e.target.value)}
                options={[
                  { label: 'All Stages', value: 'All' },
                  ...LICENCE_WORKFLOW_STAGES.map((st) => ({ label: st, value: st })),
                ]}
              />
            </div>

            {filteredApplications.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<FileBadge2 className="h-5 w-5" />}
                  title="No matching applications"
                  description="Try clearing filters or create a new LL/DL application."
                />
              </Card>
            ) : (
              <Card padding="none" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px] text-left text-sm">
                    <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[11px] font-semibold uppercase tracking-wide text-[#7D7784]">
                      <tr>
                        <th className="px-4 py-3">Application #</th>
                        <th className="px-4 py-3">Learner</th>
                        <th className="px-4 py-3">Type & Classes</th>
                        <th className="px-4 py-3">RTO Office</th>
                        <th className="px-4 py-3">Stage</th>
                        <th className="px-4 py-3">Test Result</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0ECE3]">
                      {filteredApplications.map((app) => {
                        const lrn = learners.find((l) => l.id === app.learnerId);
                        const rto = rtos.find((r) => r.id === app.rtoId);
                        const canIssue =
                          canManage &&
                          app.status === 'Approved' &&
                          app.testResult !== 'Failed' &&
                          (app.licenceType === 'LL' || app.testResult === 'Passed');
                        return (
                          <tr key={app.id} className="hover:bg-[#FAF7ED]/60">
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => setTimelineApp(app)}
                                className="font-semibold text-[#49365F] hover:underline cursor-pointer"
                              >
                                {app.applicationNumber}
                              </button>
                              <p className="text-[11px] text-[#7D7784]">
                                Applied {formatShortDate(app.applicationDate)}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs font-medium text-[#29242F]">
                              <Link
                                to={`/learners/${app.learnerId}`}
                                className="hover:text-[#49365F] hover:underline"
                              >
                                {lrn?.name ?? 'Unknown Learner'}
                              </Link>
                              {app.issuedLicenceNumber && (
                                <span className="block text-[11px] text-[#22664E]">
                                  Issued: {maskSensitiveIdentifier(app.issuedLicenceNumber, canRevealSensitive)}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <StatusLabel
                                label={app.licenceType}
                                tone={app.licenceType === 'DL' ? 'purple' : 'info'}
                              />
                              <p className="mt-1 text-[11px] text-[#5B5560]">
                                {app.vehicleClasses.join(', ')}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#5B5560]">
                              <span className="font-semibold text-[#29242F]">{rto?.code ?? '—'}</span>
                              <span className="block text-[11px] text-[#7D7784]">{rto?.location}</span>
                            </td>
                            <td className="px-4 py-3">
                              <StatusLabel
                                label={app.status}
                                tone={getLicenceStageTone(app.status)}
                              />
                            </td>
                            <td className="px-4 py-3 text-xs text-[#5B5560]">
                              <p className="font-medium text-[#29242F]">
                                {app.testResult ?? 'Not Scheduled'}
                              </p>
                              {app.testDate && (
                                <p className="text-[11px] text-[#7D7784]">
                                  {formatShortDate(app.testDate)}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => setTimelineApp(app)}
                                >
                                  Workflow
                                </Button>
                                {canManage &&
                                  (app.status === 'Application Under Review' ||
                                    app.status === 'Rejected' ||
                                    (app.status === 'Test Completed' && app.testResult === 'Failed')) && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => {
                                        setScheduleDefaultApp(app);
                                        setScheduleOpen(true);
                                      }}
                                    >
                                      Book Test
                                    </Button>
                                  )}
                                {canIssue && (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    onClick={() => setIssueApp(app)}
                                  >
                                    Issue
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )}

        {activeTab === 'rtos' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#5B5560]">
                Each RTO office defines its own supported vehicle classes. Class compatibility is enforced on every application and appointment.
              </p>
              {canManage && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setEditingRto(null);
                    setRtoModalOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add RTO Office
                </Button>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {rtos.map((rto) => {
                const appCount = licenceApplications.filter((a) => a.rtoId === rto.id).length;
                return (
                  <Card key={rto.id} className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDE6F5] text-[#49365F]">
                            <Building2 className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-md bg-[#49365F] px-2 py-0.5 text-[11px] font-bold text-[#F8EBC7]">
                                {rto.code}
                              </span>
                              <h3 className="font-display text-sm font-semibold text-[#29242F]">
                                {rto.name}
                              </h3>
                            </div>
                            <p className="mt-0.5 text-xs text-[#7D7784]">{rto.location}</p>
                          </div>
                        </div>
                        {canManage && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingRto(rto);
                              setRtoModalOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        )}
                      </div>

                      <div className="grid gap-2 text-xs text-[#5B5560] sm:grid-cols-2">
                        <div>
                          <span className="text-[11px] text-[#7D7784]">Address</span>
                          <p>{rto.address}</p>
                        </div>
                        <div>
                          <span className="text-[11px] text-[#7D7784]">Appointment Hours</span>
                          <p>{rto.appointmentHours}</p>
                          <p className="text-[11px] text-[#7D7784]">
                            Slot length: {rto.slotDurationMinutes} min · {appCount} application(s)
                          </p>
                        </div>
                      </div>

                      <div className="text-xs text-[#5B5560]">
                        <span className="text-[11px] text-[#7D7784]">Contact: </span>
                        {rto.phone} · {rto.email}
                      </div>

                      <div>
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7D7784]">
                          Supported Vehicle Classes
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {rto.supportedClasses.map((cls) => (
                            <StatusLabel key={cls} label={cls} tone="purple" />
                          ))}
                        </div>
                      </div>

                      {rto.notes && (
                        <p className="rounded-lg bg-[#FAF7ED] px-3 py-2 text-xs text-[#5B5560]">
                          {rto.notes}
                        </p>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'appointments' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-end gap-2">
                <div className="w-48">
                  <SelectField
                    label="Filter Status"
                    value={apptStatusFilter}
                    onChange={(e) => setApptStatusFilter(e.target.value)}
                    options={[
                      { label: 'All Statuses', value: 'All' },
                      { label: 'Scheduled', value: 'Scheduled' },
                      { label: 'Confirmed', value: 'Confirmed' },
                      { label: 'Rescheduled', value: 'Rescheduled' },
                      { label: 'Passed', value: 'Passed' },
                      { label: 'Failed', value: 'Failed' },
                      { label: 'Cancelled', value: 'Cancelled' },
                    ]}
                  />
                </div>
                <div className="inline-flex h-10 rounded-xl border border-[#EAE5DC] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setApptView('agenda')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      apptView === 'agenda' ? 'bg-[#49365F] text-white' : 'text-[#5B5560]'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    Agenda
                  </button>
                  <button
                    type="button"
                    onClick={() => setApptView('calendar')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      apptView === 'calendar' ? 'bg-[#49365F] text-white' : 'text-[#5B5560]'
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Calendar
                  </button>
                </div>
              </div>
              {canManage && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setScheduleDefaultApp(null);
                    setScheduleOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Schedule Appointment
                </Button>
              )}
            </div>

            {filteredAppointments.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<CalendarClock className="h-5 w-5" />}
                  title="No appointments found"
                  description="Schedule an RTO test slot linked to an active LL/DL application."
                />
              </Card>
            ) : apptView === 'agenda' ? (
              <Card padding="none" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[840px] text-left text-sm">
                    <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[11px] font-semibold uppercase tracking-wide text-[#7D7784]">
                      <tr>
                        <th className="px-4 py-3">Date & Slot</th>
                        <th className="px-4 py-3">Learner & App</th>
                        <th className="px-4 py-3">RTO & Classes</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Notes</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0ECE3]">
                      {filteredAppointments.map((appt) => {
                        const lrn = learners.find((l) => l.id === appt.learnerId);
                        const app = licenceApplications.find((a) => a.id === appt.applicationId);
                        const rto = rtos.find((r) => r.id === appt.rtoId);
                        const isMutable =
                          canManage &&
                          appt.status !== 'Cancelled' &&
                          appt.status !== 'Passed' &&
                          appt.status !== 'Failed';
                        return (
                          <tr key={appt.id} className="hover:bg-[#FAF7ED]/60">
                            <td className="px-4 py-3 text-xs">
                              <p className="font-semibold text-[#29242F]">
                                {formatShortDate(appt.testDate)}
                              </p>
                              <p className="text-[#7D7784]">{formatTime12h(appt.appointmentTime)}</p>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <p className="font-semibold text-[#29242F]">{lrn?.name ?? 'Learner'}</p>
                              <p className="text-[#7D7784]">{app?.applicationNumber ?? '—'}</p>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <p className="font-semibold text-[#29242F]">
                                {rto?.code ?? '—'} · {appt.licenceType}
                              </p>
                              <p className="text-[#7D7784]">{appt.vehicleClasses.join(', ')}</p>
                            </td>
                            <td className="px-4 py-3">
                              <StatusLabel
                                label={appt.status}
                                tone={getRtoTestStatusTone(appt.status)}
                              />
                            </td>
                            <td className="px-4 py-3 text-xs text-[#5B5560] max-w-[220px]">
                              {appt.examinerNote || appt.notes || '—'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="View history"
                                  onClick={() => setHistoryAppt(appt)}
                                >
                                  <History className="h-3.5 w-3.5" />
                                </Button>
                                {isMutable && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => setRescheduleAppt(appt)}
                                    >
                                      Reschedule
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="primary"
                                      onClick={() => setResultAppt(appt)}
                                    >
                                      Result
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      title="Cancel"
                                      onClick={() => setCancelAppt(appt)}
                                    >
                                      <XCircle className="h-3.5 w-3.5 text-[#9C3B36]" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {groupedCalendarDates.map(([date, list]) => (
                  <Card key={date} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-[#F0ECE3] pb-2">
                      <span className="font-display text-sm font-semibold text-[#49365F]">
                        {formatShortDate(date)}
                      </span>
                      <span className="text-[11px] font-medium text-[#7D7784]">
                        {list.length} slot(s)
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {list.map((appt) => {
                        const lrn = learners.find((l) => l.id === appt.learnerId);
                        const rto = rtos.find((r) => r.id === appt.rtoId);
                        return (
                          <div
                            key={appt.id}
                            className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#29242F]">
                                {formatTime12h(appt.appointmentTime)}
                              </span>
                              <StatusLabel
                                label={appt.status}
                                tone={getRtoTestStatusTone(appt.status)}
                              />
                            </div>
                            <p className="mt-1 font-medium text-[#29242F]">{lrn?.name ?? 'Learner'}</p>
                            <p className="text-[11px] text-[#7D7784]">
                              {rto?.code ?? 'RTO'} · {appt.licenceType} ({appt.vehicleClasses.join(', ')})
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'documents' && (
          <DocumentManagerPanel
            learners={scopedLearners}
            canManage={canManage}
            canRevealSensitive={canRevealSensitive}
          />
        )}

        {activeTab === 'renewals' && (
          <div className="space-y-5">
            {/* Configurable Reminder Thresholds */}
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#29242F]">
                    Configurable Expiry Alert Windows
                  </h3>
                  <p className="text-xs text-[#7D7784]">
                    Validity periods vary across Indian RTO states and licence classes. Configure reminder windows independently of issuance rules.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#DFECF6] px-2.5 py-1 text-[11px] font-semibold text-[#2C5B7D]">
                  <Bell className="h-3 w-3" />
                  Preview Only (No SMS/Email Sent)
                </span>
              </div>
              {thresholdError && (
                <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2 text-xs text-[#9C3B36]">
                  {thresholdError}
                </div>
              )}
              <form onSubmit={handleSaveThresholds} className="grid gap-3 sm:grid-cols-4 sm:items-end">
                <InputField
                  label="First Reminder (days)"
                  type="number"
                  min={1}
                  value={firstDays}
                  onChange={(e) => setFirstDays(Number(e.target.value))}
                  disabled={!canManage}
                />
                <InputField
                  label="Second Reminder (days)"
                  type="number"
                  min={1}
                  value={secondDays}
                  onChange={(e) => setSecondDays(Number(e.target.value))}
                  disabled={!canManage}
                />
                <InputField
                  label="Critical Alert (days)"
                  type="number"
                  min={1}
                  value={criticalDays}
                  onChange={(e) => setCriticalDays(Number(e.target.value))}
                  disabled={!canManage}
                />
                <Button type="submit" variant="primary" disabled={!canManage}>
                  Save Thresholds
                </Button>
              </form>
            </Card>

            {/* Independent LL / DL / Document Expiry Alerts */}
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#29242F]">
                    Active Expiry & Renewal Alerts
                  </h3>
                  <p className="text-xs text-[#7D7784]">
                    Computed independently for Learner Licences (LL), Permanent Licences (DL), and supporting documents.
                  </p>
                </div>
                {canManage && expiryAlerts.length > 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      pushToast({
                        title: 'Alert preview generated',
                        description: `${expiryAlerts.length} reminder payload(s) prepared for Spring Boot notification service (no real SMS/email sent).`,
                        tone: 'info',
                      })
                    }
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Preview Notifications
                  </Button>
                )}
              </div>

              {expiryAlerts.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  title="No expiry alerts triggered"
                  description="All LL, DL, and document expiry dates fall outside the active thresholds."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] text-left text-sm">
                    <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[11px] font-semibold uppercase tracking-wide text-[#7D7784]">
                      <tr>
                        <th className="px-3 py-2.5">Learner</th>
                        <th className="px-3 py-2.5">Record Type</th>
                        <th className="px-3 py-2.5">Identifier</th>
                        <th className="px-3 py-2.5">Expiry Date</th>
                        <th className="px-3 py-2.5">Alert State</th>
                        <th className="px-3 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0ECE3]">
                      {expiryAlerts.map((al) => (
                        <tr key={al.id}>
                          <td className="px-3 py-2.5 text-xs font-semibold text-[#29242F]">
                            {al.learnerName}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-[#5B5560]">{al.label}</td>
                          <td className="px-3 py-2.5 text-xs font-mono text-[#5B5560]">
                            {maskSensitiveIdentifier(al.identifier, canRevealSensitive)}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-[#5B5560]">
                            {formatShortDate(al.expiryDate)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusLabel
                              label={al.state.label}
                              tone={
                                al.state.severity === 'danger'
                                  ? 'danger'
                                  : al.state.severity === 'warning'
                                    ? 'warning'
                                    : 'info'
                              }
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {canManage && al.kind !== 'Document' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setRenewalLearnerId(al.learnerId)}
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Renew
                              </Button>
                            ) : (
                              <Link
                                to={`/learners/${al.learnerId}`}
                                className="text-xs font-semibold text-[#49365F] hover:underline"
                              >
                                Open Profile
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Renewal History Ledger */}
            <Card className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#29242F]">
                  Preserved Renewal History
                </h3>
                <p className="text-xs text-[#7D7784]">
                  Historical licence numbers and validity periods are never overwritten during renewal.
                </p>
              </div>
              <div className="divide-y divide-[#F0ECE3]">
                {scopedLearners.flatMap((l) =>
                  (l.licence.renewalHistory ?? []).map((ren) => (
                    <div
                      key={ren.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#29242F]">
                          {l.name} · {ren.licenceType} Renewal ({ren.renewalApplicationNumber})
                        </p>
                        <p className="text-[#5B5560]">
                          Previous: {maskSensitiveIdentifier(ren.previousLicenceNumber, canRevealSensitive)}{' '}
                          ({formatShortDate(ren.previousIssueDate)} → {formatShortDate(ren.previousExpiryDate)})
                        </p>
                        {ren.updatedLicenceNumber && (
                          <p className="text-[#22664E]">
                            Updated: {maskSensitiveIdentifier(ren.updatedLicenceNumber, canRevealSensitive)}{' '}
                            ({ren.updatedIssueDate ? formatShortDate(ren.updatedIssueDate) : '—'} →{' '}
                            {ren.updatedExpiryDate ? formatShortDate(ren.updatedExpiryDate) : '—'})
                          </p>
                        )}
                        {ren.notes && <p className="text-[#7D7784]">{ren.notes}</p>}
                      </div>
                      <div className="text-right">
                        <StatusLabel
                          label={ren.renewalStatus}
                          tone={getRenewalStatusTone(ren.renewalStatus)}
                        />
                        <p className="mt-1 text-[11px] text-[#7D7784]">
                          {ren.recordedBy} · {formatShortDate(ren.recordedAt)}
                        </p>
                      </div>
                    </div>
                  )),
                )}
                {scopedLearners.every((l) => !(l.licence.renewalHistory?.length)) && (
                  <p className="py-4 text-center text-xs text-[#7D7784]">
                    No renewals recorded yet.
                  </p>
                )}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Modals */}
      <LicenceApplicationModal open={newAppOpen} onClose={() => setNewAppOpen(false)} />
      <ApplicationTimelineModal
        open={Boolean(timelineApp)}
        onClose={() => setTimelineApp(null)}
        application={
          timelineApp
            ? licenceApplications.find((a) => a.id === timelineApp.id) ?? timelineApp
            : null
        }
        canManage={canManage}
        onRequestIssue={(app) => {
          setTimelineApp(null);
          setIssueApp(app);
        }}
      />
      <IssueLicenceModal
        open={Boolean(issueApp)}
        onClose={() => setIssueApp(null)}
        application={issueApp}
      />
      <RtoOfficeModal
        open={rtoModalOpen}
        onClose={() => setRtoModalOpen(false)}
        editingRto={editingRto}
      />
      <ScheduleAppointmentModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        defaultApplication={scheduleDefaultApp}
      />
      <RescheduleAppointmentModal
        open={Boolean(rescheduleAppt)}
        onClose={() => setRescheduleAppt(null)}
        appointment={rescheduleAppt}
      />
      <RecordTestResultModal
        open={Boolean(resultAppt)}
        onClose={() => setResultAppt(null)}
        appointment={resultAppt}
      />
      <CancelAppointmentModal
        open={Boolean(cancelAppt)}
        onClose={() => setCancelAppt(null)}
        appointment={cancelAppt}
      />
      <AppointmentHistoryModal
        open={Boolean(historyAppt)}
        onClose={() => setHistoryAppt(null)}
        appointment={historyAppt}
      />
      <RenewalModal
        open={Boolean(renewalTargetLearner)}
        onClose={() => setRenewalLearnerId(null)}
        learner={renewalTargetLearner}
      />
    </div>
  );
};
