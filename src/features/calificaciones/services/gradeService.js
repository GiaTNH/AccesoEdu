import { supabase } from '../../../lib/supabase';

export const gradeService = {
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
