import { supabase } from '../../../lib/supabase';

export const assignmentService = {
  async assignTeacher(courseId, teacherId, role = 'titular') {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.rpc('sp_asignar_docente', {
      p_curso: courseId,
      p_docente: teacherId,
      p_rol: role,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async removeTeacher(courseId, teacherId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase
      .from('curso_docentes')
      .delete()
      .eq('curso_id', courseId)
      .eq('docente_id', teacherId);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async listTeachers() {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('usuarios')
      .select('id,nombre,email,activo')
      .eq('rol', 'docente')
      .eq('activo', true)
      .order('nombre');
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async listStudents() {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('usuarios')
      .select('id,nombre,email,activo')
      .eq('rol', 'estudiante')
      .eq('activo', true)
      .order('nombre');
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },
};
