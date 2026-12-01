import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Flame, ThumbsUp } from 'lucide-react';
import { LoadingSpinner } from '../../components/common/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { dataService } from '../../services/dataService';

export const VotePage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
  });

  if (isLoading) return <LoadingSpinner label="Loading community voting board..." />;

  const ranked = [...complaints]
    .filter((c) => c.status !== 'REJECTED')
    .sort((a, b) => b.vote_count - a.vote_count);

  const handleVote = async (complaintId: string) => {
    if (!user) {
      setError('Please sign in as a Citizen to vote on complaints.');
      return;
    }
    setError(null);
    setBusyId(complaintId);
    try {
      await dataService.voteComplaint(complaintId, user);
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Community Priority Voting
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Support neighborhood issues that need urgent action. Complaints with 10+ votes elevate to{' '}
          <strong>High</strong> priority and 25+ votes elevate to <strong>Critical</strong>.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {ranked.map((c, idx) => (
          <div
            key={c.id}
            className="card-base p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                {idx < 3 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                    <Flame className="w-3.5 h-3.5" /> Top #{idx + 1}
                  </span>
                )}
                <span className="text-xs font-bold text-[#075B43] bg-[#E6F5E8] px-2.5 py-0.5 rounded-full">
                  {c.code}
                </span>
                <PriorityBadge priority={c.priority} />
                <StatusBadge status={c.status} />
              </div>
              <Link
                to={`/complaints/${c.code}`}
                className="block font-bold text-slate-900 hover:text-[#13845B]"
              >
                {c.title}
              </Link>
              <p className="text-sm text-slate-600 line-clamp-2">{c.description}</p>
              <div className="text-xs text-slate-500">
                {c.area} • {c.category}
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
              <div className="text-center px-3">
                <div className="text-xl font-extrabold text-slate-900">{c.vote_count}</div>
                <div className="text-[11px] text-slate-500 uppercase font-semibold">Votes</div>
              </div>
              <button
                type="button"
                disabled={busyId === c.id || c.user_has_voted}
                onClick={() => handleVote(c.id)}
                className={`btn-touch px-4 text-sm ${
                  c.user_has_voted
                    ? 'bg-slate-100 text-slate-500 cursor-default'
                    : 'bg-[#13845B] hover:bg-[#075B43] text-white'
                }`}
              >
                <ThumbsUp className="w-4 h-4" />
                <span>{c.user_has_voted ? 'Voted' : 'Support'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
