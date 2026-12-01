import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { dataService } from '../../services/dataService';

export const FieldAwaitingPage: React.FC = () => {
  const { user } = useAuth();
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Loading tasks awaiting verification..." />;

  const awaiting = tasks.filter((t) => t.status === 'AWAITING_VERIFICATION');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Awaiting Citizen Verification</h1>
        <p className="text-sm text-slate-600">
          Tasks you submitted with after-work photos, pending Level 2 citizen confirmation.
        </p>
      </div>

      {awaiting.length === 0 ? (
        <EmptyState
          title="No tasks awaiting verification"
          description="Submitted resolutions will appear here until the citizen confirms or reopens."
        />
      ) : (
        <div className="space-y-3">
          {awaiting.map((t) => (
            <Link
              key={t.id}
              to={`/field/tasks/${t.id}`}
              className="card-base p-4 sm:p-5 block hover:border-[#F39C32] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#C97A16] bg-[#FEF5E7] px-2.5 py-0.5 rounded-full">
                  {t.code}
                </span>
                <StatusBadge status={t.status} />
              </div>
              <h2 className="font-bold text-slate-900">{t.title}</h2>
              <p className="text-xs text-slate-600">{t.address}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
