import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Clock, MapPin } from 'lucide-react';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import {
  isComplaintOverdue,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { dataService } from '../../services/dataService';

export const FieldTasksPage: React.FC = () => {
  const { user } = useAuth();

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Loading your assigned tasks..." />;

  const activeTasks = tasks.filter((t) =>
    ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(t.status)
  );
  const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const awaitingCount = tasks.filter((t) => t.status === 'AWAITING_VERIFICATION').length;
  const completedCount = tasks.filter((t) => t.status === 'CLOSED').length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Assigned Tasks</h1>
        <p className="text-sm text-slate-600">
          Only tasks assigned to <strong>{user?.name}</strong> appear here.
        </p>
      </div>

      {/* Compact Mobile-First KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card-base p-3.5 border-l-4 border-l-[#F39C32]">
          <div className="text-xs font-semibold text-slate-500 uppercase">Active</div>
          <div className="text-2xl font-extrabold text-[#C97A16] mt-0.5">{activeTasks.length}</div>
        </div>
        <div className="card-base p-3.5 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">In Progress</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-0.5">{inProgressCount}</div>
        </div>
        <Link to="/field/awaiting" className="card-base p-3.5 border-l-4 border-l-[#7961B5]">
          <div className="text-xs font-semibold text-slate-500 uppercase">Awaiting Verify</div>
          <div className="text-2xl font-extrabold text-[#7961B5] mt-0.5">{awaitingCount}</div>
        </Link>
        <Link to="/field/completed" className="card-base p-3.5 border-l-4 border-l-[#13845B]">
          <div className="text-xs font-semibold text-slate-500 uppercase">Completed</div>
          <div className="text-2xl font-extrabold text-[#075B43] mt-0.5">{completedCount}</div>
        </Link>
      </div>

      {activeTasks.length === 0 ? (
        <EmptyState
          title="No active tasks assigned"
          description="You have cleared your active queue. Check Awaiting Verification or Completed tabs."
        />
      ) : (
        <div className="space-y-3">
          {activeTasks.map((t) => {
            const overdue = isComplaintOverdue(t);
            return (
              <Link
                key={t.id}
                to={`/field/tasks/${t.id}`}
                className={`card-base p-4 sm:p-5 block hover:border-[#F39C32] transition-colors space-y-2.5 ${
                  overdue ? 'border-rose-300 bg-rose-50/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#C97A16] bg-[#FEF5E7] px-2.5 py-0.5 rounded-full">
                    {t.code}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {overdue && <OverdueBadge />}
                    <PriorityBadge priority={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                </div>

                <h2 className="font-bold text-slate-900 text-lg">{t.title}</h2>
                <p className="text-sm text-slate-600 line-clamp-2">{t.description}</p>

                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#F39C32] shrink-0" />
                    {t.address} ({t.area})
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#C97A16]">
                    <Clock className="w-3.5 h-3.5" />
                    {t.deadline ? `Due ${new Date(t.deadline).toLocaleDateString()}` : 'No deadline'}
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};
