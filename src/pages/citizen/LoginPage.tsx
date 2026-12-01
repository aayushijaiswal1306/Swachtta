import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { HardHat, LogIn, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { LeafLogo } from '../../components/common/LeafLogo';
import { getPortalHome, useAuth } from '../../contexts/AuthContext';
import { isDemoMode } from '../../lib/supabase';
import type { UserRole } from '../../types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

export const LoginPage: React.FC = () => {
  const { login, loginDemoRole, registerCitizen } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '' },
  });

  const onLogin = async (values: LoginFormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const profile = await login(values.email, values.password);
      navigate(getPortalHome(profile.role), { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const onRegister = async (values: RegisterFormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const profile = await registerCitizen(
        values.name,
        values.email,
        values.password,
        values.phone
      );
      navigate(getPortalHome(profile.role), { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: UserRole) => {
    setError(null);
    setSubmitting(true);
    try {
      const profile = await loginDemoRole(role);
      navigate(getPortalHome(profile.role), { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto py-4 space-y-6">
      <div className="card-base p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <LeafLogo accent="green" size="lg" showText={false} />
          <h1 className="text-2xl font-extrabold text-slate-900">
            {mode === 'login' ? 'Sign in to Swachtta' : 'Create Citizen Account'}
          </h1>
          <p className="text-sm text-slate-600">
            {mode === 'login'
              ? 'You will be redirected to your role-specific portal automatically.'
              : 'Officer accounts are provisioned by Municipal Administration.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`btn-touch text-sm ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`btn-touch text-sm ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Register</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                {...loginForm.register('email')}
                placeholder="citizen@swachtta.in"
                className="input-base"
              />
              {loginForm.formState.errors.email && (
                <p className="text-xs text-rose-600 mt-1">
                  {loginForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                {...loginForm.register('password')}
                placeholder="••••••"
                className="input-base"
              />
              {loginForm.formState.errors.password && (
                <p className="text-xs text-rose-600 mt-1">
                  {loginForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-touch w-full bg-[#13845B] hover:bg-[#075B43] text-white font-semibold"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                {...registerForm.register('name')}
                placeholder="Aarav Sharma"
                className="input-base"
              />
              {registerForm.formState.errors.name && (
                <p className="text-xs text-rose-600 mt-1">
                  {registerForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                {...registerForm.register('email')}
                placeholder="you@example.com"
                className="input-base"
              />
              {registerForm.formState.errors.email && (
                <p className="text-xs text-rose-600 mt-1">
                  {registerForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Phone (Optional)
              </label>
              <input
                type="tel"
                {...registerForm.register('phone')}
                placeholder="+91 98765 43210"
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                {...registerForm.register('password')}
                placeholder="At least 6 characters"
                className="input-base"
              />
              {registerForm.formState.errors.password && (
                <p className="text-xs text-rose-600 mt-1">
                  {registerForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-touch w-full bg-[#13845B] hover:bg-[#075B43] text-white font-semibold"
            >
              {submitting ? 'Creating account...' : 'Create Citizen Account'}
            </button>
          </form>
        )}
      </div>

      {isDemoMode && (
        <div className="card-base p-5 space-y-3">
          <div className="text-sm font-bold text-slate-900">Quick Demo Role Login</div>
          <p className="text-xs text-slate-600">
            Demo Mode is active. Choose any role below to test its dedicated portal and permissions:
          </p>
          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemoLogin('citizen')}
              className="btn-touch justify-start px-4 bg-[#E6F5E8] hover:bg-emerald-100 text-[#075B43] border border-[#13845B]/30 text-sm"
            >
              <Users className="w-4 h-4 text-[#13845B]" />
              <span>Demo Citizen (citizen@swachtta.in)</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemoLogin('municipal_officer')}
              className="btn-touch justify-start px-4 bg-[#EBF4FC] hover:bg-blue-100 text-[#1E5FA3] border border-[#3187D5]/30 text-sm"
            >
              <ShieldCheck className="w-4 h-4 text-[#3187D5]" />
              <span>Demo Municipal Officer (municipal@swachtta.in)</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDemoLogin('field_officer')}
              className="btn-touch justify-start px-4 bg-[#FEF5E7] hover:bg-amber-100 text-[#C97A16] border border-[#F39C32]/40 text-sm"
            >
              <HardHat className="w-4 h-4 text-[#F39C32]" />
              <span>Demo Field Officer (field@swachtta.in)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
