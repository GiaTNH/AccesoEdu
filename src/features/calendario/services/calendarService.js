import { supabase } from '../../../lib/supabase';

export const calendarService = {
  async list() {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('actividades')
      .select('id,titulo,tipo,fecha_limite,publicado,curso_id,cursos(titulo)')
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

  async createEvent(payload) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('eventos')
      .insert({
        institucion_id: payload.institutionId,
        titulo: payload.title.trim(),
        fecha_limite: payload.date,
      })
      .select('id,titulo,fecha_limite')
      .single();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async removeEvent(eventId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('eventos')
      .delete()
      .eq('id', eventId)
      .select('id')
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: 'No se encontró el evento o no tienes permiso para eliminarlo.' };
    return { ok: true };
  },
};
