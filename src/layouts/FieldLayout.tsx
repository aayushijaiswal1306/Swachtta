import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CheckCheck,
  Clock,
  HardHat,
  ListTodo,
  LogOut,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { LeafLogo } from '../components/common/LeafLogo';
import { useAuth } from '../contexts/AuthContext';
import { useSync } from '../contexts/SyncContext';
import { dataService } from '../services/dataService';

export const FieldLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { isOnline, unreadCount } = useSync();
  const navigate = useNavigate();

  const { data: tasks = [] } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  const activeTasksCount = tasks.filter((t) =>
    ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(t.status)
  ).length;

  const navItems = [
    { to: '/field/tasks', label: 'My Tasks', icon: ListTodo },
    { to: '/field/awaiting', label: 'Awaiting Verify', icon: Clock },
    { to: '/field/completed', label: 'Completed', icon: CheckCheck },
    { to: '/field/notifications', label: 'Alerts', icon: Bell },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF5] text-slate-900">
      {/* Focused Orange-Accent Field App Header */}
      <header className="sticky top-0 z-40 bg-[#C97A16] text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <LeafLogo accent="orange" size="sm" showText={false} />
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base leading-tight truncate">
                Swachtta Field
              </div>
              <div className="text-[11px] sm:text-xs text-amber-100 flex items-center gap-1 truncate">
                <HardHat className="w-3.5 h-3.5 shrink-0" />
                <span>Tasks: {activeTasksCount}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                isOnline ? 'bg-white/20 text-white' : 'bg-rose-600 text-white'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
            </span>

            <Link
              to="/field/notifications"
              className="btn-touch relative p-2 text-white hover:bg-white/15"
              aria-label="Field officer notifications"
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
              className="btn-touch px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Desktop Sub-Nav Rail */}
        <div className="hidden sm:block bg-[#FEF5E7] border-b border-amber-200 text-slate-800">
          <div className="max-w-5xl mx-auto px-4 flex items-center gap-2 h-12">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#F39C32] text-white font-semibold shadow-xs'
                        : 'text-slate-700 hover:bg-amber-100'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      </header>

      {/* Task-Focused Body */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-5 pb-24 sm:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Field officer mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-amber-200 grid grid-cols-4 h-16 px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
                  isActive ? 'text-[#C97A16] font-bold' : 'text-slate-500'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
