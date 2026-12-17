import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileSearch,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Settings,
  Shield,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'English Tutor', path: '/tutor', icon: Mic },
  { label: 'Mock Interview', path: '/interview/setup', icon: MessageSquare },
  { label: 'Group Discussion', path: '/gd', icon: Users },
  { label: 'Technical Practice', path: '/practice', icon: BookOpen },
  { label: 'Coding Studio', path: '/coding', icon: Code2 },
  { label: 'Resume Analyzer', path: '/resume', icon: FileSearch },
  { label: 'Daily Challenge', path: '/daily-challenge', icon: Flame },
  { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { label: 'Achievements', path: '/achievements', icon: Award },
];

export function AppLayout({
  title,
  breadcrumb,
  action,
  onBack,
  backTo,
  backLabel = 'Back',
  children,
}: {
  title: string;
  breadcrumb?: string;
  action?: React.ReactNode;
  onBack?: () => void;
  backTo?: string;
  backLabel?: string;
  children: React.ReactNode;
}) {
  const { dbUser, signOutUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    authFetch('/api/auth/notifications')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.notifications) {
          setUnreadCount(d.notifications.filter((n: { isRead: boolean }) => !n.isRead).length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const handleLogout = async () => {
    await signOutUser();
    navigate('/login');
  };

  const handleBackClick = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (backTo) {
      navigate(backTo);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 h-16 border-b border-white/[0.08]">
        <Link
          to="/dashboard"
          className="font-display font-bold text-lg tracking-tight text-[#F8FAFC] whitespace-nowrap truncate"
        >
          {collapsed ? 'PM' : 'PrepMate AI'}
        </Link>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#94A3B8] hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.path ||
            (item.path !== '/dashboard' && location.pathname.startsWith(item.path.split('/').slice(0, 2).join('/')));
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#8B5CF6]/15 text-[#F8FAFC] border border-[#8B5CF6]/30'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#22D3EE]' : ''}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}

        {dbUser?.role === 'admin' && (
          <Link
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              location.pathname.startsWith('/admin')
                ? 'bg-[#8B5CF6]/15 text-[#F8FAFC] border border-[#8B5CF6]/30'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.04] border border-transparent'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0 text-[#22D3EE]" />
            {!collapsed && <span className="truncate">Admin Console</span>}
          </Link>
        )}
      </nav>

      <div className="p-3 border-t border-white/[0.08] space-y-1">
        <Link
          to="/profile"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[#94A3B8] hover:text-white hover:bg-white/[0.04] transition-colors whitespace-nowrap"
        >
          <User className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">{dbUser?.fullName || 'Profile'}</span>}
        </Link>
        <Link
          to="/settings"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[#94A3B8] hover:text-white hover:bg-white/[0.04] transition-colors whitespace-nowrap"
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">Settings</span>}
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[#94A3B8] hover:text-red-300 hover:bg-red-500/10 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">Log out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080B14] text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#0D1220] border-r border-white/[0.08] transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[250px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0D1220] border-r border-white/[0.08] z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-[#080B14]/90 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/[0.08] text-[#94A3B8] hover:text-white shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            {(onBack || backTo) && (
              <button
                type="button"
                onClick={handleBackClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121A2B] border border-white/[0.08] hover:border-white/25 text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors shrink-0"
                aria-label={backLabel}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel}</span>
              </button>
            )}
            <div className="min-w-0">
              {breadcrumb && (
                <p className="text-xs text-[#94A3B8] truncate">{breadcrumb}</p>
              )}
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#F8FAFC] truncate">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {action}
            <Link
              to="/notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/[0.08] bg-[#121A2B] text-[#94A3B8] hover:text-white transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#8B5CF6] text-[11px] font-mono font-semibold text-white flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div
      className={`rounded-xl bg-[#121A2B] border border-white/[0.08] p-5 animate-pulse ${className}`}
    >
      <div className="h-4 w-1/3 bg-white/[0.08] rounded mb-3" />
      <div className="h-7 w-1/2 bg-white/[0.06] rounded mb-2" />
      <div className="h-3 w-2/3 bg-white/[0.04] rounded" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl bg-[#121A2B] border border-white/[0.08] p-8 text-center max-w-lg mx-auto my-6">
      <h3 className="font-display text-lg font-semibold text-[#F8FAFC]">{title}</h3>
      <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
