import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Zap } from 'lucide-react';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import {
  isComplaintOverdue,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';

export const EscalationsPage: React.FC = () => {
  const { user } = useAuth();
  const { refreshNotifications } = useSync();
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Checking overdue complaints..." />;

  const overdueList = complaints.filter(isComplaintOverdue);
  const escalatedList = complaints.filter((c) => c.escalations.length > 0);

  const handleRunEscalation = async () => {
    setRunning(true);
    setSummary(null);
    try {
      const res = await dataService.runOverdueEscalation(user ?? undefined);
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refreshNotifications();
      setSummary(
        `Escalation sweep complete: checked ${res.checked} overdue complaint(s), escalated ${res.escalated} and notified Municipal & Field Officers.`
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Overdue &amp; Escalations</h1>
          <p className="text-sm text-slate-600">
            Automated hourly pg_cron + Edge Function monitors deadlines, raises priority, and
            notifies both officer roles.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={handleRunEscalation}
          className="btn-touch px-5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
        >
          <Zap className="w-4 h-4" />
          <span>{running ? 'Running Escalation...' : 'Run Escalation Check Now'}</span>
        </button>
      </div>

      {summary && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 font-medium">
          {summary}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-600" />
          <span>Currently Overdue ({overdueList.length})</span>
        </h2>

        {overdueList.length === 0 ? (
          <EmptyState
            title="No overdue complaints"
            description="All assigned tasks are currently within their SLA deadlines."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {overdueList.map((c) => (
              <div key={c.id} className="card-base p-5 border-rose-200 bg-rose-50/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full">
                    {c.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <OverdueBadge />
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                  </div>
                </div>
                <h3 className="font-bold text-slate-900">{c.title}</h3>
                <div className="text-xs text-slate-700 space-y-1">
                  <div>Assigned Officer: <strong>{c.officer_name}</strong></div>
                  <div className="text-rose-700 font-semibold">
                    Deadline passed: {c.deadline ? new Date(c.deadline).toLocaleString() : '—'}
                  </div>
                  <div>Escalation records: {c.escalations.length}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {escalatedList.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">Escalation Log</h2>
          <div className="space-y-2.5">
            {escalatedList.flatMap((c) =>
              c.escalations.map((esc) => (
                <div key={esc.id} className="card-base p-4 text-sm space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1E5FA3]">{c.code}</span>
                    <span className="text-xs text-slate-500">
                      {new Date(esc.escalated_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-700">{esc.reason}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
