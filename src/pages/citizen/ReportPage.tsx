import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  CheckCircle2,
  CloudOff,
  Crosshair,
  FilePlus2,
  MapPin,
  WifiOff,
} from 'lucide-react';
import { ComplaintMap } from '../../components/common/ComplaintMap';
import { useAuth } from '../../contexts/AuthContext';
import { useSync } from '../../contexts/SyncContext';
import { dataService } from '../../services/dataService';
import type { Complaint, ComplaintCategory } from '../../types';

const CATEGORIES: ComplaintCategory[] = [
  'Garbage Accumulation',
  'Broken Streetlight',
  'Damaged Road',
  'Drainage Issue',
  'Water Leakage',
  'Public Sanitation',
  'Other',
];

const AREAS = ['Central Ward', 'North Zone', 'South Gardens', 'East Riverside', 'West End'];

const reportSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(10, 'Please provide a clear description (at least 10 characters)'),
  category: z.enum([
    'Garbage Accumulation',
    'Broken Streetlight',
    'Damaged Road',
    'Drainage Issue',
    'Water Leakage',
    'Public Sanitation',
    'Other',
  ]),
  address: z.string().min(4, 'Address or landmark is required'),
  area: z.string().min(2, 'Ward/area is required'),
});

type ReportFormValues = z.infer<typeof reportSchema>;

