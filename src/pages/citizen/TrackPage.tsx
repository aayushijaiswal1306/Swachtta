import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PhotoCompare } from '../../components/common/PhotoCompare';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { dataService } from '../../services/dataService';
import type { Complaint } from '../../types';

export const TrackPage: React.FC = () => {
  const { user } = useAuth();
  const [codeInput, setCodeInput] = useState('SW-1005');
  const [result, setResult] = useState<Complaint | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const cmp = await dataService.getComplaintByIdOrCode(codeInput.trim(), user);
      setResult(cmp);
    } catch (err) {
      setError((err as Error).message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Track Complaint</h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter your unique <code className="font-semibold text-[#075B43]">SW-####</code>{' '}
          complaint code to view live status and resolution timeline.
        </p>
      </div>

      <form onSubmit={handleTrack} className="card-base p-4 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          placeholder="e.g., SW-1005"
          className="input-base flex-1 uppercase"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-touch px-6 bg-[#13845B] hover:bg-[#075B43] text-white font-semibold"
        >
          <Search className="w-4 h-4" />
          <span>{loading ? 'Searching...' : 'Track'}</span>
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {searched && !loading && !result && !error && (
        <div className="card-base p-6 text-center text-sm text-slate-600">
          No complaint found with code <strong>{codeInput.toUpperCase()}</strong>.
        </div>
      )}

      {result && (
        <div className="card-base p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#075B43] bg-[#E6F5E8] px-3 py-1 rounded-full">
              {result.code}
            </span>
            <div className="flex items-center gap-2">
              <PriorityBadge priority={result.priority} />
              <StatusBadge status={result.status} />
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">{result.title}</h2>
            <p className="text-sm text-slate-600 mt-1">{result.description}</p>
            <div className="text-xs text-slate-500 mt-2">
              {result.address} • {result.area}
              {result.officer_name ? ` • Assigned to ${result.officer_name}` : ''}
            </div>
          </div>

          <PhotoCompare images={result.images} />

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-800">Timeline</h3>
            {result.updates.length === 0 ? (
              <p className="text-xs text-slate-500">Submitted and awaiting municipal review.</p>
            ) : (
              <ul className="space-y-2">
                {result.updates.map((u) => (
                  <li
                    key={u.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{u.status}</span>
                      <span>{new Date(u.created_at).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-700 mt-1">{u.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            to={`/complaints/${result.code}`}
            className="btn-touch w-full bg-[#E6F5E8] text-[#075B43] hover:bg-emerald-100 text-sm font-semibold"
          >
            Open Full Complaint Page
          </Link>
        </div>
      )}
    </div>
  );
};
