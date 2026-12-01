import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const demoFlag = import.meta.env.VITE_DEMO_MODE as string | undefined;

export const isDemoMode =
  demoFlag === 'true' || !supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('your-project-id');

export const supabase =
  !isDemoMode && supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;
