import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Solo crear cliente real si las credenciales están configuradas
const configured = url && !url.includes('TU_PROYECTO') && !url.includes('placeholder');

export const supabase = configured
  ? createClient(url, key)
  : createClient('https://placeholder.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder');
