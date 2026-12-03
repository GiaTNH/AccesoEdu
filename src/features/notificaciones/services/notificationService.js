import { supabase } from '../../../lib/supabase';

export const notificationService = {
  async add(userId, texto) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase
      .from('notificaciones')
      .insert({ usuario_id: userId, texto });
    return error ? { ok: false, error: error.message } : { ok: true };
  },
  async list(userId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('notificaciones')
      .select('id,texto,tipo,leida,creado_en')
      .eq('usuario_id', userId)
      .order('creado_en', { ascending: false })
      .limit(20);
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async markRead(id) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.from('notificaciones').update({ leida: true }).eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async markAllRead(userId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase
      .from('notificaciones')
      .update({ leida: true })
      .eq('usuario_id', userId)
      .eq('leida', false);
    return error ? { ok: false, error: error.message } : { ok: true };
  },
};
