import { supabase } from '../../../lib/supabase';
import { listEnrollmentStates } from '../../matriculas/services/enrollmentService';

export const progressService = {
  async listForStudent(studentId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const [inscriptions, completed] = await Promise.all([
      supabase
        .from('inscripciones')
        .select('id,curso_id,progreso_pct')
        .eq('estudiante_id', studentId),
      supabase
        .from('progreso_lecciones')
        .select('leccion_id,completada,lecciones(id,curso_id,orden)')
        .eq('estudiante_id', studentId)
        .eq('completada', true),
    ]);
    if (inscriptions.error) return { ok: false, error: inscriptions.error.message };
    if (completed.error) return { ok: false, error: completed.error.message };

    const rows = inscriptions.data || [];
    const states = await listEnrollmentStates(rows.map(enrollment => enrollment.id));
    if (!states.ok) return states;
    return {
      ok: true,
      data: {
        inscriptions: rows
          .map(enrollment => ({
            ...enrollment,
            estado: states.data.get(enrollment.id) || 'activa',
          }))
          .filter(enrollment => enrollment.estado === 'activa'),
        completed: completed.data || [],
      },
    };
  },

  async markLesson(studentId, lessonId, courseId, progressPercent) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const completed = await supabase.from('progreso_lecciones').upsert({
      estudiante_id: studentId,
      leccion_id: lessonId,
      completada: true,
      completada_en: new Date().toISOString(),
    }, { onConflict: 'estudiante_id,leccion_id' });
    if (completed.error) return { ok: false, error: completed.error.message };
    const enrollment = await supabase
      .from('inscripciones')
      .update({ progreso_pct: progressPercent })
      .eq('estudiante_id', studentId)
      .eq('curso_id', courseId);
    return enrollment.error
      ? { ok: false, error: enrollment.error.message }
      : { ok: true };
  },
};
