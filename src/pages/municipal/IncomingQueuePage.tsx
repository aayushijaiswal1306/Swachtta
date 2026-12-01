import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  MapPin,
  ThumbsUp,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import {
  isComplaintOverdue,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';
import type { Complaint, ComplaintPriority } from '../../types';

export const IncomingQueuePage: React.FC = () => {
  const { user } = useAuth();
  const { refreshNotifications } = useSync();
  const queryClient = useQueryClient();

  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [fieldOfficerId, setFieldOfficerId] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('high');
  const [deadlineHours, setDeadlineHours] = useState('24');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  const { data: fieldOfficers = [] } = useQuery({
    queryKey: ['field-officers'],
    queryFn: () => dataService.getFieldOfficers(),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Loading Municipal Control Centre..." />;

  const incoming = complaints.filter((c) =>
    ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'].includes(c.status)
  );
  const overdueCount = complaints.filter(isComplaintOverdue).length;
  const assignedCount = complaints.filter((c) =>
    ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(c.status)
  ).length;

  const openInspector = (c: Complaint) => {
    setSelectedComplaint(c);
    setPriority(c.priority);
    setRejectReason('');
    setFieldOfficerId(fieldOfficers[0]?.id ?? '');
    setError(null);
  };

  const handleApprove = async (c: Complaint) => {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      await dataService.approveComplaint(c.id, user);
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refreshNotifications();
      setFeedback(`Complaint ${c.code} approved. You can now assign a Field Officer.`);
      setSelectedComplaint((prev) => (prev ? { ...prev, status: 'APPROVED' } : null));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (c: Complaint) => {
    if (!user) return;
    if (!rejectReason.trim()) {
      setError('Please enter a rejection reason.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await dataService.rejectComplaint(c.id, rejectReason, user);
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refreshNotifications();
      setFeedback(`Complaint ${c.code} rejected.`);
      setSelectedComplaint(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedComplaint || !fieldOfficerId) return;
    setBusy(true);
    setError(null);
    try {
      const deadline = new Date(
        Date.now() + Number(deadlineHours || 24) * 3600 * 1000
      ).toISOString();
      await dataService.assignComplaint(
        {
          complaintId: selectedComplaint.id,
          fieldOfficerId,
          priority,
          deadline,
        },
        user
      );
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refreshNotifications();
      setFeedback(`Complaint ${selectedComplaint.code} assigned to Field Officer.`);
      setSelectedComplaint(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Incoming Complaints Queue
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Review newly submitted citizen reports, approve or reject them, and dispatch Field
          Officers with SLA deadlines.
        </p>
      </div>

      {/* Municipal KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card-base p-4 border-l-4 border-l-[#3187D5]">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Complaints</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{complaints.length}</div>
        </div>
        <div className="card-base p-4 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">Pending Review</div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{incoming.length}</div>
        </div>
        <div className="card-base p-4 border-l-4 border-l-sky-500">
          <div className="text-xs font-semibold text-slate-500 uppercase">Active Assigned</div>
          <div className="text-2xl font-extrabold text-[#1E5FA3] mt-1">{assignedCount}</div>
        </div>
        <div className="card-base p-4 border-l-4 border-l-rose-600">
          <div className="text-xs font-semibold text-rose-600 uppercase">Overdue</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1">{overdueCount}</div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#EBF4FC] border border-blue-200 text-sm text-[#1E5FA3] font-semibold">
          {feedback}
        </div>
      )}

      {incoming.length === 0 ? (
        <EmptyState
          title="Incoming queue is clear"
          description="All submitted complaints have been reviewed and assigned."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Queue List */}
          <div className="lg:col-span-7 space-y-3">
            {incoming.map((c) => {
              const isSelected = selectedComplaint?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => openInspector(c)}
                  className={`card-base p-4 sm:p-5 cursor-pointer transition-all ${
                    isSelected
                      ? 'ring-2 ring-[#3187D5] border-[#3187D5]'
                      : 'hover:border-blue-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E5FA3] bg-[#EBF4FC] px-2.5 py-0.5 rounded-full">
                      {c.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                    </div>
                  </div>
                  <h3 className="font-bold text-slate-900 mt-2">{c.title}</h3>
                  <p className="text-sm text-slate-600 line-clamp-2 mt-1">{c.description}</p>
                  <div className="mt-3 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#3187D5]" />
                      {c.area} • {c.address}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <ThumbsUp className="w-3.5 h-3.5 text-[#3187D5]" />
                      {c.vote_count} votes
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Review & Assignment Panel */}
          <div className="lg:col-span-5">
            {selectedComplaint ? (
              <div className="card-base p-5 space-y-4 sticky top-20">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1E5FA3] bg-[#EBF4FC] px-3 py-1 rounded-full">
                    Reviewing {selectedComplaint.code}
                  </span>
                  <StatusBadge status={selectedComplaint.status} />
                </div>

                <h2 className="text-lg font-bold text-slate-900">{selectedComplaint.title}</h2>
                <p className="text-sm text-slate-700">{selectedComplaint.description}</p>

                {selectedComplaint.images[0] && (
                  <img
                    src={selectedComplaint.images[0].url}
                    alt={selectedComplaint.title}
                    className="w-full h-40 object-cover rounded-xl border border-slate-200"
                  />
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                {selectedComplaint.status !== 'APPROVED' && (
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleApprove(selectedComplaint)}
                      className="btn-touch flex-1 bg-[#3187D5] hover:bg-[#1E5FA3] text-white text-sm font-semibold px-4"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve</span>
                    </button>
                  </div>
                )}

                {/* Assign to Field Officer Form */}
                <form onSubmit={handleAssign} className="space-y-3 pt-3 border-t border-slate-200">
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#3187D5]" />
                    <span>Assign to Field Officer</span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Field Officer
                    </label>
                    <select
                      value={fieldOfficerId}
                      onChange={(e) => setFieldOfficerId(e.target.value)}
                      className="input-base"
                      required
                    >
                      {fieldOfficers.map((fo) => (
                        <option key={fo.id} value={fo.id}>
                          {fo.name} ({fo.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Priority
                      </label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                        className="input-base"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        SLA Deadline
                      </label>
                      <select
                        value={deadlineHours}
                        onChange={(e) => setDeadlineHours(e.target.value)}
                        className="input-base"
                      >
                        <option value="12">12 Hours</option>
                        <option value="24">24 Hours</option>
                        <option value="48">48 Hours</option>
                        <option value="72">72 Hours</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-touch w-full bg-[#1E5FA3] hover:bg-[#0F2744] text-white text-sm font-semibold"
                  >
                    Approve &amp; Assign Officer
                  </button>
                </form>

                {/* Reject Box */}
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    Reject Complaint (Optional)
                  </label>
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason for rejection..."
                    className="input-base text-sm"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReject(selectedComplaint)}
                    className="btn-touch w-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject Complaint</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="card-base p-6 text-center text-sm text-slate-500">
                Select any complaint from the queue to inspect photos, approve/reject, or assign a
                Field Officer.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
