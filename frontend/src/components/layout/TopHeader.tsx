import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarPlus,
  ChevronRight,
  LogOut,
  Menu,
  Plus,
  Search,
  UserPlus,
  CreditCard,
  AlertTriangle,
  CheckCheck,
} from 'lucide-react';
import { ROUTE_TITLES } from '@/config/navigation';
import { getHomeRouteForRole, useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { Dropdown, type DropdownItem } from '@/components/common/Dropdown';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { UserRole } from '@/types/domain';
import { cn } from '@/utils/cn';

interface TopHeaderProps {
  onOpenMobileMenu: () => void;
}

export function TopHeader({ onOpenMobileMenu }: TopHeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, switchRole, logout } = useAuth();
  const { notifications, markNotificationRead, markAllNotificationsRead, learners, vehicles } =
    useAppData();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [notifOpen]);

  if (!user) return null;

  const basePath = `/${pathname.split('/')[1] || 'dashboard'}`;
  const meta = ROUTE_TITLES[basePath] ?? { title: 'FirstGear', breadcrumb: 'Workspace' };
  const unreadCount = notifications.filter((n) => !n.read).length;

  const quickActions: DropdownItem[] = [
    {
      id: 'new-booking',
      label: 'New Booking',
      icon: <CalendarPlus className="h-4 w-4 text-brand-purple" />,
      onClick: () => navigate('/bookings?action=new'),
    },
    ...(user.role === 'OWNER' || user.role === 'STAFF'
      ? [
          {
            id: 'add-learner',
            label: 'Add Learner',
            icon: <UserPlus className="h-4 w-4 text-brand-purple" />,
            onClick: () => navigate('/learners?action=new'),
          },
          {
            id: 'add-payment',
            label: 'Record Payment',
            icon: <CreditCard className="h-4 w-4 text-status-success" />,
            onClick: () => navigate('/payments?action=new'),
          },
        ]
      : []),
    ...(user.role !== 'LEARNER'
      ? [
          {
            id: 'report-breakdown',
            label: 'Vehicle Replacement',
            icon: <AlertTriangle className="h-4 w-4 text-status-warning" />,
            onClick: () => navigate('/vehicle-replacement'),
          },
        ]
      : []),
  ];

  const handleSwitchRole = (role: UserRole) => {
    switchRole(role);
    navigate(getHomeRouteForRole(role));
  };

  const profileItems: DropdownItem[] = [
    {
      id: 'role-owner',
      label: 'Switch: Owner / Admin',
      onClick: () => handleSwitchRole('OWNER'),
    },
    {
      id: 'role-staff',
      label: 'Switch: Front Desk Staff',
      onClick: () => handleSwitchRole('STAFF'),
    },
    {
      id: 'role-instructor',
      label: 'Switch: Instructor',
      onClick: () => handleSwitchRole('INSTRUCTOR'),
    },
    {
      id: 'role-learner',
      label: 'Switch: Learner',
      onClick: () => handleSwitchRole('LEARNER'),
    },
    {
      id: 'logout',
      label: 'Sign out',
      icon: <LogOut className="h-4 w-4" />,
      danger: true,
      onClick: () => {
        logout();
        navigate('/login');
      },
    },
  ];

  const q = searchQuery.trim().toLowerCase();
  const matchedLearners =
    q && user.role !== 'LEARNER'
      ? learners.filter((l) => l.name.toLowerCase().includes(q) || l.enrollmentCode.toLowerCase().includes(q)).slice(0, 3)
      : [];
  const matchedVehicles =
    q && user.role !== 'LEARNER'
      ? vehicles.filter((v) => v.name.toLowerCase().includes(q) || v.registrationNumber.toLowerCase().includes(q)).slice(0, 2)
      : [];

  return (
    <header
      data-app-header="true"
      className="sticky top-0 z-30 border-b border-line bg-brand-cream/95 backdrop-blur-sm px-4 py-3 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line-strong bg-brand-surface text-ink-primary hover:bg-brand-cream-soft lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
              <Link to={getHomeRouteForRole(user.role)} className="hover:text-ink-primary">
                FirstGear
              </Link>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              <span className="truncate">{meta.breadcrumb}</span>
            </div>
            <p className="truncate font-display text-sm font-bold text-ink-primary sm:text-base">
              {meta.title}
            </p>
          </div>
        </div>

        {/* Global Search (desktop & tablet) */}
        <div className="relative hidden md:block md:w-72 lg:w-80">
          <search>
            <label htmlFor="global-search" className="visually-hidden">
              Search learners or vehicles
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
            />
            <input
              id="global-search"
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search learners, vehicles, codes..."
              className="min-h-[40px] w-full rounded-control border border-line-strong bg-brand-surface pl-9 pr-3 py-1.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-purple"
            />
          </search>
          {searchFocused && q.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-40 mt-1.5 rounded-panel border border-line bg-brand-surface p-2 shadow-elevated">
              {matchedLearners.length === 0 && matchedVehicles.length === 0 ? (
                <p className="px-2 py-2 text-xs text-ink-secondary">No matches for “{searchQuery}”.</p>
              ) : (
                <div className="space-y-1">
                  {matchedLearners.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigate(`/learners/${l.id}`);
                      }}
                      className="flex w-full items-center justify-between rounded-control px-2.5 py-2 text-left text-xs hover:bg-brand-cream-soft"
                    >
                      <span className="font-semibold text-ink-primary">{l.name}</span>
                      <span className="text-ink-secondary tabular-nums">{l.enrollmentCode}</span>
                    </button>
                  ))}
                  {matchedVehicles.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigate(`/vehicles?focus=${v.id}`);
                      }}
                      className="flex w-full items-center justify-between rounded-control px-2.5 py-2 text-left text-xs hover:bg-brand-cream-soft"
                    >
                      <span className="font-semibold text-ink-primary">{v.name}</span>
                      <span className="text-ink-secondary tabular-nums">{v.registrationNumber}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden sm:block">
            <Dropdown
              label={
                <span className="inline-flex items-center gap-1.5">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Quick Action</span>
                </span>
              }
              items={quickActions}
              triggerClassName="bg-brand-gold border-transparent font-semibold hover:bg-brand-gold-hover"
            />
          </div>

          {/* Notifications Dropdown */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={notifOpen}
              className="relative flex h-10 w-10 items-center justify-center rounded-control border border-line-strong bg-brand-surface text-ink-primary hover:bg-brand-cream-soft transition-colors"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-status-danger px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Recent notifications"
                className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-panel border border-line bg-brand-surface shadow-elevated overflow-hidden"
              >
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                  <span className="font-display text-sm font-bold text-ink-primary">Notifications</span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-purple hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark all read
                  </button>
                </div>
                <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                  {notifications.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          navigate(n.targetRoute);
                        }}
                        className={cn(
                          'w-full px-4 py-3 text-left transition-colors hover:bg-brand-cream-soft',
                          !n.read && 'bg-brand-purple-tint/35'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink-primary">{n.title}</span>
                          <span className="text-[11px] text-ink-muted shrink-0">{n.timestamp}</span>
                        </div>
                        <p className="mt-1 text-xs text-ink-secondary line-clamp-2">{n.message}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <Dropdown
            ariaLabel="Account and role switcher"
            label={
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-purple text-[11px] font-bold text-white">
                  {user.avatarInitials}
                </span>
                <div className="hidden text-left xl:block">
                  <span className="block text-xs font-semibold leading-tight text-ink-primary">
                    {user.name}
                  </span>
                  <span className="block text-[11px] leading-tight text-ink-secondary">
                    {user.roleLabel}
                  </span>
                </div>
                <span className="hidden md:inline-flex xl:hidden">
                  <StatusBadge label={user.roleLabel} tone="purple" dot={false} />
                </span>
              </div>
            }
            items={profileItems}
          />
        </div>
      </div>
    </header>
  );
}
