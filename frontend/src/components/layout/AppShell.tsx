import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarDays,
  Car,
  CheckSquare,
  ChevronDown,
  Clock,
  CreditCard,
  FileBadge2,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../common/BrandLogo';
import { Avatar, Button, ToastContainer } from '../common/UI';
import { NewBookingModal } from '../common/NewBookingModal';
import {
  animateDrawerEnter,
  animatePageEnter,
  animatePopoverEnter,
} from '../../utils/motion';
import type { UserRole } from '../../types';
import {
  NOTIFICATION_CATEGORY_META,
  filterNotificationsForUser,
  formatNotificationDateTime,
} from '../../utils/phase11';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  roles: UserRole[];
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  to?: string;
  children?: NavItem[];
  roles: UserRole[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    to: '/',
    roles: ['owner', 'staff', 'instructor', 'learner'],
  },
  {
    id: 'operations',
    label: 'Operations',
    icon: FolderKanban,
    roles: ['owner', 'staff', 'instructor'],
    children: [
      { to: '/bookings', label: 'Bookings', icon: CalendarDays, roles: ['owner', 'staff', 'instructor'] },
      { to: '/enquiries', label: 'Enquiries', icon: UserPlus, roles: ['owner', 'staff'] },
      { to: '/learners', label: 'Learners', icon: Users, roles: ['owner', 'staff', 'instructor'] },
    ],
  },
  {
    id: 'training',
    label: 'Training',
    icon: GraduationCap,
    roles: ['owner', 'staff', 'instructor', 'learner'],
    children: [
      { to: '/instructors', label: 'Instructors', icon: UserCheck, roles: ['owner', 'staff'] },
      { to: '/lessons', label: 'Lessons', icon: CheckSquare, roles: ['owner', 'staff', 'instructor', 'learner'] },
      { to: '/availability', label: 'Availability', icon: Clock, roles: ['owner', 'staff', 'instructor'] },
      { to: '/courses', label: 'Courses', icon: GraduationCap, roles: ['owner', 'staff', 'learner'] },
      { to: '/progress', label: 'Progress', icon: TrendingUp, roles: ['owner', 'staff', 'instructor', 'learner'] },
      { to: '/logbook', label: 'Digital Logbook', icon: BookOpen, roles: ['owner', 'staff', 'instructor', 'learner'] },
    ],
  },
  {
    id: 'fleet',
    label: 'Fleet',
    icon: Car,
    roles: ['owner', 'staff', 'instructor'],
    children: [
      { to: '/vehicles', label: 'Vehicles', icon: Car, roles: ['owner', 'staff', 'instructor'] },
      { to: '/vehicles/replace', label: 'Vehicle Swap', icon: RefreshCw, roles: ['owner', 'staff', 'instructor'] },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    icon: Wallet,
    roles: ['owner', 'staff', 'learner'],
    children: [
      { to: '/payments', label: 'Payments', icon: CreditCard, roles: ['owner', 'staff', 'learner'] },
      { to: '/course-freezes', label: 'Course Freezes', icon: Snowflake, roles: ['owner', 'staff', 'learner'] },
      { to: '/expenses', label: 'Expenses', icon: Receipt, roles: ['owner', 'staff'] },
    ],
  },
  {
    id: 'compliance',
    label: 'Compliance',
    icon: ShieldCheck,
    roles: ['owner', 'staff', 'instructor', 'learner'],
    children: [
      { to: '/licences', label: 'Licence & RTO', icon: FileBadge2, roles: ['owner', 'staff', 'instructor', 'learner'] },
      { to: '/sharing', label: 'Progress Share', icon: Share2, roles: ['owner', 'staff', 'learner'] },
      { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['owner', 'staff', 'instructor'] },
      { to: '/fraud-alerts', label: 'Fraud Alerts', icon: ShieldAlert, roles: ['owner'] },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    to: '/settings',
    roles: ['owner', 'staff', 'instructor', 'learner'],
  },
];

// Kept for quick header search (all existing routes remain reachable & intact)
const SEARCHABLE_EXTRA_NAV: NavItem[] = [
  { to: '/chatbot', label: 'AI Assistant', icon: Bot, roles: ['owner', 'staff'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['owner', 'staff', 'instructor', 'learner'] },
  { to: '/help', label: 'Help Center', icon: HelpCircle, roles: ['owner', 'staff', 'instructor', 'learner'] },
];

const isPathInItem = (pathname: string, to: string) =>
  to === '/' ? pathname === '/' || pathname === '/dashboard' : pathname === to || pathname.startsWith(`${to}/`);

const ROUTE_TITLES: Record<string, { title: string; breadcrumb: string }> = {
  '/': { title: 'Dashboard', breadcrumb: 'Overview' },
  '/bookings': { title: 'Bookings & Schedule', breadcrumb: 'Operations / Bookings' },
  '/enquiries': { title: 'Enquiries & Trials', breadcrumb: 'Admissions / Enquiries' },
  '/instructors': { title: 'Instructors', breadcrumb: 'Team / Instructors' },
  '/learners': { title: 'Learners', breadcrumb: 'Students / Learners' },
  '/vehicles': { title: 'Fleet & Vehicles', breadcrumb: 'Fleet / Vehicles' },
  '/vehicles/replace': { title: 'Vehicle Replacement', breadcrumb: 'Fleet / Breakdown Swap' },
  '/lessons': { title: 'Lessons', breadcrumb: 'Operations / Lessons' },
  '/availability': { title: 'Availability', breadcrumb: 'Operations / Availability' },
  '/courses': { title: 'Courses', breadcrumb: 'Curriculum / Courses' },
  '/progress': { title: 'Learner Progress', breadcrumb: 'Learning / Skills & Tests' },
  '/logbook': { title: 'Digital Logbook', breadcrumb: 'Learning / Logbook' },
  '/licences': { title: 'Licence & RTO', breadcrumb: 'Compliance / Licences' },
  '/sharing': { title: 'Progress Sharing', breadcrumb: 'Learning / Share Link' },
  '/payments': { title: 'Payments & Invoices', breadcrumb: 'Finance / Payments' },
  '/course-freezes': { title: 'Course Freezes', breadcrumb: 'Finance / Course Freezes' },
  '/expenses': { title: 'Expenses', breadcrumb: 'Finance / Expenses' },
  '/reports': { title: 'Reports & Analytics', breadcrumb: 'Intelligence / Reports' },
  '/pnl': { title: 'Profit & Loss', breadcrumb: 'Finance / P&L Statement' },
  '/fraud-alerts': { title: 'Suspicious Activity', breadcrumb: 'Intelligence / Review Queue' },
  '/notifications': { title: 'Notifications', breadcrumb: 'System / Notification Center' },
  '/chatbot': { title: 'FirstGear Assistant', breadcrumb: 'Intelligence / Chatbot' },
  '/settings': { title: 'Settings', breadcrumb: 'System / Settings' },
  '/help': { title: 'Help Center', breadcrumb: 'System / Support' },
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    role,
    logout,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    learners,
    vehicles,
    quickBookingOpen,
    setQuickBookingOpen,
    toasts,
    dismissToast,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const pageRef = useRef<HTMLDivElement | null>(null);
  const drawerBackdropRef = useRef<HTMLDivElement | null>(null);
  const drawerPanelRef = useRef<HTMLElement | null>(null);
  const searchPopoverRef = useRef<HTMLDivElement | null>(null);
  const notifPopoverRef = useRef<HTMLDivElement | null>(null);
  const profilePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const ctx = animatePageEnter(pageRef.current);
    return () => {
      ctx?.revert();
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const tl = animateDrawerEnter(drawerBackdropRef.current, drawerPanelRef.current);
    return () => {
      tl?.kill();
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const tw = animatePopoverEnter(searchPopoverRef.current);
    return () => {
      tw?.kill();
    };
  }, [searchOpen]);

  useEffect(() => {
    if (!notifOpen) return;
    const tw = animatePopoverEnter(notifPopoverRef.current);
    return () => {
      tw?.kill();
    };
  }, [notifOpen]);

  useEffect(() => {
    if (!profileOpen) return;
    const tw = animatePopoverEnter(profilePopoverRef.current);
    return () => {
      tw?.kill();
    };
  }, [profileOpen]);

  const visibleGroups = useMemo(
    () =>
      SIDEBAR_GROUPS.filter((g) => g.roles.includes(role))
        .map((g) => ({
          ...g,
          children: g.children?.filter((c) => c.roles.includes(role)),
        }))
        .filter((g) => Boolean(g.to) || (g.children && g.children.length > 0)),
    [role],
  );

  // Automatically expand the active route's parent group on navigation
  useEffect(() => {
    const activeGroup = visibleGroups.find((g) =>
      g.children?.some((c) => isPathInItem(location.pathname, c.to)),
    );
    if (activeGroup) {
      setOpenGroups((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }));
    }
  }, [location.pathname, visibleGroups]);

  const filteredNav = useMemo(() => {
    const grouped: NavItem[] = [];
    for (const g of visibleGroups) {
      if (g.to) {
        grouped.push({ to: g.to, label: g.label, icon: g.icon, roles: g.roles });
      }
      if (g.children) grouped.push(...g.children);
    }
    const extra = SEARCHABLE_EXTRA_NAV.filter((i) => i.roles.includes(role));
    return [...grouped, ...extra];
  }, [visibleGroups, role]);
  const visibleNotifications = useMemo(
    () => filterNotificationsForUser(notifications, role, currentUser.id),
    [notifications, role, currentUser.id],
  );
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const isDashboard = location.pathname === '/';
  const meta =
    ROUTE_TITLES[location.pathname] ??
    (location.pathname.startsWith('/learners/')
      ? { title: 'Learner Profile', breadcrumb: 'Students / Learners / Profile' }
      : location.pathname.startsWith('/enquiries/')
        ? { title: 'Enquiry Details', breadcrumb: 'Admissions / Enquiries / Details' }
        : location.pathname.startsWith('/courses/')
          ? { title: 'Course Details', breadcrumb: 'Curriculum / Courses / Details' }
          : location.pathname.startsWith('/instructors/')
            ? { title: 'Instructor Profile', breadcrumb: 'Team / Instructors / Profile' }
            : location.pathname.startsWith('/vehicles/')
              ? { title: 'Vehicle Details', breadcrumb: 'Fleet / Vehicles / Details' }
              : location.pathname.startsWith('/lessons/')
                ? { title: 'Lesson Details', breadcrumb: 'Operations / Lessons / Details' }
                : location.pathname.startsWith('/logbook/')
                  ? { title: 'Digital Logbook', breadcrumb: 'Learning / Logbook' }
                  : { title: 'FirstGear', breadcrumb: 'Workspace' });

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const matchedLearners = learners
      .filter((l) => l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q))
      .slice(0, 4)
      .map((l) => ({ id: l.id, label: l.name, sub: `Learner · ${l.licence.licenceNumber}`, to: `/learners/${l.id}` }));
    const matchedVehicles = vehicles
      .filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.registrationNumber.toLowerCase().includes(q) ||
          (v.vehicleCode ?? '').toLowerCase().includes(q),
      )
      .slice(0, 3)
      .map((v) => ({
        id: v.id,
        label: v.name,
        sub: `Vehicle · ${v.registrationNumber}`,
        to: `/vehicles/${v.id}`,
      }));
    const matchedPages = filteredNav
      .filter((n) => n.label.toLowerCase().includes(q))
      .slice(0, 3)
      .map((n) => ({ id: n.to, label: n.label, sub: 'Page', to: n.to }));
    return [...matchedPages, ...matchedLearners, ...matchedVehicles];
  }, [searchQuery, learners, vehicles, filteredNav]);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-[#49365F] to-[#382747] text-white">
      <div className="flex flex-col min-h-0 flex-1">
        <div className={`flex items-center justify-between px-4 pt-5 pb-4 ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}>
          <NavLink to="/" onClick={() => setMobileOpen(false)} aria-label="FirstGear Home">
            <BrandLogo collapsed={collapsed && !isMobile} />
          </NavLink>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {collapsed && !isMobile && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="sidebar-scroll flex-1 overflow-y-auto px-2.5 pb-4 space-y-1" aria-label="Primary navigation">
          {visibleGroups.map((group) => {
            const GroupIcon = group.icon;
            if (group.to) {
              return (
                <NavLink
                  key={group.id}
                  to={group.to}
                  end={group.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed && !isMobile ? group.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 ${
                      collapsed && !isMobile ? 'justify-center px-2' : ''
                    } ${
                      isActive
                        ? 'bg-white/14 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]'
                        : 'text-white/80 hover:bg-white/8 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#E8B94F]"
                          aria-hidden="true"
                        />
                      )}
                      <GroupIcon className={`h-[17px] w-[17px] shrink-0 ${isActive ? 'text-[#E8B94F]' : 'text-white/70 group-hover:text-white'}`} />
                      {(!collapsed || isMobile) && <span className="truncate whitespace-nowrap">{group.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            }

            const children = group.children ?? [];
            const hasActiveChild = children.some((c) => isPathInItem(location.pathname, c.to));
            const isOpen = Boolean(openGroups[group.id]);

            return (
              <div key={group.id} className="space-y-0.5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  title={collapsed && !isMobile ? group.label : undefined}
                  onClick={() => {
                    if (collapsed && !isMobile) {
                      setCollapsed(false);
                      setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
                    } else {
                      setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }));
                    }
                  }}
                  className={`group relative flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 cursor-pointer ${
                    collapsed && !isMobile ? 'justify-center px-2' : ''
                  } ${
                    hasActiveChild
                      ? 'bg-white/10 text-white'
                      : 'text-white/80 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {hasActiveChild && (
                    <span
                      className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#E8B94F]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex min-w-0 items-center gap-3">
                    <GroupIcon className={`h-[17px] w-[17px] shrink-0 ${hasActiveChild ? 'text-[#E8B94F]' : 'text-white/70 group-hover:text-white'}`} />
                    {(!collapsed || isMobile) && <span className="truncate whitespace-nowrap">{group.label}</span>}
                  </span>
                  {(!collapsed || isMobile) && (
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-white/55 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-white/85' : ''
                      }`}
                    />
                  )}
                </button>

                {isOpen && (!collapsed || isMobile) && (
                  <div className="ml-4 space-y-0.5 border-l border-white/12 pl-2.5 pt-0.5 pb-1">
                    {children.map((item) => {
                      const ChildIcon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.to === '/vehicles'}
                          onClick={() => setMobileOpen(false)}
                          className={({ isActive }) =>
                            `group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                              isActive
                                ? 'bg-white/14 text-[#E8B94F]'
                                : 'text-white/72 hover:bg-white/8 hover:text-white'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <ChildIcon className={`h-[15px] w-[15px] shrink-0 ${isActive ? 'text-[#E8B94F]' : 'text-white/55 group-hover:text-white/90'}`} />
                              <span className="truncate whitespace-nowrap">{item.label}</span>
                            </>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom Sign Out Action (roles switch strictly via Sign Out -> Login) */}
      <div className="border-t border-white/10 p-3">
        {!collapsed || isMobile ? (
          <button
            type="button"
            onClick={() => {
              logout();
              setMobileOpen(false);
              navigate('/portals');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/8 px-3 py-2 text-xs font-semibold text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 text-[#E8B94F]" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/portals');
            }}
            title="Sign Out"
            aria-label="Sign out"
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#E8B94F] hover:bg-white/20 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#382747]">
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-200 z-30 ${
          collapsed ? 'w-[76px]' : 'w-[238px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            ref={drawerBackdropRef}
            className="fixed inset-0 bg-[#1B1224]/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside ref={drawerPanelRef} className="relative w-[264px] max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column: Purple Header + Rounded Warm Cream Canvas */}
      <div className="flex min-w-0 flex-1 flex-col bg-gradient-to-r from-[#49365F] via-[#533F6B] to-[#49365F]">
        <header className="sticky top-0 z-20 flex flex-nowrap items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-3 sm:px-6 lg:px-7 bg-[#49365F]/95 backdrop-blur-sm">
          {/* Left: Mobile toggle + Welcome/Title + Quick Header Actions */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="font-display text-[15px] sm:text-[20px] font-semibold tracking-tight text-white truncate">
                {isDashboard ? `Welcome back, ${currentUser.name.split(' ')[0]}!` : meta.title}
              </div>
              <p className="hidden sm:block text-[11.5px] text-white/70 truncate">
                {isDashboard
                  ? "Here's what's happening this week."
                  : meta.breadcrumb}
              </p>
            </div>

            {isDashboard && role !== 'learner' && (
              <div className="hidden xl:flex items-center gap-2.5 ml-3">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setQuickBookingOpen(true)}
                  className="h-9 rounded-full px-4"
                >
                  <Plus className="h-4 w-4" />
                  New Booking
                </Button>
                <button
                  type="button"
                  onClick={() => navigate('/availability')}
                  className="h-9 rounded-full border border-white/25 bg-white/5 px-4 text-xs font-medium text-white hover:bg-white/15 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Update Availability
                </button>
                {role === 'owner' && (
                  <button
                    type="button"
                    onClick={() => navigate('/reports')}
                    className="h-9 px-3 text-xs font-medium text-white/85 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Reports
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Notifications, Search, Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {!isDashboard && role !== 'learner' && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setQuickBookingOpen(true)}
                  className="hidden sm:inline-flex h-9 rounded-full px-3.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Booking
                </Button>
                <button
                  type="button"
                  onClick={() => setQuickBookingOpen(true)}
                  aria-label="New booking"
                  className="flex sm:hidden h-8 w-8 items-center justify-center rounded-full bg-[#E8B94F] text-[#29242F] hover:bg-[#DDA938] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </>
            )}

            {/* Search Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                aria-label="Global search"
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <Search className="h-[18px] w-[18px]" />
              </button>
              {searchOpen && (
                <div
                  ref={searchPopoverRef}
                  className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#EAE5DC] bg-white p-3 shadow-xl z-40"
                >
                  <div className="flex items-center gap-2 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3 py-2">
                    <Search className="h-4 w-4 text-[#77717B]" />
                    <input
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search learners, vehicles, pages..."
                      className="w-full bg-transparent text-xs text-[#29242F] focus:outline-none"
                    />
                  </div>
                  <div className="mt-2 max-h-60 overflow-y-auto">
                    {searchQuery.trim() === '' ? (
                      <p className="px-2 py-3 text-center text-[11px] text-[#77717B]">
                        Type a name, plate number, or page title.
                      </p>
                    ) : searchResults.length === 0 ? (
                      <p className="px-2 py-3 text-center text-[11px] text-[#77717B]">No matches found.</p>
                    ) : (
                      searchResults.map((res) => (
                        <button
                          key={`${res.to}-${res.id}`}
                          type="button"
                          onClick={() => {
                            navigate(res.to);
                            setSearchOpen(false);
                            setSearchQuery('');
                          }}
                          className="flex w-full flex-col rounded-xl px-3 py-2 text-left hover:bg-[#FAF7ED] cursor-pointer"
                        >
                          <span className="text-xs font-semibold text-[#29242F]">{res.label}</span>
                          <span className="text-[11px] text-[#77717B]">{res.sub}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setSearchOpen(false);
                  setProfileOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-white/85 hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E8B94F] px-1 text-[10px] font-bold text-[#29242F] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  ref={notifPopoverRef}
                  className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#EAE5DC] bg-white shadow-xl overflow-hidden z-40"
                >
                  <div className="flex items-center justify-between border-b border-[#EAE5DC] bg-[#FAF7ED] px-4 py-3">
                    <span className="font-display text-xs font-bold text-[#29242F]">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-semibold text-[#49365F] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1ECE2]">
                    {visibleNotifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#77717B]">
                        No notifications for your account yet.
                      </div>
                    ) : (
                      visibleNotifications.slice(0, 6).map((n) => {
                        const catMeta = NOTIFICATION_CATEGORY_META[n.category];
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left hover:bg-[#FAF7ED] cursor-pointer ${
                              !n.read ? 'bg-[#F8EBC7]/25' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#29242F] truncate">
                                {n.title}
                              </span>
                              <span className="text-[10px] text-[#77717B] whitespace-nowrap">
                                {catMeta?.label ?? 'Update'}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#6E6774] line-clamp-2">
                              {n.message}
                            </span>
                            <span className="text-[10px] tabular-nums text-[#8D8593]">
                              {formatNotificationDateTime(n)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                  <div className="border-t border-[#EAE5DC] bg-[#FAF7ED] px-4 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                      className="text-[11.5px] font-semibold text-[#49365F] hover:underline cursor-pointer"
                    >
                      View all in Notification Center
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                  setSearchOpen(false);
                }}
                aria-label="User profile menu"
                className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2.5 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Avatar src={currentUser.avatarUrl} name={currentUser.name} size="md" className="ring-2 ring-white/25" />
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold text-white whitespace-nowrap">{currentUser.name}</div>
                  <div className="text-[11px] text-white/70 whitespace-nowrap">{currentUser.roleLabel}</div>
                </div>
                <ChevronDown className="hidden md:block h-3.5 w-3.5 text-white/70" />
              </button>

              {profileOpen && (
                <div
                  ref={profilePopoverRef}
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#EAE5DC] bg-white p-2 shadow-xl z-40"
                >
                  <div className="border-b border-[#F1ECE2] px-3 py-2 mb-1">
                    <p className="text-xs font-semibold text-[#29242F]">{currentUser.name}</p>
                    <p className="text-[11px] text-[#77717B] truncate">{currentUser.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/settings');
                      setProfileOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#29242F] hover:bg-[#FAF7ED] cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#77717B]" />
                    Settings & Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setProfileOpen(false);
                      navigate('/');
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#9C3B36] hover:bg-[#FAE2E0]/50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Rounded Warm Cream Workspace Sheet (matching attached FirstGear reference) */}
        <main className="flex-1 bg-[#FAF7ED] px-4 py-5 sm:px-6 lg:px-7 lg:rounded-tl-[28px] shadow-[inset_0_2px_10px_rgba(41,36,47,0.04)] min-h-[calc(100vh-72px)]">
          <div ref={pageRef} className="mx-auto max-w-[1380px]">
            {children}
          </div>
        </main>
      </div>

      <NewBookingModal open={quickBookingOpen} onClose={() => setQuickBookingOpen(false)} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
