import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { PhotoCompare } from '../../components/common/PhotoCompare';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';

export const VerifyPage: React.FC = () => {
  const { user } = useAuth();
  const { refreshNotifications } = useSync();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Loading verification queue..." />;

  const awaiting = complaints.filter(
    (c) => c.citizen_id === user?.id && c.status === 'AWAITING_VERIFICATION'
  );

  const handleVerify = async (complaintId: string, result: 'fixed' | 'not_fixed') => {
    if (!user) return;
    setBusyId(complaintId);
    setFeedback(null);
    try {
      const updated = await dataService.verifyResolution(complaintId, result, user);
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refreshNotifications();
      setFeedback(
        result === 'fixed'
          ? `Complaint ${updated.code} verified and CLOSED!`
          : `Complaint ${updated.code} REOPENED and returned to the Field Officer.`
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Complaint Verification (Level 2)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Review before/after photos uploaded by Field Officers and confirm if the issue is fixed.
        </p>
      </div>

      {feedback && (
        <div className="p-4 rounded-xl bg-[#E6F5E8] border border-emerald-200 text-sm text-[#075B43] font-semibold">
          {feedback}
        </div>
      )}

      {awaiting.length === 0 ? (
        <EmptyState
          title="No complaints awaiting verification"
          description="When a Field Officer resolves one of your reported issues, it will appear here for your final approval."
        />
      ) : (
        <div className="space-y-5">
          {awaiting.map((c) => {
            const latestNote = c.updates[c.updates.length - 1]?.note;
            return (
              <div key={c.id} className="card-base p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#075B43] bg-[#E6F5E8] px-3 py-1 rounded-full">
                    {c.code}
                  </span>
                  <StatusBadge status={c.status} />
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900">{c.title}</h2>
                  <p className="text-sm text-slate-600 mt-1">{c.address}</p>
                </div>

                {latestNote && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                    <span className="font-semibold text-slate-800">Field Officer Note: </span>
                    <span className="text-slate-700">{latestNote}</span>
                  </div>
                )}

                <PhotoCompare images={c.images} />

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleVerify(c.id, 'fixed')}
                    className="btn-touch flex-1 bg-[#13845B] hover:bg-[#075B43] text-white font-semibold px-5"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Yes, fixed</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleVerify(c.id, 'not_fixed')}
                    className="btn-touch flex-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-5"
                  >
                    <RotateCcw className="w-5 h-5" />
                    <span>No, still exists</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
