import React from 'react';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';

export const AboutPage: React.FC = () => (
  <div className="max-w-3xl mx-auto space-y-6">
    <div className="card-base p-6 sm:p-8 space-y-4">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">About Swachtta</h1>
      <p className="text-base text-slate-700 leading-relaxed">
        <strong>Swachtta</strong> (&ldquo;Report Problems. Unite Communities. Build a Cleaner
        Tomorrow.&rdquo;) is a civic problem reporting and resolution platform designed for
        accountability, transparency, and rapid municipal action.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
        <div className="p-4 rounded-xl bg-[#E6F5E8]">
          <div className="font-bold text-[#075B43]">Citizen Portal</div>
          <p className="text-xs text-slate-700 mt-1">
            Report issues online or offline, vote on priorities, and verify completed work.
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#EBF4FC]">
          <div className="font-bold text-[#1E5FA3]">Municipal Console</div>
          <p className="text-xs text-slate-700 mt-1">
            Review incoming reports, assign field teams, monitor SLAs, and detect recurring hotspots.
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#FEF5E7]">
          <div className="font-bold text-[#C97A16]">Field Officer App</div>
          <p className="text-xs text-slate-700 mt-1">
            Mobile-optimized task list for on-ground crews to upload before/after proof.
          </p>
        </div>
      </div>
    </div>

    <div className="card-base p-6 sm:p-8 space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Municipal Support &amp; Contact</h2>
      <div className="space-y-2.5 text-sm text-slate-700">
        <div className="flex items-center gap-2.5">
          <Mail className="w-4 h-4 text-[#13845B]" />
          <span>support@swachtta.in</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Phone className="w-4 h-4 text-[#13845B]" />
          <span>Helpline: 1800-11-2026 (Toll Free)</span>
        </div>
        <div className="flex items-center gap-2.5">
          <MapPin className="w-4 h-4 text-[#13845B]" />
          <span>Civic Operations Centre, Central Ward</span>
        </div>
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#13845B]" />
          <span>Role-based access control &amp; Row Level Security enforced</span>
        </div>
      </div>
    </div>
  </div>
);
