import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LoadingSpinner } from '../../components/common/EmptyState';
import {
  isComplaintOverdue,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { dataService } from '../../services/dataService';

export const AssignmentsPage: React.FC = () => {
  const { user } = useAuth();
  const [officerFilter, setOfficerFilter] = useState('ALL');

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
    enabled: !!user,
  });

  const { data: officers = [] } = useQuery({
    queryKey: ['field-officers'],
    queryFn: () => dataService.getFieldOfficers(),
    enabled: !!user,
  });

  if (isLoading) return <LoadingSpinner label="Loading officer assignments..." />;

  const assigned = complaints.filter(
    (c) =>
      c.officer_id &&
      (officerFilter === 'ALL' || c.officer_id === officerFilter)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Officer Assignments</h1>
          <p className="text-sm text-slate-600">
            Monitor active workload, deadlines, and resolution status per Field Officer.
          </p>
        </div>
        <select
          value={officerFilter}
          onChange={(e) => setOfficerFilter(e.target.value)}
          className="input-base sm:w-64"
        >
          <option value="ALL">All Field Officers</option>
          {officers.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Stacked Cards (< 768px) */}
      <div className="md:hidden space-y-3">
        {assigned.map((c) => (
          <div key={c.id} className="card-base p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#1E5FA3] bg-[#EBF4FC] px-2.5 py-0.5 rounded-full">
                {c.code}
              </span>
              <div className="flex items-center gap-1.5">
                {isComplaintOverdue(c) && <OverdueBadge />}
                <StatusBadge status={c.status} />
              </div>
            </div>
            <div className="font-bold text-slate-900">{c.title}</div>
            <div className="text-xs text-slate-600 space-y-1">
              <div>Officer: <strong>{c.officer_name}</strong></div>
              <div>Area: {c.area}</div>
              <div>
                Deadline:{' '}
                {c.deadline ? new Date(c.deadline).toLocaleString() : 'Not set'}
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between">
              <PriorityBadge priority={c.priority} />
              <Link
                to={`/complaints/${c.code}`}
                className="text-xs font-semibold text-[#3187D5] hover:underline"
              >
                View Details
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table (>= 768px) */}
      <div className="hidden md:block card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Complaint</th>
                <th className="px-4 py-3">Field Officer</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assigned.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-[#1E5FA3]">
                    <Link to={`/complaints/${c.code}`} className="hover:underline">
                      {c.code}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{c.title}</div>
                    <div className="text-xs text-slate-500">{c.area}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-800">{c.officer_name}</td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={c.priority} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={c.status} />
                      {isComplaintOverdue(c) && <OverdueBadge />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {c.deadline ? new Date(c.deadline).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
