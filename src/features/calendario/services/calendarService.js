import { supabase } from '../../../lib/supabase';

export const calendarService = {
  async list() {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('actividades')
      .select('id,titulo,fecha_limite,publicado,curso_id,cursos(titulo)')
      .not('fecha_limite', 'is', null)
      .order('fecha_limite', { ascending: true });
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async listEvents() {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('eventos')
      .select('id,titulo,fecha_limite,curso_id,cursos(titulo)')
      .order('fecha_limite', { ascending: true });
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },
};
