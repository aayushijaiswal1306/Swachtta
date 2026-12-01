import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  CloudOff,
  FilePlus2,
  ThumbsUp,
} from 'lucide-react';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';

export const CitizenDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { unreadCount } = useSync();

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  const { data: drafts = [] } = useQuery({
    queryKey: ['drafts', user?.id],
    queryFn: () => dataService.listDrafts(user!.id),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Loading your citizen dashboard..." />;

  const myComplaints = complaints.filter((c) => c.citizen_id === user?.id);
  const supported = complaints.filter((c) => c.user_has_voted);
  const pendingVerify = myComplaints.filter((c) => c.status === 'AWAITING_VERIFICATION');
  const closedCount = myComplaints.filter((c) => c.status === 'CLOSED').length;
  const pendingDrafts = drafts.filter((d) => d.sync_status === 'pending_sync').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="text-sm text-slate-600">
            Track your reported problems, verify completed fixes, and manage offline drafts.
          </p>
        </div>
        <Link
          to="/report"
          className="btn-touch px-5 bg-[#13845B] hover:bg-[#075B43] text-white font-semibold"
        >
          <FilePlus2 className="w-5 h-5" />
          <span>Report New Problem</span>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="card-base p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">My Complaints</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{myComplaints.length}</div>
        </div>
        <Link to="/citizen/verify" className="card-base p-4 hover:border-[#7961B5]">
          <div className="text-xs font-semibold text-[#7961B5] uppercase">Pending Verify</div>
          <div className="text-2xl font-extrabold text-[#7961B5] mt-1">{pendingVerify.length}</div>
        </Link>
        <div className="card-base p-4">
          <div className="text-xs font-semibold text-[#13845B] uppercase">Closed</div>
          <div className="text-2xl font-extrabold text-[#075B43] mt-1">{closedCount}</div>
        </div>
        <Link to="/vote" className="card-base p-4 hover:border-[#13845B]">
          <div className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1">
            <ThumbsUp className="w-3.5 h-3.5" /> Supported
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{supported.length}</div>
        </Link>
        <Link to="/citizen/drafts" className="card-base p-4 col-span-2 lg:col-span-1 hover:border-amber-400">
          <div className="text-xs font-semibold text-amber-700 uppercase flex items-center gap-1">
            <CloudOff className="w-3.5 h-3.5" /> Offline Drafts
          </div>
          <div className="text-2xl font-extrabold text-amber-800 mt-1">{pendingDrafts}</div>
        </Link>
      </div>

      {/* Quick Action Banners */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {pendingVerify.length > 0 && (
          <Link
            to="/citizen/verify"
            className="p-4 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#7961B5] shrink-0" />
              <div>
                <div className="font-bold text-slate-900">
                  {pendingVerify.length} complaint(s) awaiting your verification
                </div>
                <div className="text-xs text-slate-600">
                  Inspect before/after photos and confirm resolution
                </div>
              </div>
            </div>
          </Link>
        )}

        <Link
          to="/citizen/notifications"
          className="p-4 rounded-2xl bg-[#E6F5E8] border border-emerald-200 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <Bell className="w-6 h-6 text-[#13845B] shrink-0" />
            <div>
              <div className="font-bold text-slate-900">
                {unreadCount} unread notification(s)
              </div>
              <div className="text-xs text-slate-600">View real-time status updates</div>
            </div>
          </div>
        </Link>
      </div>

      {/* My Complaints List */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">My Reported Complaints</h2>
        {myComplaints.length === 0 ? (
          <EmptyState
            title="No complaints reported yet"
            description="Submit your first neighborhood issue to start tracking resolution."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myComplaints.map((c) => (
              <Link
                key={c.id}
                to={`/complaints/${c.code}`}
                className="card-base p-5 hover:border-[#13845B]/50 transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#075B43] bg-[#E6F5E8] px-2.5 py-0.5 rounded-full">
                    {c.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                  </div>
                </div>
                <h3 className="font-bold text-slate-900">{c.title}</h3>
                <p className="text-sm text-slate-600 line-clamp-2">{c.description}</p>
                <div className="text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
                  <span>{c.area}</span>
                  <span>{new Date(c.created_at).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
