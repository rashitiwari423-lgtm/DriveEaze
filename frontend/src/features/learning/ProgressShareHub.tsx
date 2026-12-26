import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  History,
  Lock,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  EXCLUDED_SENSITIVE_FIELDS,
  SHARE_PERMISSION_OPTIONS,
  isShareLinkExpired,
  resolveSharePermissions,
} from '../../utils/phase11';
import { TODAY_ISO } from '../../services/mockData';
import { animateStaggerIn, animateViewSwap } from '../../utils/motion';
import type { SharePermissions } from '../../types';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InputField,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';

function defaultExpiryDate(baseIso: string, daysAhead = 60): string {
  const base = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(base.getTime())) return '2027-03-01';
  base.setDate(base.getDate() + daysAhead);
  return base.toISOString().slice(0, 10);
}

export const ProgressShareHub: React.FC = () => {
  const {
    learners,
    courses,
    role,
    currentUser,
    generateShareLink,
    revokeShareLink,
    updateShareConfig,
    updateSharePermissions,
    pushToast,
  } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryLearnerId = searchParams.get('learnerId') ?? '';

  const isLearner = role === 'learner';
  const canManage = role === 'owner' || role === 'staff' || role === 'learner';

  const accessibleLearners = useMemo(() => {
    if (isLearner) {
      return learners.filter((l) => l.id === currentUser.id);
    }
    return learners;
  }, [isLearner, learners, currentUser.id]);

  const [selectedId, setSelectedId] = useState(
    queryLearnerId || accessibleLearners[0]?.id || '',
  );
  const [activeTab, setActiveTab] = useState<'controls' | 'permissions' | 'history'>('controls');
  const [expiryDraft, setExpiryDraft] = useState('');
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tabContentRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (isLearner) {
      setSelectedId(currentUser.id);
      return;
    }
    if (queryLearnerId && accessibleLearners.some((l) => l.id === queryLearnerId)) {
      setSelectedId(queryLearnerId);
    } else if (!accessibleLearners.some((l) => l.id === selectedId) && accessibleLearners[0]) {
      setSelectedId(accessibleLearners[0].id);
    }
  }, [isLearner, currentUser.id, queryLearnerId, accessibleLearners, selectedId]);

  const learner =
    accessibleLearners.find((l) => l.id === selectedId) ?? accessibleLearners[0];

  useEffect(() => {
    if (learner) {
      setExpiryDraft(learner.shareConfig.expiresAt || defaultExpiryDate(TODAY_ISO));
    }
  }, [learner?.id, learner?.shareConfig.expiresAt]);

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
    const tw = animateViewSwap(tabContentRef.current, { y: 6, duration: 0.22 });
    return () => {
      tw?.kill();
    };
  }, [activeTab]);

  if (!canManage) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Access Restricted"
        description="Progress sharing links are managed directly by learners, staff, and school owners."
      />
    );
  }

  if (!learner) {
    return (
      <EmptyState
        icon={<Share2 className="h-5 w-5" />}
        title="No learner profile found"
        description="Select or enroll a learner to configure read-only progress sharing."
      />
    );
  }

  const course = courses.find((c) => c.id === learner.courseId);
  const config = learner.shareConfig;
  const permissions = resolveSharePermissions(config);
  const expired = isShareLinkExpired(config.expiresAt, TODAY_ISO);
  const isRevoked = Boolean(config.revoked);
  const isLinkActive = Boolean(config.token) && config.enabled && !isRevoked && !expired;
  const enabledPermissionsCount = SHARE_PERMISSION_OPTIONS.filter(
    (opt) => permissions[opt.key],
  ).length;
  const shareUrl = config.token ? `${window.location.origin}/share/${config.token}` : '';
  const historyList = config.history ?? [];

  const statusMeta = isRevoked
    ? { label: 'Revoked', tone: 'danger' as const }
    : !config.enabled
      ? { label: 'Disabled', tone: 'neutral' as const }
      : expired
        ? { label: 'Expired', tone: 'warning' as const }
        : { label: 'Active', tone: 'success' as const };

  const copyLink = async () => {
    if (!shareUrl || !isLinkActive) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast({
        title: 'Progress link copied',
        description: 'Share this read-only URL with family or sponsors.',
        tone: 'success',
      });
    } catch {
      pushToast({
        title: 'Copy ready',
        description: shareUrl,
        tone: 'info',
      });
    }
  };

  const handleGeneratePrimary = () => {
    if (isLinkActive) {
      pushToast({
        title: 'Active link already exists',
        description: 'Copy your active link or use Regenerate to replace it.',
        tone: 'info',
      });
      return;
    }
    generateShareLink(learner.id, {
      expiresAt: expiryDraft || defaultExpiryDate(TODAY_ISO),
      permissions,
      replaceActive: true,
    });
  };

  const handleToggleEnabled = () => {
    if (isRevoked) {
      pushToast({
        title: 'Link is revoked',
        description: 'Generate a new share link to re-enable sharing.',
        tone: 'warning',
      });
      return;
    }
    updateShareConfig(learner.id, { enabled: !config.enabled });
    pushToast({
      title: !config.enabled ? 'Sharing enabled' : 'Sharing disabled',
      description: !config.enabled
        ? 'The existing share link is now viewable again.'
        : 'Public viewers cannot access the report while disabled.',
      tone: 'info',
    });
  };

  const handleSaveExpiry = () => {
    if (!expiryDraft) return;
    if (expiryDraft < TODAY_ISO) {
      pushToast({
        title: 'Choose a future date',
        description: 'Link expiry must be today or later.',
        tone: 'warning',
      });
      return;
    }
    updateShareConfig(learner.id, { expiresAt: expiryDraft });
    pushToast({
      title: 'Expiry date updated',
      description: `This link will expire on ${expiryDraft}.`,
      tone: 'success',
    });
  };

  const handlePermissionToggle = (key: keyof SharePermissions) => {
    const next: SharePermissions = { ...permissions, [key]: !permissions[key] };
    updateSharePermissions(learner.id, next);
  };

  return (
    <div ref={rootRef} className="space-y-5 max-w-5xl">
      <div data-fg-reveal>
        <PageHeader
          title="Progress Sharing"
          subtitle="Create controlled, read-only progress links without exposing payments, documents, contact details, or internal notes."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {!isLearner && accessibleLearners.length > 1 && (
                <SelectField
                  label=""
                  aria-label="Select learner for progress sharing"
                  value={learner.id}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedId(next);
                    setSearchParams({ learnerId: next });
                  }}
                  options={accessibleLearners.map((l) => ({
                    label: `${l.name} (${l.learnerCode ?? 'LRN'})`,
                    value: l.id,
                  }))}
                />
              )}
              <Link
                to={`/logbook/${learner.id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] hover:bg-[#FAF7ED] whitespace-nowrap"
              >
                View Logbook
              </Link>
              {isLinkActive && (
                <Link
                  to={`/share/${config.token}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#49365F] px-3 text-xs font-semibold text-white hover:bg-[#382747] whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View Shared Report
                </Link>
              )}
            </div>
          }
        />
      </div>

      {/* Summary Banner */}
      <Card data-fg-reveal className="bg-[#FFFDF7] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <Avatar src={learner.avatarUrl} name={learner.name} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-[#29242F] truncate">
                {learner.name}
              </h2>
              <StatusLabel label={statusMeta.label} tone={statusMeta.tone} />
              <StatusLabel label="Read-Only Access" tone="purple" />
            </div>
            <p className="text-xs text-[#77717B] truncate">
              {course?.name ?? learner.enrolledCourseName ?? 'Driving Course'} · Status:{' '}
              <strong className="text-[#29242F]">{learner.courseStatus}</strong>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant={config.enabled && !isRevoked ? 'secondary' : 'primary'}
            onClick={handleToggleEnabled}
            disabled={isRevoked}
          >
            {config.enabled && !isRevoked ? (
              <>
                <ToggleRight className="h-4 w-4 text-[#3D9877]" /> Disable Sharing
              </>
            ) : (
              <>
                <ToggleLeft className="h-4 w-4" /> Enable Sharing
              </>
            )}
          </Button>
          {!isRevoked && (
            <Button size="sm" variant="danger" onClick={() => setRevokeOpen(true)}>
              <Ban className="h-3.5 w-3.5" /> Revoke Link
            </Button>
          )}
        </div>
      </Card>

      {/* KPI Row */}
      <div data-fg-reveal className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Report Views"
          value={config.views}
          icon={<Eye className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Fields Shared"
          value={enabledPermissionsCount}
          format={(n) => `${Math.round(n)} / ${SHARE_PERMISSION_OPTIONS.length}`}
          icon={<ShieldCheck className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="Protected Fields"
          value={EXCLUDED_SENSITIVE_FIELDS.length}
          icon={<Lock className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="History Events"
          value={historyList.length}
          icon={<History className="h-4 w-4" />}
          accentBg="bg-[#F8EBC7]"
          accentColor="text-[#8F5B0F]"
        />
      </div>

      {/* Tabs */}
      <div data-fg-reveal>
        <Tabs
          active={activeTab}
          onChange={(id) => setActiveTab(id as typeof activeTab)}
          tabs={[
            { id: 'controls', label: 'Link Controls' },
            { id: 'permissions', label: 'Privacy & Permissions', count: enabledPermissionsCount },
            { id: 'history', label: 'Sharing History', count: historyList.length },
          ]}
        />
      </div>

      <div ref={tabContentRef}>
        {activeTab === 'controls' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE6F5] text-[#49365F]">
                    <Share2 className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#29242F]">
                      Shareable Read-Only Link
                    </h3>
                    <p className="text-xs text-[#77717B]">
                      {config.views > 0
                        ? `${config.views} external view${config.views === 1 ? '' : 's'} recorded · Updated ${config.updatedAt || TODAY_ISO}`
                        : 'No external views recorded yet'}
                    </p>
                  </div>
                </div>
                <StatusLabel label={statusMeta.label} tone={statusMeta.tone} />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  readOnly
                  value={isRevoked ? 'Link revoked — generate a new link to share.' : shareUrl}
                  aria-label="Shareable progress report URL"
                  className="h-10 flex-1 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3 text-xs font-mono text-[#29242F]"
                />
                <Button variant="primary" onClick={copyLink} disabled={!isLinkActive}>
                  <Copy className="h-4 w-4" /> Copy Link
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isLinkActive ? (
                  <Button size="sm" variant="purple" onClick={handleGeneratePrimary}>
                    <Share2 className="h-3.5 w-3.5" /> Generate Share Link
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => setRegenOpen(true)}>
                    <RefreshCw className="h-3.5 w-3.5" /> Regenerate Token
                  </Button>
                )}
                {isLinkActive && (
                  <Link
                    to={`/share/${config.token}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#EDE6F5] px-3 text-xs font-semibold text-[#49365F] hover:bg-[#E1D5F0]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Preview Public Report
                  </Link>
                )}
              </div>

              <div className="rounded-xl border border-[#E7A943]/40 bg-[#FCECD2]/45 p-3 text-xs text-[#8F5B0F] flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Demo Environment Notice:</strong> Links generated in this preview use
                  clearly marked mock tokens (<span className="font-mono">fg-demo-*</span>) for
                  frontend demonstration and are not production-grade security tokens. Production
                  deployments must issue cryptographically random opaque tokens and validate
                  expiry, revocation, and permissions on the backend server.
                </span>
              </div>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#49365F]" />
                <h3 className="font-display text-base font-bold text-[#29242F]">Link Expiry</h3>
              </div>
              <p className="text-xs text-[#77717B]">
                Automatically deactivate access after the chosen date. Visitors see an expired
                notice with no learner data.
              </p>
              <InputField
                label="Expiry Date"
                type="date"
                min={TODAY_ISO}
                value={expiryDraft}
                onChange={(e) => setExpiryDraft(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '+14 days', days: 14 },
                  { label: '+30 days', days: 30 },
                  { label: '+90 days', days: 90 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setExpiryDraft(defaultExpiryDate(TODAY_ISO, preset.days))}
                    className="rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 py-1 text-[11px] font-semibold text-[#49365F] hover:bg-[#EDE6F5] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={handleSaveExpiry}
                disabled={isRevoked}
              >
                Save Expiry Date
              </Button>
              <div className="border-t border-[#F1ECE2] pt-3 text-[11px] text-[#77717B] space-y-1">
                <div className="flex justify-between">
                  <span>Current expiry</span>
                  <strong className="tabular-nums text-[#29242F]">
                    {config.expiresAt || 'Not set'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Last updated</span>
                  <strong className="tabular-nums text-[#29242F]">
                    {config.updatedAt || TODAY_ISO}
                  </strong>
                </div>
              </div>
            </Card>
          </div>
        )}

        {activeTab === 'permissions' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2 space-y-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#29242F]">
                  Configurable Share Permissions
                </h3>
                <p className="text-xs text-[#77717B]">
                  Choose which sections appear on the public read-only progress report. Changes
                  apply immediately.
                </p>
              </div>
              <div className="divide-y divide-[#F1ECE2]">
                {SHARE_PERMISSION_OPTIONS.map((opt) => {
                  const checked = permissions[opt.key];
                  return (
                    <label
                      key={opt.key}
                      className="flex items-start justify-between gap-4 py-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#29242F]">{opt.label}</div>
                        <p className="text-[11.5px] text-[#77717B] mt-0.5">{opt.description}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handlePermissionToggle(opt.key)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#49365F] cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>
            </Card>

            <Card className="space-y-3 bg-[#FAF7ED]">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#22664E]" />
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  Never Shared (Locked)
                </h3>
              </div>
              <p className="text-[11.5px] text-[#5B5560]">
                The following sensitive records are structurally excluded from every public report
                snapshot and cannot be enabled:
              </p>
              <ul className="space-y-2.5">
                {EXCLUDED_SENSITIVE_FIELDS.map((field) => (
                  <li
                    key={field.label}
                    className="rounded-xl border border-[#EAE5DC] bg-white p-2.5 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-[#29242F]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#3D9877] shrink-0" />
                      <span>{field.label}</span>
                    </div>
                    <p className="mt-0.5 pl-5 text-[11px] text-[#77717B]">{field.reason}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}

        {activeTab === 'history' && (
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#49365F]" />
                <h3 className="font-display text-base font-bold text-[#29242F]">
                  Sharing Audit History
                </h3>
              </div>
              <span className="text-xs text-[#77717B] tabular-nums">
                {historyList.length} event{historyList.length === 1 ? '' : 's'}
              </span>
            </div>

            {historyList.length === 0 ? (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="No sharing activity yet"
                description="Generating, updating, viewing, disabling, or revoking a share link will be recorded here."
              />
            ) : (
              <div className="relative border-l-2 border-[#EAE5DC] pl-5 ml-2 space-y-3">
                {[...historyList].reverse().map((entry) => (
                  <div key={entry.id} className="relative">
                    <span className="absolute -left-[25px] top-2 h-2.5 w-2.5 rounded-full bg-[#49365F] ring-4 ring-white" />
                    <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#29242F]">{entry.action}</span>
                        <span className="text-[11px] tabular-nums text-[#77717B]">
                          {entry.timestamp}
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] text-[#5B5560]">
                        By <strong className="text-[#29242F]">{entry.actor}</strong>
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                      {entry.tokenPreview && (
                        <p className="mt-1 font-mono text-[10.5px] text-[#49365F]">
                          Token: {entry.tokenPreview}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        onConfirm={() => {
          revokeShareLink(learner.id, 'Revoked via Progress Sharing controls.');
        }}
        title="Revoke Progress Share Link?"
        description="Anyone holding this URL will immediately lose access. You can generate a fresh link later if needed."
        confirmLabel="Revoke Link"
        tone="danger"
      />

      <ConfirmDialog
        open={regenOpen}
        onClose={() => setRegenOpen(false)}
        onConfirm={() => {
          generateShareLink(learner.id, {
            expiresAt: expiryDraft || defaultExpiryDate(TODAY_ISO),
            permissions,
            replaceActive: true,
          });
        }}
        title="Replace Active Share Link?"
        description="Regenerating issues a new mock demo token and immediately invalidates the previous link."
        confirmLabel="Regenerate Token"
        tone="primary"
      />
    </div>
  );
};
