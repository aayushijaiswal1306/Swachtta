import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Repeat } from 'lucide-react';
import { ComplaintMap } from '../../components/common/ComplaintMap';
import { EmptyState, LoadingSpinner } from '../../components/common/EmptyState';
import { dataService } from '../../services/dataService';

export const RecurringPage: React.FC = () => {
  const { data: recurring = [], isLoading } = useQuery({
    queryKey: ['analytics-recurring'],
    queryFn: () => dataService.getRecurringProblems(),
  });

  if (isLoading) return <LoadingSpinner label="Detecting recurring hotspots..." />;

  const markers = recurring.map((r, i) => ({
    id: `rec-${i}`,
    lat: r.grid_lat,
    lng: r.grid_lng,
    title: `${r.category} (${r.occurrence_count}x)`,
    subtitle: `${r.area} • Codes: ${r.complaint_codes.join(', ')}`,
    isRecurring: true,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Recurring Problem Detection</h1>
        <p className="text-sm text-slate-600">
          Locations with repeated complaints in the same category, indicating areas requiring
          permanent infrastructure fixes.
        </p>
      </div>

      {recurring.length === 0 ? (
        <EmptyState
          title="No recurring hotspots detected"
          description="Clusters of 2 or more complaints at the same location & category will appear here."
        />
      ) : (
        <>
          <ComplaintMap markers={markers} heightClass="h-[280px] sm:h-[360px]" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recurring.map((r, idx) => (
              <div
                key={idx}
                className="card-base p-5 border-l-4 border-l-rose-600 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full">
                    <Repeat className="w-3.5 h-3.5" />
                    {r.occurrence_count} Repeated Reports
                  </span>
                  <span className="text-xs text-slate-500">{r.area}</span>
                </div>
                <h3 className="font-bold text-slate-900">{r.category}</h3>
                <p className="text-xs text-slate-600">
                  Grid Coordinates: {r.grid_lat.toFixed(3)}, {r.grid_lng.toFixed(3)} • Last
                  reported {new Date(r.last_reported_at).toLocaleDateString()}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {r.complaint_codes.map((code) => (
                    <Link
                      key={code}
                      to={`/complaints/${code}`}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#EBF4FC] text-[#1E5FA3] hover:underline"
                    >
                      {code}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
