import { supabase } from '../../../lib/supabase';

export const enrollmentService = {
  async listByCourse(courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('inscripciones')
      .select('id,estudiante_id,estado,progreso_pct,matriculado_por,periodo_id,usuarios(nombre,rol,activo)')
      .eq('curso_id', courseId);
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async enroll(courseId, studentIds) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase.rpc('sp_matricular', {
      p_curso: courseId,
      p_estudiantes: studentIds,
    });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async withdraw(courseId, studentId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.rpc('sp_retirar_estudiante', {
      p_curso: courseId,
      p_estudiante: studentId,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },
};
