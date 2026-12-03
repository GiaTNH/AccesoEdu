import { supabase } from '../../../lib/supabase';

export const gradeService = {
  async listDeliveries(_courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const query = supabase
      .from('entregas')
      .select('id,estado,nota,comentario,comentario_audio_url,enviada_en,estudiante_id,usuarios(nombre),actividades(id,titulo,peso_pct,curso_id)')
      .order('enviada_en', { ascending: false });
    const { data, error } = await query;
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async grade(deliveryId, note, comment, audioUrl = null) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.rpc('sp_calificar_entrega', {
      p_entrega: deliveryId,
      p_nota: note,
      p_comentario: comment,
      p_audio: audioUrl,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async average(studentId, courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase.rpc('sp_calcular_promedio', {
      p_estudiante: studentId,
      p_curso: courseId,
    });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },
};
