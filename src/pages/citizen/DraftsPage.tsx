import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CloudOff, RefreshCw, Trash2 } from 'lucide-react';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';

export const DraftsPage: React.FC = () => {
  const { user } = useAuth();
  const { isOnline, syncNow, syncing } = useSync();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);

  const { data: drafts = [], isLoading } = useQuery({
    queryKey: ['drafts', user?.id],
    queryFn: () => dataService.listDrafts(user!.id),
    enabled: !!user,
  });

  const handleSync = async () => {
    const res = await syncNow();
    setMessage(`Sync complete: ${res.synced} synced, ${res.failed} failed.`);
  };

  const handleDelete = async (localUuid: string) => {
    await dataService.deleteDraft(localUuid);
    await queryClient.invalidateQueries({ queryKey: ['drafts'] });
  };

  if (isLoading) return <LoadingSpinner label="Loading offline drafts..." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Offline Drafts</h1>
          <p className="text-sm text-slate-600 mt-1">
            Drafts are stored in IndexedDB with a unique <code className="font-mono">local_uuid</code>{' '}
            to prevent duplicate complaints during synchronization.
          </p>
        </div>
        <button
          type="button"
          disabled={!isOnline || syncing}
          onClick={handleSync}
          className="btn-touch px-5 bg-[#13845B] hover:bg-[#075B43] text-white font-semibold"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Syncing...' : 'Sync Pending Drafts'}</span>
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-[#E6F5E8] border border-emerald-200 text-sm text-[#075B43]">
          {message}
        </div>
      )}

      {drafts.length === 0 ? (
        <EmptyState
          title="No offline drafts"
          description="When you save a complaint offline (or click Save Draft), it appears here until synced."
          action={
            <Link to="/report" className="btn-touch px-5 bg-[#13845B] text-white">
              Create Report
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {drafts.map((d) => (
            <div
              key={d.local_uuid}
              className="card-base p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {d.sync_status === 'synced' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F5E8] text-[#075B43] text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Synced ({d.synced_code})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                      <CloudOff className="w-3.5 h-3.5" /> Pending Sync
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {new Date(d.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="font-bold text-slate-900">{d.payload.title}</div>
                <div className="text-xs text-slate-600">
                  {d.payload.category} • {d.payload.area} • {d.payload.address}
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">
                  UUID: {d.local_uuid}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDelete(d.local_uuid)}
                className="btn-touch px-3.5 text-sm text-rose-600 hover:bg-rose-50 self-start sm:self-center"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
