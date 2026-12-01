import React from 'react';
import type { ComplaintImage } from '../../types';

interface PhotoCompareProps {
  images: ComplaintImage[];
}

export const PhotoCompare: React.FC<PhotoCompareProps> = ({ images }) => {
  const reportImg = images.find((i) => i.type === 'report');
  const beforeImg = images.find((i) => i.type === 'before') ?? reportImg;
  const afterImg = images.find((i) => i.type === 'after');

  if (!beforeImg && !afterImg) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
        No photos uploaded yet.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
        <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-slate-100 text-slate-700 border-b border-slate-200">
          Before / Reported
        </div>
        {beforeImg ? (
          <img
            src={beforeImg.url}
            alt="Before resolution"
            className="w-full h-48 object-cover"
          />
        ) : (
          <div className="h-48 flex items-center justify-center text-sm text-slate-400">
            No before photo
          </div>
        )}
      </div>

      <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
        <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-[#E6F5E8] text-[#075B43] border-b border-emerald-200">
          After Resolution
        </div>
        {afterImg ? (
          <img
            src={afterImg.url}
            alt="After resolution"
            className="w-full h-48 object-cover"
          />
        ) : (
          <div className="h-48 flex items-center justify-center text-sm text-slate-400">
            Awaiting after-work photo
          </div>
        )}
      </div>
    </div>
  );
};
