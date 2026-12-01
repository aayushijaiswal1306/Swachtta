import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, CheckCircle2, Play } from 'lucide-react';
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

function generateFieldPhotoSvg(label: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
    <rect width="640" height="400" fill="${color}"/>
    <rect x="24" y="24" width="592" height="352" rx="18" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="3"/>
    <text x="320" y="195" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="26" font-weight="700" fill="#ffffff">${label}</text>
    <text x="320" y="235" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="16" fill="#ffffff">${new Date().toLocaleString()}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const FieldTaskDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { refreshNotifications } = useSync();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [beforeUrl, setBeforeUrl] = useState<string>('');
  const [afterUrl, setAfterUrl] = useState<string>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const { data: task, isLoading } = useQuery({
    queryKey: ['complaint', id, user?.id],
    queryFn: () => dataService.getComplaintByIdOrCode(id!, user),
    enabled: !!id && !!user,
  });

  const handleFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleStartWork = async () => {
    if (!user || !task) return;
    setBusy(true);
    setError(null);
    try {
      await dataService.updateTaskStatus(
        task.id,
        'IN_PROGRESS',
        'Field Officer arrived on site and started resolution work.',
        user
      );
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      setMsg('Task marked as In Progress.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !task) return;
    if (!afterUrl) {
      setError('Please upload an after-work photo before submitting for verification.');
      return;
    }
    if (!note.trim()) {
      setError('Please enter resolution notes.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await dataService.submitForVerification(
        {
          complaintId: task.id,
          beforePhotoUrl: beforeUrl || undefined,
          afterPhotoUrl: afterUrl,
          note,
        },
        user
      );
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
      await refreshNotifications();
      navigate('/field/awaiting');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <LoadingSpinner label="Loading task details..." />;
  if (!task) {
    return (
      <EmptyState
        title="Task not found"
        description="This task may not be assigned to your account."
        action={
          <Link to="/field/tasks" className="btn-touch px-5 bg-[#F39C32] text-white">
            Back to My Tasks
          </Link>
        }
      />
    );
  }

  const overdue = isComplaintOverdue(task);
  const canWork = ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(task.status);

  return (
    <div className="space-y-5">
      <Link
        to="/field/tasks"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C97A16] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to My Tasks</span>
      </Link>

      <div className="card-base p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#C97A16] bg-[#FEF5E7] px-3 py-1 rounded-full">
            {task.code}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {overdue && <OverdueBadge />}
            <PriorityBadge priority={task.priority} />
            <StatusBadge status={task.status} />
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{task.title}</h1>
        <p className="text-sm text-slate-700">{task.description}</p>
        <div className="text-xs text-slate-600">
          Location: <strong>{task.address}</strong> ({task.area})
        </div>

        <ComplaintMap
          center={[task.lat, task.lng]}
          zoom={15}
          complaints={[task]}
          heightClass="h-[220px]"
        />
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}
      {msg && (
        <div className="p-3.5 rounded-xl bg-[#E6F5E8] border border-emerald-200 text-sm text-[#075B43] font-medium">
          {msg}
        </div>
      )}

      {canWork && (
        <div className="card-base p-5 space-y-5">
          {task.status !== 'IN_PROGRESS' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleStartWork}
              className="btn-touch w-full bg-[#F39C32] hover:bg-[#C97A16] text-white font-semibold"
            >
              <Play className="w-4 h-4" />
              <span>Mark In Progress</span>
            </button>
          )}

          <form onSubmit={handleResolveSubmit} className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Level 1 Verification &amp; Resolution Submission
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">
                  Before Work Photo (Optional)
                </label>
                <label className="btn-touch w-full border border-dashed border-slate-300 bg-slate-50 px-3 text-sm cursor-pointer">
                  <Camera className="w-4 h-4 text-[#C97A16]" />
                  <span>{beforeUrl ? 'Change Before Photo' : 'Upload Before Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleFile(e, setBeforeUrl)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setBeforeUrl(generateFieldPhotoSvg('Before Field Work', '#C97A16'))
                  }
                  className="text-xs text-[#C97A16] underline"
                >
                  Capture Quick Field Before-Snapshot
                </button>
                {beforeUrl && (
                  <img
                    src={beforeUrl}
                    alt="Before"
                    className="w-full h-32 object-cover rounded-xl border"
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">
                  After Work Photo (Required)
                </label>
                <label className="btn-touch w-full border border-dashed border-emerald-400 bg-emerald-50/40 px-3 text-sm cursor-pointer">
                  <Camera className="w-4 h-4 text-[#13845B]" />
                  <span>{afterUrl ? 'Change After Photo' : 'Upload After Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleFile(e, setAfterUrl)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setAfterUrl(generateFieldPhotoSvg('After Resolution', '#13845B'))
                  }
                  className="text-xs text-[#13845B] underline"
                >
                  Capture Quick Field After-Snapshot
                </button>
                {afterUrl && (
                  <img
                    src={afterUrl}
                    alt="After"
                    className="w-full h-32 object-cover rounded-xl border"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Resolution Notes
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe the work completed on site..."
                className="input-base min-h-[90px]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-touch w-full bg-[#13845B] hover:bg-[#075B43] text-white font-semibold"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{busy ? 'Submitting...' : 'Submit for Citizen Verification'}</span>
            </button>
          </form>
        </div>
      )}

      <div className="card-base p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Existing Photos</h2>
        <PhotoCompare images={task.images} />
      </div>
    </div>
  );
};
