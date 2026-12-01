import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LoadingSpinner } from '../../components/common/EmptyState';
import { dataService } from '../../services/dataService';

export const AreaAnalyticsPage: React.FC = () => {
  const { data: areaStats = [], isLoading } = useQuery({
    queryKey: ['analytics-area'],
    queryFn: () => dataService.getAreaStats(),
  });

  if (isLoading) return <LoadingSpinner label="Loading area-wise analytics..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Area-wise Analytics</h1>
        <p className="text-sm text-slate-600">
          Compare complaint volume, active backlog, and overdue counts across municipal wards.
        </p>
      </div>

      <div className="card-base p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Complaints by Ward / Area</h2>
        <div className="w-full h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={areaStats} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="area" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="total_complaints" name="Total" fill="#3187D5" radius={[6, 6, 0, 0]} />
              <Bar dataKey="active_complaints" name="Active" fill="#F39C32" radius={[6, 6, 0, 0]} />
              <Bar dataKey="closed_complaints" name="Closed" fill="#13845B" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="md:hidden space-y-3">
        {areaStats.map((a) => (
          <div key={a.area} className="card-base p-4 space-y-2">
            <div className="font-bold text-slate-900">{a.area}</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-slate-50">
                Total: <strong>{a.total_complaints}</strong>
              </div>
              <div className="p-2 rounded-lg bg-[#E6F5E8] text-[#075B43]">
                Closed: <strong>{a.closed_complaints}</strong>
              </div>
              <div className="p-2 rounded-lg bg-[#EBF4FC] text-[#1E5FA3]">
                Active: <strong>{a.active_complaints}</strong>
              </div>
              <div className="p-2 rounded-lg bg-rose-50 text-rose-700">
                Overdue: <strong>{a.overdue_complaints}</strong>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block card-base overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Area / Ward</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3">Closed</th>
              <th className="px-4 py-3">Overdue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {areaStats.map((a) => (
              <tr key={a.area}>
                <td className="px-4 py-3 font-semibold text-slate-900">{a.area}</td>
                <td className="px-4 py-3">{a.total_complaints}</td>
                <td className="px-4 py-3 text-[#1E5FA3] font-semibold">{a.active_complaints}</td>
                <td className="px-4 py-3 text-[#075B43] font-semibold">{a.closed_complaints}</td>
                <td className="px-4 py-3 text-rose-600 font-semibold">{a.overdue_complaints}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
