import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Share2,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { AuvaultLogo } from './AuvaultLogo';

export function Layout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/documents', label: 'My Documents', icon: FileText },
    { to: '/shared', label: 'Shared With Me', icon: FolderOpen },
    { to: '/upload', label: 'Upload Document', icon: Upload },
    { to: '/sharing', label: 'Manage Sharing', icon: Share2 },
    { to: '/audit', label: 'Activity Logs', icon: Activity },
    { to: '/profile', label: 'Settings', icon: Settings },
    ...(user?.role === 'ADMIN'
      ? [{ to: '/admin', label: 'Admin Console', icon: Shield }]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <Link to="/dashboard" onClick={onNavigate}>
            <AuvaultLogo />
          </Link>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              className="rounded-lg p-1 text-ink-secondary hover:bg-canvas hover:text-ink-primary lg:hidden"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-primary text-white'
                      : 'text-ink-secondary hover:bg-canvas hover:text-ink-primary'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="shrink-0 border-t border-line p-4">
        <div className="mb-3 rounded-lg border border-line bg-canvas p-3">
          <div className="truncate text-sm font-semibold text-ink-primary">{user?.name}</div>
          <div className="truncate text-xs text-ink-secondary">{user?.email}</div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink-secondary transition-colors hover:border-red-200 hover:bg-red-50 hover:text-status-error"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      {/* Fixed Desktop Sidebar (250px wide, full viewport height, never scrolls with page) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:h-screen lg:w-[250px] lg:flex-col lg:border-r lg:border-line lg:bg-surface">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[250px] flex-col border-r border-line bg-surface">
            {renderSidebarBody(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area (offset by 250px on desktop so sidebar never overlaps) */}
      <div className="flex min-h-screen min-w-0 flex-col lg:pl-[250px]">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-line bg-surface px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas hover:text-ink-primary lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-ink-primary sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-ink-secondary sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              to="/upload"
              className="hidden items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-brand-hover sm:inline-flex"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload</span>
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-brand-secondary/50"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-light text-[11px] font-semibold text-brand-primary">
                {user?.name?.charAt(0).toUpperCase() || 'A'}
              </span>
              <span className="hidden max-w-[140px] truncate sm:inline">{user?.name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
