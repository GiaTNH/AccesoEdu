import { supabase } from '../../../lib/supabase';

function isMissingEnrollmentStateColumn(error) {
  const message = error?.message || '';
  const schemaColumnError = error?.code === '42703' || error?.code === 'PGRST204';
  return (schemaColumnError && /\bestado\b/i.test(message))
    || /column\b.*\bestado\b.*does not exist/i.test(message);
}

export async function listEnrollmentStates(enrollmentIds) {
  const ids = [...new Set(enrollmentIds)];
  if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
  if (ids.length === 0) return { ok: true, data: new Map() };

  const { data, error } = await supabase
    .from('inscripciones')
    .select('id,estado')
    .in('id', ids);
  if (error) {
    if (!isMissingEnrollmentStateColumn(error)) return { ok: false, error: error.message };
    // Older installations treated every existing enrollment as active.
    return { ok: true, data: new Map(ids.map(id => [id, 'activa'])) };
  }

  const states = new Map((data || []).map(enrollment => [enrollment.id, enrollment.estado]));
  return { ok: true, data: new Map(ids.map(id => [id, states.get(id) || 'activa'])) };
}

async function listEnrollmentsByCourses(courseIds) {
  if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
  const ids = [...new Set(courseIds)];
  if (ids.length === 0) return { ok: true, data: [] };

  const { data, error } = await supabase
    .from('inscripciones')
    .select('id,curso_id,estudiante_id,progreso_pct,usuarios!inscripciones_estudiante_id_fkey(nombre,rol,activo)')
    .in('curso_id', ids);
  if (error) return { ok: false, error: error.message };

  const enrollments = data || [];
  const states = await listEnrollmentStates(enrollments.map(enrollment => enrollment.id));
  if (!states.ok) return states;
  return {
    ok: true,
    data: enrollments.map(enrollment => ({
      ...enrollment,
      estado: states.data.get(enrollment.id) || 'activa',
    })),
  };
}

export const enrollmentService = {
  async listByCourse(courseId) {
    return listEnrollmentsByCourses([courseId]);
  },

  async listByCourses(courseIds) {
    return listEnrollmentsByCourses(courseIds);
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
