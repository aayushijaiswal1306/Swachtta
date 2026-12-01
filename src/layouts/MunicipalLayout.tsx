import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  ClipboardList,
  Inbox,
  LogOut,
  MapPin,
  Menu,
  Repeat,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LeafLogo } from '../components/common/LeafLogo';
import { isComplaintOverdue } from '../components/common/StatusBadge';
import { useAuth } from '../contexts/AuthContext';
import { useSync } from '../contexts/SyncContext';
import { dataService } from '../services/dataService';

export const MunicipalLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { unreadCount } = useSync();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const { data: complaints = [] } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  const incomingCount = complaints.filter(
    (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW'
  ).length;
  const overdueCount = complaints.filter(isComplaintOverdue).length;

  const navItems = [
    { to: '/municipal/incoming', label: 'Incoming Queue', icon: Inbox, badge: incomingCount },
    { to: '/municipal/assignments', label: 'Assignments', icon: ClipboardList },
    {
      to: '/municipal/escalations',
      label: 'Overdue & Escalations',
      icon: AlertTriangle,
      badge: overdueCount,
      alert: overdueCount > 0,
    },
    { to: '/municipal/analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { to: '/municipal/areas', label: 'Area-wise Analytics', icon: MapPin },
    { to: '/municipal/recurring', label: 'Recurring Detection', icon: Repeat },
    { to: '/municipal/notifications', label: 'Alerts & Inbox', icon: Bell, badge: unreadCount },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0F2744] text-slate-100">
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <LeafLogo accent="blue" size="sm" showText={false} />
        <div className="ml-2.5 flex-1 min-w-0">
          <div className="font-bold text-white text-base leading-tight">Swachtta</div>
          <div className="text-xs text-[#7CC0FF] font-medium truncate">
            Municipal Control Centre
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden btn-touch p-2 text-slate-300 hover:bg-white/10"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 bg-[#16365C] border-b border-white/10">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#7CC0FF] uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" />
          <span>Municipal Officer</span>
        </div>
        <div className="text-sm font-semibold text-white mt-0.5 truncate">{user?.name}</div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 px-3.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#3187D5] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    item.alert ? 'bg-rose-500 text-white' : 'bg-white/20 text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={handleLogout}
          className="btn-touch w-full justify-start px-3.5 text-sm text-rose-200 hover:bg-rose-500/20 hover:text-white"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7F6] text-slate-900">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Slide-In Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Administrative Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-blue-100 px-4 sm:px-6 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden btn-touch p-2 text-slate-700 hover:bg-blue-50"
              aria-label="Open officer sidebar"
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EBF4FC] text-[#1E5FA3] text-xs sm:text-sm font-semibold border border-[#3187D5]/25 truncate">
              <span>Municipal Officer</span>
              <span>•</span>
              <span>Incoming: {incomingCount}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {overdueCount > 0 && (
              <Link
                to="/municipal/escalations"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Overdue: {overdueCount}</span>
              </Link>
            )}
            <Link
              to="/municipal/notifications"
              className="btn-touch relative p-2 text-slate-700 hover:bg-blue-50"
              aria-label="Officer notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
