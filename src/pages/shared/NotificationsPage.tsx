import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const { notifications, unreadCount, refreshNotifications } = useSync();

  const handleMarkRead = async (id: string) => {
    if (!user) return;
    await dataService.markNotificationRead(id, user.id);
    await refreshNotifications();
  };

  const handleMarkAll = async () => {
    if (!user) return;
    await dataService.markAllNotificationsRead(user.id);
    await refreshNotifications();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-600">{unreadCount} unread alert(s)</p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="btn-touch px-4 bg-slate-900 text-white text-sm"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark All Read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Status updates, assignments, and overdue alerts will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`card-base p-4 flex items-start justify-between gap-3 ${
                !n.is_read ? 'border-l-4 border-l-[#13845B] bg-emerald-50/30' : ''
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <Bell
                  className={`w-5 h-5 mt-0.5 shrink-0 ${
                    n.type === 'overdue'
                      ? 'text-rose-600'
                      : !n.is_read
                      ? 'text-[#13845B]'
                      : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm text-slate-900 font-medium">{n.message}</p>
                  <div className="text-xs text-slate-500 mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  className="btn-touch px-3 text-xs text-[#13845B] hover:bg-emerald-50 shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