export const ReportPage: React.FC = () => {
  const { user } = useAuth();
  const { isOnline, refreshNotifications } = useSync();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [coords, setCoords] = useState<[number, number]>([28.6139, 77.209]);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedComplaint, setSubmittedComplaint] = useState<Complaint | null>(null);
  const [savedDraftUuid, setSavedDraftUuid] = useState<string | null>(null);

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'Garbage Accumulation',
      address: '',
      area: 'Central Ward',
    },
  });

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Tap the map or enter address.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.latitude, pos.coords.longitude]);
        setGpsLoading(false);
      },
      () => {
        setError('Unable to fetch GPS location. You can tap the map to set the pin manually.');
        setGpsLoading(false);
      },
      { timeout: 8000 }
    );
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (values: ReportFormValues, forceDraft = false) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        ...values,
        lat: coords[0],
        lng: coords[1],
        photoDataUrl,
      };

      if (!isOnline || forceDraft) {
        const draft = await dataService.saveDraft(user.id, payload);
        await queryClient.invalidateQueries({ queryKey: ['drafts'] });
        setSavedDraftUuid(draft.local_uuid);
      } else {
        const created = await dataService.submitComplaint(payload, user);
        await queryClient.invalidateQueries({ queryKey: ['complaints'] });
        await refreshNotifications();
        setSubmittedComplaint(created);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto card-base p-6 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Sign in to Report a Problem</h1>
        <p className="text-sm text-slate-600">
          Please sign in as a Citizen to submit a problem report, receive a tracking code, and
          verify the resolution.
        </p>
        <Link
          to="/login"
          className="btn-touch px-6 bg-[#13845B] text-white font-semibold"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }

  if (submittedComplaint) {
    return (
      <div className="max-w-lg mx-auto card-base p-6 sm:p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-[#E6F5E8] text-[#13845B] flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Complaint Registered!</h1>
        <div className="inline-block px-4 py-2 rounded-xl bg-[#E6F5E8] text-[#075B43] font-extrabold text-xl tracking-wide">
          {submittedComplaint.code}
        </div>
        <p className="text-sm text-slate-600">
          Your report <strong>{submittedComplaint.title}</strong> has been sent to the Municipal
          Officer queue for review.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
          <Link
            to={`/complaints/${submittedComplaint.code}`}
            className="btn-touch px-5 bg-[#13845B] text-white font-semibold"
          >
            View Complaint
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedComplaint(null);
              form.reset();
              setPhotoDataUrl(undefined);
            }}
            className="btn-touch px-5 border border-slate-300 text-slate-700"
          >
            Report Another
          </button>
        </div>
      </div>
    );
  }

  if (savedDraftUuid) {
    return (
      <div className="max-w-lg mx-auto card-base p-6 sm:p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-amber-100 text-amber-800 flex items-center justify-center">
          <CloudOff className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Saved as Offline Draft</h1>
        <p className="text-sm text-slate-600">
          Your complaint has been stored safely in IndexedDB with status{' '}
          <strong>Pending Sync</strong>. It will synchronize automatically when you are online.
        </p>
        <div className="text-xs text-slate-500 font-mono break-all">
          Local UUID: {savedDraftUuid}
        </div>
        <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
          <Link to="/citizen/drafts" className="btn-touch px-5 bg-[#13845B] text-white">
            View Offline Drafts
          </Link>
          <button
            type="button"
            onClick={() => {
              setSavedDraftUuid(null);
              form.reset();
              setPhotoDataUrl(undefined);
            }}
            className="btn-touch px-5 border border-slate-300 text-slate-700"
          >
            Create Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Report a Problem</h1>
        <p className="text-sm text-slate-600 mt-1">
          Submit cleanliness or infrastructure issues with location and photo evidence.
        </p>
      </div>

      {!isOnline && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-sm text-amber-900">
          <WifiOff className="w-5 h-5 shrink-0" />
          <span>
            You are currently offline. Submitting will save a local draft and sync automatically
            when connectivity returns.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form
        onSubmit={form.handleSubmit((v) => onSubmit(v, false))}
        className="card-base p-5 sm:p-6 space-y-5"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">Problem Title</label>
          <input
            type="text"
            {...form.register('title')}
            placeholder="e.g., Overflowing waste bin near Market Gate"
            className="input-base"
          />
          {form.formState.errors.title && (
            <p className="text-xs text-rose-600 mt-1">{form.formState.errors.title.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">Category</label>
          <select {...form.register('category')} className="input-base">
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">Description</label>
          <textarea
            rows={4}
            {...form.register('description')}
            placeholder="Describe the issue, severity, and nearby landmarks..."
            className="input-base min-h-[100px]"
          />
          {form.formState.errors.description && (
            <p className="text-xs text-rose-600 mt-1">
              {form.formState.errors.description.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">Ward / Area</label>
          <select {...form.register('area')} className="input-base">
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">
            Street Address / Landmark
          </label>
          <input
            type="text"
            {...form.register('address')}
            placeholder="e.g., Gate 2, Central Market"
            className="input-base"
          />
          {form.formState.errors.address && (
            <p className="text-xs text-rose-600 mt-1">{form.formState.errors.address.message}</p>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <label className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#13845B]" />
              <span>Pin Location ({coords[0].toFixed(4)}, {coords[1].toFixed(4)})</span>
            </label>
            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsLoading}
              className="btn-touch px-3.5 py-2 text-sm bg-[#E6F5E8] text-[#075B43] hover:bg-emerald-100"
            >
              <Crosshair className="w-4 h-4" />
              <span>{gpsLoading ? 'Locating...' : 'Use My GPS'}</span>
            </button>
          </div>
          <ComplaintMap
            selectable
            selectedPosition={coords}
            onSelectPosition={(lat, lng) => setCoords([lat, lng])}
            heightClass="h-[240px] sm:h-[280px]"
          />
          <p className="text-xs text-slate-500">Tap anywhere on the map to adjust the pin.</p>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-800">
            Photo Evidence (Optional)
          </label>
          <label className="btn-touch w-full border-2 border-dashed border-slate-300 hover:border-[#13845B] bg-slate-50 px-4 py-3 cursor-pointer text-slate-700 text-sm">
            <Camera className="w-5 h-5 text-[#13845B]" />
            <span>{photoDataUrl ? 'Change Photo' : 'Upload or Capture Photo'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>
          {photoDataUrl && (
            <img
              src={photoDataUrl}
              alt="Preview"
              className="w-full h-44 object-cover rounded-xl border border-slate-200"
            />
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="btn-touch flex-1 bg-[#13845B] hover:bg-[#075B43] text-white font-semibold px-6"
          >
            <FilePlus2 className="w-5 h-5" />
            <span>{submitting ? 'Submitting...' : isOnline ? 'Submit Complaint' : 'Save Offline Draft'}</span>
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={form.handleSubmit((v) => onSubmit(v, true))}
            className="btn-touch px-5 border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm"
          >
            <CloudOff className="w-4 h-4" />
            <span>Save Draft</span>
          </button>
        </div>
      </form>
    </div>
  );
};
