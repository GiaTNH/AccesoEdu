import { supabase } from '../../../lib/supabase';

const unavailable = () => ({ ok: false, error: 'El servicio de soporte no está configurado.' });

export const supportService = {
  async list() {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('reportes_soporte')
      .select('id,tipo,asunto,descripcion,estado,creado_en,usuario_id,usuarios(nombre)')
      .order('creado_en', { ascending: false });
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async create(payload) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('reportes_soporte')
      .insert({
        institucion_id: payload.institutionId,
        usuario_id: payload.userId,
        tipo: payload.type,
        asunto: payload.subject.trim(),
        descripcion: payload.description.trim(),
      })
      .select('id,tipo,asunto,descripcion,estado,creado_en')
      .single();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async updateStatus(ticketId, status) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('reportes_soporte')
      .update({ estado: status })
      .eq('id', ticketId)
      .select('id')
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: 'No se encontró el reporte o no tienes permiso para actualizarlo.' };
    return { ok: true };
  },
};
