import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  RotateCcw,
  ThumbsUp,
} from 'lucide-react';
import { ComplaintMap } from '../../components/common/ComplaintMap';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { PhotoCompare } from '../../components/common/PhotoCompare';
import {
  isComplaintOverdue,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';

export const ComplaintDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { refreshNotifications } = useSync();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: complaint, isLoading } = useQuery({
    queryKey: ['complaint', id, user?.id],
    queryFn: () => dataService.getComplaintByIdOrCode(id!, user),
    enabled: !!id,
  });

  const handleVote = async () => {
    if (!user || !complaint) return;
    setActionError(null);
    setBusy(true);
    try {
      await dataService.voteComplaint(complaint.id, user);
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      setActionMsg('Your vote has been recorded!');
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (result: 'fixed' | 'not_fixed') => {
    if (!user || !complaint) return;
    setActionError(null);
    setBusy(true);
    try {
      await dataService.verifyResolution(complaint.id, result, user);
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refreshNotifications();
      setActionMsg(
        result === 'fixed'
          ? 'Complaint verified as fixed and marked CLOSED!'
          : 'Complaint reopened and returned to the Field Officer.'
      );
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <LoadingSpinner label="Loading complaint details..." />;
  if (!complaint) {
    return (
      <EmptyState
        title="Complaint not found"
        description="The requested complaint code or ID could not be located."
        action={
          <Link to="/explore" className="btn-touch px-5 bg-[#13845B] text-white">
            Back to Explore
          </Link>
        }
      />
    );
  }

  const overdue = isComplaintOverdue(complaint);
  const canVerify =
    user?.role === 'citizen' &&
    user.id === complaint.citizen_id &&
    complaint.status === 'AWAITING_VERIFICATION';

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#13845B] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Explore</span>
      </Link>

      <div className="card-base p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-extrabold text-[#075B43] bg-[#E6F5E8] px-3 py-1 rounded-full">
              {complaint.code}
            </span>
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
              {complaint.category}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {overdue && <OverdueBadge />}
            <PriorityBadge priority={complaint.priority} />
            <StatusBadge status={complaint.status} />
          </div>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{complaint.title}</h1>
          <p className="text-base text-slate-700 mt-2 leading-relaxed">{complaint.description}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200/70">
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-[#13845B] mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-slate-900">{complaint.area}</div>
              <div className="text-slate-600">{complaint.address}</div>
            </div>
          </div>
          <div className="space-y-1 text-slate-600">
            <div>
              Reported by: <strong className="text-slate-900">{complaint.citizen_name}</strong>
            </div>
            {complaint.officer_name && (
              <div>
                Field Officer: <strong className="text-slate-900">{complaint.officer_name}</strong>
              </div>
            )}
            {complaint.deadline && (
              <div>
                Deadline:{' '}
                <strong className={overdue ? 'text-rose-600' : 'text-slate-900'}>
                  {new Date(complaint.deadline).toLocaleString()}
                </strong>
              </div>
            )}
          </div>
        </div>

        {complaint.rejection_reason && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
            <strong>Rejection Reason:</strong> {complaint.rejection_reason}
          </div>
        )}

        {actionError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {actionError}
          </div>
        )}
        {actionMsg && (
          <div className="p-3 rounded-xl bg-[#E6F5E8] border border-emerald-200 text-sm text-[#075B43] font-medium">
            {actionMsg}
          </div>
        )}

        {/* Community Support Vote */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-sm text-slate-600">
            Community Support: <strong className="text-slate-900">{complaint.vote_count}</strong>{' '}
            citizens upvoted this issue
          </div>
          {user && user.role === 'citizen' && (
            <button
              type="button"
              disabled={busy || complaint.user_has_voted}
              onClick={handleVote}
              className={`btn-touch px-5 text-sm ${
                complaint.user_has_voted
                  ? 'bg-slate-100 text-slate-500 cursor-default'
                  : 'bg-[#13845B] hover:bg-[#075B43] text-white'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
              <span>{complaint.user_has_voted ? 'Voted' : 'Support / Upvote'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Citizen Level 2 Verification Box */}
      {canVerify && (
        <div className="card-base p-5 sm:p-6 border-2 border-[#7961B5]/40 bg-purple-50/40 space-y-4">
          <div className="flex items-center gap-2 text-[#7961B5] font-bold">
            <CheckCircle2 className="w-5 h-5" />
            <span>Citizen Verification Required (Level 2)</span>
          </div>
          <p className="text-sm text-slate-700">
            The Field Officer has submitted before/after photos and marked this complaint resolved.
            Please confirm whether the problem is actually fixed.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleVerify('fixed')}
              className="btn-touch flex-1 bg-[#13845B] hover:bg-[#075B43] text-white font-semibold px-5"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>Yes, fixed — Close Complaint</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleVerify('not_fixed')}
              className="btn-touch flex-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-5"
            >
              <RotateCcw className="w-5 h-5" />
              <span>No, still exists — Reopen</span>
            </button>
          </div>
        </div>
      )}

      {/* Before & After Photos */}
      <div className="card-base p-5 sm:p-6 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Photographic Evidence</h2>
        <PhotoCompare images={complaint.images} />
      </div>

      {/* Location Map */}
      <div className="card-base p-5 sm:p-6 space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Pinned Location</h2>
        <ComplaintMap
          center={[complaint.lat, complaint.lng]}
          zoom={15}
          complaints={[complaint]}
          heightClass="h-[240px] sm:h-[300px]"
        />
      </div>

      {/* History & Escalations */}
      <div className="card-base p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Activity &amp; Escalation History</h2>
        {complaint.escalations.length > 0 && (
          <div className="space-y-2">
            {complaint.escalations.map((esc) => (
              <div
                key={esc.id}
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    Escalated on {new Date(esc.escalated_at).toLocaleString()}
                  </div>
                  <div>{esc.reason}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {complaint.updates.length === 0 ? (
          <p className="text-sm text-slate-500">No officer updates recorded yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {complaint.updates.map((u) => (
              <li
                key={u.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-sm"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <StatusBadge status={u.status} />
                  <span>{new Date(u.created_at).toLocaleString()}</span>
                </div>
                <p className="text-slate-800 mt-1.5">{u.note}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
