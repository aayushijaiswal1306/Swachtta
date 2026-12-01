import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FilePlus2,
  HardHat,
  Search,
  ShieldCheck,
  ThumbsUp,
  Users,
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { getPortalHome, useAuth } from '../../contexts/AuthContext';
import { isDemoMode } from '../../lib/supabase';
import { dataService } from '../../services/dataService';

export const HomePage: React.FC = () => {
  const { user, loginDemoRole } = useAuth();
  const navigate = useNavigate();

  const { data: complaints = [] } = useQuery({
    queryKey: ['complaints', user?.id],
    queryFn: () => dataService.listComplaints(user),
  });

  const resolvedCount = complaints.filter((c) => c.status === 'CLOSED').length;
  const activeCount = complaints.filter(
    (c) => !['CLOSED', 'REJECTED'].includes(c.status)
  ).length;
  const totalVotes = complaints.reduce((acc, c) => acc + c.vote_count, 0);

  const handleQuickDemo = async (role: 'citizen' | 'municipal_officer' | 'field_officer') => {
    const profile = await loginDemoRole(role);
    navigate(getPortalHome(profile.role));
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="rounded-3xl bg-gradient-to-br from-[#075B43] via-[#13845B] to-[#1B9E6D] text-white p-6 sm:p-10 shadow-lg">
        <div className="max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs sm:text-sm font-semibold text-[#E6F5E8]">
            Civic Cleanliness &amp; Infrastructure Platform
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
            Report Problems. Unite Communities. Build a Cleaner Tomorrow.
          </h1>
          <p className="text-base sm:text-lg text-emerald-50/95 leading-relaxed">
            Swachtta connects citizens, municipal officers, and on-ground field teams in one
            transparent workflow—from reporting garbage or broken streetlights to verified
            resolution.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <Link
              to="/report"
              className="btn-touch px-6 py-3 bg-white text-[#075B43] hover:bg-[#E6F5E8] font-bold text-base shadow-sm"
            >
              <FilePlus2 className="w-5 h-5" />
              <span>Report a Problem</span>
            </Link>
            <Link
              to="/track"
              className="btn-touch px-6 py-3 bg-[#075B43]/60 hover:bg-[#075B43] text-white border border-white/25 font-semibold text-base"
            >
              <Search className="w-5 h-5" />
              <span>Track Complaint</span>
            </Link>
            <Link
              to="/vote"
              className="btn-touch px-5 py-3 bg-transparent hover:bg-white/10 text-white border border-white/25 font-semibold text-base"
            >
              <ThumbsUp className="w-5 h-5" />
              <span>Community Vote</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Live Impact Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-base p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E6F5E8] text-[#13845B] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{activeCount}</div>
            <div className="text-sm text-slate-600">Active Public Issues</div>
          </div>
        </div>
        <div className="card-base p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#075B43] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{resolvedCount}</div>
            <div className="text-sm text-slate-600">Citizen-Verified Closures</div>
          </div>
        </div>
        <div className="card-base p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF4FC] text-[#3187D5] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-extrabold text-slate-900">{totalVotes}</div>
            <div className="text-sm text-slate-600">Community Priority Votes</div>
          </div>
        </div>
      </section>

      {/* Demo Portal Switcher (only shown in Demo Mode) */}
      {isDemoMode && (
        <section className="card-base p-5 sm:p-6 border-emerald-200 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Explore All Three Role Portals (Demo Mode)
              </h2>
              <p className="text-sm text-slate-600">
                Sign in instantly as a Citizen, Municipal Officer, or Field Officer to test the
                complete end-to-end complaint lifecycle.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleQuickDemo('citizen')}
              className="btn-touch justify-between px-4 py-3 bg-[#E6F5E8] hover:bg-emerald-100 text-[#075B43] border border-[#13845B]/30"
            >
              <span className="flex items-center gap-2 font-semibold">
                <Users className="w-5 h-5 text-[#13845B]" />
                Citizen Portal
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('municipal_officer')}
              className="btn-touch justify-between px-4 py-3 bg-[#EBF4FC] hover:bg-blue-100 text-[#1E5FA3] border border-[#3187D5]/30"
            >
              <span className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-5 h-5 text-[#3187D5]" />
                Municipal Console
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('field_officer')}
              className="btn-touch justify-between px-4 py-3 bg-[#FEF5E7] hover:bg-amber-100 text-[#C97A16] border border-[#F39C32]/40"
            >
              <span className="flex items-center gap-2 font-semibold">
                <HardHat className="w-5 h-5 text-[#F39C32]" />
                Field Officer App
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* 4-Step Lifecycle */}
      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">How Swachtta Works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '1. Report',
              desc: 'Citizens capture a photo, pin GPS or address, and get a unique SW-#### tracking ID—even offline.',
              color: 'bg-[#E6F5E8] text-[#075B43]',
            },
            {
              step: '2. Review & Assign',
              desc: 'Municipal Officers verify incoming reports, set priority & deadlines, and assign Field Officers.',
              color: 'bg-[#EBF4FC] text-[#1E5FA3]',
            },
            {
              step: '3. Resolve on Site',
              desc: 'Field Officers update task status, upload before/after photos, and submit resolution notes.',
              color: 'bg-[#FEF5E7] text-[#C97A16]',
            },
            {
              step: '4. Citizen Verify',
              desc: 'Citizens inspect before/after photos to close the complaint or reopen it if still unresolved.',
              color: 'bg-purple-50 text-[#7961B5]',
            },
          ].map((item) => (
            <div key={item.step} className="card-base p-5 space-y-2">
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${item.color}`}>
                {item.step}
              </span>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Public Complaints */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Recent Community Reports</h2>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#13845B] hover:underline"
          >
            <Compass className="w-4 h-4" />
            <span>Explore All</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {complaints.slice(0, 3).map((c) => (
            <Link
              key={c.id}
              to={`/complaints/${c.code}`}
              className="card-base p-5 hover:border-[#13845B]/50 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#13845B] bg-[#E6F5E8] px-2.5 py-0.5 rounded-full">
                    {c.code}
                  </span>
                  <StatusBadge status={c.status} />
                </div>
                <h3 className="font-bold text-slate-900 line-clamp-2">{c.title}</h3>
                <p className="text-sm text-slate-600 line-clamp-2">{c.description}</p>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>{c.area}</span>
                <span className="font-semibold text-slate-700">{c.vote_count} votes</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
