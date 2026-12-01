import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
const demoFlag = import.meta.env.VITE_DEMO_MODE as string | undefined;

export const useRestApi = Boolean(apiUrl && apiUrl.trim().length > 0);
export const restApiBaseUrl = apiUrl?.replace(/\/$/, '') || '/api';

export const isDemoMode =
  useRestApi ||
  demoFlag === 'true' ||
  !supabaseUrl ||
  !supabaseAnonKey ||
  supabaseUrl.includes('your-project-id');

export const supabase =
  !useRestApi && !isDemoMode && supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;
