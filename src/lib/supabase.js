import { createClient } from '@supabase/supabase-js';
import { isSupabaseEnabled } from './backendMode';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// El cliente real se usa tanto en desarrollo como en producción. Si no hay
// configuración, conserva un cliente desactivado sin credenciales ni datos mock.
export const supabase = isSupabaseEnabled()
  ? createClient(url, key)
  : null;
