import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { dataService } from '../../services/dataService';

export const FieldCompletedPage: React.FC = () => {
  const { user } = useAuth();
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Loading completed tasks..." />;

  const completed = tasks.filter((t) => t.status === 'CLOSED');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Completed Tasks</h1>
        <p className="text-sm text-slate-600">
          Verified and closed tasks resolved by {user?.name}.
        </p>
      </div>

      {completed.length === 0 ? (
        <EmptyState
          title="No completed tasks yet"
          description="Once citizens verify your fixes, closed tasks will be archived here."
        />
      ) : (
        <div className="space-y-3">
          {completed.map((t) => (
            <Link
              key={t.id}
              to={`/field/tasks/${t.id}`}
              className="card-base p-4 sm:p-5 block hover:border-[#13845B] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#075B43] bg-[#E6F5E8] px-2.5 py-0.5 rounded-full">
                  {t.code}
                </span>
                <StatusBadge status={t.status} />
              </div>
              <h2 className="font-bold text-slate-900">{t.title}</h2>
              <div className="text-xs text-slate-500">
                Closed {t.closed_at ? new Date(t.closed_at).toLocaleString() : '—'}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
