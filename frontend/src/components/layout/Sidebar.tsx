import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { NAVIGATION_ITEMS } from '@/config/navigation';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { cn } from '@/utils/cn';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user } = useAuth();
  const { fraudAlerts, vehicles } = useAppData();

  if (!user) return null;

  const visibleItems = NAVIGATION_ITEMS.filter((item) => item.roles.includes(user.role));
  const openFraudCount = fraudAlerts.filter(
    (a) => a.reviewStatus === 'Open' || a.reviewStatus === 'Under Review'
  ).length;
  const breakdownCount = vehicles.filter((v) => v.status === 'Breakdown').length;

  const renderNavList = (isCompact: boolean) => (
    <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const badgeCount =
          item.badgeKey === 'alerts'
            ? openFraudCount
            : item.badgeKey === 'breakdown'
              ? breakdownCount
              : 0;

        return (
          <NavLink
            key={item.id}
            to={item.path}
            onClick={onCloseMobile}
            title={isCompact ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                isCompact && 'justify-center px-2',
                isActive
                  ? 'bg-brand-gold text-ink-primary font-semibold shadow-sm'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              )
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {!isCompact && <span className="truncate flex-1">{item.label}</span>}
            {!isCompact && badgeCount > 0 && (
              <span className="rounded-pill bg-status-danger px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                {badgeCount}
              </span>
            )}
            {isCompact && badgeCount > 0 && (
              <span
                aria-label={`${badgeCount} pending`}
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-status-danger"
              />
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        data-surface="dark"
        className={cn(
          'hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-dvh shrink-0 bg-brand-purple text-white shadow-sidebar transition-[width] duration-200 border-r border-brand-purple-dark',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[252px]'
        )}
      >
        <div
          className={cn(
            'flex items-center border-b border-white/10 px-4 py-4',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <BrandLogo compact={collapsed} surface="dark" />
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-control text-white/75 hover:bg-white/10 hover:text-white transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-control text-white/75 hover:bg-white/10 hover:text-white transition-colors"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {renderNavList(collapsed)}

        <div className="border-t border-white/10 bg-brand-purple-dark/60 p-3">
          {collapsed ? (
            <div
              title={`${user.name} (${user.roleLabel})`}
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-brand-purple-soft text-xs font-bold text-white"
            >
              {user.avatarInitials}
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-purple-soft text-xs font-bold text-white">
                {user.avatarInitials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p className="truncate text-[11px] text-white/65">{user.roleLabel}</p>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-ink-primary/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            data-surface="dark"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-brand-purple text-white shadow-elevated"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <BrandLogo surface="dark" />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-control text-white/80 hover:bg-white/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {renderNavList(false)}
          </aside>
        </div>
      )}
    </>
  );
}
