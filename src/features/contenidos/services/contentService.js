import { supabase } from '../../../lib/supabase';

export const contentService = {
  async listByCourse(courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('materiales')
      .select('*')
      .eq('curso_id', courseId)
      .order('creado_en', { ascending: false });
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async create(payload) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('materiales')
      .insert(payload)
      .select()
      .single();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async publish(id) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.from('materiales').update({ publicado: true }).eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },
};
