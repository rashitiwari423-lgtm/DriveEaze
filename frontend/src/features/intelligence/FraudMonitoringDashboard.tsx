import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  History,
  Info,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { FraudAlert, FraudReviewStatus, FraudRuleConfig } from '../../types';
import {
  DETECTION_RULE_CATALOG,
  FRAUD_REVIEW_STATUS_OPTIONS,
  getFraudStatusTone,
  normalizeFraudStatusLabel,
} from '../../utils/phase11';
import { formatShortDate } from '../../utils/domain';
import { animateStaggerIn, animateViewSwap } from '../../utils/motion';
import {
  Button,
  Card,
  EmptyState,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
  TextareaField,
} from '../../components/common/UI';

const CHART_COLORS = ['#49365F', '#E8B94F', '#3D9877', '#5D91B7', '#D66B65', '#705987'];

export const FraudMonitoringDashboard: React.FC = () => {
  const {
    role,
    fraudAlerts,
    fraudRuleConfig,
    learners,
    instructors,
    bookings,
    reviewFraudAlert,
    runFraudDetectionScan,
    updateFraudRuleConfig,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<'queue' | 'rules'>('queue');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'High' | 'Medium' | 'Low'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | FraudReviewStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedAlert, setSelectedAlert] = useState<FraudAlert | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tabRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(rootRef.current, '[data-fg-reveal]', {
      y: 10,
      stagger: 0.045,
    });
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    if (!hasMountedRef.current) return;
    const tw = animateViewSwap(tabRef.current, { y: 6, duration: 0.22 });
    return () => {
      tw?.kill();
    };
  }, [tab]);

  // Keep selectedAlert synchronized with state updates (immutable audit trail)
  const activeAlert = useMemo(() => {
    if (!selectedAlert) return null;
    return fraudAlerts.find((a) => a.id === selectedAlert.id) ?? selectedAlert;
  }, [selectedAlert, fraudAlerts]);

  const categories = useMemo(
    () => Array.from(new Set(fraudAlerts.map((a) => a.category ?? 'General Review'))),
    [fraudAlerts],
  );

  const kpis = useMemo(() => {
    const high = fraudAlerts.filter((a) => a.severity === 'High').length;
    const medium = fraudAlerts.filter((a) => a.severity === 'Medium').length;
    const low = fraudAlerts.filter((a) => a.severity === 'Low').length;
    const pending = fraudAlerts.filter(
      (a) => a.reviewStatus === 'Pending Review' || a.reviewStatus === 'Under Investigation',
    ).length;
    const resolved = fraudAlerts.filter(
      (a) =>
        a.reviewStatus === 'Resolved' ||
        a.reviewStatus === 'False Positive' ||
        a.reviewStatus === 'Valid',
    ).length;
    return { total: fraudAlerts.length, high, medium, low, pending, resolved };
  }, [fraudAlerts]);

  const trendData = useMemo(() => {
    const map = new Map<string, number>();
    fraudAlerts.forEach((a) => {
      const label = formatShortDate(a.date);
      map.set(label, (map.get(label) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([date, count]) => ({ date, count }));
  }, [fraudAlerts]);

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    fraudAlerts.forEach((a) => {
      const cat = a.category ?? 'General';
      map.set(cat, (map.get(cat) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([category, count]) => ({ category, count }));
  }, [fraudAlerts]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fraudAlerts.filter((a) => {
      if (priorityFilter !== 'all' && a.severity !== priorityFilter) return false;
      if (statusFilter !== 'all' && normalizeFraudStatusLabel(a.reviewStatus) !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && (a.category ?? 'General Review') !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const learnerName = learners.find((l) => l.id === a.learnerId)?.name ?? '';
      const instName = instructors.find((i) => i.id === a.instructorId)?.name ?? '';
      return (
        a.alertType.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.ruleTriggered.toLowerCase().includes(q) ||
        learnerName.toLowerCase().includes(q) ||
        instName.toLowerCase().includes(q)
      );
    });
  }, [fraudAlerts, searchQuery, priorityFilter, statusFilter, categoryFilter, learners, instructors]);

  if (role !== 'owner') {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Administrator Access Required"
        description="Suspicious activity monitoring records are restricted strictly to school owners for fair, confidential review."
      />
    );
  }

  const handleRunScan = () => {
    const result = runFraudDetectionScan();
    pushToast({
      title: result.newAlertsCount > 0 ? 'Detection scan complete' : 'No new patterns flagged',
      description:
        result.newAlertsCount > 0
          ? `${result.newAlertsCount} new item(s) queued for manual review.`
          : 'Existing records match previously reviewed patterns.',
      tone: result.newAlertsCount > 0 ? 'warning' : 'success',
    });
  };

  const handleStatusDecision = (nextStatus: FraudReviewStatus) => {
    if (!activeAlert) return;
    reviewFraudAlert(
      activeAlert.id,
      nextStatus,
      reviewNote.trim() || `Status updated to ${nextStatus} during administrative review.`,
    );
    setReviewNote('');
  };

  const handleToggleRule = (key: keyof FraudRuleConfig) => {
    const current = Boolean(fraudRuleConfig[key]);
    updateFraudRuleConfig({ [key]: !current });
  };

  const handleThresholdChange = (key: keyof FraudRuleConfig, raw: string, min = 1, max = 90) => {
    const num = Number(raw);
    if (Number.isNaN(num)) return;
    const clamped = Math.max(min, Math.min(max, Math.round(num)));
    updateFraudRuleConfig({ [key]: clamped });
  };

  const linkedBooking = activeAlert
    ? bookings.find((b) => b.id === (activeAlert.bookingId ?? activeAlert.lessonId))
    : undefined;
  const linkedLearner = activeAlert
    ? learners.find((l) => l.id === activeAlert.learnerId)
    : undefined;
  const linkedInstructor = activeAlert
    ? instructors.find((i) => i.id === activeAlert.instructorId)
    : undefined;
  const learnerHistory = linkedLearner
    ? bookings
        .filter((b) => b.learnerId === linkedLearner.id)
        .sort((a, b) => (b.date > a.date ? 1 : -1))
        .slice(0, 5)
    : [];

  return (
    <div ref={rootRef} className="space-y-5">
      <div data-fg-reveal>
        <PageHeader
          title="Suspicious Activity Monitoring"
          subtitle="Rule-based signals flag unusual patterns for administrative review. Alerts never confirm misconduct or apply automatic penalties."
          actions={
            <Button size="sm" variant="primary" onClick={handleRunScan}>
              <RefreshCw className="h-3.5 w-3.5" /> Run Detection Scan
            </Button>
          }
        />
      </div>

      {/* Neutral Policy Notice */}
      <div
        data-fg-reveal
        className="rounded-xl border border-[#DFECF6] bg-[#DFECF6]/45 px-4 py-2.5 text-xs text-[#2C5B7D] flex items-start gap-2"
      >
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Review Required Policy:</strong> Every record below is retained permanently for
          audit transparency and cannot be deleted. Verify linked booking logs, attendance, and
          instructor remarks before recording a decision.
        </span>
      </div>

      {/* 6 KPI Cards */}
      <div data-fg-reveal className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Alerts"
          value={kpis.total}
          icon={<ShieldAlert className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="High Priority"
          value={kpis.high}
          icon={<AlertTriangle className="h-4 w-4" />}
          accentBg="bg-[#FAE2E0]"
          accentColor="text-[#9C3B36]"
        />
        <StatCard
          label="Medium Priority"
          value={kpis.medium}
          icon={<Info className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="Low Priority"
          value={kpis.low}
          icon={<Info className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="Pending Reviews"
          value={kpis.pending}
          icon={<ClipboardCheck className="h-4 w-4" />}
          accentBg="bg-[#F8EBC7]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="Resolved"
          value={kpis.resolved}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
      </div>

      {/* Analytics Row */}
      <div data-fg-reveal className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-sm font-bold text-[#29242F] mb-3">
            Review Alerts by Date
          </h2>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#77717B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#77717B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                <Bar dataKey="count" name="Alerts" fill="#49365F" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-sm font-bold text-[#29242F] mb-3">
            Activity Category Breakdown
          </h2>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#77717B' }} />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={126}
                  tick={{ fontSize: 11, fill: '#29242F' }}
                />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                <Bar dataKey="count" name="Records" radius={[0, 8, 8, 0]} barSize={20}>
                  {categoryData.map((entry, idx) => (
                    <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div data-fg-reveal>
        <Tabs
          active={tab}
          onChange={(id) => setTab(id as typeof tab)}
          tabs={[
            { id: 'queue', label: 'Alert Queue', count: fraudAlerts.length },
            { id: 'rules', label: 'Detection Rules', count: DETECTION_RULE_CATALOG.length },
          ]}
        />
      </div>

      <div ref={tabRef}>
        {tab === 'queue' && (
          <div className="space-y-4">
            <Card padding="sm" className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div className="flex items-center gap-2 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3 h-10 md:mt-[22px]">
                <Search className="h-4 w-4 text-[#77717B] shrink-0" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search alerts, learners, rules..."
                  aria-label="Search suspicious activity alerts"
                  className="w-full bg-transparent text-xs text-[#29242F] focus:outline-none"
                />
              </div>
              <SelectField
                label="Priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
                options={[
                  { label: 'All Priorities', value: 'all' },
                  { label: 'High Priority', value: 'High' },
                  { label: 'Medium Priority', value: 'Medium' },
                  { label: 'Low Priority', value: 'Low' },
                ]}
              />
              <SelectField
                label="Review Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                options={[
                  { label: 'All Statuses', value: 'all' },
                  ...FRAUD_REVIEW_STATUS_OPTIONS.map((s) => ({ label: s, value: s })),
                ]}
              />
              <SelectField
                label="Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { label: 'All Categories', value: 'all' },
                  ...categories.map((c) => ({ label: c, value: c })),
                ]}
              />
            </Card>

            {filteredAlerts.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No matching review alerts"
                description="Try adjusting your search or filter selections."
              />
            ) : (
              <div className="space-y-3">
                {filteredAlerts.map((alert) => {
                  const learner = learners.find((l) => l.id === alert.learnerId);
                  const instructor = instructors.find((i) => i.id === alert.instructorId);
                  const statusLabel = normalizeFraudStatusLabel(alert.reviewStatus);
                  return (
                    <Card key={alert.id} className="space-y-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              alert.severity === 'High'
                                ? 'bg-[#FAE2E0] text-[#9C3B36]'
                                : alert.severity === 'Medium'
                                  ? 'bg-[#FCECD2] text-[#8F5B0F]'
                                  : 'bg-[#DFECF6] text-[#2C5B7D]'
                            }`}
                          >
                            <ShieldAlert className="h-5 w-5" />
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-sm sm:text-base font-bold text-[#29242F]">
                                {alert.alertType}
                              </h3>
                              <StatusLabel
                                label={`${alert.severity} Priority`}
                                tone={
                                  alert.severity === 'High'
                                    ? 'danger'
                                    : alert.severity === 'Medium'
                                      ? 'warning'
                                      : 'info'
                                }
                              />
                              <StatusLabel
                                label={statusLabel}
                                tone={getFraudStatusTone(alert.reviewStatus)}
                              />
                              {alert.category && (
                                <StatusLabel label={alert.category} tone="neutral" />
                              )}
                            </div>
                            <p className="text-[11.5px] text-[#77717B]">
                              Alert ID: <span className="font-mono">{alert.id}</span> · Learner:{' '}
                              <strong className="text-[#29242F]">{learner?.name ?? '—'}</strong> ·
                              Instructor:{' '}
                              <strong className="text-[#29242F]">{instructor?.name ?? '—'}</strong>{' '}
                              · Date: <span className="tabular-nums">{alert.date}</span>
                            </p>
                            <p className="text-xs text-[#4B4552]">{alert.description}</p>
                            {alert.evidenceSummary && (
                              <p className="text-[11px] font-medium text-[#5B5560]">
                                Evidence: {alert.evidenceSummary}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            size="sm"
                            variant="purple"
                            onClick={() => {
                              setSelectedAlert(alert);
                              setReviewNote('');
                            }}
                          >
                            Review Details
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'rules' && (
          <div className="space-y-4">
            <Card className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF7]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE6F5] text-[#49365F]">
                  <SlidersHorizontal className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#29242F]">
                    7 Configurable Detection Rules
                  </h3>
                  <p className="text-xs text-[#77717B]">
                    Adjust thresholds to match your school&apos;s normal scheduling capacity.
                    Deduplication prevents repeat alerts for unchanged records.
                  </p>
                </div>
              </div>
              <Button size="sm" variant="primary" onClick={handleRunScan}>
                <RefreshCw className="h-3.5 w-3.5" /> Scan Now
              </Button>
            </Card>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {DETECTION_RULE_CATALOG.map((rule) => {
                const enabled = Boolean(fraudRuleConfig[rule.enabledKey]);
                const thresholdValue = rule.thresholdKey
                  ? Number(fraudRuleConfig[rule.thresholdKey])
                  : undefined;
                return (
                  <Card key={rule.id} className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="font-display text-sm font-bold text-[#29242F]">
                          {rule.title}
                        </h4>
                        <p className="mt-0.5 text-xs text-[#77717B]">{rule.description}</p>
                        <p className="mt-1 font-mono text-[10.5px] text-[#49365F]">{rule.id}</p>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#29242F] shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => handleToggleRule(rule.enabledKey)}
                          className="h-4 w-4 rounded accent-[#49365F] cursor-pointer"
                        />
                        {enabled ? 'Active' : 'Paused'}
                      </label>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-[#F1ECE2] pt-2.5">
                      <StatusLabel label={rule.category} tone="neutral" />
                      {rule.thresholdKey && thresholdValue !== undefined && (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-[#5B5560]">
                            {rule.thresholdLabel}
                          </span>
                          <input
                            type="number"
                            min={rule.min ?? 1}
                            max={rule.max ?? 90}
                            value={thresholdValue}
                            disabled={!enabled}
                            onChange={(e) =>
                              handleThresholdChange(
                                rule.thresholdKey!,
                                e.target.value,
                                rule.min,
                                rule.max,
                              )
                            }
                            aria-label={`${rule.title} threshold`}
                            className="h-8 w-16 rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2 text-xs font-bold tabular-nums text-[#29242F] text-center disabled:opacity-50"
                          />
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Alert Investigation & Review Modal */}
      <Modal
        open={Boolean(activeAlert)}
        onClose={() => setSelectedAlert(null)}
        title={activeAlert?.alertType ?? 'Review Activity'}
        subtitle={
          activeAlert
            ? `Alert ID: ${activeAlert.id} · Rule: ${activeAlert.ruleTriggered}`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {activeAlert && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusLabel
                label={`${activeAlert.severity} Priority`}
                tone={
                  activeAlert.severity === 'High'
                    ? 'danger'
                    : activeAlert.severity === 'Medium'
                      ? 'warning'
                      : 'info'
                }
              />
              <StatusLabel
                label={normalizeFraudStatusLabel(activeAlert.reviewStatus)}
                tone={getFraudStatusTone(activeAlert.reviewStatus)}
              />
              {activeAlert.category && (
                <StatusLabel label={activeAlert.category} tone="neutral" />
              )}
              <span className="text-[11px] text-[#77717B] tabular-nums ml-auto">
                Flagged {activeAlert.date}
              </span>
            </div>

            <Card padding="sm" className="space-y-1.5 bg-[#FAF7ED]">
              <div className="text-xs font-semibold text-[#29242F]">Summary (Review Required)</div>
              <p className="text-xs text-[#4B4552]">{activeAlert.description}</p>
              {activeAlert.evidenceSummary && (
                <p className="text-[11px] font-medium text-[#49365F]">
                  Evidence: {activeAlert.evidenceSummary}
                </p>
              )}
            </Card>

            {/* Linked Record Context */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <Card padding="sm" className="space-y-1">
                <div className="font-semibold text-[#29242F]">Linked Learner & Instructor</div>
                <div className="text-[#5B5560]">
                  Learner: <strong className="text-[#29242F]">{linkedLearner?.name ?? '—'}</strong>
                </div>
                <div className="text-[#5B5560]">
                  Instructor:{' '}
                  <strong className="text-[#29242F]">{linkedInstructor?.name ?? '—'}</strong>
                </div>
                <div className="text-[#5B5560]">
                  Course Status: <strong>{linkedLearner?.courseStatus ?? '—'}</strong>
                </div>
              </Card>

              <Card padding="sm" className="space-y-1">
                <div className="font-semibold text-[#29242F]">Linked Booking & Attendance</div>
                {linkedBooking ? (
                  <>
                    <div className="text-[#5B5560] tabular-nums">
                      {linkedBooking.bookingCode ?? linkedBooking.id} · {linkedBooking.date} (
                      {linkedBooking.startTime}–{linkedBooking.endTime})
                    </div>
                    <div className="text-[#5B5560]">
                      Status: <strong>{linkedBooking.status}</strong> · Attendance:{' '}
                      <strong>{linkedBooking.attendance}</strong>
                    </div>
                    {linkedBooking.lessonReport?.overallFeedback && (
                      <div className="text-[11px] text-[#4B4552] line-clamp-2">
                        Remarks: {linkedBooking.lessonReport.overallFeedback}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-[#77717B]">No direct booking record linked.</p>
                )}
              </Card>
            </div>

            {/* Learner Recent Booking History */}
            {learnerHistory.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#29242F]">
                  Recent Learner Booking History
                </div>
                <div className="rounded-xl border border-[#EAE5DC] bg-white divide-y divide-[#F1ECE2] text-[11.5px]">
                  {learnerHistory.map((b) => (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <span className="tabular-nums text-[#29242F] font-medium">
                        {b.date} · {b.startTime}–{b.endTime} · {b.lessonType}
                      </span>
                      <span className="text-[#77717B]">
                        {b.status} / {b.attendance}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Investigation Note + Decision Actions */}
            <TextareaField
              label="Investigation / Verification Note"
              placeholder="Document findings from attendance logs, instructor check-ins, or schedule confirmations..."
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              rows={2}
            />

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="purple"
                onClick={() => handleStatusDecision('Under Investigation')}
              >
                Mark Under Investigation
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleStatusDecision('Verified')}
              >
                Verify Issue
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleStatusDecision('False Positive')}
              >
                Mark False Positive
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => handleStatusDecision('Resolved')}
              >
                Resolve Alert
              </Button>
            </div>

            {/* Immutable Audit History */}
            <div className="space-y-2 border-t border-[#EAE5DC] pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#29242F]">
                <History className="h-3.5 w-3.5 text-[#49365F]" />
                Immutable Review History ({activeAlert.reviewHistory?.length ?? 0})
              </div>
              {!activeAlert.reviewHistory || activeAlert.reviewHistory.length === 0 ? (
                <p className="text-[11px] text-[#77717B]">
                  No review events logged yet. Decisions will be recorded permanently here.
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {[...activeAlert.reviewHistory].reverse().map((h) => (
                    <div
                      key={h.id}
                      className="rounded-lg border border-[#EAE5DC] bg-white p-2.5 text-[11px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#29242F]">
                        <span>
                          {h.action} → {normalizeFraudStatusLabel(h.newStatus)}
                        </span>
                        <span className="tabular-nums text-[#77717B]">{h.timestamp}</span>
                      </div>
                      <div className="text-[#5B5560] mt-0.5">{h.note}</div>
                      <div className="text-[#8D8593] mt-0.5">Reviewed by {h.actor}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
