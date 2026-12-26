import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarDays,
  Car,
  CheckCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileBadge2,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NotificationCategory } from '../../types';
import {
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_FILTER_GROUPS,
  canDeleteNotification,
  filterNotificationsForUser,
  formatNotificationDateTime,
  matchesNotificationGroup,
  type NotificationFilterGroup,
} from '../../utils/phase11';
import { animateStaggerIn } from '../../utils/motion';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  StatCard,
  StatusLabel,
} from '../../components/common/UI';

function renderCategoryIcon(category: NotificationCategory) {
  switch (category) {
    case 'booking':
      return <CalendarDays className="h-4 w-4" />;
    case 'lesson':
      return <BookOpen className="h-4 w-4" />;
    case 'payment':
      return <CreditCard className="h-4 w-4" />;
    case 'course':
      return <Snowflake className="h-4 w-4" />;
    case 'licence':
      return <FileBadge2 className="h-4 w-4" />;
    case 'vehicle':
    case 'breakdown':
      return <Car className="h-4 w-4" />;
    case 'fraud':
      return <ShieldAlert className="h-4 w-4" />;
    case 'security':
    default:
      return <ShieldCheck className="h-4 w-4" />;
  }
}

export const NotificationCenterPage: React.FC = () => {
  const {
    notifications,
    role,
    currentUser,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = useApp();
  const navigate = useNavigate();

  const [categoryGroup, setCategoryGroup] = useState<NotificationFilterGroup>('all');
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');

  const rootRef = useRef<HTMLDivElement | null>(null);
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

  const visibleForRole = useMemo(
    () => filterNotificationsForUser(notifications, role, currentUser.id),
    [notifications, role, currentUser.id],
  );

  const filtered = useMemo(
    () =>
      visibleForRole.filter((n) => {
        if (!matchesNotificationGroup(n.category, categoryGroup)) return false;
        if (readFilter === 'unread' && n.read) return false;
        if (readFilter === 'read' && !n.read) return false;
        return true;
      }),
    [visibleForRole, categoryGroup, readFilter],
  );

  const unreadCount = visibleForRole.filter((n) => !n.read).length;
  const highPriorityCount = visibleForRole.filter((n) => n.priority === 'high').length;
  const protectedCount = visibleForRole.filter((n) => !canDeleteNotification(role, n)).length;

  const roleScopeNote =
    role === 'owner'
      ? 'Owner access: viewing all operational, billing, compliance, security, and review-required alerts.'
      : role === 'staff'
        ? 'Staff access: viewing operational, booking, payment, licence, and vehicle alerts (owner-only fraud reviews excluded).'
        : role === 'instructor'
          ? 'Instructor access: viewing your assigned bookings, lessons, feedback, and relevant vehicle notices.'
          : 'Learner access: viewing your personal booking, lesson, payment, course, licence, and progress-sharing updates.';

  return (
    <div ref={rootRef} className="space-y-5 max-w-5xl">
      <div data-fg-reveal>
        <PageHeader
          title="Notification Center"
          subtitle="Stay informed across bookings, lessons, payments, courses, licences, fleet notices, and security activity."
          actions={
            <Button
              size="sm"
              variant="secondary"
              disabled={unreadCount === 0}
              onClick={markAllNotificationsRead}
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </Button>
          }
        />
      </div>

      {/* Role Access Summary */}
      <div
        data-fg-reveal
        className="rounded-xl border border-[#EAE5DC] bg-white px-4 py-2.5 text-xs text-[#5B5560] flex items-center gap-2"
      >
        <ShieldCheck className="h-4 w-4 text-[#49365F] shrink-0" />
        <span>{roleScopeNote}</span>
      </div>

      {/* Summary KPIs */}
      <div data-fg-reveal className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total Visible"
          value={visibleForRole.length}
          icon={<Bell className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Unread"
          value={unreadCount}
          icon={<Clock className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="High Priority"
          value={highPriorityCount}
          icon={<AlertTriangle className="h-4 w-4" />}
          accentBg="bg-[#FAE2E0]"
          accentColor="text-[#9C3B36]"
        />
        <StatCard
          label="Retained Audit"
          value={protectedCount}
          icon={<ShieldAlert className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
      </div>

      {/* Filter Bar */}
      <Card data-fg-reveal padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {NOTIFICATION_FILTER_GROUPS.map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => setCategoryGroup(grp.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  categoryGroup === grp.id
                    ? 'bg-[#49365F] text-white'
                    : 'bg-[#FAF7ED] text-[#5B5560] hover:bg-[#EFEAE0]'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-xl bg-[#F0EBDD] p-1">
            {(['all', 'unread', 'read'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setReadFilter(status)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize cursor-pointer transition-colors ${
                  readFilter === status
                    ? 'bg-white text-[#29242F] shadow-sm'
                    : 'text-[#6A6370] hover:text-[#29242F]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Notification Feed */}
      <div data-fg-reveal>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="You're all caught up"
            description="No notifications match your selected category or read-status filter."
            action={
              categoryGroup !== 'all' || readFilter !== 'all' ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCategoryGroup('all');
                    setReadFilter('all');
                  }}
                >
                  Clear Filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((n) => {
              const meta = NOTIFICATION_CATEGORY_META[n.category] ?? {
                label: 'Update',
                group: 'booking',
                tone: 'neutral' as const,
              };
              const allowDelete = canDeleteNotification(role, n);

              return (
                <Card
                  key={n.id}
                  padding="sm"
                  className={`transition-colors ${!n.read ? 'bg-[#FFFDF5] border-[#E8B94F]/45' : ''}`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          meta.tone === 'danger'
                            ? 'bg-[#FAE2E0] text-[#9C3B36]'
                            : meta.tone === 'warning'
                              ? 'bg-[#FCECD2] text-[#8F5B0F]'
                              : meta.tone === 'success'
                                ? 'bg-[#DFF2EB] text-[#22664E]'
                                : meta.tone === 'purple'
                                  ? 'bg-[#EDE6F5] text-[#49365F]'
                                  : 'bg-[#DFECF6] text-[#2C5B7D]'
                        }`}
                      >
                        {renderCategoryIcon(n.category)}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {!n.read && (
                            <span
                              className="h-2 w-2 rounded-full bg-[#E8B94F] shrink-0"
                              aria-label="Unread notification"
                            />
                          )}
                          <h3 className="font-display text-sm font-bold text-[#29242F]">
                            {n.title}
                          </h3>
                          <StatusLabel label={meta.label} tone={meta.tone} />
                          {n.priority === 'high' && (
                            <StatusLabel label="High Priority" tone="danger" />
                          )}
                        </div>
                        <p className="text-xs text-[#4B4552]">{n.message}</p>
                        <p className="text-[11px] tabular-nums text-[#77717B]">
                          {formatNotificationDateTime(n)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap shrink-0 items-center gap-1.5 sm:justify-end">
                      {!n.read && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => markNotificationRead(n.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark Read
                        </Button>
                      )}
                      {n.link && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            markNotificationRead(n.id);
                            navigate(n.link!);
                          }}
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Open
                        </Button>
                      )}
                      {allowDelete && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete notification: ${n.title}`}
                          onClick={() => deleteNotification(n.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[#9C3B36]" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
