import { supabase } from '../../../lib/supabase';
import { listEnrollmentStates } from '../../matriculas/services/enrollmentService';

function unavailable() {
  return { ok: false, error: 'El servicio de datos no está configurado.' };
}

export const courseService = {
  async list() {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('cursos')
      .select(`
        id,docente_id,titulo,descripcion,icono,color_hex,categoria,duracion_texto,
        estado,publicado,
        inscripciones(id,estudiante_id,progreso_pct),
        modulos(id,titulo,orden,lecciones(id,titulo,orden,tipo,duracion_texto,publicada))
      `)
      .order('titulo');
    if (error) return { ok: false, error: error.message };

    const courses = data || [];
    if (courses.length === 0) return { ok: true, data: courses };

    const enrollmentIds = courses.flatMap(course => (
      course.inscripciones?.map(enrollment => enrollment.id) || []
    ));
    const [assignmentsResult, statesResult] = await Promise.all([
      supabase
        .from('curso_docentes')
        .select('curso_id,docente_id,rol')
        .in('curso_id', courses.map(course => course.id)),
      listEnrollmentStates(enrollmentIds),
    ]);
    if (assignmentsResult.error) return { ok: false, error: assignmentsResult.error.message };
    if (!statesResult.ok) return statesResult;

    const assignmentsByCourse = new Map(courses.map(course => [course.id, []]));
    for (const assignment of assignmentsResult.data || []) {
      assignmentsByCourse.get(assignment.curso_id)?.push({
        docente_id: assignment.docente_id,
        rol: assignment.rol,
      });
    }

    return {
      ok: true,
      data: courses.map(course => ({
        ...course,
        inscripciones: (course.inscripciones || []).map(enrollment => ({
          ...enrollment,
          estado: statesResult.data.get(enrollment.id) || 'activa',
        })),
        curso_docentes: assignmentsByCourse.get(course.id) || [],
      })),
    };
  },

  async get(courseId) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('cursos')
      .select(`
        id,titulo,descripcion,estado,publicado,
        modulos(id,titulo,descripcion,orden,
          lecciones(id,titulo,orden,tipo,contenido_texto,archivo_url,
            transcripcion,subtitulos_url,audiodescripcion_url,duracion_texto,publicada))
      `)
      .eq('id', courseId)
      .maybeSingle();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async createModule(courseId, payload) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('modulos')
      .insert({
        curso_id: courseId,
        titulo: payload.title.trim(),
        descripcion: payload.description.trim() || null,
        orden: payload.order,
      })
      .select('id,titulo,descripcion,orden')
      .single();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async createLesson(courseId, moduleId, payload) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('lecciones')
      .insert({
        curso_id: courseId,
        modulo_id: moduleId,
        titulo: payload.title.trim(),
        orden: payload.order,
        tipo: 'texto',
        contenido_texto: payload.content.trim(),
        duracion_texto: payload.duration.trim() || null,
        publicada: true,
      })
      .select('id,titulo,orden,tipo,duracion_texto,publicada')
      .single();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async create(payload) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase.rpc('sp_crear_curso', {
      p_titulo: payload.title,
      p_descripcion: payload.description || null,
      p_periodo: payload.periodId || null,
      p_categoria: payload.category || null,
      p_duracion: payload.duration || null,
    });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async update(courseId, payload) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('cursos')
      .update({
        titulo: payload.title.trim(),
        descripcion: payload.description.trim() || null,
        categoria: payload.category.trim() || null,
        duracion_texto: payload.duration.trim() || null,
      })
      .eq('id', courseId)
      .select('id')
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: 'No se encontró el curso o no tienes permiso para editarlo.' };
    return { ok: true };
  },

  async publish(courseId) {
    if (!supabase) return unavailable();
    const { error } = await supabase.rpc('sp_publicar_curso', { p_curso: courseId });
    return error ? { ok: false, error: error.message } : { ok: true };
  },
};
