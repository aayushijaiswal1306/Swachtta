import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LoadingSpinner } from '../../components/common/EmptyState';
import { dataService } from '../../services/dataService';

const PIE_COLORS = ['#3187D5', '#13845B', '#F39C32', '#7961B5', '#075B43', '#E11D48', '#64748B'];

export const AnalyticsPage: React.FC = () => {
  const { data: categoryStats = [], isLoading: catLoading } = useQuery({
    queryKey: ['analytics-category'],
    queryFn: () => dataService.getCategoryStats(),
  });

  const { data: monthlyStats = [], isLoading: monLoading } = useQuery({
    queryKey: ['analytics-monthly'],
    queryFn: () => dataService.getMonthlyStats(),
  });

  const { data: statusTallies, isLoading: statLoading } = useQuery({
    queryKey: ['analytics-status'],
    queryFn: () => dataService.getStatusTallies(),
  });

  if (catLoading || monLoading || statLoading) {
    return <LoadingSpinner label="Generating municipal analytics..." />;
  }

  const pieData = statusTallies
    ? Object.entries(statusTallies)
        .filter(([, count]) => count > 0)
        .map(([status, value]) => ({ name: status.replace('_', ' '), value }))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Analytics &amp; Monthly Reports</h1>
        <p className="text-sm text-slate-600">
          Category-wise distribution, monthly submission vs. closure trends, and live status tallies.
        </p>
      </div>

      {/* Status Tallies Grid */}
      {statusTallies && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(statusTallies).map(([status, count]) => (
            <div key={status} className="card-base p-3.5">
              <div className="text-[11px] font-bold text-slate-500 uppercase truncate">
                {status.replace('_', ' ')}
              </div>
              <div className="text-2xl font-extrabold text-[#1E5FA3] mt-1">{count}</div>
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-base p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Category-wise Complaints (Bar)</h2>
          <div className="w-full h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryStats} margin={{ top: 8, right: 12, left: -12, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => v.split(' ')[0]}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="total_complaints" name="Total" fill="#3187D5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="closed_complaints" name="Closed" fill="#13845B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-base p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Status Distribution (Pie)</h2>
          <div className="w-full h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="44%"
                  outerRadius={72}
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Trend Line Chart */}
      <div className="card-base p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Monthly Reports Trend (Line)</h2>
        <div className="w-full h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyStats} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="submitted"
                name="Submitted"
                stroke="#3187D5"
                strokeWidth={3}
              />
              <Line
                type="monotone"
                dataKey="resolved"
                name="Resolved"
                stroke="#13845B"
                strokeWidth={3}
              />
              <Line
                type="monotone"
                dataKey="reopened"
                name="Reopened"
                stroke="#F39C32"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
