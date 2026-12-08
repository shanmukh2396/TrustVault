import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  FileLock2,
  FolderKey,
  LayoutDashboard,
  LogOut,
  Menu,
  Share2,
  ShieldAlert,
  UploadCloud,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { TrustVaultLogo } from './TrustVaultLogo';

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
    { to: '/documents', label: 'My Documents', icon: FileLock2 },
    { to: '/shared', label: 'Shared With Me', icon: FolderKey },
    { to: '/upload', label: 'Upload Document', icon: UploadCloud },
    { to: '/sharing', label: 'Manage Sharing', icon: Share2 },
    { to: '/audit', label: 'Audit Logs', icon: Activity },
    { to: '/profile', label: 'Profile', icon: UserCircle },
    ...(user?.role === 'ADMIN'
      ? [{ to: '/admin', label: 'Admin Console', icon: ShieldAlert }]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-navy-950">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/80 bg-navy-900 lg:flex">
        <div className="flex h-16 items-center border-b border-slate-800/80 px-5">
          <Link to="/dashboard">
            <TrustVaultLogo />
          </Link>
        </div>
        <div className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Your Documents. Your Control.
        </div>
        <nav className="flex-1 space-y-1 px-3 pb-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600/90 to-violet-600/80 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-slate-800/80 p-4">
          <div className="mb-3 rounded-lg bg-navy-800/80 p-3">
            <div className="truncate text-sm font-medium text-white">{user?.name}</div>
            <div className="truncate text-xs text-slate-400">{user?.email}</div>
            <div className="mt-1.5 inline-flex rounded bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-300">
              {user?.role}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-navy-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-rose-950/60 hover:border-rose-700/60 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-navy-900 text-white">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <TrustVaultLogo />
              <button onClick={() => setMobileOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-4">
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-rose-950/60"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col bg-slate-100">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-navy-900 px-4 text-white sm:px-6 lg:bg-white lg:text-slate-900">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-navy-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold sm:text-lg">{title}</h1>
              {subtitle && (
                <p className="hidden text-xs text-slate-400 lg:block lg:text-slate-500">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/upload"
              className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 sm:inline-flex"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-lg border border-slate-700 bg-navy-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 lg:border-slate-200 lg:bg-slate-50 lg:text-slate-700 lg:hover:bg-slate-100"
            >
              <UserCircle className="h-4 w-4 text-blue-500" />
              <span className="hidden sm:inline">{user?.name}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
