import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  Compass,
  FilePlus2,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Search,
  ThumbsUp,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { LeafLogo } from '../components/common/LeafLogo';
import { useAuth } from '../contexts/AuthContext';
import { useSync } from '../contexts/SyncContext';
import { dataService } from '../services/dataService';

export const CitizenLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { isOnline, unreadCount, lastSyncMessage } = useSync();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();

  const { data: complaints = [] } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
  });

  const pendingVerifyCount = user
    ? complaints.filter(
        (c) => c.citizen_id === user.id && c.status === 'AWAITING_VERIFICATION'
      ).length
    : 0;

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/explore', label: 'Explore', icon: Compass },
    { to: '/report', label: 'Report', icon: FilePlus2 },
    { to: '/vote', label: 'Vote', icon: ThumbsUp },
    { to: '/track', label: 'Track', icon: Search },
    ...(user
      ? [
          { to: '/citizen/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/citizen/verify', label: 'Verify', icon: CheckCircle2 },
          { to: '/citizen/drafts', label: 'Drafts', icon: FilePlus2 },
        ]
      : []),
    { to: '/about', label: 'About', icon: Compass },
  ];

  const handleLogout = async () => {
    await logout();
    setDrawerOpen(false);
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F6] text-slate-900">
      {/* Top Citizen Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-emerald-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden btn-touch p-2 text-slate-700 hover:bg-emerald-50"
              aria-label="Open navigation menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            <Link to="/" className="shrink-0">
              <LeafLogo accent="green" size="sm" subtitle="Citizen Portal" />
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.slice(0, 7).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#E6F5E8] text-[#075B43] font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Status & Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <Link
                to="/citizen/verify"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#E6F5E8] text-[#075B43] border border-[#13845B]/20"
              >
                <span>Citizen</span>
                <span className="text-[#13845B]">•</span>
                <span>Verify: {pendingVerifyCount}</span>
              </Link>
            )}

            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                isOnline ? 'bg-emerald-50 text-[#13845B]' : 'bg-amber-100 text-amber-800'
              }`}
              title={isOnline ? 'Online' : 'Offline Mode'}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
            </span>

            {user ? (
              <>
                <Link
                  to="/citizen/notifications"
                  className="btn-touch relative p-2 text-slate-700 hover:bg-emerald-50 rounded-xl"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden sm:inline-flex btn-touch px-3 py-2 text-sm text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="btn-touch px-4 py-2 bg-[#13845B] hover:bg-[#075B43] text-white text-sm font-semibold"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>

        {lastSyncMessage && (
          <div className="bg-[#075B43] text-white text-xs text-center py-1.5 px-4">
            {lastSyncMessage}
          </div>
        )}
      </header>

      {/* Mobile Slide-In Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col p-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <LeafLogo accent="green" size="sm" subtitle="Citizen Portal" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="btn-touch p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {user && (
              <div className="my-3 p-3 rounded-xl bg-[#E6F5E8] border border-emerald-200">
                <div className="text-sm font-bold text-[#075B43]">{user.name}</div>
                <div className="text-xs text-slate-600 truncate">{user.email}</div>
                <div className="mt-1 text-xs font-semibold text-[#13845B]">
                  Pending Verification: {pendingVerifyCount}
                </div>
              </div>
            )}

            <nav className="flex-1 space-y-1 mt-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-base font-medium ${
                        isActive
                          ? 'bg-[#13845B] text-white'
                          : 'text-slate-700 hover:bg-emerald-50'
                      }`
                    }
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-4 btn-touch w-full bg-rose-50 text-rose-700 hover:bg-rose-100 px-4"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            ) : (
              <Link
                to="/login"
                onClick={() => setDrawerOpen(false)}
                className="mt-4 btn-touch w-full bg-[#13845B] text-white px-4"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In / Register</span>
              </Link>
            )}
          </aside>
        </div>
      )}

      {/* Main Page Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 h-16 px-1"
      >
        {[
          { to: '/', label: 'Home', icon: Home, end: true },
          { to: '/explore', label: 'Explore', icon: Compass },
          { to: '/report', label: 'Report', icon: FilePlus2 },
          { to: '/vote', label: 'Vote', icon: ThumbsUp },
          {
            to: user ? '/citizen/dashboard' : '/login',
            label: user ? 'Dashboard' : 'Sign In',
            icon: user ? LayoutDashboard : LogIn,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
                  isActive ? 'text-[#13845B] font-semibold' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full">{tab.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
