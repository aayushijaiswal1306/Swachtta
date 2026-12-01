import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Search, ThumbsUp } from 'lucide-react';
import { ComplaintMap } from '../../components/common/ComplaintMap';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { dataService } from '../../services/dataService';

export const ExplorePage: React.FC = () => {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const { data: complaints = [], isLoading } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
  });

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      const matchSearch =
        !search.trim() ||
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.code.toLowerCase().includes(search.toLowerCase()) ||
        c.area.toLowerCase().includes(search.toLowerCase());
      const matchCat = categoryFilter === 'ALL' || c.category === categoryFilter;
      const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
      return matchSearch && matchCat && matchStatus;
    });
  }, [complaints, search, categoryFilter, statusFilter]);

  if (isLoading) return <LoadingSpinner label="Loading community complaints..." />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Explore Complaints</h1>
        <p className="text-sm text-slate-600 mt-1">
          View reported civic issues across neighborhoods and track live resolution progress.
        </p>
      </div>

      {/* Filters (single-column on mobile) */}
      <div className="card-base p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SW-code, title, area..."
            className="input-base pl-10"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-base"
        >
          <option value="ALL">All Categories</option>
          <option value="Garbage Accumulation">Garbage Accumulation</option>
          <option value="Broken Streetlight">Broken Streetlight</option>
          <option value="Damaged Road">Damaged Road</option>
          <option value="Drainage Issue">Drainage Issue</option>
          <option value="Water Leakage">Water Leakage</option>
          <option value="Public Sanitation">Public Sanitation</option>
          <option value="Other">Other</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-base"
        >
          <option value="ALL">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="AWAITING_VERIFICATION">Awaiting Verification</option>
          <option value="REOPENED">Reopened</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {/* Responsive Map */}
      <ComplaintMap complaints={filtered} heightClass="h-[260px] sm:h-[340px]" />

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching complaints"
          description="Try clearing your search or selecting a different category."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <Link
              key={c.id}
              to={`/complaints/${c.code}`}
              className="card-base p-5 hover:border-[#13845B]/50 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#075B43] bg-[#E6F5E8] px-2.5 py-0.5 rounded-full">
                    {c.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                  </div>
                </div>
                <h3 className="font-bold text-slate-900">{c.title}</h3>
                <p className="text-sm text-slate-600 line-clamp-2">{c.description}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 truncate">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-[#13845B]" />
                  {c.area}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 shrink-0">
                  <ThumbsUp className="w-3.5 h-3.5 text-[#13845B]" />
                  {c.vote_count}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
